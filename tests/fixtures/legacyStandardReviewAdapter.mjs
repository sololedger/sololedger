// Only the existing 1250/1000/250 expense scenario. All other data fails closed.
export const standardReviewExports=`
import {parseOrdinaryBookingReview}from'./src/lib/ordinaryBookingReview';
import {parsePeriodizedBookingReview}from'./src/lib/periodizedBookingReview';
import {requireProfileContext}from'./src/lib/profileContext';
function standardFixture(input,owner){
 if(requireProfileContext().userId!==owner||input.type!=='expense'||input.amount!==1250||input.vat_rate!==25)throw Error('Unsupported synthetic standard review scenario');
 const row=(account_number,debit,credit,date=input.date)=>({account_number,debit,credit,date,user_id:owner,description:input.description});
 return{contract:'ordinary-review-v1',version:1,input,context:{user_id:owner,category:{id:'expense',name:'Syntetisk programvara',debit_account:'5420',credit_account:'1930'}},normalized:{...input,description:input.description.trim()},amounts:{vat:250,net:1000,is_income:false,deduction:'full',deductible_vat:250,expense:1000,needs_vat_lock:true},journal_rows:[row('5420',1000,0),row('2641',250,0),row('1930',0,1250)],total_debit:1250,total_credit:1250,ne:null};
}
export async function previewOrdinaryBooking(input,owner){return parseOrdinaryBookingReview(standardFixture(input,owner),owner,input)}
export async function previewPeriodizedBooking(input,owner){const r=standardFixture(input,owner),date=input.date.slice(0,4)+'-12-31';return parsePeriodizedBookingReview({...r,contract:'periodized-review-v1',normalized:{...r.normalized,future_date:input.future_date,booking_date:date},amounts:{...r.amounts,periodized:1000},bookings:[{date,journal_rows:r.journal_rows.map(row=>({...row,date,account_number:row.account_number==='5420'?'1790':row.account_number})),total_debit:1250,total_credit:1250},{date:input.future_date,journal_rows:[{user_id:owner,date:input.future_date,description:input.description,account_number:'5420',debit:1000,credit:0},{user_id:owner,date:input.future_date,description:input.description,account_number:'1790',debit:0,credit:1000}],total_debit:1000,total_credit:1000}]},owner,input)}
`
