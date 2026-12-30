import assert from'node:assert/strict'
import fs from'node:fs'
import{build}from'esbuild'
import{randomUUID}from'node:crypto'
async function load(path){const b=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const review=await load('src/lib/customerInvoiceReview.ts'),batch=await load('src/lib/receivableBatchAttempt.ts'),attempt=await load('src/lib/invoiceBookingAttempt.ts'),checks=[]
const actual=JSON.parse(fs.readFileSync('coverage/kan153-5P/review-3f2ba949-3d82-4729-9481-bbfef20df7ae/plans.json')),old=JSON.parse(fs.readFileSync('coverage/kan153-5N/review-55f243ea-9c4a-4bf3-a77c-79f9d5971f1b/plans.json'))
for(const{plan}of[...old,...actual.filter(p=>p.plan)])assert.deepEqual(review.parseCustomerInvoiceReview(plan,plan.context.user_id,{action:plan.action,args:plan.input}),plan)
checks.push('21 accepted previous SQL plans and four new receivable plans still accepted')
const b=actual.find(x=>x.batch).batch,owner=b.user_id;assert.deepEqual(review.parseCustomerInvoiceReceivablesReview(b,owner,b.input.p_invoice_ids,b.input.p_fiscal_year),b)
for(const change of[r=>r.user_id=randomUUID(),r=>r.items.reverse(),r=>r.items.pop(),r=>delete r.totals.gross,r=>r.totals.debit+=1,r=>r.version=2]){const r=structuredClone(b);change(r);assert.throws(()=>review.parseCustomerInvoiceReceivablesReview(r,owner,b.input.p_invoice_ids,b.input.p_fiscal_year))}
checks.push('Exact list/order/owner/version/totals required')
const store=()=>{const data=new Map();return{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
const progress=batch.makeReceivableBatch({owner,server:b}),storage=store();batch.saveReceivableBatch(storage,progress);assert.deepEqual(batch.readReceivableBatch(storage,owner),progress);assert.equal(batch.readReceivableBatch(storage,randomUUID()),null)
const pending={...progress,items:progress.items.map((i,n)=>n===1?{...i,status:'uncertain'}:i)};batch.saveReceivableBatch(storage,pending);assert(batch.receivableBatchUncertain(batch.readReceivableBatch(storage,owner)));assert.equal(batch.readReceivableBatch(storage,owner).items[2].status,'unprocessed')
checks.push('Durable owner-bound exact list; uncertainty and unprocessed remainder survive reload')
for(const{plan,result}of actual.filter(x=>x.result)){
 const progress={version:1,userId:plan.context.user_id,id:randomUUID(),items:[{key:result.attempt_key,plan,status:'pending'}]}
 const parsed=batch.applyReceivableReceipt(progress,result.attempt_key,result);assert.equal(parsed.items[0].status,'confirmed');assert.equal(parsed.items[0].verNr,result.ver_nr);assert.equal(progress.items[0].status,'pending')
 for(const mutate of[r=>delete r.review_contract,r=>r.attempt_user=randomUUID(),r=>r.attempt_request.p_fiscal_year=2025,r=>r.attempt_key=randomUUID()]){const r=structuredClone(result);mutate(r);assert.throws(()=>batch.applyReceivableReceipt(progress,result.attempt_key,r));assert.equal(progress.items[0].status,'pending')}
}
checks.push('Actual exactly bound receipts classify success; malformed replies preserve pending state')
const unavailable={...storage,setItem(){throw Error('Storage unavailable')}};assert.throws(()=>batch.saveReceivableBatch(unavailable,pending));assert.throws(()=>batch.assertSameReceivableBatch(progress,pending))
for(const mutate of[b=>b.userId=randomUUID(),b=>b.items[1].key=b.items[0].key,b=>b.items[1].plan=b.items[0].plan,b=>b.items[0].status='unknown']){const bad=structuredClone(progress);mutate(bad);assert.throws(()=>batch.validateReceivableBatch(bad,owner))}
checks.push('Storage errors, changed list, duplicate keys/invoices and unknown states fail closed')
const legacy={version:1,userId:owner,key:randomUUID(),request:{action:'book_customer_invoice_year_end_receivable_atomic',args:{p_invoice_id:b.input.p_invoice_ids[0],p_fiscal_year:2026}}};legacy.request.args.p_idempotency_key=legacy.key;const ls=store();ls.setItem(attempt.invoiceAttemptStorageKey(owner),JSON.stringify(legacy));assert.deepEqual(attempt.readInvoiceBookingAttempt(ls,owner),legacy);assert.equal('p_expected_review'in legacy.request.args,false);checks.push('Existing serialized legacy attempts remain readable without injected review')
const dir='coverage/kan153-5P/contract-'+randomUUID();fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
