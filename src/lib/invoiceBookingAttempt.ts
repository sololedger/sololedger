import { isCustomerInvoiceReviewedRequest, parseCustomerInvoiceReview, customerInvoiceReviewActions, type CustomerInvoiceReviewAction } from './customerInvoiceReview'
import type { BookingStorage } from './standardBookingAttempt'
import { sameBookingJson } from './purchaseBookingAttempt'

export const invoiceActions = ['create_customer_invoice_atomic', 'update_customer_invoice_unbooked_atomic',
  'record_customer_invoice_payment_atomic', 'settle_customer_invoice_receivable_atomic',
  'book_customer_invoice_year_end_receivable_atomic', 'undo_customer_invoice_payment_atomic'] as const
export type InvoiceAction = typeof invoiceActions[number]
export interface InvoiceBookingAttempt {
  version: 1; userId: string; key: string
  request: { action: InvoiceAction; args: Record<string, unknown> }
}
export class InvoiceAttemptRejectedError extends Error {}
export class InvoiceAttemptUncertainError extends Error {}
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
export const invoiceAttemptStorageKey = (owner: string) => `sololedger.invoiceAttempt.v1.${owner}`
export const invoiceAttemptLockKey = (owner: string) => `sololedger.invoiceAttempt.${owner}`
const invalid = () => new InvoiceAttemptUncertainError('Det sparade fakturaförsöket kunde inte läsas säkert. Kontakta support innan du försöker igen.')
function validJson(v: unknown): boolean {
  return v === null || typeof v === 'string' || typeof v === 'boolean' ||
    (typeof v === 'number' && Number.isFinite(v)) || (Array.isArray(v) && v.every(validJson)) ||
    (!!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && Object.values(v).every(validJson))
}
function validate(a: InvoiceBookingAttempt, owner: string) {
  const r = a?.request, args = r?.args
  if (a?.version !== 1 || !uuid.test(owner) || a.userId !== owner || !uuid.test(a.key) ||
    !r || !invoiceActions.includes(r.action) || !args || !validJson(args)) throw invalid()
  const payload = args.p_payload as Record<string, unknown> | undefined
  if ((payload?.idempotency_key ?? args.p_idempotency_key) !== a.key) throw invalid()
  if (r.action !== 'create_customer_invoice_atomic' && (typeof args.p_invoice_id !== 'string' || !uuid.test(args.p_invoice_id))) throw invalid()
  if (payload?.attachment_url != null && (typeof payload.attachment_url !== 'string' || !payload.attachment_url.startsWith(owner + '/'))) throw invalid()
  if (isCustomerInvoiceReviewedRequest(r.action, args)) {
    if (!customerInvoiceReviewActions.includes(r.action as CustomerInvoiceReviewAction)) throw invalid()
    const creating = r.action === 'create_customer_invoice_atomic'
    if ((creating ? payload?.review_version : args.p_review_version) !== 1) throw invalid()
    const inputArgs = creating
      ? { p_payload: Object.fromEntries(Object.entries(payload!).filter(([k]) => !['idempotency_key','review_version','expected_review'].includes(k))) }
      : Object.fromEntries(Object.entries(args).filter(([k]) => !['p_idempotency_key','p_review_version','p_expected_review'].includes(k)))
    parseCustomerInvoiceReview(creating ? payload?.expected_review : args.p_expected_review, owner, {action:r.action as CustomerInvoiceReviewAction,args:inputArgs})
  }
}
export function makeInvoiceBookingAttempt(owner: string, action: InvoiceAction, args: Record<string, unknown>): InvoiceBookingAttempt {
  const p = args.p_payload as Record<string, unknown> | undefined
  const a: InvoiceBookingAttempt = { version: 1, userId: owner, key: String(p?.idempotency_key ?? args.p_idempotency_key), request: { action, args } }
  validate(a, owner)
  return JSON.parse(JSON.stringify(a)) as InvoiceBookingAttempt
}
export function readInvoiceBookingAttempt(storage: BookingStorage, owner: string): InvoiceBookingAttempt | null {
  try {
    const raw = storage.getItem(invoiceAttemptStorageKey(owner))
    if (raw === null) return null
    const a = JSON.parse(raw) as InvoiceBookingAttempt
    validate(a, owner); return a
  } catch { throw invalid() }
}
export function parseInvoiceAttemptReceipt(data: unknown, a: InvoiceBookingAttempt) {
  const d = data as Record<string, unknown> | null
  const request = { action: a.request.action, ...a.request.args }
  if (isCustomerInvoiceReviewedRequest(a.request.action, a.request.args) && d?.review_contract !== 'customer-invoice-review-v1') throw invalid()
  if (!d || d.attempt_user !== a.userId || d.attempt_key !== a.key || !sameBookingJson(d.attempt_request, request)) throw invalid()
  if (d.success === false && d.outcome === 'rejected' && d.attempt_closed === true) return { rejected: true, data: d }
  if (d.success !== true || typeof d.invoice_id !== 'string' || !uuid.test(d.invoice_id) ||
    (a.request.action !== 'create_customer_invoice_atomic' && d.invoice_id !== a.request.args.p_invoice_id)) throw invalid()
  if (!['create_customer_invoice_atomic','update_customer_invoice_unbooked_atomic'].includes(a.request.action) &&
    (typeof d.transaction_id !== 'string' || !uuid.test(d.transaction_id) || !Number.isSafeInteger(d.ver_nr) || Number(d.ver_nr) < 1)) throw invalid()
  return { rejected: false, data: d }
}
export async function runInvoiceBookingAttempt(o: {
  owner: string; recover: boolean; storage: BookingStorage; locks: Pick<LockManager, 'request'> | undefined
  assertOwner: () => void; create: () => Promise<InvoiceBookingAttempt>
  submit: (a: InvoiceBookingAttempt, assertOwner: () => void) => Promise<unknown>
  onSaved: () => void; onDispatch: () => void
}) {
  if (!o.locks) throw new InvoiceAttemptUncertainError('Webbläsaren saknar stöd för säker återupptagning. Använd en uppdaterad webbläsare.')
  return o.locks.request(invoiceAttemptLockKey(o.owner), { ifAvailable: true }, async lock => {
    if (!lock) throw new InvoiceAttemptUncertainError('Ett fakturaförsök hanteras i en annan flik. Vänta tills det är klart.')
    o.assertOwner()
    let a = readInvoiceBookingAttempt(o.storage, o.owner)
    if (a && !o.recover) throw new InvoiceAttemptUncertainError('Återuppta samma sparade fakturaförsök först.')
    if (!a) {
      if (o.recover) throw invalid()
      a = await o.create(); o.assertOwner(); validate(a, o.owner)
      if (a.request.action === 'book_customer_invoice_year_end_receivable_atomic' && !isCustomerInvoiceReviewedRequest(a.request.action, a.request.args)) {
        throw new Error('Granska kundfordran innan ett nytt bokningsförsök skapas.')
      }
      if (readInvoiceBookingAttempt(o.storage, o.owner)) throw invalid()
      const raw = JSON.stringify(a)
      try {
        o.storage.setItem(invoiceAttemptStorageKey(o.owner), raw)
        if (o.storage.getItem(invoiceAttemptStorageKey(o.owner)) !== raw) throw invalid()
      } catch { throw new Error('Fakturaförsöket kunde inte sparas säkert. Ingen åtgärd skickades.') }
      o.onSaved()
    }
    o.assertOwner()
    if (!sameBookingJson(readInvoiceBookingAttempt(o.storage, o.owner), a)) throw invalid()
    o.onDispatch()
    const result = parseInvoiceAttemptReceipt(await o.submit(a, o.assertOwner), a)
    let cleanupError = false
    try {
      o.assertOwner()
      if (!sameBookingJson(readInvoiceBookingAttempt(o.storage, o.owner), a)) throw invalid()
      o.storage.removeItem(invoiceAttemptStorageKey(o.owner))
      if (o.storage.getItem(invoiceAttemptStorageKey(o.owner)) !== null) throw invalid()
    } catch { cleanupError = true }
    if (result.rejected) throw new InvoiceAttemptRejectedError(String(result.data.message ?? 'Åtgärden genomfördes inte.') +
      (cleanupError ? ' Det sparade försöket kunde inte avslutas i webbläsaren. Återuppta samma försök.' : ''))
    return { receipt: result.data, cleanupError }
  })
}
