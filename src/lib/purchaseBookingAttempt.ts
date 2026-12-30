import type { BookingStorage } from './standardBookingAttempt'
import type { FixedAssetDecisionType } from './fixedAssets'
import { foreignReviewInput, parseForeignBookingReview } from './foreignBookingReview'
import { fixedAssetReviewInput, parseFixedAssetBookingReview } from './fixedAssetBookingReview'
import { economicActionMessages } from './economicAction'

export type PurchaseBookingKind = 'foreign' | 'asset'
export interface PurchaseBookingAttempt {
  version: 1
  userId: string
  kind: PurchaseBookingKind
  payload: Record<string, unknown>
}
type ReceiptBase = { success: true; transactionId: string; verNr: number; idempotentReplay: boolean }
export type PurchaseBookingReceipt = ReceiptBase & (
  { kind: 'foreign'; vatAuditSnapshotId: string } |
  { kind: 'asset'; assetId: string; decisionType: FixedAssetDecisionType; reclassificationAmount: number }
)
export const purchaseStorageKey = (owner: string) => `sololedger.purchaseBooking.v1.${owner}`
export const purchaseLockKey = (owner: string) => `sololedger.purchaseBooking.${owner}`
const legacyKey = 'sololedger.vatV2RuntimeBooking.idempotency.v1'
const legacyBlockKey = 'sololedger.purchaseBooking.legacyReview.v1'
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
export class PurchaseBookingUncertainError extends Error {}
export class PurchaseBookingRejectedError extends Error {}
export function sameBookingJson(a: unknown, b: unknown): boolean {
  const normalize = (v: unknown): unknown => Array.isArray(v) ? v.map(normalize) : v && typeof v === 'object'
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, normalize(x)])) : v
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b))
}
export function isPurchaseClosedReceipt(data: unknown, attempt: PurchaseBookingAttempt): boolean {
  if (!data || typeof data !== 'object') return false
  const d = data as Record<string, unknown>
  return d.success === false && d.outcome === 'rejected' && d.attempt_closed === true &&
    d.attempt_user === attempt.userId && d.attempt_key === attempt.payload.idempotency_key &&
    d.attempt_kind === attempt.kind && sameBookingJson(d.attempt_request, attempt.payload)
}
const invalid = () => new PurchaseBookingUncertainError('Det sparade köpförsöket kunde inte läsas säkert. Kontakta support innan du bokför ett nytt köp.')
const decisions = ['immediate_expense_small_value', 'immediate_expense_short_life', 'capitalized']

function finiteJson(value: unknown, depth = 0): boolean {
  if (depth > 20) return false
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value)
  if (Array.isArray(value)) return value.every(v => finiteJson(v, depth + 1))
  return !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype &&
    Object.values(value).every(v => finiteJson(v, depth + 1))
}

function validate(attempt: PurchaseBookingAttempt, owner: string) {
  const p = attempt?.payload
  if (attempt?.version !== 1 || attempt.userId !== owner || !uuid.test(owner) ||
      !['foreign', 'asset'].includes(attempt.kind) || !p || Array.isArray(p) || !finiteJson(p) ||
      typeof p.idempotency_key !== 'string' || !uuid.test(p.idempotency_key) ||
      typeof p.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.date) || typeof p.description !== 'string') throw invalid()
  if (attempt.kind === 'foreign') {
    if (p.treatment_code !== 'EU_SERVICE_REVERSE_CHARGE' || typeof p.taxable_base !== 'number' ||
        !p.business_facts || typeof p.business_facts !== 'object' ||
        !(p.file_url === null || (typeof p.file_url === 'string' && p.file_url.startsWith(owner + '/')))) throw invalid()
    if ('review_version' in p || 'expected_review' in p) {
      if (p.review_version !== 1) throw invalid()
      try { parseForeignBookingReview(p.expected_review, owner, foreignReviewInput(p)) } catch { throw invalid() }
    }
  } else if (p.booking_contract_version !== 'kan62-rule-contract-v1' || p.supplier_country !== 'SE' ||
      typeof p.gross_amount !== 'number' || !Array.isArray(p.expected_prior_asset_ids)) throw invalid()
  if (attempt.kind === 'asset' && ('review_version' in p || 'expected_review' in p)) {
    if (p.review_version !== 1) throw invalid()
    try { parseFixedAssetBookingReview(p.expected_review, owner, fixedAssetReviewInput(p)) } catch { throw invalid() }
  }
}

export function readPurchaseBookingAttempt(storage: BookingStorage, owner: string): PurchaseBookingAttempt | null {
  let raw: string | null
  try { raw = storage.getItem(purchaseStorageKey(owner)) } catch { throw invalid() }
  if (raw === null) return null
  let attempt: PurchaseBookingAttempt
  try { attempt = JSON.parse(raw) as PurchaseBookingAttempt } catch { throw invalid() }
  validate(attempt, owner)
  return attempt
}

export function makePurchaseBookingAttempt(owner: string, kind: PurchaseBookingKind, payload: Record<string, unknown>): PurchaseBookingAttempt {
  // Validate before JSON encoding: undefined, NaN and Infinity must not be silently changed.
  const attempt: PurchaseBookingAttempt = { version: 1, userId: owner, kind, payload }
  validate(attempt, owner)
  return JSON.parse(JSON.stringify(attempt)) as PurchaseBookingAttempt
}

export function savePurchaseBookingAttempt(storage: BookingStorage, attempt: PurchaseBookingAttempt) {
  validate(attempt, attempt.userId)
  if (readPurchaseBookingAttempt(storage, attempt.userId)) throw new Error('Återuppta samma sparade köpförsök först.')
  const raw = JSON.stringify(attempt)
  try {
    storage.setItem(purchaseStorageKey(attempt.userId), raw)
    if (storage.getItem(purchaseStorageKey(attempt.userId)) !== raw) throw invalid()
  } catch {
    throw new Error('Köpförsöket kunde inte sparas säkert. Ingen bokning skickades.')
  }
}

export function clearPurchaseBookingAttempt(storage: BookingStorage, attempt: PurchaseBookingAttempt) {
  const saved = readPurchaseBookingAttempt(storage, attempt.userId)
  if (!saved || JSON.stringify(saved) !== JSON.stringify(attempt)) throw invalid()
  storage.removeItem(purchaseStorageKey(attempt.userId))
  if (storage.getItem(purchaseStorageKey(attempt.userId)) !== null) {
    throw new Error('Köpet är bokfört, men det sparade försöket kunde inte avslutas. Återuppta samma försök efter omladdning.')
  }
}

// Old session markers have no verified owner. Never adopt or display their payload.
// Preserve a non-identifying barrier across browser close; do not erase old markers.
export function assertNoLegacyPurchase(storage: BookingStorage, sessionStorage: BookingStorage) {
  try {
  if (sessionStorage.getItem(legacyKey) !== null) {
    storage.setItem(legacyBlockKey, 'review_required')
    if (storage.getItem(legacyBlockKey) !== 'review_required') throw invalid()
  }
  if (storage.getItem(legacyBlockKey) !== null) {
    throw new PurchaseBookingUncertainError('Ett äldre köpförsök behöver granskas innan nya köp kan bokföras. Kontakta support. Inga uppgifter från försöket visas här.')
  }
  } catch (error) {
    if (error instanceof PurchaseBookingUncertainError) throw error
    throw new PurchaseBookingUncertainError('Webbläsarens lagring kunde inte kontrolleras. Inga nya köp skickas. Kontrollera lagringen och återuppta samma sparade försök.')
  }
}

export function parsePurchaseBookingReceipt(data: unknown, kind: PurchaseBookingKind): PurchaseBookingReceipt {
  const d = data as Record<string, unknown> | null
  if (!d || d.success !== true || typeof d.transaction_id !== 'string' || !uuid.test(d.transaction_id) ||
      !Number.isSafeInteger(d.ver_nr) || Number(d.ver_nr) < 1 || typeof d.idempotent_replay !== 'boolean') throw new Error('Köpets kvitto kunde inte bekräftas. Återuppta samma sparade försök.')
  const common: ReceiptBase = { success: true, transactionId: d.transaction_id, verNr: Number(d.ver_nr), idempotentReplay: d.idempotent_replay }
  if (kind === 'foreign' && typeof d.vat_audit_snapshot_id === 'string' && uuid.test(d.vat_audit_snapshot_id)) {
    return { ...common, kind, vatAuditSnapshotId: d.vat_audit_snapshot_id }
  }
  if (kind === 'asset' && typeof d.asset_id === 'string' && uuid.test(d.asset_id) &&
      typeof d.decision_type === 'string' && decisions.includes(d.decision_type) &&
      typeof d.reclassification_amount === 'number' && Number.isFinite(d.reclassification_amount) && d.reclassification_amount >= 0 &&
      (d.reclassification_amount === 0 || (typeof d.reclassification_transaction_id === 'string' && uuid.test(d.reclassification_transaction_id)))) {
    return { ...common, kind, assetId: d.asset_id, decisionType: d.decision_type as FixedAssetDecisionType, reclassificationAmount: d.reclassification_amount }
  }
  throw new Error('Köpets kvitto kunde inte bekräftas. Återuppta samma sparade försök.')
}

export async function runPurchaseBookingAttempt(options: {
  owner: string; kind: PurchaseBookingKind; recover: boolean
  storage: BookingStorage; sessionStorage: BookingStorage; locks: Pick<LockManager, 'request'> | undefined
  assertOwner: () => void
  create: () => Promise<PurchaseBookingAttempt>
  submit: (attempt: PurchaseBookingAttempt, assertOwner: () => void) => Promise<unknown>
  onSaved: () => void; onDispatch: () => void
}) {
  const o = options
  if (!o.locks) throw new PurchaseBookingUncertainError('Webbläsaren saknar stöd för säker återupptagning. Använd en uppdaterad webbläsare.')
  return o.locks.request(purchaseLockKey(o.owner), { ifAvailable: true }, async lock => {
    if (!lock) throw new PurchaseBookingUncertainError('Ett köpförsök hanteras i en annan flik. Vänta tills det är klart.')
    o.assertOwner()
    assertNoLegacyPurchase(o.storage, o.sessionStorage)
    let attempt = readPurchaseBookingAttempt(o.storage, o.owner)
    if (attempt) {
      if (!o.recover || attempt.kind !== o.kind) throw new PurchaseBookingUncertainError('Återuppta samma sparade köpförsök först. Nya köp är spärrade tills resultatet är bekräftat.')
    } else {
      if (o.recover) throw new PurchaseBookingUncertainError('Det finns inget sparat köpförsök att återuppta. Läs in statusen igen.')
      attempt = await o.create()
      o.assertOwner()
      assertNoLegacyPurchase(o.storage, o.sessionStorage)
      if (attempt.userId !== o.owner || attempt.kind !== o.kind) throw invalid()
      savePurchaseBookingAttempt(o.storage, attempt)
      o.onSaved()
    }
    o.assertOwner()
    if (JSON.stringify(readPurchaseBookingAttempt(o.storage, o.owner)) !== JSON.stringify(attempt)) throw invalid()
    o.onDispatch()
    // Transport/SQL errors never release a saved attempt. Only an exactly bound
    // success or terminal closed receipt may release its durable marker.
    let response: unknown
    try { response = await o.submit(attempt, o.assertOwner) }
    catch {
      throw new PurchaseBookingUncertainError((attempt.kind === 'foreign' ? economicActionMessages.foreignPurchase : economicActionMessages.assetPurchase).unknown + ' Återuppta samma sparade försök.')
    }
    if (isPurchaseClosedReceipt(response, attempt)) {
      if ('review_version' in attempt.payload) {
        const closed = response as Record<string, unknown>
        const contract = attempt.kind === 'foreign' ? 'foreign-review-v1' : 'fixed-asset-review-v1'
        if (closed.review_contract !== contract && (closed.review_required === true || closed.review_contract !== undefined)) throw invalid()
      }
      let cleanupError = false
      try { o.assertOwner(); clearPurchaseBookingAttempt(o.storage, attempt) } catch { cleanupError = true }
      throw new PurchaseBookingRejectedError('Köpet bokfördes inte. Det sparade försöket är avslutat.' +
        (cleanupError ? ' Det kunde inte tas bort från webbläsaren. Kontrollera samma försök igen.' : ''))
    }
    if ('review_version' in attempt.payload) {
      const d = response as Record<string, unknown> | null
      const contract = attempt.kind === 'foreign' ? 'foreign-review-v1' : 'fixed-asset-review-v1'
      if (!d || d.review_contract !== contract || d.attempt_user !== attempt.userId ||
          d.attempt_key !== attempt.payload.idempotency_key || d.attempt_kind !== attempt.kind ||
          !sameBookingJson(d.attempt_request, attempt.payload)) throw invalid()
    }
    const receipt = parsePurchaseBookingReceipt(response, attempt.kind)
    let cleanupError = false
    try { o.assertOwner(); clearPurchaseBookingAttempt(o.storage, attempt) }
    catch { cleanupError = true }
    return { attempt, receipt, cleanupError }
  })
}
