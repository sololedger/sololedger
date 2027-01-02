import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {build} from 'esbuild'
const dir='coverage/kan153-5H/contract-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const b=await build({stdin:{contents:`import React from'react';import{renderToStaticMarkup}from'react-dom/server';import Review from'./src/components/PeriodizedBookingReview';export*from'./src/lib/periodizedBookingReview';export*from'./src/lib/standardBookingAttempt';export const renderReview=draft=>renderToStaticMarkup(React.createElement(Review,{draft,busy:false,onBack(){},async onConfirm(){}}));`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs'})
const file=path.resolve(dir,'client.cjs');fs.writeFileSync(file,b.outputFiles[0].text);const api=createRequire(import.meta.url)(file)
// KAN-162: current independent fixture, not the historical wrong-date baseline.
const sample=JSON.parse(fs.readFileSync('docs/reviews/KAN-162/review-plan.json','utf8')),owner=sample.context.user_id,checks=[]
assert.deepEqual(api.parsePeriodizedBookingReview(sample,owner,sample.input),sample)
for(const change of [r=>r.version=2,r=>r.context.user_id=randomUUID(),r=>r.input.amount=10,r=>delete r.amounts.periodized,r=>r.bookings.pop(),r=>r.bookings[1].date='2026-12-31',r=>r.bookings[0].journal_rows[0].debit=1]){const r=structuredClone(sample);change(r);assert.throws(()=>api.parsePeriodizedBookingReview(r,owner,sample.input))}checks.push('Strict version, owner, input and both journal shapes')
const html=api.renderReview({owner,scopeKey:'synthetic',input:sample.input,server:sample,file:null});for(const text of ['Granska periodisering','15/09/2026','01/01/2027','1790','2641','5420','1930','Kontering 1','Kontering 2','påverkar inte resultatet','Momsavdrag','Tillbaka'])assert(html.includes(text),text);assert(!html.includes('31/12/2026'));checks.push('Payment date and future cost date, account names, totals and year consequences')
const wrongDate=structuredClone(sample);wrongDate.normalized.booking_date='2026-12-31';assert.throws(()=>api.parsePeriodizedBookingReview(wrongDate,owner,sample.input))
const historical=JSON.parse(fs.readFileSync('coverage/kan153-5H/review-ea5d9540-d563-4414-a785-53010712b9c7/readonly.json','utf8')).plans.find(x=>x.c.name==='rate-25-full').plan
const oldAttempt={version:1,userId:historical.context.user_id,kind:'periodized',payload:{...historical.input,idempotency_key:randomUUID(),review_version:1,expected_review:historical}},oldStorage={getItem:()=>JSON.stringify(oldAttempt)}
assert.deepEqual(api.readStandardBookingAttempt(oldStorage,historical.context.user_id),oldAttempt);checks.push('Historical wrong-date saved attempts remain readable only for exact receipt recovery')
const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},a={version:1,userId:owner,kind:'periodized',payload:{...sample.input,idempotency_key:randomUUID(),review_version:1,expected_review:sample}}
api.saveStandardBookingAttempt(storage,a);assert.deepEqual(api.readStandardBookingAttempt(storage,owner),a)
const key=api.bookingStorageKey(owner),saved=data.get(key),bad=structuredClone(a);bad.payload.expected_review.contract='ordinary-review-v1';data.set(key,JSON.stringify(bad));assert.throws(()=>api.readStandardBookingAttempt(storage,owner));assert.equal(data.get(key),JSON.stringify(bad));data.set(key,saved);checks.push('Saved reviewed periodization is immutable; unknown/cross-kind contracts retained and blocked')
const {idempotency_key,...request}=a.payload,rejected={success:false,confirmed_rejection:true,error_code:'22023',attempt_closed:true,review_contract:'periodized-review-v1',attempt_user:owner,attempt_key:idempotency_key,attempt_request:request}
for(const r of [{...rejected,review_contract:'ordinary-review-v1'},{...rejected,attempt_key:randomUUID()},{...rejected,attempt_user:randomUUID()},{...rejected,attempt_request:{}},{...rejected,attempt_closed:false}])await assert.rejects(api.submitStandardBookingAttempt(a,async(name,args)=>{assert.equal(name,'book_periodized_transaction_atomic');assert.deepEqual(args.p_payload,a.payload);return{data:r,error:null}}),e=>!e.confirmedRejection)
await assert.rejects(api.submitStandardBookingAttempt(a,async()=>({data:rejected,error:null})),e=>e.confirmedRejection)
const success={success:true,transaction_id:randomUUID(),reversal_transaction_id:randomUUID(),periodization_group_id:randomUUID(),ver_nr:1,reversal_ver_nr:2,idempotent_replay:false,review_contract:'periodized-review-v1'}
assert.deepEqual(await api.submitStandardBookingAttempt(a,async()=>({data:success,error:null})),success)
await assert.rejects(api.submitStandardBookingAttempt(a,async()=>({data:{...success,reversal_transaction_id:undefined},error:null})),e=>!e.confirmedRejection)
checks.push('Only exact bound rejection closes attempt; success requires both IDs and numbers')
const legacy={...a,payload:{...sample.input,idempotency_key:randomUUID()}},old={...success};delete old.review_contract;assert.deepEqual(await api.submitStandardBookingAttempt(legacy,async()=>({data:old,error:null})),old);checks.push('Legacy periodized v1 remains supported')
fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,noDatabaseWrites:true},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
