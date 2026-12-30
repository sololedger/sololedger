/** Transport and binding only. The server supplies decisions, amounts and journals. */
import { ordinaryReviewKey, type OrdinaryBookingReview } from './ordinaryBookingReview'
import type { ProfileTicket } from './profileContext'
import type { FixedAssetDecisionType } from './fixedAssets'
export type FixedAssetReviewInput = Record<string, unknown> & { date: string; description: string; payment_account_role: string }
export interface FixedAssetBookingReview {
  contract: 'fixed-asset-review-v1'; version: 1; input: FixedAssetReviewInput
  context: { user_id: string; profile: Record<string, unknown>; payment_role: { role: string; account_number: string }; payment_accounts: unknown[]; last_closed_year: number | null; vat_periods: unknown[]; depreciation_runs: unknown[]; tax_rule: { ruleVersion: string }; group: { id: string; name: string } | null }
  normalized: { date: string; description: string; file_url: string | null; payment_account_number: string; payment_account_role: string; decision_type: FixedAssetDecisionType; status: 'active' | 'expensed'; useful_life_answer: string | null }
  amounts: { gross: number; taxable_base: number; supplier_vat: number; deductible_vat: number; non_deductible_vat: number; expensed: number; capitalized: number; reclassification: number; result_change: number; asset_value_change: number }
  group: { id: string | null; name: string | null; connection_assessment: string; threshold_basis: number; half_price_base_amount: number; planned_basis: number | null; prior_asset_ids: string[]; prior_assets: { id: string; user_id: string; name: string; acquisition_date: string; acquisition_group_id: string | null; audit_snapshot?: { facts?: { plannedGroupBasisAmount?: number | null } }; decision_type: FixedAssetDecisionType; status: string; taxable_base_amount: number; expensed_amount: number; capitalized_amount: number }[] }
  journals: { kind: 'acquisition' | 'reclassification'; date: string; rows: OrdinaryBookingReview['journal_rows']; total_debit: number; total_credit: number }[]
}
const decisions = ['immediate_expense_small_value', 'immediate_expense_short_life', 'capitalized']
export function fixedAssetReviewInput(payload: Record<string, unknown>): FixedAssetReviewInput {
  return Object.fromEntries(Object.entries(payload).filter(([k]) => !['idempotency_key', 'review_version', 'expected_review'].includes(k))) as FixedAssetReviewInput
}
export function parseFixedAssetBookingReview(value: unknown, owner: string, input: FixedAssetReviewInput): FixedAssetBookingReview {
  const r = value as FixedAssetBookingReview | null
  const amount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
  if (!r || r.contract !== 'fixed-asset-review-v1' || r.version !== 1 || r.context?.user_id !== owner ||
      ordinaryReviewKey(r.input) !== ordinaryReviewKey(input) || r.normalized?.date !== input.date || r.normalized.description !== input.description.trim() ||
      r.normalized.file_url !== (input.file_url || null) || r.normalized.payment_account_role !== input.payment_account_role ||
      r.context.payment_role?.role !== input.payment_account_role || r.context.payment_role.account_number !== r.normalized.payment_account_number ||
      !/^[1-9]\d{3}$/.test(r.normalized.payment_account_number) || !decisions.includes(r.normalized.decision_type) ||
      !['active', 'expensed'].includes(r.normalized.status) || !r.context.profile || !r.context.tax_rule?.ruleVersion ||
      !Array.isArray(r.context.payment_accounts) || !Array.isArray(r.context.vat_periods) || !Array.isArray(r.context.depreciation_runs) ||
      !r.amounts || ![r.amounts.gross, r.amounts.taxable_base, r.amounts.supplier_vat, r.amounts.deductible_vat, r.amounts.non_deductible_vat, r.amounts.expensed, r.amounts.capitalized, r.amounts.reclassification, r.amounts.asset_value_change].every(amount) ||
      !Number.isFinite(r.amounts.result_change) || !amount(r.group?.threshold_basis) || !amount(r.group.half_price_base_amount) ||
      !(r.group.planned_basis === null || amount(r.group.planned_basis)) || !(r.group.name === null || typeof r.group.name === 'string') ||
      !Array.isArray(r.group.prior_asset_ids) || !Array.isArray(r.group.prior_assets) || r.group.prior_asset_ids.length !== r.group.prior_assets.length ||
      !r.group.prior_assets.every(a => a.user_id === owner && r.group.prior_asset_ids.includes(a.id) && typeof a.name === 'string' && amount(a.taxable_base_amount) && amount(a.expensed_amount) && amount(a.capitalized_amount)) ||
      !Array.isArray(r.journals) || r.journals.length !== (r.amounts.reclassification > 0 ? 2 : 1) ||
      !r.journals.every((journal, i) => journal.kind === (i === 0 ? 'acquisition' : 'reclassification') && journal.date === input.date &&
        amount(journal.total_debit) && journal.total_debit > 0 && journal.total_debit === journal.total_credit && Array.isArray(journal.rows) && journal.rows.length >= 2 &&
        journal.rows.every(row => row.user_id === owner && row.date === input.date && /^[1-9]\d{3}$/.test(row.account_number) && typeof row.description === 'string' && amount(row.debit) && amount(row.credit) && !(row.debit > 0 && row.credit > 0)))) {
    throw new Error('Serverns inventarieunderlag kunde inte verifieras. Ingen bokning skickades. Granska igen.')
  }
  return r
}
export interface ReviewedFixedAssetDraft {
  owner: string; scopeKey: string; input: FixedAssetReviewInput; server: FixedAssetBookingReview
  ticket: ProfileTicket; returnFocus?: HTMLElement | null
}
