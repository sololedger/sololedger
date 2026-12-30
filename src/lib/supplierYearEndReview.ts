import { sameBookingJson } from './purchaseBookingAttempt'
import type { ProfileTicket } from './profileContext'

export type SupplierReviewAction = 'book' | 'pay' | 'undo_payment' | 'cancel'
export interface SupplierYearEndReview {
  contract: 'supplier-year-end-review-v1'; version: 1; action: SupplierReviewAction
  input: Record<string, unknown>; context: { user_id: string; [key: string]: unknown }
  invoice: { supplier_name: string; supplier_identity: string; invoice_number: string; invoice_date: string; received_date: string; fiscal_year: number; gross_amount: number; vat_rate: number; invoice_vat: number; deductible_vat: number; deduction: 'full' | 'none'; attachment_path: string; [key: string]: unknown }
  date: string; original_ver_nr: number | null
  journal_rows: { account_number: string; account_name: string; debit: number; credit: number; description: string }[]
  total_debit: number; total_credit: number
}
export interface ReviewedSupplierDraft {
  owner: string; scopeKey: string; input: Record<string, unknown>; server: SupplierYearEndReview
  file: File | null; returnFocus: HTMLElement | null; profileTicket: ProfileTicket
}
export function parseSupplierYearEndReview(data: unknown, owner: string, input: Record<string, unknown>): SupplierYearEndReview {
  const r = data as SupplierYearEndReview | null
  const invalid = () => { throw new Error('Skuldgranskningen kunde inte verifieras. Granska igen.') }
  if (!r || r.contract !== 'supplier-year-end-review-v1' || r.version !== 1 || !['book','pay','undo_payment','cancel'].includes(r.action) || r.action !== input.action || r.context?.user_id !== owner || !sameBookingJson(r.input,input) || !r.invoice || !Array.isArray(r.journal_rows)) return invalid()
  const i = r.invoice
  if (![i.supplier_name,i.supplier_identity,i.invoice_number,i.invoice_date,i.received_date].every(x=>typeof x==='string' && x.length>0) || !Number.isInteger(i.fiscal_year) ||
    typeof i.attachment_path !== 'string' || !i.attachment_path.startsWith(owner+'/') || i.attachment_path.includes('..') ||
    ![i.gross_amount,i.vat_rate,i.invoice_vat,i.deductible_vat,r.total_debit,r.total_credit].every(x=>Number.isFinite(x)&&x>=0) || i.gross_amount<=0 || ![0,6,12,25].includes(i.vat_rate) || !['full','none'].includes(i.deduction) || i.deductible_vat>i.invoice_vat ||
    !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || r.total_debit!==r.total_credit || r.total_debit<=0 || r.journal_rows.length<2 || !r.journal_rows.every(x=>/^\d{4}$/.test(x.account_number)&&typeof x.account_name==='string'&&x.account_name.length>0&&typeof x.description==='string'&&[x.debit,x.credit].every(n=>Number.isFinite(n)&&n>=0))) return invalid()
  if (r.action!=='book'&&(i.id!==input.invoice_id||i.user_id!==owner)) return invalid()
  if (['undo_payment','cancel'].includes(r.action)&&(!Number.isSafeInteger(r.original_ver_nr)||Number(r.original_ver_nr)<1)) return invalid()
  if (r.action==='book'&&r.date!==`${i.fiscal_year}-12-31`) return invalid()
  if (Math.round(r.journal_rows.reduce((sum,row)=>sum+row.debit,0)*100)!==Math.round(r.total_debit*100) || Math.round(r.journal_rows.reduce((sum,row)=>sum+row.credit,0)*100)!==Math.round(r.total_credit*100)) return invalid()
  return r
}
