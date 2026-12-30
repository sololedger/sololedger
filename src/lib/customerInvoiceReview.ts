import type { InvoiceAction } from './invoiceBookingAttempt'
import { sameBookingJson } from './purchaseBookingAttempt'
import type { ProfileTicket } from './profileContext'

export const customerInvoiceReviewActions = ['create_customer_invoice_atomic', 'record_customer_invoice_payment_atomic', 'settle_customer_invoice_receivable_atomic', 'undo_customer_invoice_payment_atomic', 'book_customer_invoice_year_end_receivable_atomic'] as const
export type CustomerInvoiceReviewAction = typeof customerInvoiceReviewActions[number]
export type CustomerInvoiceReviewInput = { action: CustomerInvoiceReviewAction; args: Record<string, unknown> }
export interface CustomerInvoiceReview {
  contract: 'customer-invoice-review-v1'; version: 1; action: CustomerInvoiceReviewAction
  input: Record<string, unknown>; context: { user_id: string; [key: string]: unknown }
  invoice: { invoice_number: string; customer_name: string; invoice_date: string; service_date: string; due_date: string; gross_amount: number; net_amount: number | null; vat_amount: number | null; vat_rate: number | null; vat_treatment: string; attachment_url: string | null; [key: string]: unknown }
  date: string | null; original_ver_nr: number | null
  journal_rows: { account_number: string; debit: number; credit: number; description: string }[]
  total_debit: number; total_credit: number
}
export interface ReviewedCustomerInvoiceDraft {
  owner: string; scopeKey: string; input: CustomerInvoiceReviewInput; server: CustomerInvoiceReview
  file: File | null; returnFocus: HTMLElement | null; profileTicket: ProfileTicket
}
export function isCustomerInvoiceReviewedRequest(action: InvoiceAction, args: Record<string, unknown>) {
  const p = args.p_payload as Record<string, unknown> | undefined
  return 'p_expected_review' in args || 'p_review_version' in args || !!p && ('expected_review' in p || 'review_version' in p)
}
export function parseCustomerInvoiceReview(data: unknown, owner: string, input: CustomerInvoiceReviewInput): CustomerInvoiceReview {
  const r = data as CustomerInvoiceReview | null
  const invalid = () => { throw new Error('Fakturagranskningen kunde inte verifieras. Granska igen.') }
  if (!r || r.contract !== 'customer-invoice-review-v1' || r.version !== 1 || r.action !== input.action ||
    !customerInvoiceReviewActions.includes(input.action) || r.context?.user_id !== owner || !sameBookingJson(r.input, input.args) || !r.invoice || !Array.isArray(r.journal_rows)) return invalid()
  const i = r.invoice
  if (input.action !== 'create_customer_invoice_atomic' && (i.id !== input.args.p_invoice_id || i.user_id !== owner)) return invalid()
  if (i.attachment_url !== null && (typeof i.attachment_url !== 'string' || !i.attachment_url.startsWith(owner + '/'))) return invalid()
  if (![i.invoice_number,i.customer_name,i.invoice_date,i.service_date,i.due_date].every(v => typeof v === 'string' && v.length > 0) ||
    !Number.isFinite(i.gross_amount) || i.gross_amount <= 0 || !['taxable','exempt','unknown'].includes(i.vat_treatment) ||
    ![i.net_amount,i.vat_amount,i.vat_rate].every(v => v === null || Number.isFinite(v)) ||
    ![r.total_debit,r.total_credit].every(v => Number.isFinite(v) && v >= 0) || r.total_debit !== r.total_credit ||
    !r.journal_rows.every(row => /^\d{4}$/.test(row.account_number) && [row.debit,row.credit].every(v => Number.isFinite(v) && v >= 0) && typeof row.description === 'string')) return invalid()
  if (input.action === 'create_customer_invoice_atomic' ? r.journal_rows.length !== 0 || r.date !== null || r.total_debit !== 0 :
    r.journal_rows.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '') || r.total_debit <= 0) return invalid()
  if (input.action === 'undo_customer_invoice_payment_atomic' && (!Number.isSafeInteger(r.original_ver_nr) || Number(r.original_ver_nr) < 1)) return invalid()
  if (input.action === 'book_customer_invoice_year_end_receivable_atomic' && (!Number.isInteger(input.args.p_fiscal_year) || r.date !== String(input.args.p_fiscal_year) + '-12-31')) return invalid()
  return r
}
export interface CustomerInvoiceReceivablesReview {
  contract: 'customer-invoice-receivables-review-v1'; version: 1; user_id: string
  input: { p_invoice_ids: string[]; p_fiscal_year: number }
  items: CustomerInvoiceReview[]
  totals: { gross: number; net: number; vat: number; debit: number; credit: number }
}
export interface ReviewedReceivablesDraft {
  owner: string; scopeKey: string; server: CustomerInvoiceReceivablesReview
  returnFocus: HTMLElement | null; profileTicket: ProfileTicket; file: File | null
}
export function parseCustomerInvoiceReceivablesReview(data: unknown, owner: string, ids: string[], year: number): CustomerInvoiceReceivablesReview {
  const r = data as CustomerInvoiceReceivablesReview | null
  if (!r || r.contract !== 'customer-invoice-receivables-review-v1' || r.version !== 1 || r.user_id !== owner ||
    !sameBookingJson(r.input, {p_invoice_ids:ids,p_fiscal_year:year}) || !Array.isArray(r.items) || r.items.length !== ids.length ||
    new Set(ids).size !== ids.length || ids.length === 0 || !r.totals || !['gross','net','vat','debit','credit'].every(k=>Number.isFinite(r.totals[k as keyof typeof r.totals]) && r.totals[k as keyof typeof r.totals]>=0) || r.totals.debit !== r.totals.credit) throw new Error('Fakturalistan kunde inte verifieras. Granska igen.')
  r.items.forEach((item,index)=>parseCustomerInvoiceReview(item,owner,{action:'book_customer_invoice_year_end_receivable_atomic',args:{p_invoice_id:ids[index],p_fiscal_year:year}}))
  return r
}
export function reviewedCustomerInvoiceArgs(input: CustomerInvoiceReviewInput, server: CustomerInvoiceReview, key: string) {
  return input.action === 'create_customer_invoice_atomic'
    ? { p_payload: { ...(input.args.p_payload as Record<string, unknown>), idempotency_key: key, review_version: 1, expected_review: server } }
    : { ...input.args, p_idempotency_key: key, p_review_version: 1, p_expected_review: server }
}
