import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {randomUUID} from 'node:crypto'
async function load(path){const b=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const review=await load('src/lib/fixedAssetBookingReview.ts'),attempt=await load('src/lib/purchaseBookingAttempt.ts')
const root='coverage/kan153-5L/review-69084b02-9d6e-4f01-99b9-b80956b64933/',plans=JSON.parse(fs.readFileSync(root+'plans.json')),result=JSON.parse(fs.readFileSync(root+'result.json')),checks=[]
for(const {plan} of plans)assert.deepEqual(review.parseFixedAssetBookingReview(plan,plan.context.user_id,plan.input),plan)
checks.push('All actual SQL plans accepted without client economic formulas')
const success=result.checks.find(c=>c.name.startsWith('Exact receipt')).value.ok,p=success.attempt_request,owner=success.attempt_user,plan=p.expected_review
for(const change of [r=>r.contract='ordinary-review-v1',r=>r.version=2,r=>r.context.user_id=randomUUID(),r=>r.input.gross_amount=0,r=>r.normalized.payment_account_number='2018',r=>r.journals[0].rows[0].user_id=randomUUID(),r=>r.amounts.capitalized=NaN,r=>r.group.prior_assets[0].user_id=randomUUID()]){const r=structuredClone(plan);change(r);assert.throws(()=>review.parseFixedAssetBookingReview(r,owner,review.fixedAssetReviewInput(p)))}
checks.push('Invalid contract/owner/input/account/journal/group/amounts rejected')
const a=attempt.makePurchaseBookingAttempt(owner,'asset',p)
for(const change of [p=>p.review_version=2,p=>delete p.expected_review,p=>p.gross_amount=0]){const changed=structuredClone(p);change(changed);assert.throws(()=>attempt.makePurchaseBookingAttempt(owner,'asset',changed))}
checks.push('Saved attempts require complete known review; no legacy downgrade')
const makeStorage=()=>{const data=new Map();return{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
const locks={request:async(_,__,fn)=>fn({name:'synthetic-model-lock'})}
for(const change of [r=>delete r.review_contract,r=>r.attempt_user=randomUUID(),r=>r.attempt_key=randomUUID(),r=>r.attempt_request.expected_review.group.threshold_basis=0,r=>r.attempt_kind='foreign']){
 const storage=makeStorage(),response=structuredClone(success);change(response)
 await assert.rejects(()=>attempt.runPurchaseBookingAttempt({owner,kind:'asset',recover:false,storage,sessionStorage:makeStorage(),locks,assertOwner:()=>{},create:async()=>a,submit:async()=>response,onSaved:()=>{},onDispatch:()=>{}}));assert.deepEqual(attempt.readPurchaseBookingAttempt(storage,owner),a)
}
checks.push('Five misbound success replies keep exact durable attempt')
const storage=makeStorage(),r=await attempt.runPurchaseBookingAttempt({owner,kind:'asset',recover:false,storage,sessionStorage:makeStorage(),locks,assertOwner:()=>{},create:async()=>a,submit:async()=>success,onSaved:()=>{},onDispatch:()=>{}});assert.equal(r.receipt.transactionId,success.transaction_id);assert.equal(attempt.readPurchaseBookingAttempt(storage,owner),null)
checks.push('Exactly bound actual success releases marker')
const legacy=attempt.makePurchaseBookingAttempt(owner,'asset',{...review.fixedAssetReviewInput(p),idempotency_key:randomUUID()});assert.equal('review_version'in legacy.payload,false)
checks.push('Legacy payload unchanged')
const baseline=JSON.parse(fs.readFileSync('coverage/kan153-5L/reference-39cbf10d-3ea3-4236-a0b0-af9cecb7603c/baseline.json'))
for(const c of baseline.cases.filter(c=>c.output.r.success)){
 const {s,reports}=c.output,expense=s.annual['5410']??0,capital=s.cumulative['1220']??0,inputVat=s.annual['2641']??0
 assert.equal(reports.ne.R6,expense);assert.equal(reports.ne.B4,capital);assert.equal(reports.dashboard.kostnader,expense);assert.equal(reports.vat.status,'ready');assert.equal(reports.vat.report.fields['48'],inputVat)
}
checks.push('Actual VAT field 48, NE R6/B4 and dashboard expense agree with journal balances')
const dir='coverage/kan153-5L/contract-'+randomUUID();fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,sqlPlans:plans.length},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
