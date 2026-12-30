// Pure client contract/presentation checks; reuses 5E server evidence, no DB writes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
const dir='coverage/kan153-5F/model-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const result=await build({stdin:{contents:`import React from 'react';import{renderToStaticMarkup}from'react-dom/server';import Review from'./src/components/OrdinaryBookingReview';export*from'./src/lib/ordinaryBookingReview';export*from'./src/lib/standardBookingAttempt';export const renderReview=draft=>renderToStaticMarkup(React.createElement(Review,{draft,busy:false,onBack(){},async onConfirm(){}}));`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs'})
const bundle=path.resolve(dir,'client-contract.cjs');fs.writeFileSync(bundle,result.outputFiles[0].text,{flag:'wx'});const api=createRequire(import.meta.url)(bundle)
const sample=JSON.parse(fs.readFileSync('coverage/kan153-5E/review-47c52b41-70aa-4e1b-a84c-d7e48e03a65e/readonly-previews.json','utf8')).find(x=>x.case==='purchase-25').value
const owner=sample.context.user_id,checks=[];const pass=name=>{checks.push(name);console.log('PASS '+name)}
assert.deepEqual(api.parseOrdinaryBookingReview(sample,owner,sample.input),sample)
for(const mutate of [r=>r.version=2,r=>r.context.user_id=randomUUID(),r=>r.input.amount=10,r=>delete r.amounts.net,r=>r.journal_rows[0].credit=1,r=>r.normalized.description=null]){const r=structuredClone(sample);mutate(r);assert.throws(()=>api.parseOrdinaryBookingReview(r,owner,sample.input))}
pass('Strict server review version/owner/input/amount/row shape; no financial recomputation')
const draft={owner,scopeKey:'synthetic',input:sample.input,server:sample,file:null}
const html=api.renderReview(draft);for(const label of ['Momsavdrag','Netto','Programvaror','5420','Bekräfta och bokför','Tillbaka'])assert(html.includes(label),label)
const unusual=structuredClone(draft);unusual.server.context.category.debit_account='2013';assert(api.renderReview(unusual).includes('Momsavdrag'),'Never hide an actual server-calculated deduction based on an account-label heuristic')
const income=structuredClone(draft);income.server.amounts.is_income=true;assert(!api.renderReview(income).includes('Momsavdrag'));assert(api.renderReview(income).includes('Utgående moms'))
const zero=structuredClone(draft);zero.server.amounts.vat=0;assert(!api.renderReview(zero).includes('Netto'));assert(!api.renderReview(zero).includes('Momsavdrag'));assert(api.renderReview(zero).includes('Ingen moms ingår'))
pass('Expense/income/VAT-free presentation uses authoritative amounts; deduction never suppressed when economically present')
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
const attempt={version:1,userId:owner,kind:'ordinary',payload:{...sample.input,idempotency_key:randomUUID(),review_version:1,expected_review:sample}}
api.saveStandardBookingAttempt(storage,attempt);assert.deepEqual(api.readStandardBookingAttempt(storage,owner),attempt)
const key=api.bookingStorageKey(owner),saved=map.get(key),bad=structuredClone(attempt);bad.payload.review_version=2;map.set(key,JSON.stringify(bad));assert.throws(()=>api.readStandardBookingAttempt(storage,owner));assert.equal(map.get(key),JSON.stringify(bad));map.set(key,saved)
pass('Reviewed v1 payload saved/read verbatim; unknown/corrupt review cannot become a legacy attempt or be discarded')
const {idempotency_key,...request}=attempt.payload
const rejected={success:false,confirmed_rejection:true,error_code:'22023',message:'Underlaget har ändrats.',attempt_closed:true,review_contract:'ordinary-review-v1',attempt_user:owner,attempt_key:idempotency_key,attempt_request:request}
for(const response of [{...rejected,review_contract:undefined},{...rejected,attempt_user:randomUUID()},{...rejected,attempt_key:randomUUID()},{...rejected,attempt_request:{}},{...rejected,attempt_closed:false}]){
let calls=0;await assert.rejects(api.submitStandardBookingAttempt(attempt,async(name,args)=>{calls++;assert.equal(name,'book_transaction_atomic');assert.deepEqual(args.p_payload,attempt.payload);return{data:response,error:null}}),e=>e instanceof api.StandardBookingSubmissionError&&!e.confirmedRejection);assert.equal(calls,1);assert.equal(map.get(key),saved)}
await assert.rejects(api.submitStandardBookingAttempt(attempt,async()=>({data:rejected,error:null})),e=>e instanceof api.StandardBookingSubmissionError&&e.confirmedRejection)
const success={success:true,transaction_id:randomUUID(),ver_nr:1,idempotent_replay:false,review_contract:'ordinary-review-v1'}
assert.deepEqual(await api.submitStandardBookingAttempt(attempt,async()=>({data:success,error:null})),success)
await assert.rejects(api.submitStandardBookingAttempt(attempt,async()=>({data:{...success,review_contract:undefined},error:null})),e=>!e.confirmedRejection)
pass('Only exact reviewed rejection releases an attempt; missing/new/foreign receipt stays uncertain with one dispatch and no downgrade')
const legacy={...attempt,payload:Object.fromEntries(Object.entries(attempt.payload).filter(([k])=>!['review_version','expected_review'].includes(k)))}
const oldSuccess={...success};delete oldSuccess.review_contract
assert.deepEqual(await api.submitStandardBookingAttempt(legacy,async()=>({data:oldSuccess,error:null})),oldSuccess)
await assert.rejects(api.submitStandardBookingAttempt(legacy,async()=>({data:{success:false,confirmed_rejection:true,error_code:'23514'},error:null})),e=>e.confirmedRejection)
pass('Legacy success/rejection and original payload contract remain supported')
fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,source:'approved 5E server evidence + actual 5F client modules',noDatabaseWrites:true},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,evidence:dir+'/result.json'}))
