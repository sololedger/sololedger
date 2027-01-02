/** Periodization transport only. Amounts and both journals are supplied by SQL. */
import { ordinaryReviewKey, type OrdinaryReviewInput, type OrdinaryBookingReview } from './ordinaryBookingReview'
export interface PeriodizedReviewInput extends OrdinaryReviewInput { future_date: string; prepayment_basis?: 'single_unstarted_delivery' }
export interface PeriodizedBookingReview {
  contract: 'periodized-review-v1'
  version: 1
  input: PeriodizedReviewInput
  context: OrdinaryBookingReview['context']
  normalized: OrdinaryBookingReview['normalized'] & { future_date: string; booking_date: string }
  amounts: { vat: number; net: number; deduction: string; deductible_vat: number; periodized: number; needs_vat_lock: boolean }
  bookings: Array<{ date: string; journal_rows: OrdinaryBookingReview['journal_rows']; total_debit: number; total_credit: number }>
}
export function parsePeriodizedBookingReview(value: unknown, owner: string, input: PeriodizedReviewInput): PeriodizedBookingReview {
  const r = value as PeriodizedBookingReview | null
  const amount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  const yearEnd = input.date.slice(0, 4) + '-12-31'
  // Legacy saved attempts must remain recoverable with their exact old review.
  // New requests explicitly confirm the supported K1 case and use payment date.
  const bookingDate = input.prepayment_basis === 'single_unstarted_delivery' ? input.date : yearEnd
  if (!r || r.contract !== 'periodized-review-v1' || r.version !== 1 || r.context?.user_id !== owner ||
      r.context.category?.id !== input.type || typeof r.context.category.name !== 'string' ||
      typeof r.context.category.debit_account !== 'string' || typeof r.context.category.credit_account !== 'string' ||
      ordinaryReviewKey(r.input) !== ordinaryReviewKey(input) ||
      typeof r.normalized?.description !== 'string' || r.normalized.date !== input.date || r.normalized.type !== input.type ||
      r.normalized.amount !== input.amount || r.normalized.vat_rate !== input.vat_rate || r.normalized.file_url !== input.file_url ||
      r.normalized.future_date !== input.future_date || r.normalized.booking_date !== bookingDate ||
      typeof r.amounts?.deduction !== 'string' || typeof r.amounts.needs_vat_lock !== 'boolean' ||
      ![r.amounts.vat, r.amounts.net, r.amounts.deductible_vat, r.amounts.periodized].every(amount) ||
      !Array.isArray(r.bookings) || r.bookings.length !== 2 || !r.bookings.every((b, i) =>
        b.date === (i === 0 ? bookingDate : input.future_date) && amount(b.total_debit) && b.total_debit > 0 && b.total_debit === b.total_credit &&
        Array.isArray(b.journal_rows) && b.journal_rows.length >= 2 && b.journal_rows.every(row =>
          row.user_id === owner && row.date === b.date && typeof row.account_number === 'string' &&
          typeof row.description === 'string' && amount(row.debit) && amount(row.credit) && !(row.debit > 0 && row.credit > 0)))) {
    throw new Error('Serverns periodiseringsunderlag kunde inte verifieras. Ingen bokning skickades. Granska igen.')
  }
  return r
}
export interface ReviewedPeriodizedDraft {
  owner: string
  scopeKey: string
  input: PeriodizedReviewInput
  server: PeriodizedBookingReview
  file: File | null
  returnFocus?: HTMLElement | null
}
