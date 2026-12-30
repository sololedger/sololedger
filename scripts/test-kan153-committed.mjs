// KAN-153 2D.1 explicit GO: new isolated disposable DB, schema only, synthetic commits.
// No Edge endpoint, HTTP client, external service, server restart or shared-role write.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {query as sourceQuery,literal as q,json} from './kan122-local-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_2D1_GO,'isolated-reservation-flag')
const token=randomUUID(),db='sololedger_kan153_2d1_20261222_'+token.slice(0,8)
const marker='KAN153 2D1 disposable synthetic only '+token,app='kan153-2d1-'+token
const dir='coverage/kan153-2D1/'+token;fs.mkdirSync(dir,{recursive:true})
const bin='C:/Program Files/PostgreSQL/17/bin/'
const env=Object.fromEntries(['SystemRoot','WINDIR','PATH','TEMP','TMP','COMSPEC'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
Object.assign(env,{PGPASSFILE:'C:/SoloLedger/LocalTest/pgpass.conf',PGHOSTADDR:'127.0.0.1',PGSSLMODE:'disable',PGCONNECT_TIMEOUT:'5',PGCLIENTENCODING:'UTF8',PGAPPNAME:app})
const local=['-w','-h','localhost','-p','5432','-U','postgres']
function cli(tool,args,input){const r=spawnSync(bin+tool+'.exe',args,{env,input,encoding:'utf8',windowsHide:true,timeout:45000,maxBuffer:40e6});assert.equal(r.status,0,r.stderr||r.error?.message);return r.stdout}
const raw=(database,sql)=>cli('psql',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],sql)
const parse=s=>s.split(/\r?\n/).filter(x=>x.startsWith('{')||x.startsWith('[')).map(x=>JSON.parse(x))
const before=sourceQuery("SELECT jsonb_build_object('oid',(SELECT oid FROM pg_database WHERE datname=current_database()),'core',md5(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure)),'authCount',(SELECT count(*) FROM auth.users),'ops',to_regclass('public.admin_deletion_operations'),'storage',to_regnamespace('storage'));")[0]
assert.equal(before.oid,'69031');assert.equal(before.ops,null);assert.equal(before.storage,null)
assert.equal(raw('postgres',`SELECT count(*) FROM pg_database WHERE datname=${q(db)};`).trim(),'0')
// No rows, credentials, globals or roles are exported.
const schema=cli('pg_dump',[...local,'-d','sololedger_kan117_recovery_20261027','--schema-only','--no-owner'])
cli('createdb',[...local,'--template=template0','--encoding=UTF8',db])
const identity=parse(raw(db,`SELECT jsonb_build_object('database',current_database(),'address',host(inet_server_addr()),'port',inet_server_port(),'major',current_setting('server_version_num')::int/10000,'oid',(SELECT oid FROM pg_database WHERE datname=current_database()),'user',session_user);`))[0]
assert.equal(identity.database,db);assert.equal(identity.address,'127.0.0.1');assert.equal(identity.port,5432);assert.equal(identity.major,17);assert.equal(identity.user,'postgres')
raw(db,`COMMENT ON DATABASE "${db}" IS ${q(marker)};`)
const guard=`DO $$ BEGIN IF current_database()<>${q(db)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port()<>5432 OR session_user<>'postgres' OR current_setting('server_version_num')::int/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database())<>${q(identity.oid)} OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN153 target mismatch'; END IF; END $$;`
const query=sql=>parse(raw(db,guard+sql))
query(schema)
assert.equal(query('SELECT jsonb_build_object(\'auth\',(SELECT count(*) FROM auth.users));')[0].auth,0)
const contract=JSON.parse(fs.readFileSync('tests/fixtures/kan128-live-contract.json','utf8'))
const storage=`CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean NOT NULL DEFAULT false);INSERT INTO storage.buckets VALUES('attachments',false);CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb,owner_id text,UNIQUE(bucket_id,name));ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;${contract.storage.foldername};`
query('BEGIN;'+storage+fs.readFileSync('supabase/migrations/20261101213818_kan128_attachment_history.sql','utf8')+fs.readFileSync('supabase/migrations/20261222144535_kan153_admin_delete_protocol.sql','utf8')+'COMMIT;')
const manifest={...identity,marker,app,database:db,syntheticOnly:true,source:'schema-only from verified KAN117; zero copied rows'}
fs.writeFileSync(dir+'/identity.json',JSON.stringify(manifest,null,2))
const checks=[],workers=[]
const call=(name,args)=>'SELECT public.'+name+'('+Object.entries(args).map(([k,v])=>k+'=>'+(v===null?'NULL':typeof v==='boolean'?String(v):q(v))).join(',')+');'
const rpc=(name,args)=>query('BEGIN;SET LOCAL ROLE service_role;'+call(name,args)+'COMMIT;')[0]
class Worker{
 async open(){
  this.child=spawn(bin+'psql.exe',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',db],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false
  this.child.stdout.on('data',b=>{this.output+=b.toString();const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}})
  this.child.stderr.on('data',b=>this.err+=b.toString());this.child.stdin.on('error',()=>{})
  this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error('worker disconnected: '+this.err))}})
  const [r]=await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());");this.pid=r.pid;workers.push(this);return this
 }
 run(sql){assert(!this.pending);this.output='';const end='KAN153_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('worker timeout'))},15000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');this.child.stdin.end('\\q\n')}}
}
const mark=(name,evidence)=>{checks.push({name,evidence});console.log('PASS '+name)}
function seed(role='user',accounting=false){const id=randomUUID(),email='kan153-2d1-'+id+'@example.invalid';query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(id)},${q(email)});INSERT INTO public.profiles(id,email,role) VALUES(${q(id)},${q(email)},${q(role)}) ON CONFLICT(id) DO UPDATE SET role=excluded.role,email=excluded.email;COMMIT;`)
 if(accounting){const tx=randomUUID();query(`BEGIN;INSERT INTO accounts(id,user_id,name,debit_account,credit_account,default_vat_rate) VALUES('kan153-committed',${q(id)},'Synthetic','6110','1930',0);INSERT INTO transactions(id,user_id,date,description,amount,type,booked) VALUES(${q(tx)},${q(id)},'2026-04-15','KAN153 committed synthetic',100,'kan153-committed',true);INSERT INTO journal_entries(transaction_id,user_id,ver_nr,account_number,debit,credit,date,description) VALUES(${q(tx)},${q(id)},1,'6110',100,0,'2026-04-15','Synthetic'),(${q(tx)},${q(id)},1,'1930',0,100,'2026-04-15','Synthetic');COMMIT;`)}return id}
const actor=seed('admin'),other=seed('admin')
const preview=(target,admin=actor)=>rpc('admin_delete_preview_v1',{p_actor:admin,p_target:target})
const args=(o,executor,admin=actor)=>({p_actor:admin,p_operation:o.operationId,p_target:o.userId,p_revision:o.revision,p_executor:executor})
const status=o=>rpc('admin_delete_status_v1',{p_actor:actor,p_operation:o.operationId})
function kill(w){const [r]=query(`SELECT jsonb_build_object('killed',pg_terminate_backend(pid)) FROM pg_stat_activity WHERE pid=${w.pid} AND datname=${q(db)} AND application_name=${q(app)};`);assert.equal(r?.killed,true);w.dead=true;w.child.stdin.end(String.fromCharCode(92)+'q'+String.fromCharCode(10))}
const step=(o,e,name,confirm)=>rpc('admin_delete_step_v1',{p_actor:actor,p_operation:o.operationId,p_executor:e,p_step:name,p_confirm:confirm})
try{
 query('UPDATE public.admin_deletion_settings SET enabled=true;') // explicit isolated flag permission only
 const target=seed(),one=preview(target),two=preview(target,other),a=await new Worker().open(),b=await new Worker().open()
 assert.notEqual(a.pid,b.pid)
 const first=(await a.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_claim_v1',args(one,randomUUID()))))[0]
 assert.equal(first.execute,true)
 let settled=false;const pending=b.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_claim_v1',args(two,randomUUID(),other))).then(r=>{settled=true;return r})
 let waiting=false
 for(let i=0;i<30;i++){const [r]=query(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${b.pid} AND datname=${q(db)} AND application_name=${q(app)};`);if(r?.waiting){waiting=true;break}await new Promise(r=>setTimeout(r,30))}
 assert(waiting);assert.equal(settled,false)
 await a.run('COMMIT;');const second=(await pending)[0];await b.run('COMMIT;')
 assert.equal(second.execute,false);assert.equal(second.code,'ADMIN_DELETE_BLOCKED')
 mark('two actual concurrent transactions grant execution exactly once',{pids:[a.pid,b.pid],waitObserved:waiting,winner:first.operation.operationId,loser:second.code})
 kill(a);await b.close()
 assert.equal(status(one).state,'reserved')
 assert.equal(rpc('admin_delete_claim_v1',args(one,randomUUID())).execute,false)
 assert.equal(preview(target,other).code,'ADMIN_DELETE_BLOCKED')
 query(`UPDATE admin_deletion_operations SET expires_at=created_at+interval '1 microsecond' WHERE id=${q(one.operationId)};`)
 assert.equal(rpc('admin_delete_claim_v1',args(one,randomUUID())).execute,false)
 mark('committed reservation survives backend termination, new connection and expired review')

 const uncommitted=preview(seed()),u=await new Worker().open()
 assert.equal((await u.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_claim_v1',args(uncommitted,randomUUID()))))[0].execute,true)
 kill(u)
 assert.equal(status(uncommitted).state,'previewed')
 assert.equal(rpc('admin_delete_claim_v1',args(uncommitted,randomUUID())).execute,true)
 assert.equal(rpc('admin_delete_claim_v1',args(uncommitted,randomUUID())).execute,false)
 mark('backend death before commit rolls back claim; only one later committed claim is granted')

 const mid=preview(seed()),exec=randomUUID(),m=await new Worker().open()
 await m.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_claim_v1',args(mid,exec))+'COMMIT;')
 await m.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_step_v1',{p_actor:actor,p_operation:mid.operationId,p_executor:exec,p_step:'stripe',p_confirm:false})+'COMMIT;')
 kill(m)
 assert.equal(status(mid).state,'executing');assert.equal(status(mid).pendingStep,'stripe')
 assert.equal(rpc('admin_delete_claim_v1',args(mid,randomUUID())).execute,false)
 mark('committed external-step intent survives worker crash and cannot be reclaimed')

 const dataTarget=seed('user',true),o=preview(dataTarget),e=randomUUID()
 assert.equal(rpc('admin_delete_claim_v1',args(o,e)).execute,true)
 for(const name of ['stripe','storage_before']){step(o,e,name,false);step(o,e,name,true)}
 const d=await new Worker().open()
 await d.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_database_v1',{p_actor:actor,p_operation:o.operationId,p_executor:e})+'COMMIT;')
 kill(d) // Deliberately discard the committed DB response; no consumer executes again.
 const recovered=status(o)
 assert.equal(recovered.phase,3);assert(recovered.receipts.database)
 const [gone]=query(`SELECT jsonb_build_object('profile',(SELECT count(*) FROM profiles WHERE id=${q(dataTarget)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(dataTarget)}),'auth',(SELECT count(*) FROM auth.users WHERE id=${q(dataTarget)}));`)
 assert.deepEqual(gone,{profile:0,journal:0,auth:1})
 assert.equal(rpc('admin_delete_claim_v1',args(o,randomUUID())).execute,false)
 assert.equal(rpc('admin_delete_status_v1',{p_actor:other,p_operation:o.operationId}).operationId,o.operationId)
 mark('committed journal deletion and atomic receipt survive lost response/crash; status works without target profile',gone)

 const done=preview(seed()),f=randomUUID();rpc('admin_delete_claim_v1',args(done,f))
 for(const name of ['stripe','storage_before']){step(done,f,name,false);step(done,f,name,true)}
 rpc('admin_delete_database_v1',{p_actor:actor,p_operation:done.operationId,p_executor:f})
 for(const name of ['database_residual','storage_after']){step(done,f,name,false);step(done,f,name,true)}
 step(done,f,'auth',false);query(`DELETE FROM auth.users WHERE id=${q(done.userId)};`);step(done,f,'auth',true)
 rpc('admin_delete_finish_v1',{p_actor:actor,p_operation:done.operationId,p_executor:f}) // drop result
 assert.equal(status(done).state,'succeeded')
 assert.equal(rpc('admin_delete_claim_v1',args(done,randomUUID())).execute,false)
 mark('lost committed success reply returns stored success and never a second execution grant')
}finally{
 query('UPDATE public.admin_deletion_settings SET enabled=false;')
 for(const w of workers)if(!w.dead&&w.child.exitCode===null)await w.close().catch(()=>w.child.kill())
}
assert.equal(query("SELECT jsonb_build_object('enabled',(SELECT enabled FROM admin_deletion_settings WHERE singleton));")[0].enabled,false)
const after=sourceQuery("SELECT jsonb_build_object('oid',(SELECT oid FROM pg_database WHERE datname=current_database()),'core',md5(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure)),'authCount',(SELECT count(*) FROM auth.users),'ops',to_regclass('public.admin_deletion_operations'),'storage',to_regnamespace('storage'));")[0]
assert.deepEqual(after,before)
fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',identity:manifest,checks,sourceBefore:before,sourceAfter:after,enabledAtEnd:false,externalCalls:0,limitation:'Backend/client process termination only; no PostgreSQL server restart, OS crash, power loss or hosted parity.'},null,2))
console.log('PASS original DB unchanged; new disposable DB retained disabled; evidence '+dir)
