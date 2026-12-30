// Shared synthetic accountingService exports for the older invoice harnesses.
// Requires their explicit synthetic `invoice`; no SDK, fetch or real service.
export const customerInvoiceReviewService = `
export async function previewCustomerInvoiceReview(input,owner){
 const creating=input.action==='create_customer_invoice_atomic',p=input.args.p_payload;
 const i=creating?{invoice_number:p.invoice_number,customer_name:p.customer_name,invoice_date:p.invoice_date,service_date:p.service_date,due_date:p.due_date,gross_amount:p.gross_amount,net_amount:100,vat_amount:25,vat_rate:p.vat_rate,vat_treatment:p.vat_treatment,attachment_url:p.attachment_url}:{id:input.args.p_invoice_id,user_id:owner,invoice_number:invoice.invoiceNumber,customer_name:invoice.customerName,invoice_date:invoice.invoiceDate,service_date:invoice.serviceDate,due_date:invoice.dueDate,gross_amount:invoice.grossAmount,net_amount:invoice.netAmount,vat_amount:invoice.vatAmount,vat_rate:invoice.vatRate,vat_treatment:invoice.vatTreatment,attachment_url:invoice.attachmentUrl};
 const receivable=input.action==='book_customer_invoice_year_end_receivable_atomic';
 return {contract:'customer-invoice-review-v1',version:1,action:input.action,input:input.args,context:{user_id:owner},invoice:i,date:creating?null:receivable?input.args.p_fiscal_year+'-12-31':input.args.p_payment_date??'2026-12-22',original_ver_nr:input.action==='undo_customer_invoice_payment_atomic'?41:null,journal_rows:creating?[]:[{account_number:receivable?'1510':'1930',debit:125,credit:0,description:'Syntetiskt'},{account_number:'3001',debit:0,credit:100,description:'Syntetiskt'},{account_number:'2611',debit:0,credit:25,description:'Syntetiskt'}],total_debit:creating?0:125,total_credit:creating?0:125};
}
export async function previewCustomerInvoiceReceivables(ids,year,owner){const items=await Promise.all(ids.map(id=>previewCustomerInvoiceReview({action:'book_customer_invoice_year_end_receivable_atomic',args:{p_invoice_id:id,p_fiscal_year:year}},owner)));return{contract:'customer-invoice-receivables-review-v1',version:1,user_id:owner,input:{p_invoice_ids:ids,p_fiscal_year:year},items,totals:{gross:125*ids.length,net:100*ids.length,vat:25*ids.length,debit:125*ids.length,credit:125*ids.length}}}
export async function getCustomerInvoiceReviewReceipt(){return null}
`
