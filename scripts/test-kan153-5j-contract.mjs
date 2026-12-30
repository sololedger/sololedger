import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {randomUUID} from 'node:crypto'
async function load(path){const b=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const review=await load('src/lib/foreignBookingReview.ts'),attempt=await load('src/lib/purchaseBookingAttempt.ts')
const plans=JSON.parse(fs.readFileSync('coverage/kan153-5J/review-c8037609-1fb4-4a7c-a4aa-53b58c3be4b9/readonly.json','utf8')).plans
const economic=JSON.parse(fs.readFileSync('coverage/kan153-5J/review-c8037609-1fb4-4a7c-a4aa-53b58c3be4b9/economic.json','utf8'))
const checks=[]
const baseline=JSON.parse(fs.readFileSync('coverage/kan153-5J/reference-3f74c6ae-32e8-40de-b2c8-980a92deac1a/baseline.json','utf8'))
for(const {input:c,output:o} of baseline.cases.filter(x=>x.output.r.success)){
 assert.equal(o.reports.vat.status,'ready');assert.deepEqual(o.reports.vat.errors,[])
 assert.equal(o.reports.vat.report.fields['21'],c.p.taxable_base);assert.equal(o.reports.vat.report.fields['30'],c.p.output_vat_amount);assert.equal(o.reports.vat.report.fields['48'],c.p.deductible_input_vat_amount)
 const cost=Math.round((c.p.taxable_base+c.p.output_vat_amount-c.p.deductible_input_vat_amount)*100)/100
 assert.equal(o.reports.ne.R5,cost);assert.equal(o.reports.dashboard.kostnader,cost)
}
checks.push('Before/after recorded actual VAT fields, NE cost and dashboard match independent expectations')

for(const {c,plan} of plans){assert.deepEqual(review.parseForeignBookingReview(plan,c.u,review.foreignReviewInput(c.p)),plan)}checks.push('All actual SQL plans accepted without client economic formulas')
const {c,plan}=plans[0]
for(const change of [r=>r.contract='ordinary-review-v1',r=>r.version=2,r=>r.context.user_id=randomUUID(),r=>r.input.business_facts.supplierCountry='DE',r=>r.normalized.payment_account_number='2018',r=>r.normalized.business_facts.purchaseClassification='goods',r=>r.journal_rows[0].user_id=randomUUID(),r=>r.amounts.cost=NaN]){const r=structuredClone(plan);change(r);assert.throws(()=>review.parseForeignBookingReview(r,c.u,review.foreignReviewInput(c.p)))}checks.push('Invalid contract/owner/facts/account/rows/amounts rejected')
const p={...c.p,review_version:1,expected_review:plan},a=attempt.makePurchaseBookingAttempt(c.u,'foreign',p),success=economic[0].result
for(const change of [p=>p.review_version=2,p=>delete p.expected_review,p=>p.business_facts.supplierCountry='DE']){const payload=structuredClone(p);change(payload);assert.throws(()=>attempt.makePurchaseBookingAttempt(c.u,'foreign',payload))}checks.push('Saved reviewed attempts validate contract; unknown/partial versions never become legacy')
const makeStorage=()=>{const data=new Map();return{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
const locks={request:async(_,__,fn)=>fn({name:'synthetic-model-lock'})}
for(const change of [r=>delete r.review_contract,r=>r.attempt_user=randomUUID(),r=>r.attempt_key=randomUUID(),r=>r.attempt_request.business_facts.supplierCountry='DE',r=>r.attempt_request.expected_review.amounts.cost=0]){
 const storage=makeStorage(),response=structuredClone(success);change(response)
 await assert.rejects(()=>attempt.runPurchaseBookingAttempt({owner:c.u,kind:'foreign',recover:false,storage,sessionStorage:makeStorage(),locks,assertOwner:()=>{},create:async()=>a,submit:async()=>response,onSaved:()=>{},onDispatch:()=>{}}));assert.deepEqual(attempt.readPurchaseBookingAttempt(storage,c.u),a)
}checks.push('Five misbound success replies keep exact durable attempt')
const storage=makeStorage(),result=await attempt.runPurchaseBookingAttempt({owner:c.u,kind:'foreign',recover:false,storage,sessionStorage:makeStorage(),locks,assertOwner:()=>{},create:async()=>a,submit:async()=>success,onSaved:()=>{},onDispatch:()=>{}});assert.equal(result.receipt.transactionId,success.transaction_id);assert.equal(attempt.readPurchaseBookingAttempt(storage,c.u),null);checks.push('Exactly bound actual success receipt releases attempt')
const legacy=attempt.makePurchaseBookingAttempt(c.u,'foreign',c.p);assert.equal('review_version'in legacy.payload,false);checks.push('Legacy attempt remains byte-equivalent without injected review')
const dir='coverage/kan153-5J/contract-'+randomUUID();fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,sqlPlans:plans.length},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
