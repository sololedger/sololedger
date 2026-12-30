import { exactCorrectionJson } from './correctionReview'
import { verifiedProfileRpc } from './profileWriteGuard'
import { requireProfileContext } from './profileContext'
import type { BookingStorage } from './standardBookingAttempt'

export interface AnnualDepreciationPlan {
  contract: 'annual-depreciation-review-v1'; version: 1; user_id: string; fiscal_year: number; date: string; signature: string
  basis_amount: number; depreciation_amount: number; remaining_book_value: number; acquisition_total: number; prior_depreciation: number
  method: 'k1_half_pbb_full_writeoff' | 'k1_main_rule_30_percent'; closed_through_year: number | null
  rules: { taxYear: number; halfPriceBaseAmount: number; ruleVersion: string; sourceName: string; sourceUrl: string; sourceVerifiedOn: string }
  assets: { id: string; description: string; acquisition_date: string; capitalized_amount: number; status: string }[]
  journal: { date: string; description: string; debit: number; credit: number; rows: AnnualDepreciationRow[] }
}
export interface AnnualDepreciationRow { date: string; description: string; account_number: string; account_name: string; debit: number; credit: number }
export interface AnnualDepreciationRequest {
  fiscal_year: number; year_start: string; year_end: string; normal_calendar_year_confirmed: true; all_purchases_complete: true
  expected_signature: string; expected_amount: number; review_version: 1; expected_review: AnnualDepreciationPlan
}
export interface AnnualDepreciationAttempt { version: 1; userId: string; request: AnnualDepreciationRequest; receipt: unknown | null; receiptNotStored?: true }
export interface AnnualDepreciationOutcome { kind: 'unknown' | 'succeeded'; message: string; verNr?: number }
const uuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const amount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
const invalid = () => new Error('Årsavskrivningens lagring eller granskningsunderlag kunde inte verifieras. Ingen ny bokning skickas.')
export const annualDepreciationKey = (owner: string) => 'sololedger.annualDepreciation.v1.' + owner
export const annualDepreciationUnknown = (): AnnualDepreciationOutcome => ({ kind: 'unknown', message: 'Årsavskrivningens resultat är okänt. Kontrollera samma sparade underlag. En saknad körning betyder inte att ett sent anrop är avslutat.' })

export function parseAnnualDepreciationPlan(value: unknown, owner: string, year: number): AnnualDepreciationPlan {
  const p = value as AnnualDepreciationPlan
  if (!p || p.contract !== 'annual-depreciation-review-v1' || p.version !== 1 || p.user_id !== owner || !uuid(owner) || p.fiscal_year !== year || !Number.isInteger(year) || p.date !== `${year}-12-31` || typeof p.signature !== 'string' || !p.signature ||
    ![p.basis_amount, p.depreciation_amount, p.remaining_book_value, p.acquisition_total, p.prior_depreciation].every(amount) || p.depreciation_amount <= 0 || !['k1_half_pbb_full_writeoff', 'k1_main_rule_30_percent'].includes(p.method) ||
    (p.closed_through_year !== null && !Number.isInteger(p.closed_through_year)) || !p.rules || p.rules.taxYear !== year || !amount(p.rules.halfPriceBaseAmount) || typeof p.rules.ruleVersion !== 'string' ||
    !Array.isArray(p.assets) || !p.assets.length || p.assets.some(a => !uuid(a.id) || typeof a.description !== 'string' || !date(a.acquisition_date) || a.acquisition_date > p.date || !amount(a.capitalized_amount) || a.status !== 'active') || new Set(p.assets.map(a => a.id)).size !== p.assets.length ||
    !p.journal || p.journal.date !== p.date || typeof p.journal.description !== 'string' || p.journal.debit !== p.depreciation_amount || p.journal.credit !== p.depreciation_amount || !Array.isArray(p.journal.rows) || p.journal.rows.length !== 2 ||
    p.journal.rows.some((r, i) => r.account_number !== (i === 0 ? '7830' : '1220') || typeof r.account_name !== 'string' || !r.account_name || r.date !== p.date || r.description !== p.journal.description || r.debit !== (i === 0 ? p.depreciation_amount : 0) || r.credit !== (i === 0 ? 0 : p.depreciation_amount))) throw invalid()
  return p
}
export function annualDepreciationRequest(plan: AnnualDepreciationPlan): AnnualDepreciationRequest {
  const p = parseAnnualDepreciationPlan(plan, plan.user_id, plan.fiscal_year)
  return { fiscal_year: p.fiscal_year, year_start: `${p.fiscal_year}-01-01`, year_end: p.date, normal_calendar_year_confirmed: true, all_purchases_complete: true, expected_signature: p.signature, expected_amount: p.depreciation_amount, review_version: 1, expected_review: p }
}
function parseRequest(value: AnnualDepreciationRequest, owner: string) {
  const p = parseAnnualDepreciationPlan(value?.expected_review, owner, value?.fiscal_year)
  if (!exactCorrectionJson(value, annualDepreciationRequest(p))) throw invalid()
  return value
}
export async function previewAnnualDepreciation(owner: string, year: number) {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket); if (userId !== owner) throw invalid()
  const { data, error } = await rpc('get_fixed_asset_depreciation_preview', { p_fiscal_year: year })
  requireProfileContext(ticket)
  if (error || data?.status !== 'ready') throw new Error(data?.reason || 'Inget nytt verifierat avskrivningsunderlag. Uppdatera inventariesidan.')
  const plan = parseAnnualDepreciationPlan(data.review, owner, year)
  if (plan.closed_through_year !== null && plan.closed_through_year >= year) throw new Error('Året skyddas av ett årslås. Årsavskrivning kan inte bokföras.')
  return structuredClone(plan)
}
export function annualDepreciationOutcome(a: AnnualDepreciationAttempt): AnnualDepreciationOutcome {
  const d = a.receipt as Record<string, unknown> | null, p = a.request.expected_review
  if (!d || d.receipt_contract !== 'annual-depreciation-receipt-v1' || d.success !== true || d.found !== true || d.matched !== true || d.user_id !== a.userId || !exactCorrectionJson(d.request, a.request) ||
    !uuid(d.depreciation_run_id) || !uuid(d.transaction_id) || !Number.isSafeInteger(d.ver_nr) || (d.ver_nr as number) <= 0 || d.fiscal_year !== p.fiscal_year || d.date !== p.date || d.basis_amount !== p.basis_amount || d.depreciation_amount !== p.depreciation_amount || d.method !== p.method ||
    !exactCorrectionJson(d.journal, p.journal.rows.map(r => ({ account_number: r.account_number, debit: r.debit, credit: r.credit, date: r.date, description: r.description })))) return annualDepreciationUnknown()
  return { kind: 'succeeded', verNr: d.ver_nr as number, message: `Årsavskrivningen för ${p.fiscal_year} är bokförd. VER-${d.ver_nr}.` }
}
export function readAnnualDepreciation(storage: BookingStorage, owner: string): AnnualDepreciationAttempt | null {
  try { const raw = storage.getItem(annualDepreciationKey(owner)); if (raw === null) return null; const a = JSON.parse(raw) as AnnualDepreciationAttempt; if (!a || a.version !== 1 || a.userId !== owner || !Object.hasOwn(a, 'receipt')) throw invalid(); parseRequest(a.request, owner); return a } catch { throw invalid() }
}
export async function sendAnnualDepreciation(a: AnnualDepreciationAttempt, resolve: boolean) {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket); if (userId !== a.userId) throw invalid()
  const { data, error } = await rpc(resolve ? 'get_fixed_asset_depreciation_receipt' : 'book_fixed_asset_depreciation_checked', { p_payload: a.request })
  requireProfileContext(ticket)
  return error ? null : data
}
export async function runAnnualDepreciation(o: { owner: string; storage: BookingStorage; locks: LockManager; assertOwner: () => void; changed: () => void; plan?: AnnualDepreciationPlan; replay?: boolean; send?: typeof sendAnnualDepreciation }) {
  if (!o.locks) throw invalid()
  return o.locks.request(annualDepreciationKey(o.owner), { ifAvailable: true }, async lock => {
    if (!lock) throw new Error('Årsavskrivningen behandlas redan i en annan flik.')
    o.assertOwner(); const previous = readAnnualDepreciation(o.storage, o.owner)
    if (o.plan && previous && annualDepreciationOutcome(previous).kind === 'unknown') throw new Error('Kontrollera det sparade avskrivningsunderlaget först.')
    if (!o.plan && !previous) throw invalid()
    if (!o.plan && annualDepreciationOutcome(previous!).kind === 'succeeded') return previous!
    const a: AnnualDepreciationAttempt = o.plan ? { version: 1, userId: o.owner, request: structuredClone(annualDepreciationRequest(o.plan)), receipt: null } : previous!
    delete a.receiptNotStored
    const save = () => { try { const raw = JSON.stringify(a); o.storage.setItem(annualDepreciationKey(o.owner), raw); if (o.storage.getItem(annualDepreciationKey(o.owner)) !== raw) throw invalid() } catch { throw new Error('Årsavskrivningens underlag kunde inte sparas i webbläsaren. Kontrollera lagringen innan du fortsätter.') } }
    // Both initial transport and an explicitly requested exact replay require durable input.
    save(); o.changed(); o.assertOwner()
    try { a.receipt = await (o.send ?? sendAnnualDepreciation)(a, !o.plan && !o.replay) } catch { a.receipt = null }
    o.assertOwner(); try { save() } catch { a.receiptNotStored = true /* Keep the direct receipt and make the durable unknown recoverable. */ }
    o.changed(); return a
  })
}
