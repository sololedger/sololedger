// Explicit GO: existing isolated KAN117 DB, rollback-only KAN128 prerequisite + KAN153.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {Session,query,literal as q,json,database,marker} from './kan122-local-db.mjs'
import {handleAdminDelete} from '../supabase/functions/delete-user/protocol.ts'
assert.equal(process.env.SOLOLEDGER_KAN153_LOCAL_GO,'rollback-only')
const migration='20261222144535_kan153_admin_delete_protocol.sql'
const contract=JSON.parse(fs.readFileSync('tests/fixtures/kan128-live-contract.json','utf8'))
const before=query("SELECT jsonb_build_object('storage',to_regnamespace('storage'),'ops',to_regclass('public.admin_deletion_operations'),'core',md5(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure)),'authCount',(SELECT count(*) FROM auth.users));")[0]
assert.equal(before.storage,null);assert.equal(before.ops,null)
const dir='coverage/kan153-2D/'+new Date().toISOString().replaceAll(/[:.]/g,'-');fs.mkdirSync(dir,{recursive:true})
const checks=[],calls=[]
const admin=randomUUID(),admin2=randomUUID(),s=await new Session().open()
const attempt=`CREATE FUNCTION pg_temp.try153(command text) RETURNS jsonb LANGUAGE plpgsql AS $$ DECLARE r jsonb; BEGIN EXECUTE command INTO r; RETURN jsonb_build_object('ok',true,'value',r); EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM); END $$;`
const storage=`CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean NOT NULL DEFAULT false);INSERT INTO storage.buckets VALUES('attachments',false);CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb,owner_id text,UNIQUE(bucket_id,name));ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;${contract.storage.foldername};`
const run=sql=>s.run(sql)
let serial=Promise.resolve()
async function rpc(name,args){
 assert.match(name,/^admin_delete_[a-z_]+_v1$/)
 const sql='SELECT public.'+name+'('+Object.entries(args).map(([k,v])=>k+'=>'+(v===null?'NULL':typeof v==='boolean'?String(v):q(v))).join(',')+')'
 const next=serial.then(async()=>{
  const [r]=await run('SET LOCAL ROLE service_role; SELECT pg_temp.try153('+q(sql)+'); RESET ROLE;')
  if(!r.ok)throw Error(r.message)
  return r.value
 });serial=next.catch(()=>{});return next
}
const mark=name=>{checks.push(name);console.log('PASS '+name)}
async function seed(role='user') {
 const id=randomUUID(),email='kan153-'+id+'@example.invalid'
 await run(`INSERT INTO auth.users(id,email) VALUES(${q(id)},${q(email)});INSERT INTO profiles(id,email,company_name,role) VALUES(${q(id)},${q(email)},'KAN153 synthetic',${q(role)}) ON CONFLICT(id) DO UPDATE SET role=excluded.role,email=excluded.email;`)
 return id
}
async function seedAccounting(target){
 const tx=randomUUID()
 await run(`INSERT INTO accounts(id,user_id,name,debit_account,credit_account,default_vat_rate) VALUES('kan153-fixture',${q(target)},'Synthetic expense','6110','1930',0);
 INSERT INTO transactions(id,user_id,date,description,amount,type,booked) VALUES(${q(tx)},${q(target)},'2026-04-15','KAN153 synthetic journal',100,'kan153-fixture',true);
 INSERT INTO journal_entries(transaction_id,user_id,ver_nr,account_number,debit,credit,date,description) VALUES(${q(tx)},${q(target)},1,'6110',100,0,'2026-04-15','KAN153 synthetic'),(${q(tx)},${q(target)},1,'1930',0,100,'2026-04-15','KAN153 synthetic');`)
}
const preview=target=>rpc('admin_delete_preview_v1',{p_actor:admin,p_target:target})
const claim=(o,actor=admin)=>rpc('admin_delete_claim_v1',{p_actor:actor,p_operation:o.operationId,p_target:o.userId,p_revision:o.revision,p_executor:randomUUID()})
const request=body=>new Request('http://127.0.0.1/admin-delete',{method:'POST',headers:{Authorization:'Bearer synthetic-only'},body:JSON.stringify(body)})
const api=async(body,options={})=>{
 const deps={authenticate:async()=>({id:admin}),rpc:async(name,args)=>{
  if(options.skipMarker && name==='admin_delete_uncertain_v1')throw Error('Synthetic process lost before status mark')
  const result=await rpc(name,args)
  if(options.failRpc===name || options.failAt===`${name}:${args.p_step}:${args.p_confirm}` ||
     (options.loseMarker && name==='admin_delete_uncertain_v1'))throw Error('Synthetic lost RPC response after DB processing')
  return result
 },randomId:randomUUID,cancelSubscription:async()=>{calls.push('stripe');if(options.fail==='stripe')throw Error('synthetic')},
 clearStorage:async target=>{calls.push('storage');if(options.fail==='storage')throw Error('synthetic');await run(`DELETE FROM storage.objects WHERE left(name,37)=${q(target+'/')};`)},
 deleteAuth:async target=>{calls.push('auth');if(options.fail==='auth')throw Error('synthetic');if(!options.leaveAuth)await run(`DELETE FROM auth.users WHERE id=${q(target)};`)} }
 const response=await handleAdminDelete(request({protocol:'admin-delete-v1',...body}),deps)
 return {status:response.status,...await response.json()}
}
const confirmBody=o=>({action:'confirm',operationId:o.operationId,targetId:o.userId,revision:o.revision})
try{
 await run('BEGIN;'+attempt+storage+fs.readFileSync('supabase/migrations/20261101213818_kan128_attachment_history.sql','utf8')+fs.readFileSync('supabase/migrations/'+migration,'utf8'))
 // Explicit fixture-only activation. Rollback removes it together with the whole candidate.
 await run(`INSERT INTO auth.users(id,email) VALUES(${q(admin)},'kan153-admin@example.invalid'),(${q(admin2)},'kan153-admin2@example.invalid');INSERT INTO profiles(id,email,role) VALUES(${q(admin)},'kan153-admin@example.invalid','admin'),(${q(admin2)},'kan153-admin2@example.invalid','admin') ON CONFLICT(id) DO UPDATE SET role=excluded.role,email=excluded.email;`)
 let target=await seed(),o=await preview(target)
 assert.equal(Object.keys(o.counts).length,33)
 assert.equal((await claim(o)).code,'ADMIN_DELETE_DISABLED')
 await run('UPDATE public.admin_deletion_settings SET enabled=true;')
 mark('exact 33-category snapshot and default-disabled execution')

 const [invalid]=await run(`SELECT jsonb_build_object('missing',public.admin_delete_counts_valid_v1('{}'),'negative',public.admin_delete_counts_valid_v1(${json({...o.counts,profiles:-1})}),'fraction',public.admin_delete_counts_valid_v1(${json({...o.counts,profiles:0.5})}),'string',public.admin_delete_counts_valid_v1(${json({...o.counts,profiles:'1'})}),'null',public.admin_delete_counts_valid_v1(${json({...o.counts,profiles:null})}),'extra',public.admin_delete_counts_valid_v1(${json({...o.counts,extra:0})}));`)
 assert(Object.values(invalid).every(v=>v===false));mark('missing, negative, fractional, null, extra and nonnumeric counters denied')
 await run(`UPDATE profiles SET company_name='changed, same row count' WHERE id=${q(target)};`)
 assert.equal((await claim(o)).code,'ADMIN_DELETE_CHANGED');mark('content change with identical row counts requires new review')
 o=await preview(target);await run(`UPDATE admin_deletion_operations SET expires_at=created_at+interval '1 microsecond' WHERE id=${q(o.operationId)};`)
 assert.equal((await claim(o)).code,'ADMIN_DELETE_EXPIRED');mark('server clock expiry denies claim')

 target=await seed();o=await preview(target)
 const other=await rpc('admin_delete_preview_v1',{p_actor:admin2,p_target:target})
 const [a,b]=await Promise.all([claim(o),claim(other,admin2)])
 assert.equal(a.execute,true);assert.equal(b.execute,false);assert.equal(b.code,'ADMIN_DELETE_BLOCKED')
 assert.equal((await claim(o)).execute,false)
 await assert.rejects(claim(o,admin2),/MISMATCH/)
 mark('competing administrators and duplicate requests obtain one execution grant')
 // Independent backends verify the shared lock boundary used by claim. Candidate
 // objects stay uncommitted; full two-transaction claim race is explicitly not claimed.
 const gate=await new Session().open()
 try{
  const r=await gate.run('BEGIN;'+attempt+`SET LOCAL lock_timeout='100ms'; SELECT pg_temp.try153(${q(`SELECT public.lock_accounting_year_boundary('${target}',true)`)});ROLLBACK;`)
  assert.equal(r[0].ok,false);assert.equal(r[0].code,'55P03')
 }finally{await gate.close()}
 mark('independent backend cannot cross held target reservation lock')

 for(const role of ['anon','authenticated','service_role']){
  const [rights]=await run(`SELECT jsonb_build_object('table',has_table_privilege(${q(role)},'public.admin_deletion_operations','SELECT'),'core',has_function_privilege(${q(role)},'public.admin_delete_core_v1(uuid)','EXECUTE'),'legacy',has_function_privilege(${q(role)},'public.delete_user_data_atomic(uuid)','EXECUTE'));`)
  assert(Object.values(rights).every(v=>v===false))
  if(role!=='service_role'){
   const [r]=await run(`SET LOCAL ROLE ${role};SELECT pg_temp.try153(${q(`SELECT public.admin_delete_status_v1('${admin}',NULL)`)});RESET ROLE;`);assert.equal(r.ok,false);assert.equal(r.code,'42501')
  }
 }
 await assert.rejects(rpc('admin_delete_status_v1',{p_actor:target,p_operation:null}),/FORBIDDEN/)
 for(const invalidTarget of [admin,admin2])await assert.rejects(preview(invalidTarget),/INVALID_TARGET/)
 const [legacy]=await run(`SELECT pg_temp.try153(${q(`SELECT public.delete_user_data_atomic('${target}')`)});`);assert.equal(legacy.ok,false)
 const legacyApi=await api({protocol:undefined,action:'delete',userId:target});assert.equal(legacyApi.status,426)
 mark('RLS/ACL, ordinary roles, admin/self targets, wrong actors and legacy paths denied')

 target=await seed();o=await preview(target)
 let r=await api(confirmBody(o),{failRpc:'admin_delete_claim_v1'})
 assert.equal(r.success,false)
 const n=calls.length;r=await api(confirmBody(o));assert.equal(r.operation.state,'reserved');assert.equal(calls.length,n)
 mark('lost reservation response never causes external execution on retry')

 for(const fail of ['stripe','storage','auth']){
  target=await seed();await run(`UPDATE profiles SET stripe_subscription_id='synthetic-subscription' WHERE id=${q(target)};`);o=await preview(target)
  r=await api(confirmBody(o),{fail});assert.equal(r.code,'ADMIN_DELETE_UNCONFIRMED')
  const status=await api({action:'status',operationId:o.operationId});assert.equal(status.operation.state,'needs_review')
  const n=calls.length;await api(confirmBody(o));assert.equal(calls.length,n)
 }
 mark('external failures leave durable blockers and never auto-resume')

 for(const step of ['stripe','storage_before','database_residual','storage_after','auth'])for(const confirm of [false,true]){
  target=await seed();o=await preview(target)
  r=await api(confirmBody(o),{failAt:`admin_delete_step_v1:${step}:${confirm}`,loseMarker:true})
  assert.equal(r.code,'ADMIN_DELETE_UNCONFIRMED')
  const st=(await api({action:'status',operationId:o.operationId})).operation
  assert.equal(st.state,'needs_review') // mark committed even when its reply is lost
  const n=calls.length;await api(confirmBody(o));assert.equal(calls.length,n)
 }
 mark('lost intent/confirmation replies before and after each external step retain the reservation')

 target=await seed();o=await preview(target)
 await api(confirmBody(o),{failRpc:'admin_delete_database_v1',skipMarker:true})
 assert.equal((await api({action:'status',operationId:o.operationId})).operation.state,'executing')
 const crashCalls=calls.length;await api(confirmBody(o));assert.equal(calls.length,crashCalls)
 mark('lost process before error marking keeps executing blocked without a timeout release')

 for(const failRpc of ['admin_delete_step_v1','admin_delete_database_v1','admin_delete_finish_v1']){
  target=await seed();o=await preview(target);r=await api(confirmBody(o),{failRpc})
  const st=(await api({action:'status',operationId:o.operationId})).operation
  if(failRpc==='admin_delete_finish_v1')assert.equal(st.state,'succeeded')
  else assert.equal(st.state,'needs_review')
  if(failRpc==='admin_delete_database_v1'){
   assert.equal(st.phase,3)
   const [db]=await run(`SELECT jsonb_build_object('profiles',(SELECT count(*) FROM profiles WHERE id=${q(target)}),'receipt',(SELECT receipts ? 'database' FROM admin_deletion_operations WHERE id=${q(o.operationId)}));`)
   assert.equal(db.profiles,0);assert.equal(db.receipt,true)
  }
  const n=calls.length;await api(confirmBody(o));assert.equal(calls.length,n)
 }
 mark('lost DB commit reply retains atomic deletion receipt; lost final reply returns stored success')

 target=await seed();o=await preview(target)
 r=await api(confirmBody(o),{leaveAuth:true})
 assert.equal(r.code,'ADMIN_DELETE_UNCONFIRMED')
 assert.equal((await api({action:'status',operationId:o.operationId})).operation.state,'needs_review')
 mark('successful Auth response without actual removal cannot produce a confirmed Auth step')

 target=await seed();o=await preview(target)
 await run(`CREATE FUNCTION pg_temp.deny_receipt153() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id=${q(o.operationId)}::uuid AND NEW.receipts ? 'database' THEN RAISE EXCEPTION 'synthetic receipt persistence failure'; END IF; RETURN NEW; END $$;CREATE TRIGGER deny_receipt153 BEFORE UPDATE ON admin_deletion_operations FOR EACH ROW EXECUTE FUNCTION pg_temp.deny_receipt153();`)
 r=await api(confirmBody(o));assert.equal(r.code,'ADMIN_DELETE_UNCONFIRMED')
 const [atomic]=await run(`SELECT jsonb_build_object('profile',(SELECT count(*) FROM profiles WHERE id=${q(target)}),'receipt',(SELECT receipts ? 'database' FROM admin_deletion_operations WHERE id=${q(o.operationId)}));DROP TRIGGER deny_receipt153 ON admin_deletion_operations;`)
 assert.equal(atomic.profile,1);assert.equal(atomic.receipt,false)
 mark('receipt persistence failure rolls back the complete DB deletion')

 target=await seed();o=await preview(target);const ex=randomUUID()
 await rpc('admin_delete_claim_v1',{p_actor:admin,p_operation:o.operationId,p_target:target,p_revision:o.revision,p_executor:ex})
 await assert.rejects(rpc('admin_delete_finish_v1',{p_actor:admin,p_operation:o.operationId,p_executor:ex}),/SUCCESS_DENIED/)
 await assert.rejects(rpc('admin_delete_step_v1',{p_actor:admin,p_operation:o.operationId,p_executor:ex,p_step:'auth',p_confirm:true}),/STEP_ORDER/)
 await assert.rejects(rpc('admin_delete_database_v1',{p_actor:admin,p_operation:o.operationId,p_executor:ex}),/DB_STEP_DENIED/)
 await rpc('admin_delete_uncertain_v1',{p_actor:admin,p_operation:o.operationId,p_executor:ex})
 await assert.rejects(rpc('admin_delete_step_v1',{p_actor:admin,p_operation:o.operationId,p_executor:ex,p_step:'stripe',p_confirm:false}),/TRANSITION_DENIED/)
 mark('illegal state transitions, skipping steps and early success denied')

 target=await seed()
 const otherOwner=await seed();await seedAccounting(otherOwner)
 await assert.rejects(preview(otherOwner),/egen transaktion/)
 mark('existing bookkeeping-to-deletion lock-upgrade guard remains enforced')
 o=await preview(target);r=await api(confirmBody(o))
 assert.equal(r.operation.state,'succeeded');assert.equal(r.operation.phase,6)
 assert.equal((await api({action:'status',operationId:o.operationId})).operation.state,'succeeded')
 const [gone]=await run(`SELECT jsonb_build_object('profile',(SELECT count(*) FROM profiles WHERE id=${q(target)}),'auth',(SELECT count(*) FROM auth.users WHERE id=${q(target)}),'ops',(SELECT count(*) FROM admin_deletion_operations WHERE id=${q(o.operationId)}));`)
 assert.deepEqual(gone,{profile:0,auth:0,ops:1})
 const [isolated]=await run(`SELECT jsonb_build_object('targetJournal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(target)}),'otherJournal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(otherOwner)}),'otherTransactions',(SELECT count(*) FROM transactions WHERE user_id=${q(otherOwner)}));`)
 assert.deepEqual(isolated,{targetJournal:0,otherJournal:2,otherTransactions:1})
 mark('complete synthetic deletion, residual checks and status survive missing profile/Auth')
}finally{if(s.child.exitCode===null){await run('ROLLBACK;').catch(()=>{});if(s.child.exitCode===null)await s.close()}} 
const after=query("SELECT jsonb_build_object('storage',to_regnamespace('storage'),'ops',to_regclass('public.admin_deletion_operations'),'core',md5(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure)),'authCount',(SELECT count(*) FROM auth.users));")[0]
assert.deepEqual(after,before)
fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',database,marker,checks,before,after,externalServices:'simulated',limitation:'Candidate schema is uncommitted; competing claims share one backend. Independent-backend target lock tested; full committed multi-transaction claim race not tested.'},null,2))
console.log('PASS rollback restored original environment; evidence '+dir)
