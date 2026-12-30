// Explicit KAN-153 3E GO: new schema-only disposable DB, no shared roles/server changes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { query as sourceQuery, literal as q, json as j } from './kan122-local-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_3E_GO,'isolated-synthetic')
const token=randomUUID(), db='sololedger_kan153_3e_20261222_'+token.slice(0,8),marker='KAN153 3E disposable synthetic only '+token
const dir='coverage/kan153-3E/db-'+token;fs.mkdirSync(dir,{recursive:true})
const migration='supabase/migrations/20261222194017_kan153_invoice_receipts_and_purchase_close.sql'
const bin='C:/Program Files/PostgreSQL/17/bin/'
const env=Object.fromEntries(['SystemRoot','WINDIR','PATH','TEMP','TMP','COMSPEC'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
Object.assign(env,{PGPASSFILE:'C:/SoloLedger/LocalTest/pgpass.conf',PGHOSTADDR:'127.0.0.1',PGSSLMODE:'disable',PGCONNECT_TIMEOUT:'5',PGCLIENTENCODING:'UTF8',PGAPPNAME:'kan153-3e-'+token})
const local=['-w','-h','localhost','-p','5432','-U','postgres']
function cli(tool,args,input){const r=spawnSync(bin+tool+'.exe',args,{env,input,encoding:'utf8',windowsHide:true,timeout:45000,maxBuffer:40e6});assert.equal(r.status,0,r.stderr||r.error?.message);return r.stdout}
const raw=(database,sql)=>cli('psql',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],sql)
const parse=s=>s.split(/\r?\n/).filter(x=>x.startsWith('{')||x.startsWith('[')).map(x=>JSON.parse(x))
const sourceFingerprint=()=>sourceQuery("SELECT jsonb_build_object('oid',(SELECT oid FROM pg_database WHERE datname=current_database()),'auth',(SELECT count(*) FROM auth.users),'standard',md5(pg_get_functiondef('public.book_transaction_atomic(jsonb)'::regprocedure)),'delete',md5(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure)));")[0]
const sourceBefore=sourceFingerprint();assert.equal(sourceBefore.oid,'69031')
assert.equal(raw('postgres',`SELECT count(*) FROM pg_database WHERE datname=${q(db)};`).trim(),'0')
const schema=cli('pg_dump',[...local,'-d','sololedger_kan117_recovery_20261027','--schema-only','--no-owner'])
cli('createdb',[...local,'--template=template0','--encoding=UTF8',db])
const identity=parse(raw(db,"SELECT jsonb_build_object('database',current_database(),'address',host(inet_server_addr()),'port',inet_server_port(),'major',current_setting('server_version_num')::int/10000,'oid',(SELECT oid FROM pg_database WHERE datname=current_database()),'user',session_user);"))[0]
assert.equal(identity.database,db);assert.equal(identity.address,'127.0.0.1');assert.equal(identity.port,5432);assert.equal(identity.major,17);assert.equal(identity.user,'postgres')
raw(db,`COMMENT ON DATABASE "${db}" IS ${q(marker)};`)
const guard=`DO $$ BEGIN IF current_database()<>${q(db)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port()<>5432 OR session_user<>'postgres' OR (SELECT oid::text FROM pg_database WHERE datname=current_database())<>${q(identity.oid)} OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN153 3E target mismatch'; END IF; END $$;`
const query=sql=>parse(raw(db,guard+sql))
query(schema)
assert.equal(query("SELECT jsonb_build_object('auth',(SELECT count(*) FROM auth.users),'adminSettings',to_regclass('public.admin_deletion_settings')); ")[0].auth,0)
fs.writeFileSync(dir+'/identity.json',JSON.stringify({...identity,marker,migration,source:'verified KAN117 schema only; no rows copied',syntheticOnly:true},null,2))
const defs=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-3E/live-rpc-before.json','utf8'))
// Current inspected economic public definitions, not historical substitutes.
query('BEGIN;'+defs.map(d=>d.definition+';').join('\n')+'COMMIT;')
query(fs.readFileSync(migration,'utf8'))
const taxSeed=fs.readFileSync('supabase/migrations/20261007160000_kan36_fixed_assets.sql','utf8')
query(taxSeed.slice(taxSeed.indexOf('INSERT INTO public.tax_rule_parameters'),taxSeed.indexOf('REVOKE ALL ON TABLE public.tax_rule_parameters')))
const checks=[],workers=[]
const pass=(name,evidence)=>{checks.push({name,evidence});console.log('PASS '+name)}
const auth=u=>`SET LOCAL ROLE authenticated;SET LOCAL request.jwt.claim.sub=${q(u)};`
const call=(name,args)=>'SELECT public.'+name+'('+Object.entries(args).map(([k,v])=>k+'=>'+(v&&typeof v==='object'?j(v):v===null?'NULL':q(v))).join(',')+');'
const rpc=(name,args,u=A)=>query('BEGIN;'+auth(u)+call(name,args)+'COMMIT;')[0]
const fails=(name,args,re,u=A)=>{const r=spawnSync(bin+'psql.exe',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',db],{env,input:guard+'BEGIN;'+auth(u)+call(name,args)+'COMMIT;',encoding:'utf8',windowsHide:true,timeout:25000});assert.notEqual(r.status,0);assert.match(r.stderr,re)}
const A=randomUUID(),B=randomUUID()
query(`INSERT INTO auth.users(id) VALUES(${q(A)}),(${q(B)});
INSERT INTO profiles(id,email,vat_status,domestic_sales_vat_treatment,vat_period_type,vat_management_from,foreign_purchase_reporting,default_deduction_entitlement)
SELECT id,'kan153-3e-'||id||'@example.invalid','registered','taxable','year','2025-01-01','required','full' FROM auth.users
ON CONFLICT(id) DO UPDATE SET vat_status=excluded.vat_status,domestic_sales_vat_treatment=excluded.domestic_sales_vat_treatment,
vat_period_type=excluded.vat_period_type,vat_management_from=excluded.vat_management_from,
foreign_purchase_reporting=excluded.foreign_purchase_reporting,default_deduction_entitlement=excluded.default_deduction_entitlement;
INSERT INTO company_payment_account_roles(user_id,role,account_number) SELECT id,'business_payment_account','1930' FROM auth.users;`)
query(`INSERT INTO accounts(id,user_id,name,debit_account,credit_account,default_vat_rate)
SELECT 'kan153-synthetic',id,'Synthetic purchase','5420','1930',25 FROM auth.users;`)
let n=0
const invoice=(extra={})=>({invoice_number:'SYN-'+(++n),customer_name:'Synthetic',customer_country:'SE',currency:'SEK',invoice_date:'2026-03-01',service_date:'2026-03-01',due_date:'2026-03-31',gross_amount:1250,vat_treatment:'taxable',vat_rate:25,attachment_url:A+'/synthetic.pdf',idempotency_key:randomUUID(),...extra})
const create=p=>rpc('create_customer_invoice_atomic',{p_payload:p})
const made=create(invoice());assert.equal(made.success,true);const id=made.invoice_id
const p=invoice();const created=create(p);assert.equal(created.success,true)
assert.equal(create(p).invoice_id,created.invoice_id);assert.equal(create(p).idempotent_replay,true)
fails('create_customer_invoice_atomic',{p_payload:{...p,gross_amount:1300}},/annat fakturaunderlag/)
const edit={p_invoice_id:id,p_payload:invoice({invoice_number:'EDIT',gross_amount:2500})};assert.equal(rpc('update_customer_invoice_unbooked_atomic',edit).success,true)
assert.equal(rpc('update_customer_invoice_unbooked_atomic',edit).idempotent_replay,true)
pass('registration/edit: exact replay and changed underlay denied')
const pay={p_invoice_id:id,p_payment_date:'2026-03-10',p_idempotency_key:randomUUID()}
const first=rpc('record_customer_invoice_payment_atomic',pay);assert.equal(first.success,true)
const replay=rpc('record_customer_invoice_payment_atomic',pay);assert.equal(replay.transaction_id,first.transaction_id);assert.equal(replay.ver_nr,first.ver_nr);assert.equal(replay.idempotent_replay,true)
fails('record_customer_invoice_payment_atomic',{...pay,p_payment_date:'2026-03-11'},/annat fakturaunderlag/)
fails('record_customer_invoice_payment_atomic',{...pay,p_invoice_id:created.invoice_id},/annat fakturaunderlag/)
fails('undo_customer_invoice_payment_atomic',{p_invoice_id:id,p_idempotency_key:pay.p_idempotency_key},/annat fakturaunderlag/)
const census=()=>query(`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions),'journal',(SELECT sum(debit-credit) FROM journal_entries),'receipts',(SELECT count(*) FROM standard_booking_idempotency));`)[0]
const beforeReplay=census();rpc('record_customer_invoice_payment_atomic',pay);assert.deepEqual(census(),beforeReplay)
pass('payment committed/lost response: same VER/result, no extra journal; invoice/date/action changes denied')
const undo={p_invoice_id:id,p_idempotency_key:randomUUID()};const undone=rpc('undo_customer_invoice_payment_atomic',undo);assert.equal(undone.success,true);assert.equal(rpc('undo_customer_invoice_payment_atomic',undo).transaction_id,undone.transaction_id)
const rec={p_invoice_id:id,p_fiscal_year:2026,p_idempotency_key:randomUUID()};const receivable=rpc('book_customer_invoice_year_end_receivable_atomic',rec);assert.equal(receivable.success,true);assert.equal(rpc('book_customer_invoice_year_end_receivable_atomic',rec).ver_nr,receivable.ver_nr)
const settlement={p_invoice_id:id,p_payment_date:'2027-01-10',p_idempotency_key:randomUUID()};const settled=rpc('settle_customer_invoice_receivable_atomic',settlement);assert.equal(settled.success,true);assert.equal(rpc('settle_customer_invoice_receivable_atomic',settlement).ver_nr,settled.ver_nr)
pass('undo/year-end/settlement receipts retain original VER/result')
const bad=invoice({gross_amount:-1});const rejected=create(bad);assert.equal(rejected.success,false);assert.equal(rejected.attempt_closed,true);assert.deepEqual(create(bad).attempt_request,rejected.attempt_request)
fails('create_customer_invoice_atomic',{p_payload:{...bad,gross_amount:100}},/annat fakturaunderlag/)
const foreignOwner=rpc('record_customer_invoice_payment_atomic',pay,B);assert.equal(foreignOwner.success,false);assert.notEqual(foreignOwner.attempt_user,A)
const legacyKey=randomUUID(),legacyInvoice=create(invoice()).invoice_id
query(`BEGIN;${auth(A)}SELECT public.record_customer_invoice_payment_atomic_core_kan153_3e(${q(legacyInvoice)},'2026-03-09',${q(legacyKey)});COMMIT;`.replace(auth(A),`SET LOCAL request.jwt.claim.sub=${q(A)};`))
fails('record_customer_invoice_payment_atomic',{p_invoice_id:legacyInvoice,p_payment_date:'2026-03-09',p_idempotency_key:legacyKey},/äldre fakturaförsök/)
pass('durable confirmed rejection, two-owner isolation and legacy receipt fails closed')
const foreignFixture=JSON.parse(fs.readFileSync('coverage/kan153-3D/browser-2026-12-22T19-31-46.872Z/result.json','utf8')).calls.find(c=>c.name.startsWith('book_vat')).args.p_payload
const assetFixture={date:'2026-03-10',description:'Synthetic asset',supplier_country:'SE',idempotency_key:randomUUID(),payment_account_role:'business_payment_account',vat_deduction_entitlement:'full',booking_contract_version:'kan62-rule-contract-v1',expected_threshold_basis_amount:100,expected_prior_asset_ids:[],expected_reclassification_amount:0,gross_amount:125,vat_rate:25,connection_assessment:'standalone',acquisition_group_id:null,acquisition_group_name:null,connected_asset_ids:[],planned_group_basis_amount:null,useful_life_answer:null}
for(const [kind,name,fixture] of [['foreign','book_vat_v2_eu_service_reverse_charge_atomic',foreignFixture],['asset','book_fixed_asset_acquisition_atomic',assetFixture]]) {
 const payload={...fixture,idempotency_key:randomUUID(),file_url:null}
 if(kind==='asset')delete payload.file_url
 const closed=rpc('close_purchase_attempt_kan153',{p_kind:kind,p_payload:payload});assert.equal(closed.attempt_closed,true)
 assert.deepEqual(rpc(name,{p_payload:payload}),closed,'delayed request must return same durable closed receipt')
 fails(name,{p_payload:{...payload,description:'changed'}},/annat underlag/)
 const good={...payload,idempotency_key:randomUUID()};const booked=rpc(name,{p_payload:good});assert.equal(booked.success,true)
 const closeBooked=rpc('close_purchase_attempt_kan153',{p_kind:kind,p_payload:good});assert.equal(closeBooked.success,true);assert.equal(closeBooked.transaction_id,booked.transaction_id)
 assert.equal(rpc(name,{p_payload:good}).idempotent_replay,true)
 pass(kind+': close without booking durably denies late/repeated call; committed receipt wins close', {booked,closed})
}
class Worker {
 async open(){this.child=spawn(bin+'psql.exe',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',db],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false
 this.child.stdout.on('data',b=>{this.output+=b.toString();const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}})
 this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}})
 this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this}
 run(sql){assert(!this.pending);this.output='';const end='KAN153_3E_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('worker timeout'))},20000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');this.child.stdin.end('\\q\n')}}
}
try {
 const workersPair=[await new Worker().open(),await new Worker().open()], [a,b]=workersPair
 async function race(firstName,firstArgs,secondName,secondArgs){await a.run('BEGIN;'+auth(A)+call(firstName,firstArgs));let done=false;const pending=b.run('BEGIN;'+auth(A)+call(secondName,secondArgs)).then(r=>{done=true;return r})
 let waiting=false;for(let i=0;i<60;i++){if(query(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${b.pid} AND datname=${q(db)};`)[0]?.waiting){waiting=true;break}await new Promise(r=>setTimeout(r,25))}
 assert(waiting);assert(!done);await a.run('COMMIT;');const result=(await pending)[0];await b.run('COMMIT;');return result}
 const raceInvoice=create(invoice()).invoice_id, args={p_invoice_id:raceInvoice,p_payment_date:'2026-03-12',p_idempotency_key:randomUUID()}
 assert.equal((await race('record_customer_invoice_payment_atomic',args,'record_customer_invoice_payment_atomic',args)).idempotent_replay,true)
 for(const [kind,name,fixture] of [['foreign','book_vat_v2_eu_service_reverse_charge_atomic',foreignFixture],['asset','book_fixed_asset_acquisition_atomic',assetFixture]]) {
  const p={...fixture,idempotency_key:randomUUID()}
  const r=await race('close_purchase_attempt_kan153',{p_kind:kind,p_payload:p},name,{p_payload:p});assert.equal(r.attempt_closed,true)
  const p2={...p,idempotency_key:randomUUID()};const r2=await race(name,{p_payload:p2},'close_purchase_attempt_kan153',{p_kind:kind,p_payload:p2});assert.equal(r2.success,true)
 }
 pass('actual concurrent transactions: same invoice key replay; both purchase close/write orderings',{pids:[a.pid,b.pid],lockWaitObserved:true})
 for(const w of workersPair)await w.close()
 // Core bodies are exact deployed definitions, including every validation/calculation/journal row.
 for(const d of defs.filter(d=>d.proname.includes('customer_invoice'))) {
  const actual=query(`SELECT jsonb_build_object('def',pg_get_functiondef(${q('public.'+d.proname+'_core_kan153_3e('+d.args.split(', ').map(x=>x.split(' ').slice(1).join(' ')).join(',')+')')}::regprocedure));`)[0].def
  const expected=d.definition.replace('public.'+d.proname+'(','public.'+d.proname+'_core_kan153_3e(').replaceAll('\r\n','\n')
   .replace(/  v_existing := public.customer_invoice_booking_replay\(v_user_id, p_idempotency_key\);\n  IF v_existing IS NOT NULL THEN\n    RETURN v_existing;\n  END IF;\n/,'  -- Replay belongs to the locked exact-request wrapper.\n')
  assert.equal(actual.replaceAll('\r\n','\n'),expected)
 }
 assert.equal(census().journal,0)
 const permissions=query(`SELECT jsonb_build_object('anon',has_function_privilege('anon','public.close_purchase_attempt_kan153(text,jsonb)','EXECUTE'),'core',has_function_privilege('authenticated','public.record_customer_invoice_payment_atomic_core_kan153_3e(uuid,date,uuid)','EXECUTE'),'insert',has_table_privilege('authenticated','public.standard_booking_idempotency','INSERT'));`)[0];assert.deepEqual(permissions,{anon:false,core:false,insert:false})
 assert.deepEqual(sourceFingerprint(),sourceBefore)
 pass('economic cores exact; balanced journal, private grants and original source DB unchanged')
 fs.writeFileSync(dir+'/result.json',JSON.stringify({checks,identity,marker,syntheticOnly:true,noHostedCalls:true},null,2));console.log('Evidence '+dir)
} finally {for(const w of workers)if(!w.dead){try{await w.close()}catch{w.child.kill()}}}
