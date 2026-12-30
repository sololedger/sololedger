import type { CorrectionYearTarget } from './correctionYearAttempt'
import { verifiedProfileRpc } from './profileWriteGuard'
import { requireProfileContext } from './profileContext'
import { calculateBusinessResult } from './resultEngine'

export type CorrectionTarget = Extract<CorrectionYearTarget, { kind: 'correction' }>
export type CorrectionReviewRow = { original_row_id: string; account_number: string; debit: number; credit: number; description: string }
export type CorrectionReviewPlan = {
  contract: 'correction-review-v1'; version: 1; user_id: string; target: CorrectionTarget
  bookings: { original: { id: string; date: string; description: string; source: string; [key: string]: unknown }; original_ver: number; date: string; rows: CorrectionReviewRow[]; debit: number; credit: number }[]
  context: { chain: unknown[]; journal: unknown[]; ne: unknown[]; corrections: unknown[]; years: unknown[]; periods: { id: string; period_start: string; period_end: string; status: string }[] }
}
export function exactCorrectionJson(a: unknown, b: unknown): boolean {
  const normalize = (v: unknown): unknown => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, normalize(x)])) : Array.isArray(v) ? v.map(normalize) : v
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b))
}
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v))
export function parseCorrectionReview(value: unknown, owner: string, target: CorrectionTarget): CorrectionReviewPlan {
  const r = value as CorrectionReviewPlan
  if (!r || r.contract !== 'correction-review-v1' || r.version !== 1 || r.user_id !== owner || !exactCorrectionJson(r.target, target) ||
      !Array.isArray(r.bookings) || ![1, 2].includes(r.bookings.length) || !r.context ||
      !['chain', 'journal', 'ne', 'corrections', 'years', 'periods'].every(k => Array.isArray(r.context[k as keyof typeof r.context])) ||
      r.bookings.some(b => !b.original || !uuid(b.original.id) || !date(b.original.date) || typeof b.original.description !== 'string' ||
        !Number.isSafeInteger(b.original_ver) || b.original_ver <= 0 || !date(b.date) || !Number.isFinite(b.debit) || !Number.isFinite(b.credit) ||
        !Array.isArray(b.rows) || b.rows.length === 0 || b.rows.some(x => !uuid(x.original_row_id) || typeof x.account_number !== 'string' || !x.account_number ||
          !Number.isFinite(x.debit) || !Number.isFinite(x.credit) || typeof x.description !== 'string')) ||
      new Set(r.bookings.map(b => b.original.id)).size !== r.bookings.length || new Set(r.bookings.map(b => b.original_ver)).size !== r.bookings.length ||
      r.bookings[0].original.id !== target.transactionId || r.bookings[0].original_ver !== target.verNr) {
    throw new Error('Rättelsepaketet kunde inte verifieras. Ingen rättelse har skickats.')
  }
  return r
}
export async function previewCorrectionReview(target: CorrectionTarget, owner: string) {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket)
  if (userId !== owner) throw new Error('Inloggningen har ändrats.')
  const { data, error } = await rpc('preview_correction_review', { p_target: target })
  requireProfileContext(ticket)
  if (error) throw Object.assign(new Error(error.message || 'Granskningen kunde inte hämtas. Ingen rättelse har skickats.'), { correctionBlocked: typeof error.details === 'string' && error.details.startsWith('KAN124_') })
  return parseCorrectionReview(data, owner, target)
}
export const correctionReviewRequest = (target: CorrectionYearTarget, review: CorrectionReviewPlan) => ({ action: 'correction', target, legacy: false, review_version: 1, expected_review: review })
export function validCorrectionPackage(value: unknown, review: Pick<CorrectionReviewPlan, 'bookings'>) {
  if (!Array.isArray(value) || value.length !== review.bookings.length) return false
  const ids = new Set(), numbers = new Set()
  return review.bookings.every(b => {
    const matches = value.filter(x => x && x.corrects_ver_nr === b.original_ver)
    if (matches.length !== 1) return false
    const p = matches[0]
    if (!uuid(p.transaction_id) || !Number.isSafeInteger(p.ver_nr) || p.ver_nr <= 0 || p.date !== b.date || ids.has(p.transaction_id) || numbers.has(p.ver_nr)) return false
    ids.add(p.transaction_id); numbers.add(p.ver_nr); return true
  })
}
// Presentation only; existing result classification remains authoritative.
export function correctionYearImpact(review: Pick<CorrectionReviewPlan, 'bookings'>) {
  const years = [...new Set(review.bookings.flatMap(b => [b.date.slice(0, 4), b.original.date.slice(0, 4)]))].sort()
  return years.map(year => {
    const balances: Record<string, number> = {}
    for (const b of review.bookings.filter(b => b.date.startsWith(year))) for (const r of b.rows) {
      balances[r.account_number] = (balances[r.account_number] ?? 0) + r.debit - r.credit
    }
    return { year, balances, result: calculateBusinessResult(balances) }
  })
}
