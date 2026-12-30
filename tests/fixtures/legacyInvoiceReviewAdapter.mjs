// Explicit transport fixture for existing invoice amounts; no live SDK or calculations.
// Requires fixtureInvoice(id). Supports only the original payment/undo scenarios.
export const invoiceReviewExports=`
import {parseCustomerInvoiceReview} from './src/lib/customerInvoiceReview';
import {requireProfileContext} from './src/lib/profileContext';
export async function previewCustomerInvoiceReview(input,owner){
 if(requireProfileContext().userId!==owner)throw Error('Synthetic invoice owner changed');
 const v=fixtureInvoice(input.args.p_invoice_id);if(!v)throw Error('Synthetic invoice missing');
 if(v.vatTreatment==='unknown')throw Error('Momsstatus är osäker.');
 const action=input.action,undo=action==='undo_customer_invoice_payment_atomic',settle=action==='settle_customer_invoice_receivable_atomic';
 if(![ 'record_customer_invoice_payment_atomic','settle_customer_invoice_receivable_atomic','undo_customer_invoice_payment_atomic'].includes(action))throw Error('Unexpected review action in legacy fixture: '+action);
 const invoice={id:v.id,user_id:owner,invoice_number:v.invoiceNumber,customer_name:v.customerName,invoice_date:v.invoiceDate,service_date:v.serviceDate,due_date:v.dueDate,gross_amount:v.grossAmount,net_amount:v.netAmount,vat_amount:v.vatAmount,vat_rate:v.vatRate,vat_treatment:v.vatTreatment,attachment_url:v.attachmentUrl};
 let rows=[{account_number:'1930',debit:v.grossAmount,credit:0,description:'Syntetisk betalning'},...(settle?[{account_number:'1510',debit:0,credit:v.grossAmount,description:'Syntetisk reglering'}]:[{account_number:'3001',debit:0,credit:v.netAmount,description:'Syntetisk försäljning'},...(v.vatAmount?[{account_number:'2611',debit:0,credit:v.vatAmount,description:'Syntetisk moms'}]:[])])];
 if(undo)rows=rows.map(r=>({...r,debit:r.credit,credit:r.debit}));
 return parseCustomerInvoiceReview({contract:'customer-invoice-review-v1',version:1,action,input:input.args,context:{user_id:owner},invoice,date:undo?v.paidAt:input.args.p_payment_date,original_ver_nr:undo?(v.bookings.at(-1)?.verNr??41):null,journal_rows:rows,total_debit:v.grossAmount,total_credit:v.grossAmount},owner,input);
}
export async function previewCustomerInvoiceReceivables(){throw Error('Batch review outside original legacy payment fixture')}
export async function getCustomerInvoiceReviewReceipt(){throw Error('Receipt lookup outside original legacy payment fixture')}
`
