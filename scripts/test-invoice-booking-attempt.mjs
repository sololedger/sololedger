import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
const bundle = await build({ entryPoints:['src/lib/invoiceBookingAttempt.ts'],bundle:true,write:false,platform:'node',format:'esm' })
const lib = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const owner='00000000-0153-4000-8000-000000000001', other='00000000-0153-4000-8000-000000000002', invoice='00000000-0153-4000-8000-000000000003'
const memory=()=>{const map=new Map();return{map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
function locks(){let held=false;return{request:async(_key,_opts,fn)=>{if(held)return fn(null);held=true;try{return await fn({})}finally{held=false}}}}
const checks=[]
for(const name of lib.invoiceActions){
 const key=crypto.randomUUID(), args=name.includes('create_')||name.includes('update_')
  ?{...(name.includes('update_')?{p_invoice_id:invoice}:{}),p_payload:{idempotency_key:key,attachment_url:owner+'/synthetic.pdf',gross_amount:125}}
  :{p_invoice_id:invoice,p_idempotency_key:key,...(name.includes('year_end')?{p_fiscal_year:2026}:name.includes('undo_')?{}:{p_payment_date:'2026-03-10'})}
 if(name==='book_customer_invoice_year_end_receivable_atomic'){
  const raw={...args},legacy=lib.makeInvoiceBookingAttempt(owner,name,raw),legacyStorage=memory(),shared=locks();let sent=0
  const base={owner,recover:false,storage:legacyStorage,locks:shared,assertOwner(){},create:async()=>legacy,submit:async()=>{sent++},onSaved(){},onDispatch(){}}
  await assert.rejects(lib.runInvoiceBookingAttempt(base),/Granska kundfordran/);assert.equal(sent,0);assert.equal(lib.readInvoiceBookingAttempt(legacyStorage,owner),null)
  legacyStorage.setItem(lib.invoiceAttemptStorageKey(owner),JSON.stringify(legacy))
  await lib.runInvoiceBookingAttempt({...base,recover:true,submit:async a=>({success:false,outcome:'rejected',attempt_closed:true,attempt_user:owner,attempt_key:key,attempt_request:{action:name,...a.request.args}})}).catch(e=>{assert(e instanceof lib.InvoiceAttemptRejectedError)})
  assert.equal(lib.readInvoiceBookingAttempt(legacyStorage,owner),null);checks.push('receivable:new-unreviewed-denied-before-storage/legacy-saved-recovery-preserved')
  args.p_review_version=1;args.p_expected_review={contract:'customer-invoice-review-v1',version:1,action:name,input:raw,context:{user_id:owner},invoice:{id:invoice,user_id:owner,invoice_number:'MODEL',customer_name:'Synthetic',invoice_date:'2026-03-01',service_date:'2026-03-01',due_date:'2026-03-31',gross_amount:125,net_amount:100,vat_amount:25,vat_rate:25,vat_treatment:'taxable',attachment_url:null},date:'2026-12-31',original_ver_nr:null,journal_rows:[{account_number:'1510',debit:125,credit:0,description:'Synthetic'},{account_number:'3010',debit:0,credit:100,description:'Synthetic'},{account_number:'2611',debit:0,credit:25,description:'Synthetic'}],total_debit:125,total_credit:125}
  delete args.p_expected_review.input.p_idempotency_key
 }
 const attempt=lib.makeInvoiceBookingAttempt(owner,name,args), storage=memory(), sharedLocks=locks()
 const success={success:true,invoice_id:invoice,transaction_id:crypto.randomUUID(),ver_nr:42,attempt_user:owner,attempt_key:key,attempt_request:{action:name,...args},...(name==='book_customer_invoice_year_end_receivable_atomic'?{review_contract:'customer-invoice-review-v1'}:{})}
 let writes=0, creates=0
 const options={owner,recover:false,storage,locks:sharedLocks,assertOwner(){},create:async()=>{creates++;return attempt},submit:async()=>{writes++;throw Error('lost after synthetic commit')},onSaved(){},onDispatch(){}}
 const failing=memory();failing.setItem=()=>{throw Error('QuotaExceededError')}
 await assert.rejects(lib.runInvoiceBookingAttempt({...options,storage:failing}));assert.equal(writes,0)
 checks.push(name+':storage-failure/no-dispatch')
 await assert.rejects(lib.runInvoiceBookingAttempt(options));assert.deepEqual(lib.readInvoiceBookingAttempt(storage,owner),attempt)
 const savedCreates=creates
 await assert.rejects(lib.runInvoiceBookingAttempt({...options,create:async()=>{throw Error('must never replace old form')}}));assert.equal(creates,savedCreates);assert.equal(writes,1)
 for(const bad of [{...success,attempt_key:crypto.randomUUID()},{...success,attempt_user:other},{...success,attempt_request:{action:name,changed:true}},{success:false,message:'unconfirmed server error'}]) {
  await assert.rejects(lib.runInvoiceBookingAttempt({...options,recover:true,submit:async()=>bad}));assert.deepEqual(lib.readInvoiceBookingAttempt(storage,owner),attempt)
 }
 const receipt=await lib.runInvoiceBookingAttempt({...options,recover:true,submit:async a=>{assert.deepEqual(a,attempt);return success}})
 assert.equal(receipt.receipt.ver_nr,42);assert.equal(lib.readInvoiceBookingAttempt(storage,owner),null)
 checks.push(name+':lost/changed-form/exact-key/strict-owner-request-receipt')
 await assert.rejects(lib.runInvoiceBookingAttempt({...options,submit:async()=>({...success,success:false,outcome:'rejected',attempt_closed:true,message:'Syntetiskt bekräftat avslag'})}),lib.InvoiceAttemptRejectedError)
 assert.equal(lib.readInvoiceBookingAttempt(storage,owner),null)
 checks.push(name+':confirmed-rejection/clear')
 const originalRemove=storage.removeItem;storage.removeItem=()=>{throw Error('read-only storage')}
 const cleanup=await lib.runInvoiceBookingAttempt({...options,submit:async()=>success});assert.equal(cleanup.cleanupError,true);assert(lib.readInvoiceBookingAttempt(storage,owner));storage.removeItem=originalRemove
 await lib.runInvoiceBookingAttempt({...options,recover:true,submit:async()=>success})
 checks.push(name+':success/local-cleanup-failure/receipt-replay')
 let release;const held=new Promise(r=>release=r)
 const running=lib.runInvoiceBookingAttempt({...options,submit:async()=>{await held;return success}})
 await Promise.resolve();await Promise.resolve()
 await assert.rejects(lib.runInvoiceBookingAttempt({...options,recover:true}),/annan flik/);release();await running
 checks.push(name+':real-overlapping-shared-lock')
 await assert.rejects(lib.runInvoiceBookingAttempt({...options,assertOwner(){throw Error('owner changed')}}));assert.equal(lib.readInvoiceBookingAttempt(storage,owner),null)
 checks.push(name+':changed-owner/no-save-or-dispatch')
}
const s=memory();s.setItem(lib.invoiceAttemptStorageKey(other),JSON.stringify({userId:owner}));assert.throws(()=>lib.readInvoiceBookingAttempt(s,other));assert.equal(lib.readInvoiceBookingAttempt(s,owner),null)
checks.push('corrupt/foreign-marker/fail-closed')
const dir='coverage/kan153-3E/invoice-model-'+new Date().toISOString().replaceAll(':','-');await mkdir(dir,{recursive:true});await writeFile(dir+'/result.json',JSON.stringify({checks,count:checks.length,syntheticOnly:true},null,2));console.log('PASS '+checks.length+' invoice attempt groups; '+dir)
