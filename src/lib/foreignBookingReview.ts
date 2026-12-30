/** Transport contract only. SQL supplies all amounts and journal rows. */
import { ordinaryReviewKey, type OrdinaryBookingReview } from './ordinaryBookingReview'
export type ForeignReviewInput = Record<string, unknown> & {
  date: string; description: string; file_url: string | null
  payment_account_role: string; business_facts: Record<string, unknown>
}
export interface ForeignBookingReview {
  contract: 'foreign-review-v1'; version: 1; input: ForeignReviewInput
  context: { user_id: string; profile: Record<string, unknown>; payment_role: { role: string; account_number: string }; payment_accounts: unknown[]; last_closed_year: number | null; vat_periods: unknown[] }
  normalized: { date: string; description: string; file_url: string | null; payment_account_number: string; payment_account_role: string; business_facts: Record<string, unknown> }
  amounts: { invoice_amount: number; calculation_rate: number; output_vat: number; deductible_vat: number; deduction: 'full' | 'none'; vat_due: number; cost: number }
  journal_rows: OrdinaryBookingReview['journal_rows']; total_debit: number; total_credit: number
  audit_snapshot: Record<string, unknown>
}
export function foreignReviewInput(payload: Record<string, unknown>): ForeignReviewInput {
  return Object.fromEntries(Object.entries(payload).filter(([k]) => !['idempotency_key', 'review_version', 'expected_review'].includes(k))) as ForeignReviewInput
}
export function parseForeignBookingReview(value: unknown, owner: string, input: ForeignReviewInput): ForeignBookingReview {
  const r = value as ForeignBookingReview | null
  const amount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (!r || r.contract !== 'foreign-review-v1' || r.version !== 1 || r.context?.user_id !== owner ||
      ordinaryReviewKey(r.input) !== ordinaryReviewKey(input) || r.normalized?.date !== input.date ||
      r.normalized.description !== input.description.trim() || r.normalized.file_url !== input.file_url ||
      r.normalized.payment_account_role !== input.payment_account_role ||
      r.context.payment_role?.role !== input.payment_account_role ||
      !/^[1-9]\d{3}$/.test(r.normalized.payment_account_number) || r.context.payment_role.account_number !== r.normalized.payment_account_number ||
      ordinaryReviewKey(r.normalized.business_facts) !== ordinaryReviewKey(input.business_facts) ||
      !r.context.profile || !Array.isArray(r.context.payment_accounts) || !Array.isArray(r.context.vat_periods) ||
      !['full', 'none'].includes(r.amounts?.deduction) || r.amounts.calculation_rate !== 25 ||
      ![r.amounts.invoice_amount, r.amounts.output_vat, r.amounts.deductible_vat, r.amounts.vat_due, r.amounts.cost, r.total_debit, r.total_credit].every(amount) ||
      r.total_debit <= 0 || r.total_debit !== r.total_credit ||
      !r.audit_snapshot || typeof r.audit_snapshot !== 'object' ||
      !Array.isArray(r.journal_rows) || r.journal_rows.length !== 4 || !r.journal_rows.every(row =>
        row.user_id === owner && row.date === input.date && /^[1-9]\d{3}$/.test(row.account_number) &&
        typeof row.description === 'string' && amount(row.debit) && amount(row.credit) && !(row.debit > 0 && row.credit > 0))) {
    throw new Error('Serverns underlag för utlandsköpet kunde inte verifieras. Ingen bokning skickades. Granska igen.')
  }
  return r
}
export interface ReviewedForeignDraft {
  owner: string; scopeKey: string; input: ForeignReviewInput; server: ForeignBookingReview
  file: File | null; returnFocus?: HTMLElement | null
}
