// Existing synthetic SQL review samples, rebound only to this browser cohort.
// No financial formula is copied; unrepresented amounts/actions fail closed.
import samples from './supplierYearEndReview.json' with {type:'json'}
export const actionSupplierReview=`
import {parseSupplierYearEndReview} from './src/lib/supplierYearEndReview';
const supplierSamples=${JSON.stringify(samples)};
export async function previewSupplierYearEndReview(owner,input){
 const sample=supplierSamples.find(s=>s.p.action===input.action);
 if(!sample||!['book','pay','cancel'].includes(input.action))throw Error('Unplanned synthetic supplier review');
 const plan=JSON.parse(JSON.stringify(sample.plan).replaceAll(sample.u,owner));
 if(input.action==='book'){
  for(const key of ['gross_amount','vat_rate','invoice_vat','deduction','expense_account','fiscal_year'])if(input[key]!==sample.p[key])throw Error('Unplanned supplier financial input: '+key);
  Object.assign(plan.invoice,input,{deductible_vat:250});
 }else{
  if(input.invoice_id!=='00000000-0153-4000-8000-000000000010')throw Error('Unplanned supplier invoice');
  Object.assign(plan.invoice,{id:input.invoice_id,user_id:owner,supplier_identity:'5560000000',invoice_number:'SYN-1',invoice_date:'2026-12-01',received_date:'2026-12-01',attachment_path:owner+'/synthetic.pdf'});
  if(input.action==='pay'){if(input.paid_amount!==1250)throw Error('Unplanned supplier amount');plan.date=input.payment_date}
  else plan.original_ver_nr=4;
 }
 plan.context.user_id=owner;plan.input=structuredClone(input);
 const verified=parseSupplierYearEndReview(plan,owner,input);
 window.fx.reviewedSupplier=structuredClone(verified);
 return verified;
}
`
