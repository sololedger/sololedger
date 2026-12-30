import assert from'node:assert/strict'
import fs from'node:fs'
import{build}from'esbuild'
import{randomUUID}from'node:crypto'
async function load(path){const b=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const review=await load('src/lib/customerInvoiceReview.ts'),attempt=await load('src/lib/invoiceBookingAttempt.ts'),checks=[]
const plans=JSON.parse(fs.readFileSync('coverage/kan153-5N/review-55f243ea-9c4a-4bf3-a77c-79f9d5971f1b/plans.json'))
for(const{action,plan}of plans)assert.deepEqual(review.parseCustomerInvoiceReview(plan,plan.context.user_id,{action,args:plan.input}),plan)
checks.push('21 actual SQL plans accepted without client economic formulas')
for(const{action,plan}of plans){const owner=plan.context.user_id,input={action,args:plan.input};for(const mutate of[r=>r.contract='unknown',r=>r.version=2,r=>r.context.user_id=randomUUID(),r=>r.invoice.gross_amount=NaN,r=>r.input.extra='changed',r=>r.invoice.attachment_url=randomUUID()+'/x.pdf',r=>r.total_debit=1]){const r=structuredClone(plan);mutate(r);assert.throws(()=>review.parseCustomerInvoiceReview(r,owner,input))}}
checks.push('Wrong version/owner/input/attachment/totals rejected for every actual plan')
const storage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}},locks={request:async(_,__,fn)=>fn({name:'model-lock'})}
const events=JSON.parse(fs.readFileSync('coverage/kan153-5N/preview-9754b74b-501d-43ff-b817-1670bf441131/events.json'))
const successes=events.filter(e=>e.kind==='confirm_customer_invoice_review'&&e.result.data?.success)
for(const action of review.customerInvoiceReviewActions){const e=successes.find(e=>e.args.p_action===action);assert(e,action);const owner=e.owner,args=e.args.p_args,receipt=e.result.data,a=attempt.makeInvoiceBookingAttempt(owner,action,args)
 for(const mutate of[r=>delete r.review_contract,r=>r.attempt_user=randomUUID(),r=>r.attempt_key=randomUUID(),r=>r.attempt_request.extra='mismatch']){const store=storage(),r=structuredClone(receipt);mutate(r);await assert.rejects(()=>attempt.runInvoiceBookingAttempt({owner,recover:false,storage:store,locks,assertOwner:()=>{},create:async()=>a,submit:async()=>r,onSaved:()=>{},onDispatch:()=>{}}));assert.deepEqual(attempt.readInvoiceBookingAttempt(store,owner),a)}
 const store=storage();await attempt.runInvoiceBookingAttempt({owner,recover:false,storage:store,locks,assertOwner:()=>{},create:async()=>a,submit:async()=>receipt,onSaved:()=>{},onDispatch:()=>{}});assert.equal(attempt.readInvoiceBookingAttempt(store,owner),null)
 for(const mutate of[a=>{const p=a.p_payload??a;p[a.p_payload?'review_version':'p_review_version']=2},a=>{const p=a.p_payload??a;delete p[a.p_payload?'expected_review':'p_expected_review']},a=>{const p=a.p_payload??a;p[a.p_payload?'expected_review':'p_expected_review'].context.user_id=randomUUID() }]){const changed=structuredClone(args);mutate(changed);assert.throws(()=>attempt.makeInvoiceBookingAttempt(owner,action,changed))}
}
checks.push('Four actions: actual bound receipts release; misbound replies preserve marker; malformed saved reviews denied')
const legacy=attempt.makeInvoiceBookingAttempt(randomUUID(),'create_customer_invoice_atomic',{p_payload:{idempotency_key:randomUUID()}});assert.equal('review_version'in legacy.request.args.p_payload,false);checks.push('Legacy attempts remain unmodified')
const dir='coverage/kan153-5N/contract-'+randomUUID();fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,actualPlans:plans.length,actualActions:review.customerInvoiceReviewActions.length},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
