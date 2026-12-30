/** Presentation/transport contract only. All financial amounts come from 5E. */
export interface OrdinaryReviewInput {
  date: string
  description: string
  amount: number
  type: string
  vat_rate: number
  input_vat_deduction_entitlement: 'profile_default' | 'full' | 'none'
  file_url: string | null
  ne_sales_basis?: 'small_business_exempt' | null
  ne_sales_basis_confirmed?: boolean
}
export interface OrdinaryBookingReview {
  contract: 'ordinary-review-v1'
  version: 1
  input: OrdinaryReviewInput
  context: {
    user_id: string
    category: { id: string; name: string; debit_account: string; credit_account: string }
    [key: string]: unknown
  }
  normalized: { date: string; description: string; amount: number; type: string; vat_rate: number; file_url: string | null }
  amounts: { vat: number; net: number; is_income: boolean; deduction: string; deductible_vat: number; expense: number; needs_vat_lock: boolean }
  journal_rows: Array<{ account_number: string; debit: number; credit: number; description: string; date: string; user_id: string }>
  total_debit: number
  total_credit: number
  ne: unknown
}
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]))
  return value
}
export const ordinaryReviewKey = (value: unknown) => JSON.stringify(canonical(value))
export function parseOrdinaryBookingReview(value: unknown, owner: string, input: OrdinaryReviewInput): OrdinaryBookingReview {
  const r = value as OrdinaryBookingReview | null
  const amount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (!r || r.contract !== 'ordinary-review-v1' || r.version !== 1 || r.context?.user_id !== owner ||
      r.context.category?.id !== input.type || typeof r.context.category.name !== 'string' ||
      typeof r.context.category.debit_account !== 'string' || typeof r.context.category.credit_account !== 'string' ||
      ordinaryReviewKey(r.input) !== ordinaryReviewKey(input) ||
      typeof r.normalized?.description !== 'string' || r.normalized.date !== input.date || r.normalized.type !== input.type ||
      r.normalized.amount !== input.amount || r.normalized.vat_rate !== input.vat_rate || r.normalized.file_url !== input.file_url ||
      typeof r.amounts?.is_income !== 'boolean' || typeof r.amounts.needs_vat_lock !== 'boolean' || typeof r.amounts.deduction !== 'string' ||
      ![r.amounts.vat, r.amounts.net, r.amounts.deductible_vat, r.amounts.expense, r.total_debit, r.total_credit].every(amount) ||
      r.total_debit <= 0 || r.total_debit !== r.total_credit ||
      !Array.isArray(r.journal_rows) || r.journal_rows.length < 2 || !r.journal_rows.every(row =>
        row.user_id === owner && row.date === input.date && typeof row.account_number === 'string' &&
        typeof row.description === 'string' && amount(row.debit) && amount(row.credit) && !(row.debit > 0 && row.credit > 0))) {
    throw new Error('Serverns granskningsunderlag kunde inte verifieras. Ingen bokning skickades. Granska igen.')
  }
  return r
}
export interface ReviewedOrdinaryDraft {
  owner: string
  scopeKey: string
  input: OrdinaryReviewInput
  server: OrdinaryBookingReview
  file: File | null
  returnFocus?: HTMLElement | null
}
export function plannedOrdinaryAttachment(owner: string, file: File): string {
  const extension = ({ 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[file.type]
  if (!extension) throw new Error('Endast JPG, PNG, WebP och PDF kan bifogas.')
  // A file destination, not a booking key/reservation or upload.
  return `${owner}/${Date.now()}-${crypto.randomUUID()}.${extension}`
}
