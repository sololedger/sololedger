// Explicit local-only KAN153 3F.1 GO. New disposable schema-only DB, no resets.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { literal as q, json as j } from './kan122-local-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_3F1_GO,'isolated-synthetic')
const token=randomUUID(),db='sololedger_kan153_3f1_20261223_'+token.slice(0,8),marker='KAN153 3F1 disposable synthetic only '+token
const dir='coverage/kan153-3F1/db-'+token;fs.mkdirSync(dir,{recursive:true})
const migration='supabase/migrations/20261223072138_kan153_correction_year_receipts.sql',source='sololedger_kan153_3e_20261222_98dbe155'
const bin='C:/Program Files/PostgreSQL/17/bin/'
const env=Object.fromEntries(['SystemRoot','WINDIR','PATH','TEMP','TMP','COMSPEC'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
Object.assign(env,{PGPASSFILE:'C:/SoloLedger/LocalTest/pgpass.conf',PGHOSTADDR:'127.0.0.1',PGSSLMODE:'disable',PGCONNECT_TIMEOUT:'5',PGCLIENTENCODING:'UTF8',PGAPPNAME:'kan153-3f1-'+token})
const local=['-w','-h','localhost','-p','5432','-U','postgres']
function cli(tool,args,input){const r=spawnSync(bin+tool+'.exe',args,{env,input,encoding:'utf8',windowsHide:true,timeout:45000,maxBuffer:40e6});assert.equal(r.status,0,r.stderr||r.error?.message);return r.stdout}
const raw=(database,sql)=>cli('psql',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],sql)
const parse=s=>s.split(/\r?\n/).filter(x=>x.startsWith('{')||x.startsWith('[')).map(x=>JSON.parse(x))
const identitySql="SELECT jsonb_build_object('database',current_database(),'address',host(inet_server_addr()),'port',inet_server_port(),'major',current_setting('server_version_num')::int/10000,'oid',(SELECT oid FROM pg_database WHERE datname=current_database()),'user',session_user,'marker',(SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()),'foreign',(SELECT count(*) FROM pg_foreign_server),'subscriptions',(SELECT count(*) FROM pg_subscription));"
const sourceId=parse(raw(source,identitySql))[0]
assert.equal(sourceId.database,source);assert.equal(sourceId.oid,'95696');assert.equal(sourceId.address,'127.0.0.1');assert.equal(sourceId.port,5432);assert.equal(sourceId.major,17);assert.equal(sourceId.user,'postgres');assert.equal(sourceId.marker,'KAN153 3E disposable synthetic only 98dbe155-e9c2-4477-bf74-df5a089db093');assert.equal(sourceId.foreign,0);assert.equal(sourceId.subscriptions,0)
const fingerprint=()=>raw(source,"SELECT jsonb_build_object('auth',(SELECT count(*) FROM auth.users),'receipts',(SELECT count(*) FROM standard_booking_idempotency),'correction',md5(pg_get_functiondef('public.create_correction_transaction_atomic(uuid)'::regprocedure)),'year',md5(pg_get_functiondef('public.close_year_atomic(integer)'::regprocedure)));")
const sourceBefore=fingerprint()
assert.equal(raw('postgres',`SELECT count(*) FROM pg_database WHERE datname=${q(db)};`).trim(),'0')
const schema=cli('pg_dump',[...local,'-d',source,'--schema-only','--no-owner'])
cli('createdb',[...local,'--template=template0','--encoding=UTF8',db])
let identity=parse(raw(db,identitySql))[0]
assert.equal(identity.database,db);assert.equal(identity.address,'127.0.0.1');assert.equal(identity.port,5432);assert.equal(identity.user,'postgres');assert.equal(identity.major,17)
raw(db,`COMMENT ON DATABASE "${db}" IS ${q(marker)};`)
const guard=`DO $$ BEGIN IF current_database()<>${q(db)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port()<>5432 OR session_user<>'postgres' OR (SELECT oid::text FROM pg_database WHERE datname=current_database())<>${q(identity.oid)} OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN153 3F1 target mismatch'; END IF; END $$;`
const query=sql=>parse(raw(db,guard+sql))
query(schema)
assert.equal(query("SELECT jsonb_build_object('auth',(SELECT count(*) FROM auth.users));")[0].auth,0)
const defs=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-3F1/live-rpc-before.json','utf8'))
query('BEGIN;'+defs.map(d=>d.definition+';').join('\n')+'COMMIT;')
// KAN100 redefinition is needed only if the schema-only source lacks current
// related definitions; this source already contains the approved 3E schema.
const economicBefore=query("SELECT jsonb_object_agg(p.proname,pg_get_functiondef(p.oid)) FROM pg_proc p WHERE oid IN ('public.create_correction_transaction_atomic(uuid)'::regprocedure,'public.close_year_atomic(integer)'::regprocedure,'public.close_year_unchecked_inventory(integer)'::regprocedure);")[0]
query(fs.readFileSync(migration,'utf8'))
const tax=fs.readFileSync('supabase/migrations/20261007160000_kan36_fixed_assets.sql','utf8')
query(tax.slice(tax.indexOf('INSERT INTO public.tax_rule_parameters'),tax.indexOf('REVOKE ALL ON TABLE public.tax_rule_parameters')))
identity={...identity,marker,migration};fs.writeFileSync(dir+'/identity.json',JSON.stringify(identity,null,2))
const checks=[],workers=[];const pass=(name,evidence)=>{checks.push({name,evidence});console.log('PASS '+name)}
const auth=u=>`SET LOCAL ROLE authenticated;SET LOCAL request.jwt.claim.sub=${q(u)};`
const call=(name,args)=>'SELECT public.'+name+'('+Object.entries(args).map(([k,v])=>k+'=>'+(v&&typeof v==='object'?j(v):typeof v==='boolean'?(v?'true':'false'):v===null?'NULL':q(v))).join(',')+');'
const rpc=(name,args,u)=>query('BEGIN;'+auth(u)+call(name,args)+'COMMIT;')[0]
function fails(name,args,re,u){const r=spawnSync(bin+'psql.exe',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',db],{env,input:guard+'BEGIN;'+auth(u)+call(name,args)+'COMMIT;',encoding:'utf8',windowsHide:true,timeout:25000});assert.notEqual(r.status,0);assert.match(r.stderr,re)}
function owner(){const u=randomUUID();query(`INSERT INTO auth.users(id) VALUES(${q(u)});
 INSERT INTO profiles(id,email,vat_status,domestic_sales_vat_treatment,vat_period_type,vat_management_from,foreign_purchase_reporting,default_deduction_entitlement)
 VALUES(${q(u)},${q('kan153-3f1-'+u+'@example.invalid')},'registered','taxable','year','2025-01-01','required','full')
 ON CONFLICT(id) DO UPDATE SET vat_status='registered',domestic_sales_vat_treatment='taxable',vat_period_type='year',vat_management_from='2025-01-01',foreign_purchase_reporting='required',default_deduction_entitlement='full';
 INSERT INTO accounts(id,user_id,name,debit_account,credit_account,default_vat_rate) VALUES('kan153-3f1',${q(u)},'Synthetic purchase','5420','1930',0);
 INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES(${q(u)},'business_payment_account','1930');
 INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount) VALUES(${q(u)},'2025-01-01','2025-12-31','year','closed','sololedger',0),(${q(u)},'2026-01-01','2026-12-31','year','open','sololedger',NULL);`);return u}
function fixture(u,options={}){const tx=randomUUID(),date=options.date||'2025-06-01',ver=query(`BEGIN;SET LOCAL request.jwt.claim.sub=${q(u)};SELECT jsonb_build_object('ver',public.get_next_ver_nr(${q(u)}));COMMIT;`)[0].ver;
 query(`BEGIN;SET LOCAL request.jwt.claim.sub=${q(u)};INSERT INTO transactions(id,user_id,date,description,amount,type,vat_rate,booked,source${options.group?',periodization_group_id,is_periodized_reversal':''}) VALUES(${q(tx)},${q(u)},${q(date)},'Synthetic original',${options.vat?125:100},'kan153-3f1',${options.vat?25:0},true,'manual'${options.group?','+q(options.group)+','+(options.reversal?'true':'false'):''});
 INSERT INTO journal_entries(user_id,transaction_id,ver_nr,date,account_number,debit,credit) VALUES(${q(u)},${q(tx)},${q(ver)},${q(date)},${q(options.opening?'1930':'5420')},100,0),(${q(u)},${q(tx)},${q(ver)},${q(date)},${q(options.opening?'2018':'1930')},0,${options.vat?125:100})${options.vat?`,(${q(u)},${q(tx)},${q(ver)},${q(date)},'2641',25,0)`:''};COMMIT;`)
 return {kind:'correction',transactionId:tx,verNr:ver}}
const year={kind:'yearLock',year:2025}
const args=(target,key=randomUUID())=>({p_key:key,p_action:target.kind,p_target:target})
const perform=(a,u)=>rpc('perform_correction_year_attempt_kan153',a,u)
const resolve=(a,u,legacy=false)=>rpc('resolve_correction_year_attempt_kan153',{...a,p_legacy:legacy},u)
const census=u=>query(`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'locks',(SELECT count(*) FROM closed_years WHERE user_id=${q(u)}),'balance',(SELECT sum(debit-credit) FROM journal_entries WHERE user_id=${q(u)}));`)[0]
const A=owner(),B=owner();const t=fixture(A),a=args(t),before=census(A),good=perform(a,A)
assert.equal(good.success,true);assert.equal(good.corrects_ver_nr,t.verNr);assert.equal(good.attempt_key,a.p_key);assert.deepEqual(good.attempt_target,t)
const after=census(A);assert.equal(after.tx,before.tx+1);assert.equal(after.balance,0)
assert.equal(resolve(a,A).ver_nr,good.ver_nr);assert.equal(perform(a,A).transaction_id,good.transaction_id);assert.deepEqual(census(A),after)
fails('perform_correction_year_attempt_kan153',{...a,p_target:{...t,verNr:999}},/annat mål/,A)
fails('resolve_correction_year_attempt_kan153',{...args(year,a.p_key),p_legacy:false},/annat mål/,A)
const foreign=perform(a,B);assert.equal(foreign.success,false);assert.equal(foreign.attempt_user,B);assert.notEqual(foreign.transaction_id,good.transaction_id)
pass('bound correction success/lost response/replay; changed target/action denied; owner isolation',{good})
const duplicate=perform(args(t),A);assert.equal(duplicate.success,false);assert.match(duplicate.message,/redan korrigerats/)
const closedKey=args(fixture(A)),closed=resolve(closedKey,A);assert.equal(closed.outcome,'rejected');assert.equal(perform(closedKey,A).outcome,'rejected')
pass('existing correction is rejection for new attempt; close without effect blocks delayed perform')
// Economic output comparison: execute the exact original path and the wrapper
// in separate rollback transactions over the SAME fixture and sequence state.
const compareTarget=fixture(A)
const normalized=u=>`SELECT jsonb_build_object('tx',(SELECT jsonb_agg(jsonb_build_array(date,description,amount,type,vat_rate,booked,is_correction,corrects_ver_nr,source) ORDER BY date,description) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT jsonb_agg(jsonb_build_array(date,account_number,debit,credit,ver_nr) ORDER BY date,ver_nr,account_number) FROM journal_entries WHERE user_id=${q(u)}),'closed',(SELECT jsonb_agg(year ORDER BY year) FROM closed_years WHERE user_id=${q(u)}));`
const economic=(name,parameters,u)=>query('BEGIN;'+auth(u)+call(name,parameters)+'RESET ROLE;'+normalized(u)+'ROLLBACK;').at(-1)
assert.deepEqual(economic('create_correction_transaction_atomic',{p_original_tx_id:compareTarget.transactionId},A),economic('perform_correction_year_attempt_kan153',args(compareTarget),A))
const group=randomUUID(),main=fixture(A,{group}),rev=fixture(A,{group,reversal:true,date:'2026-01-01'})
assert.deepEqual(economic('create_correction_transaction_atomic',{p_original_tx_id:main.transactionId},A),economic('perform_correction_year_attempt_kan153',args(main),A))
pass('normal and periodized correction: exact same economic journal and original/reversal package')
const R=owner(),rg=randomUUID(),rmain=fixture(R,{group:rg}),rrev=fixture(R,{group:rg,reversal:true,date:'2026-01-01'})
rpc('create_correction_transaction_atomic',{p_original_tx_id:rrev.transactionId},R)
const rollbackBefore=census(R),rolled=perform(args(rmain),R);assert.equal(rolled.success,false);assert.deepEqual(census(R),rollbackBefore)
pass('late periodized duplicate failure rolls back the complete economic subtransaction before durable rejection')
const VAT=owner(),vatTarget=fixture(VAT,{vat:true,date:'2026-03-01'})
assert.deepEqual(economic('create_correction_transaction_atomic',{p_original_tx_id:vatTarget.transactionId},VAT),economic('perform_correction_year_attempt_kan153',args(vatTarget),VAT))
const vatBooked=perform(args(vatTarget),VAT);assert.equal(vatBooked.success,true)
const vatState=query(`SELECT jsonb_build_object('vat',sum(debit-credit) FILTER(WHERE account_number='2641'),'result',sum(credit-debit) FILTER(WHERE account_number LIKE '5%'),'bank',sum(debit-credit) FILTER(WHERE account_number='1930')) FROM journal_entries WHERE user_id=${q(VAT)};`)[0];assert.deepEqual(vatState,{vat:0,result:0,bank:0})
const blockedVatTarget=fixture(VAT,{vat:true,date:'2026-04-01'})
query(`UPDATE vat_periods SET status='declared',closing_amount=0,declared_at=now() WHERE user_id=${q(VAT)} AND period_end='2026-12-31';`)
const blockedVat=perform(args(blockedVatTarget),VAT);assert.equal(blockedVat.success,false);assert.match(blockedVat.details,/KAN124_/)
pass('VAT correction unchanged: exact journal, zero VAT/result/bank net; declared-period KAN124 rejection retained',{vatState})
const Y=owner();fixture(Y,{opening:true});const ya=args(year),yb=census(Y),ygood=perform(ya,Y)
assert.equal(ygood.success,true);assert.equal(ygood.year,2025);assert.equal(census(Y).locks,yb.locks+1);assert.equal(resolve(ya,Y).closed_at,ygood.closed_at);assert.equal(perform(ya,Y).idempotent_replay,true)
assert.equal(perform(args(year),Y).success,false)
const YC=owner();fixture(YC,{opening:true})
assert.deepEqual(economic('close_year_atomic',{p_year:2025},YC),economic('perform_correction_year_attempt_kan153',args(year),YC))
pass('year close exact same economic state, bound receipt/replay; existing year is not new success',{ygood})
for(const target of [{kind:'yearLock',year:2026},{kind:'yearLock',year:2027}]) {const rejected=perform(args(target),YC);assert.equal(rejected.success,false);assert.match(rejected.message,/inte avslutat/)}
const V=owner();fixture(V,{opening:true});query(`UPDATE vat_periods SET status='open',closing_amount=NULL WHERE user_id=${q(V)} AND period_end='2025-12-31';`)
assert.equal(perform(args(year),V).success,false);assert.equal(census(V).locks,0)
const L=owner(),lockedTx=fixture(L,{date:'2026-01-01'});query(`INSERT INTO closed_years(user_id,year) VALUES(${q(L)},2026);`)
assert.equal(perform(args(lockedTx),L).success,false)
pass('calendar/current/future, open VAT and locked correction-year guards unchanged')
// Legacy closure does not attribute historical effect. Fences protect old RPCs
// and old in-flight code at INSERT, while fresh v2 attempts still validate normally.
for(const present of [false,true]) {
 const u=owner(),target=fixture(u),legacy=args(target)
 if(present)rpc('create_correction_transaction_atomic',{p_original_tx_id:target.transactionId},u)
 const old=resolve(legacy,u,true);assert.equal(old.outcome,'legacy_closed');assert.equal(old.success,false);assert.equal(old.legacy_state,present?'effect_present':'effect_absent')
 assert.equal(resolve(legacy,u,true).idempotent_replay,true)
 fails('create_correction_transaction_atomic',{p_original_tx_id:target.transactionId},present?/redan korrigerats/:/äldre försök/,u)
 if(!present)assert.equal(perform(args(target),u).success,true)
}
for(const present of [false,true]) {
 const u=owner();fixture(u,{opening:true});if(present)rpc('close_year_atomic',{p_year:2025},u)
 const old=resolve(args(year),u,true);assert.equal(old.legacy_state,present?'effect_present':'effect_absent');assert.equal(old.outcome,'legacy_closed')
 fails('close_year_atomic',{p_year:2025},present?/redan låst/:/äldre försök/,u)
 if(!present)assert.equal(perform(args(year),u).success,true)
}
const unknownLegacy=resolve(args({kind:'correction',transactionId:randomUUID(),verNr:123}),A,true);assert.equal(unknownLegacy.legacy_state,'review_required')
const privateLegacy=resolve(args(t),B,true);assert.equal(privateLegacy.legacy_state,'review_required')
const P=owner(),pg=randomUUID(),pmain=fixture(P,{group:pg}),prev=fixture(P,{group:pg,reversal:true,date:'2026-01-01'})
assert.equal(resolve(args(prev),P,true).legacy_state,'effect_absent')
assert.equal(perform(args(pmain),P).success,true,'same private reservation permits the complete validated reversal package through a legacy fence')
pass('legacy missing/present/unknown target safely closed; late legacy writes denied; fresh bound attempts allowed')
const I=owner(),invoice=rpc('create_customer_invoice_atomic',{p_payload:{invoice_number:'SYN-INTEGRATION',customer_name:'Synthetic',customer_country:'SE',currency:'SEK',invoice_date:'2026-03-01',service_date:'2026-03-01',due_date:'2026-03-31',gross_amount:1250,vat_treatment:'taxable',vat_rate:25,attachment_url:I+'/synthetic.pdf',idempotency_key:randomUUID()}},I)
assert.equal(invoice.success,true)
const paid=rpc('record_customer_invoice_payment_atomic',{p_invoice_id:invoice.invoice_id,p_payment_date:'2026-03-10',p_idempotency_key:randomUUID()},I);assert.equal(paid.success,true)
assert.equal(resolve(args({kind:'correction',transactionId:paid.transaction_id,verNr:paid.ver_nr}),I,true).outcome,'legacy_closed')
const undone=rpc('undo_customer_invoice_payment_atomic',{p_invoice_id:invoice.invoice_id,p_idempotency_key:randomUUID()},I);assert.equal(undone.success,true)
pass('legacy generic-correction fence does not interfere with dedicated invoice payment undo')
class Worker {
 async open(){this.child=spawn(bin+'psql.exe',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',db],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false
 this.child.stdout.on('data',b=>{this.output+=b.toString();const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}})
 this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}})
 this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this}
 run(sql){assert(!this.pending);this.output='';const end='KAN153_3F1_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('worker timeout'))},20000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');this.child.stdin.end('\\q\n')}}
}
try {
 const [one,two]=[await new Worker().open(),await new Worker().open()]
 async function race(u,name1,args1,name2,args2){const first=(await one.run('BEGIN;'+auth(u)+call(name1,args1)))[0];let done=false;const pending=two.run('BEGIN;'+auth(u)+call(name2,args2)).then(r=>{done=true;return r})
 let waiting=false;for(let i=0;i<60;i++){if(query(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${two.pid} AND datname=${q(db)};`)[0]?.waiting){waiting=true;break}await new Promise(r=>setTimeout(r,25))}
 assert(waiting);assert(!done);await one.run('COMMIT;');const second=(await pending)[0];await two.run('COMMIT;');return[first,second]}
 for(const kind of ['correction','yearLock']) {
  for(const order of ['same','perform-resolve','resolve-perform']) {
   const u=owner(),target=kind==='correction'?fixture(u):year;if(kind==='yearLock')fixture(u,{opening:true})
   const p=args(target),res={...p,p_legacy:false},pre=census(u)
   const [r1,r2]=await race(u,order==='resolve-perform'?'resolve_correction_year_attempt_kan153':'perform_correction_year_attempt_kan153',order==='resolve-perform'?res:p,
    order==='perform-resolve'?'resolve_correction_year_attempt_kan153':'perform_correction_year_attempt_kan153',order==='perform-resolve'?res:p)
   assert.equal(r2.success,r1.success);assert.equal(r2.attempt_key,r1.attempt_key);assert.equal(r2.idempotent_replay,true)
   const post=census(u);if(order==='resolve-perform')assert.deepEqual(post,pre);else assert.equal(kind==='correction'?post.tx-pre.tx:post.locks-pre.locks,1)
  }
 }
 pass('actual lock waits: same key, perform/resolve and resolve/perform for both actions')
 // Legacy action finishes before exclusive reconciliation: observed effect is
 // reported without false attempt attribution.
 const u=owner(),target=fixture(u),legacy=args(target)
 const [old,receipt]=await race(u,'create_correction_transaction_atomic',{p_original_tx_id:target.transactionId},'resolve_correction_year_attempt_kan153',{...legacy,p_legacy:true})
 assert.equal(old.success,true);assert.equal(receipt.legacy_state,'effect_present');assert.equal(receipt.outcome,'legacy_closed')
 pass('legacy in-flight action finishes before exclusive close; existing state remains unattributed')
 const lockedLegacyOwner=owner();fixture(lockedLegacyOwner,{opening:true})
 const [oldYear,yearReceipt]=await race(lockedLegacyOwner,'close_year_atomic',{p_year:2025},'resolve_correction_year_attempt_kan153',{...args(year),p_legacy:true})
 assert.equal(oldYear.success,true);assert.equal(yearReceipt.legacy_state,'effect_present');assert.equal(yearReceipt.outcome,'legacy_closed')
 pass('legacy year close in flight: exclusive gate preserves the same unattributed resolution')
 for(const kind of ['correction','yearLock']) {
  const u=owner(),target=kind==='correction'?fixture(u):year;if(kind==='yearLock')fixture(u,{opening:true})
  const late=await new Worker().open(),p=args(target)
  await one.run('BEGIN;'+auth(u)+call('resolve_correction_year_attempt_kan153',{...p,p_legacy:true}))
  let finished=false
  const denied=late.run('BEGIN;'+auth(u)+call(kind==='correction'?'create_correction_transaction_atomic':'close_year_atomic',kind==='correction'?{p_original_tx_id:target.transactionId}:{p_year:2025})).then(()=>{throw Error('Legacy request unexpectedly succeeded')},e=>{finished=true;return e})
  let waiting=false;for(let i=0;i<60;i++){if(query(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${late.pid} AND datname=${q(db)};`)[0]?.waiting){waiting=true;break}await new Promise(r=>setTimeout(r,25))}
  assert(waiting);assert(!finished);await one.run('COMMIT;');assert.match((await denied).message,/äldre försök/)
  assert.equal(perform(args(target),u).success,true)
 }
 pass('actual lock waits: legacy close wins before both delayed old RPCs; fresh bound attempts remain usable')
 for(const w of [one,two])await w.close()
 // No reserved result may be committed, even through a future buggy private path.
 const bad=spawnSync(bin+'psql.exe',[...local,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',db],{env,input:guard+`BEGIN;INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(A)},${q(randomUUID())},'correction_year','{}','{"success":false,"outcome":"reserved"}');COMMIT;`,encoding:'utf8',windowsHide:true});assert.notEqual(bad.status,0);assert.match(bad.stderr,/slutligt kvitto/)
 const rights=query("SELECT jsonb_build_object('anon',has_function_privilege('anon','public.perform_correction_year_attempt_kan153(uuid,text,jsonb)','EXECUTE'),'internal',has_function_privilege('authenticated','public.correction_year_attempt_internal_kan153(uuid,text,jsonb,text)','EXECUTE'),'trigger',has_function_privilege('authenticated','public.guard_legacy_correction_year_kan153()','EXECUTE'),'insert',has_table_privilege('authenticated','public.standard_booking_idempotency','INSERT'),'update',has_table_privilege('service_role','public.standard_booking_idempotency','UPDATE')); ")[0]
 assert.deepEqual(rights,{anon:false,internal:false,trigger:false,insert:false,update:false})
 const economicAfter=query("SELECT jsonb_object_agg(p.proname,pg_get_functiondef(p.oid)) FROM pg_proc p WHERE oid IN ('public.create_correction_transaction_atomic(uuid)'::regprocedure,'public.close_year_atomic(integer)'::regprocedure,'public.close_year_unchecked_inventory(integer)'::regprocedure);")[0];assert.deepEqual(economicAfter,economicBefore)
 assert.equal(query("SELECT jsonb_build_object('reserved',count(*)) FROM standard_booking_idempotency WHERE result->>'outcome'='reserved';")[0].reserved,0)
 assert.equal(fingerprint(),sourceBefore)
 pass('atomic terminal receipt invariant, private grants, unchanged economic definitions and source DB',{rights})
 const receiptCount=query(`SELECT jsonb_build_object('count',count(*)) FROM standard_booking_idempotency WHERE user_id=${q(A)};`)[0].count
 assert(receiptCount>0)
 const deleted=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(A)});SELECT jsonb_build_object('receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(A)}));ROLLBACK;`).at(-1);assert.equal(deleted.receipts,0)
 assert.equal(query(`SELECT jsonb_build_object('count',count(*)) FROM standard_booking_idempotency WHERE user_id=${q(A)};`)[0].count,receiptCount)
 pass('existing atomic deletion lifecycle removes new receipts/fences; rollback preserves fixtures',{receiptCount})
 fs.writeFileSync(dir+'/result.json',JSON.stringify({checks,identity,marker,syntheticOnly:true,noHostedCalls:true},null,2));console.log('Evidence '+dir)
} finally {for(const w of workers)if(!w.dead){try{await w.close()}catch{w.child.kill()}}}
