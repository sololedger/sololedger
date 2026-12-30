// Bounded compatibility checks for the combined 5D environment, not UI implementation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { loadTarget, guardFor, auth, call, q, j, saveNew, bin, connection, env, parse } from './kan153-5d-db.mjs'

const {m,query}=loadTarget(),guard=guardFor(m),dir=path.join(m.evidenceDirectory,'integration-'+randomUUID())
fs.mkdirSync(dir,{recursive:true})
const checks=[],workers=[]
const pass=(name,evidence)=>{checks.push({name,status:'PASS',evidence});console.log('PASS '+name)}
const attempt=`CREATE FUNCTION pg_temp.try_5d(command text) RETURNS jsonb LANGUAGE plpgsql AS $try$ DECLARE r jsonb;BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('ok',true,'value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END $try$;`
const rpc=(name,args,u)=>query('BEGIN;'+auth(u)+call(name,args)+'COMMIT;')[0]
const tryRpc=(name,args,u)=>query('BEGIN;'+attempt+auth(u)+'SELECT pg_temp.try_5d('+q(call(name,args).replace(/;$/,''))+');ROLLBACK;')[0]
function owner() {
  const u=randomUUID(),category='5d-integration-'+u
  query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(u)},${q('5d-'+u+'@example.invalid')});INSERT INTO profiles(id,email,company_name,vat_status,domestic_sales_vat_treatment,default_deduction_entitlement,vat_period_type,vat_management_from,foreign_purchase_reporting) VALUES(${q(u)},${q('5d-'+u+'@example.invalid')},'KAN153 5D synthetic only','registered','taxable','full','year','2025-01-01','not_required') ON CONFLICT(id) DO UPDATE SET vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement='full',vat_period_type='year',vat_management_from='2025-01-01',foreign_purchase_reporting='not_required';INSERT INTO accounts(id,user_id,name,debit_account,credit_account) VALUES(${q(category)},${q(u)},'Synthetic purchase','5420','1930');INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(u)},'2026-01-01','2026-12-31','year','open','sololedger');INSERT INTO storage.objects(bucket_id,name,owner_id) VALUES('attachments',${q(u+'/reference.pdf')},${q(u)});COMMIT;`)
  return {u,category,payload:{idempotency_key:randomUUID(),date:'2026-05-15',description:'KAN153 5D integration synthetic',amount:1250,type:category,vat_rate:25,input_vat_deduction_entitlement:'profile_default',file_url:u+'/reference.pdf'}}
}
const census=u=>query(`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}),'history',(SELECT count(*) FROM accounting_attachment_history WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}));`)[0]
const A=owner(),B=owner()
saveNew(dir+'/legacy-attempt-v1.json',{version:1,userId:A.u,kind:'ordinary',payload:A.payload})
// Persist the first result and deliberately require replay after the response is discarded.
const first=rpc('book_transaction_atomic',{p_payload:A.payload},A.u),booked=census(A.u)
assert.equal(first.success,true);assert.deepEqual(booked,{tx:1,journal:3,receipts:1,history:1,sequence:1})
const replay=rpc('book_transaction_atomic',{p_payload:A.payload},A.u)
assert.equal(replay.idempotent_replay,true);assert.equal(replay.transaction_id,first.transaction_id);assert.deepEqual(census(A.u),booked)
pass('Ordinary legacy v1 payload, committed lost response and replay: one journal/history/receipt',{first,replay,census:booked})
query(`BEGIN;UPDATE profiles SET default_deduction_entitlement='none',domestic_sales_vat_treatment='unknown' WHERE id=${q(A.u)};UPDATE accounts SET hidden_from_new_booking=true,debit_account='6110',credit_account='2018' WHERE id=${q(A.category)} AND user_id=${q(A.u)};UPDATE vat_periods SET status='declared',closing_amount=0,declared_at=now() WHERE user_id=${q(A.u)};INSERT INTO closed_years(user_id,year) VALUES(${q(A.u)},2026);COMMIT;`)
assert.equal(rpc('book_transaction_atomic',{p_payload:A.payload},A.u).transaction_id,first.transaction_id)
assert.deepEqual(census(A.u),booked)
const changed=tryRpc('book_transaction_atomic',{p_payload:{...A.payload,amount:2500}},A.u)
assert.equal(changed.ok,false);assert.equal(changed.code,'22023');assert.deepEqual(census(A.u),booked)
const foreign=rpc('book_transaction_atomic',{p_payload:A.payload},B.u)
assert.equal(foreign.success,false);assert.equal(foreign.confirmed_rejection,true);assert.equal(foreign.transaction_id,undefined);assert.equal(census(B.u).tx,0)
pass('Exact receipt precedes changed profile/category/period/year guards; changed request and other owner denied',{changed,foreign})

const sensitive=['public.is_admin()','public.enforce_domestic_sales_vat_treatment()','public.enforce_manual_equipment_purchase_redirect()']
const privileges=query(`SELECT jsonb_build_object('sensitive',(SELECT jsonb_agg(jsonb_build_object('function',p.oid::regprocedure::text,'publicExecute',EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND privilege_type='EXECUTE'),'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service_role',has_function_privilege('service_role',p.oid,'EXECUTE')) ORDER BY p.proname) FROM pg_proc p WHERE oid IN (${sensitive.map(x=>q(x)+'::regprocedure').join(',')})),'receiptRls',(SELECT relrowsecurity FROM pg_class WHERE oid='standard_booking_idempotency'::regclass),'receiptAuthRead',has_table_privilege('authenticated','public.standard_booking_idempotency','SELECT'),'receiptAuthWrite',has_table_privilege('authenticated','public.standard_booking_idempotency','INSERT'),'receiptServiceWrite',has_table_privilege('service_role','public.standard_booking_idempotency','UPDATE'),'bookAnon',has_function_privilege('anon','public.book_transaction_atomic(jsonb)','EXECUTE'),'privateAttachment',has_function_privilege('authenticated','public.validate_accounting_attachment(uuid,text)','EXECUTE'),'privateAttempt',has_function_privilege('authenticated','public.correction_year_attempt_internal_kan153(uuid,text,jsonb,text)','EXECUTE'),'privateHistoryTrigger',has_function_privilege('authenticated','public.record_accounting_attachment_reference()','EXECUTE'));`)[0]
for(const p of privileges.sensitive) assert.deepEqual({public:p.publicExecute,anon:p.anon,auth:p.authenticated,service:p.service_role},{public:false,anon:true,auth:true,service:true})
for(const key of ['receiptAuthRead','receiptAuthWrite','receiptServiceWrite','bookAnon','privateAttachment','privateAttempt','privateHistoryTrigger']) assert.equal(privileges[key],false,key)
assert.equal(privileges.receiptRls,true)
const forbidden=query('BEGIN;'+attempt+auth(A.u)+"SELECT pg_temp.try_5d('SELECT count(*)::text::jsonb FROM public.standard_booking_idempotency');ROLLBACK;")[0]
assert.equal(forbidden.ok,false);assert.equal(forbidden.code,'42501')
pass('KAN145 PUBLIC revocation/direct grants, receipt RLS, denied direct reads and private helper boundaries',{privileges,forbidden})

const storage=query('BEGIN;'+auth(B.u)+`WITH d AS(DELETE FROM storage.objects WHERE bucket_id='attachments' RETURNING id) SELECT jsonb_build_object('deleted',count(*)) FROM d;WITH u AS(UPDATE storage.objects SET metadata='{"overwritten":true}' WHERE bucket_id='attachments' RETURNING id) SELECT jsonb_build_object('updated',count(*)) FROM u;SELECT jsonb_build_object('own',(SELECT count(*) FROM storage.objects WHERE name=${q(B.payload.file_url)}),'foreign',(SELECT count(*) FROM storage.objects WHERE name=${q(A.payload.file_url)}));ROLLBACK;`)
assert.equal(storage[0].deleted,0);assert.equal(storage[1].updated,0);assert.deepEqual(storage[2],{own:1,foreign:0})
const tamper=query('BEGIN;'+attempt+`SELECT pg_temp.try_5d(${q(`DELETE FROM public.accounting_attachment_history WHERE user_id=${q(A.u)} RETURNING '{}'::jsonb`)});ROLLBACK;`)[0]
assert.equal(tamper.ok,false);assert.equal(tamper.code,'42501')
pass('KAN128 owner isolation, Storage preserve policies and immutable attachment history',{storage,tamper})

const variants=[['ordinary',{success:true}],['periodized',{success:true}],['customer_invoice',{success:true}],['customer_invoice',{success:false,outcome:'rejected',attempt_closed:true}],['foreign_closed',{success:false,outcome:'rejected',attempt_closed:true}],['asset_closed',{success:false,outcome:'rejected',attempt_closed:true}],['correction_year',{success:true}],['correction_year',{success:false,outcome:'rejected'}],['correction_year_legacy',{success:false,outcome:'legacy_closed'}]]
const insertVariants=()=>variants.map(([kind,result])=>`INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(B.u)},${q(randomUUID())},${q(kind)},'{"synthetic5d":true}',${j(result)});`).join('\n')
query('BEGIN;'+insertVariants()+'ROLLBACK;')
assert.equal(census(B.u).receipts,0)
const ordinaryRejected=query('BEGIN;'+attempt+`SELECT pg_temp.try_5d(${q(`INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(B.u)},${q(randomUUID())},'ordinary','{}','{"success":false,"outcome":"rejected","attempt_closed":true}') RETURNING '{}'::jsonb`)});ROLLBACK;`)[0]
assert.equal(ordinaryRejected.ok,false);assert.equal(ordinaryRejected.code,'23514')
const reserved=spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',m.database],{env,input:guard+`BEGIN;INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(B.u)},${q(randomUUID())},'correction_year','{}','{"success":false,"outcome":"reserved"}');COMMIT;`,encoding:'utf8',windowsHide:true,timeout:25000})
assert.notEqual(reserved.status,0);assert.match(reserved.stderr,/saknar slutligt kvitto/);assert.equal(census(B.u).receipts,0)
pass('All nine existing receipt shapes accepted; ordinary rejection and committed reservation remain denied',{variants,ordinaryRejected,reservedCommitDenied:true})

const deleted=query('BEGIN;'+insertVariants()+`SELECT public.delete_user_data_atomic(${q(B.u)});SELECT jsonb_build_object('profile',(SELECT count(*) FROM profiles WHERE id=${q(B.u)}),'receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(B.u)}));ROLLBACK;`).at(-1)
assert.deepEqual(deleted,{profile:0,receipts:0});assert.equal(census(B.u).receipts,0)
const deletedWithHistory=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(A.u)});SELECT jsonb_build_object('history',(SELECT count(*) FROM accounting_attachment_history WHERE user_id=${q(A.u)}),'receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(A.u)}));ROLLBACK;`).at(-1)
assert.deepEqual(deletedWithHistory,{history:0,receipts:0});assert.deepEqual(census(A.u),booked)
pass('Existing atomic deletion boundary handles mixed receipts plus protected history; rollback preserves every fixture',{deleted,deletedWithHistory})

class Worker {
  async open() {
    this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',m.database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false
    this.child.stdout.on('data',b=>{this.output+=b.toString();const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}})
    this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{})
    this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}})
    this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this
  }
  run(sql) {
    assert(!this.pending);this.output='';const end='KAN153_5D_END_'+(++this.seq)
    return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('5D worker timeout'))},25000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})
  }
  async close() {if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(resolve=>this.child.once('exit',resolve));this.child.stdin.end('\\q\n');await ended}}
}
try {
  const C=owner(),one=await new Worker().open(),two=await new Worker().open()
  const first=(await one.run('BEGIN;'+auth(C.u)+call('book_transaction_atomic',{p_payload:C.payload})))[0]
  let done=false
  const pending=two.run('BEGIN;'+auth(C.u)+call('book_transaction_atomic',{p_payload:C.payload})).then(x=>{done=true;return x[0]})
  let waiting=false
  for(let i=0;i<60;i++) {
    waiting=query(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${two.pid} AND datname=${q(m.database)};`)[0]?.waiting===true
    if(waiting) break
    await new Promise(resolve=>setTimeout(resolve,25))
  }
  assert(waiting,'Actual lock wait required');assert.equal(done,false)
  await one.run('COMMIT;')
  const second=await pending;await two.run('COMMIT;')
  assert.equal(first.transaction_id,second.transaction_id);assert.equal(second.idempotent_replay,true)
  assert.deepEqual(census(C.u),{tx:1,journal:3,receipts:1,history:1,sequence:1})
  pass('Actual simultaneous ordinary bookings wait and commit one journal, receipt and KAN128 history',{pids:[one.pid,two.pid],waitObserved:true,owner:C.u,census:census(C.u)})
} finally {for(const w of workers)if(!w.dead)await w.close()}

const source=JSON.parse(fs.readFileSync(path.join(m.evidenceDirectory,'source-before.json'),'utf8'))
const current=query("SELECT jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,pg_get_functiondef(p.oid),p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p WHERE p.pronamespace IN ('public'::regnamespace,'auth'::regnamespace) AND p.prokind='f';")[0]
const allowedChanges=new Set(['delete_user_data_atomic(uuid)','is_admin()','enforce_domestic_sales_vat_treatment()','enforce_manual_equipment_purchase_redirect()'])
const lineEndingOnly=[]
for(const f of source.functions) if(!allowedChanges.has(f[0])) {
  const actual=current.find(x=>x[0]===f[0])
  assert(actual,'Missing copied function '+f[0])
  assert.equal(actual[2],f[2],'Unchanged ACL '+f[0])
  assert.equal(actual[1].replace(/\r+(?=\n)/g,''),f[1].replace(/\r+(?=\n)/g,''),'Unchanged statements '+f[0])
  if(actual[1]!==f[1]) lineEndingOnly.push(f[0])
}
const noNewPreview=query("SELECT jsonb_build_object('preview',count(*),'protocol',public.get_standard_booking_protocol(),'etapp3',public.get_kan153_attempt_protocol()) FROM pg_proc WHERE pronamespace='public'::regnamespace AND (proname LIKE 'ordinary_%_v1' OR proname='preview_ordinary_booking');")[0]
assert.deepEqual(noNewPreview,{preview:0,protocol:1,etapp3:'kan153-3e-v1'})
const receiptSchema=query("SELECT jsonb_build_object('constraints',(SELECT jsonb_agg(pg_get_constraintdef(oid) ORDER BY conname) FROM pg_constraint WHERE conrelid='public.standard_booking_idempotency'::regclass),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(oid) ORDER BY tgname) FROM pg_trigger WHERE tgrelid='public.standard_booking_idempotency'::regclass AND NOT tgisinternal),'adminSettings',to_regclass('public.admin_deletion_settings')); ")[0]
assert.equal(receiptSchema.adminSettings,null,'No Admin execution candidate installed or enabled')
pass('Copied economic and etapp3 statements/ACL unchanged; no confirmation implementation or Admin activation',{functionsCompared:source.functions.length-allowedChanges.size,lineEndingOnly,noNewPreview,receiptSchema})
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,checkGroups:checks.length,syntheticOnly:true,sharedRolesChanged:false,adminActivation:false,adminProtocolInstalled:false,limitations:['Storage metadata/RLS fixture only; no HTTP Storage/Auth/PostgREST or crash parity','Metadata publisher roles are not created on shared local cluster; PUBLIC revocation and direct application-role grants checked'],reusedEvidence:['docs/reviews/KAN-153-3E/README.md','docs/reviews/KAN-153-3F1/README.md','docs/reviews/KAN-153-2D1/README.md']})
console.log(JSON.stringify({status:'PASS',groups:checks.length,evidence:dir+'/result.json'}))
