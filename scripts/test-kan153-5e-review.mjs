// Only the approved 5D database. All golden-input confirmations roll back.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { loadTarget, guardFor, auth, call, q, j, saveNew, bin, connection, env, parse } from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5E_GO,'ordinary-review-implementation')
const {m,query,read}=loadTarget();assert.equal(m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(m.oid,'111848')
const guard=guardFor(m),dir='coverage/kan153-5E/review-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const baselineFile='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/reference-037db89d-8e41-4f8d-a496-a07b6a130c69/baseline.json'
const baseline=JSON.parse(fs.readFileSync(baselineFile,'utf8')),checks=[],workers=[]
const pass=(name,evidence)=>{checks.push({name,status:'PASS',evidence});console.log('PASS '+name)}
const tryFn=`CREATE FUNCTION pg_temp.try_5e(command text) RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('ok',true,'value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END $f$;`
const withoutAttempt=p=>Object.fromEntries(Object.entries(p).filter(([k])=>k!=='idempotency_key'))
const rpc=(name,args,u)=>query('BEGIN;'+auth(u)+call(name,args)+'COMMIT;')[0]
const preview=(p,u)=>read('BEGIN READ ONLY;'+auth(u)+call('preview_ordinary_booking',{p_payload:withoutAttempt(p)})+'COMMIT;')[0]
const confirmPayload=(p,review,key=randomUUID())=>({...p,idempotency_key:key,review_version:1,expected_review:review})
const confirm=(p,u)=>rpc('book_transaction_atomic',{p_payload:p},u)
const tryCall=(sql,u)=>query('BEGIN;'+tryFn+auth(u)+'SELECT pg_temp.try_5e('+q(sql.replace(/;$/,''))+');ROLLBACK;')[0]
const census=u=>read(`SELECT jsonb_build_object('transactions',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'history',(SELECT count(*) FROM accounting_attachment_history WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),'receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}));`)[0]
function sqlResult(sql,u,{readOnly=false}={}) {
 const r=spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-d',m.database],{env,input:guard+(readOnly?'BEGIN READ ONLY;':'BEGIN;')+auth(u)+sql+'ROLLBACK;',encoding:'utf8',windowsHide:true,timeout:25000,maxBuffer:4e6})
 return r.status===0?{ok:true,value:parse(r.stdout)[0]}:{ok:false,code:r.stderr.match(/(?:FEL|ERROR):\s+([0-9A-Z]{5}):/)?.[1],message:r.stderr.split(/\r?\n/)[0]}
}
const allTables=read("SELECT jsonb_agg(quote_ident(tablename) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
const fingerprintSql=`SELECT jsonb_build_object('rows',(SELECT jsonb_object_agg(name,hash) FROM (${allTables.map(t=>`SELECT ${q(t)} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM public.${t} x),'')) hash`).join(' UNION ALL ')}) d),'sequences',(SELECT jsonb_agg(jsonb_build_array(schemaname,sequencename,last_value) ORDER BY schemaname,sequencename) FROM pg_sequences WHERE schemaname='public'),'authCount',(SELECT count(*) FROM auth.users),'objects',(SELECT count(*) FROM storage.objects));`
const beforePreview=read(fingerprintSql)[0],previewResults=[]
for(const c of baseline.cases) {
 const result=sqlResult(call('preview_ordinary_booking',{p_payload:withoutAttempt(c.input.payload)}),c.input.owner,{readOnly:true})
 if(c.input.expected.success || c.input.name==='attachment-missing') {
  assert.equal(result.ok,true,c.input.name+':preview '+JSON.stringify(result));assert.equal(result.value.contract,'ordinary-review-v1')
  assert.deepEqual(result.value.input,withoutAttempt(c.input.payload));assert.equal(result.value.context.user_id,c.input.owner)
 } else {assert.equal(result.ok,false,c.input.name+':preview blocked');assert.equal(result.code,c.input.expected.code,c.input.name+':preview error code')}
 previewResults.push({case:c.input.name,...result})
}
assert.deepEqual(read(fingerprintSql)[0],beforePreview,'Preview must not change any public row, physical sequence, Auth count or Storage object')
pass('47 previews in READ ONLY transactions: no row, sequence, receipt, number, Auth or Storage mutation',{previewCount:47,ready:previewResults.filter(x=>x.ok).length,blocked:previewResults.filter(x=>!x.ok).length})
saveNew(dir+'/readonly-previews.json',previewResults)

function snapshotSql(c){return `RESET ROLE;SELECT jsonb_build_object(
 'transactions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'date',date,'description',description,'amount',amount,'type',type,'vat_rate',vat_rate,'file_url',file_url,'booked',booked,'source',source) ORDER BY date,description),'[]') FROM transactions WHERE user_id=${q(c.owner)}),
 'journal',(SELECT coalesce(jsonb_agg(jsonb_build_object('transactionId',transaction_id,'accountNumber',account_number,'debit',debit,'credit',credit,'date',date,'description',description,'ver',ver_nr,'inReportPeriod',true) ORDER BY account_number,debit,credit,description),'[]') FROM journal_entries WHERE user_id=${q(c.owner)}),
 'neClassifications',(SELECT coalesce(jsonb_agg(jsonb_build_object('ne_row',ne_row,'basis',basis,'evidence',evidence,'decided_by',decided_by) ORDER BY ne_row,basis),'[]') FROM ne_sales_classifications WHERE user_id=${q(c.owner)}),
 'attachments',(SELECT coalesce(jsonb_agg(jsonb_build_object('path',path,'original_path',original_path,'previous_path',previous_path,'action',action,'actor_id',actor_id,'note',note) ORDER BY id),'[]') FROM accounting_attachment_history WHERE user_id=${q(c.owner)}),
 'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(c.owner)}),
 'annualBalances',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_period_account_balances('2026-01-01','2026-12-31')),
 'cumulativeBalances',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_cumulative_account_balances('2026-12-31')),
 'neSummary',get_ne_sales_summary(2026));`}
const reviewedEconomic=[]
for(const pr of previewResults.filter(x=>x.ok)) {
 const c=baseline.cases.find(x=>x.input.name===pr.case),p=confirmPayload(c.input.payload,pr.value)
 const [r,s]=query('BEGIN;'+auth(c.input.owner)+call('book_transaction_atomic',{p_payload:p})+snapshotSql(c.input)+'ROLLBACK;')
 assert.equal(r.success,c.input.expected.success,c.input.name+':reviewed outcome')
 if(!r.success){assert.equal(r.attempt_closed,true);assert.equal(r.review_required,true);assert.equal(r.error_code,c.input.expected.code)}
 const expected=structuredClone(c.output.snapshot);delete expected.receipts
 let actual=s
 s.transactions.forEach((tx,i)=>actual=JSON.parse(JSON.stringify(actual).replaceAll(tx.id,'transaction-'+(i+1))))
 assert.deepEqual(actual,expected,c.input.name+':reviewed economic projection equals pre-implementation oracle')
 if(r.success) {
  const planned=pr.value.journal_rows.map(row=>({accountNumber:row.account_number,debit:row.debit,credit:row.credit,date:row.date,description:row.description})).sort((a,b)=>a.accountNumber.localeCompare(b.accountNumber)||a.debit-b.debit||a.credit-b.credit)
  const written=s.journal.map(({accountNumber,debit,credit,date,description})=>({accountNumber,debit,credit,date,description}))
  assert.deepEqual(written,planned,c.input.name+':booked rows equal the reviewed rows exactly')
 }
 reviewedEconomic.push({case:pr.case,success:r.success,snapshot:actual})
}
pass('All ready reviewed inputs equal golden journal, NE, VAT/balances, attachments and numbers; planned rows equal booked rows',{cases:reviewedEconomic.length})
saveNew(dir+'/reviewed-economic.json',reviewedEconomic)

function fixture({vat=25,period='open',createPeriod=true}={}) {
 const u=randomUUID(),type='5e-'+u,p={date:'2026-05-15',description:'KAN153 5E synthetic ordinary',amount:1250,type,vat_rate:vat,input_vat_deduction_entitlement:'profile_default',file_url:null}
 query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(u)},${q('5e-'+u+'@example.invalid')});INSERT INTO profiles(id,email,company_name,vat_status,domestic_sales_vat_treatment,default_deduction_entitlement,vat_period_type,vat_management_from,foreign_purchase_reporting) VALUES(${q(u)},${q('5e-'+u+'@example.invalid')},'KAN153 5E synthetic only','registered','taxable','full','year','2025-01-01','not_required') ON CONFLICT(id) DO UPDATE SET vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement='full',vat_period_type='year',vat_management_from='2025-01-01',foreign_purchase_reporting='not_required';INSERT INTO accounts(id,user_id,name,debit_account,credit_account) VALUES(${q(type)},${q(u)},'Synthetic purchase','5420','1930');${createPeriod?`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount) VALUES(${q(u)},'2026-01-01','2026-12-31','year',${q(period)},'sololedger',${period==='open'?'NULL':'0'});`:''}COMMIT;`)
 return {u,type,p}
}
function noEconomicEffect(f) {const c=census(f.u);assert.equal(c.transactions,0);assert.equal(c.journal,0);assert.equal(c.history,0);assert.equal(c.sequence,null);return c}
const mutations=[
 ['debit-account',f=>`UPDATE accounts SET debit_account='6110' WHERE user_id=${q(f.u)};`],
 ['payment-account',f=>`UPDATE accounts SET credit_account='2018' WHERE user_id=${q(f.u)};`],
 ['category-name',f=>`UPDATE accounts SET name='Changed synthetic category' WHERE user_id=${q(f.u)};`],
 ['category-default-rate',f=>`UPDATE accounts SET default_vat_rate=12 WHERE user_id=${q(f.u)};`],
 ['category-hidden',f=>`UPDATE accounts SET hidden_from_new_booking=true WHERE user_id=${q(f.u)};`],
 ['profile-deduction',f=>`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`],
 ['profile-sales-same-economics',f=>`UPDATE profiles SET domestic_sales_vat_treatment='unknown' WHERE id=${q(f.u)};`],
 ['profile-period-setting',f=>`UPDATE profiles SET vat_period_type='quarter' WHERE id=${q(f.u)};`],
 ['profile-vat-number',f=>`UPDATE profiles SET vat_number='SE123456789001' WHERE id=${q(f.u)};`],
 ['period-status',f=>`UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id=${q(f.u)};`],
 ['year-boundary',f=>`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2026);`]
]
const stale=[]
for(const [name,mutate] of mutations) {
 const f=fixture(),review=preview(f.p,f.u),p=confirmPayload(f.p,review)
 query(mutate(f));const r=confirm(p,f.u)
 assert.equal(r.success,false,name);assert.equal(r.confirmed_rejection,true,name);assert.equal(r.attempt_closed,true,name);assert.equal(r.review_required,true,name)
 const state=noEconomicEffect(f);assert.equal(state.receipts,1)
 assert.equal(confirm(p,f.u).idempotent_replay,true);assert.deepEqual(census(f.u),state)
 stale.push({name,result:r,state})
}
for(const [name,change] of [['date',p=>({...p,date:'2026-05-16'})],['amount',p=>({...p,amount:2500})],['vat-rate',p=>({...p,vat_rate:12})],['deduction-selection',p=>({...p,input_vat_deduction_entitlement:'none'})],['description-only-whitespace',p=>({...p,description:p.description+' '})],['attachment-path',p=>({...p,file_url:p.type.slice(3)+'/planned.pdf'})]]) {
 const f=fixture(),r=confirm(confirmPayload(change(f.p),preview(f.p,f.u)),f.u)
 assert.equal(r.success,false,name);assert.equal(r.review_required,true);noEconomicEffect(f)
 stale.push({name,result:r})
}
for(const field of ['version','total_debit','journal_rows']) {
 const f=fixture(),review=preview(f.p,f.u)
 if(field==='version') review.version=2
 else if(field==='total_debit')review.total_debit+=1
 else review.journal_rows[0].debit+=1
 const r=confirm(confirmPayload(f.p,review),f.u);assert.equal(r.success,false);assert.equal(r.review_required,true);noEconomicEffect(f)
 stale.push({name:'tampered-'+field,result:r})
}
pass('20 changes/tampering cases require a fresh review, preserve all economic data, and persist exactly bound terminal rejection',{cases:stale.length})
saveNew(dir+'/stale-underlay.json',stale)

const recover=fixture(),oldReview=preview(recover.p,recover.u),old=confirmPayload(recover.p,oldReview)
query(`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(recover.u)};`)
assert.equal(confirm(old,recover.u).success,false)
query(`UPDATE profiles SET default_deduction_entitlement='full' WHERE id=${q(recover.u)};`)
assert.equal(confirm(old,recover.u).success,false,'Returning old facts cannot resurrect a closed attempt')
noEconomicEffect(recover)
const fresh=confirmPayload(recover.p,preview(recover.p,recover.u)),success=confirm(fresh,recover.u),state=census(recover.u)
assert.equal(success.success,true);assert.equal(confirm(fresh,recover.u).transaction_id,success.transaction_id);assert.deepEqual(census(recover.u),state)
query(`UPDATE accounts SET hidden_from_new_booking=true WHERE user_id=${q(recover.u)};UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(recover.u)};`)
assert.equal(confirm(fresh,recover.u).transaction_id,success.transaction_id);assert.deepEqual(census(recover.u),state)
const nonvat=fixture({vat:0,period:'closed'}),nv=confirm(confirmPayload(nonvat.p,preview(nonvat.p,nonvat.u)),nonvat.u)
assert.equal(nv.success,true,'Reviewed VAT-free booking must retain existing permission in a closed VAT period')
pass('Closed attempts cannot revive; fresh review/new key succeeds; lost-success response replays before validation; VAT-free closed-period compatibility',{recovery:state,nonvat:nv})

const A=fixture(),B=fixture(),reviewA=preview(A.p,A.u),cross=confirm(confirmPayload(B.p,reviewA),B.u)
assert.equal(cross.success,false);noEconomicEffect(A);noEconomicEffect(B)
const foreignPreview=sqlResult(call('preview_ordinary_booking',{p_payload:A.p}),B.u,{readOnly:true});assert.equal(foreignPreview.ok,false);assert.equal(foreignPreview.code,'23503')
const withKey=sqlResult(call('preview_ordinary_booking',{p_payload:{...A.p,idempotency_key:randomUUID()}}),A.u,{readOnly:true});assert.equal(withKey.code,'22023')
const unsupported=confirm({...confirmPayload(A.p,reviewA),review_version:2},A.u);assert.equal(unsupported.success,false);assert.equal(unsupported.attempt_closed,true);noEconomicEffect(A)
const rr=sqlResult("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;"+call('book_transaction_atomic',{p_payload:confirmPayload(B.p,preview(B.p,B.u))}),B.u)
assert.equal(rr.ok,false);assert.equal(rr.code,'25001');noEconomicEffect(B)
pass('User isolation, no attempt keys in preview, unsupported protocol fail-closed and reviewed RR isolation denied',{cross,foreignPreview,withKey,unsupported,rr})

// Reuse a real pre-5E durable v1 attempt, including its already committed receipt.
const legacy=JSON.parse(fs.readFileSync('coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/integration-2b8e89fb-eb3a-4ca6-b086-f0c8f612c3d5/legacy-attempt-v1.json','utf8'))
const legacyBefore=census(legacy.userId),legacyReceipt=confirm(legacy.payload,legacy.userId)
assert.equal(legacyReceipt.success,true);assert.equal(legacyReceipt.idempotent_replay,true);assert.deepEqual(census(legacy.userId),legacyBefore)
const beforeDefs=JSON.parse(fs.readFileSync('coverage/kan153-5E/45f0d7ef-1cd5-4cdd-b987-cb9b4132e134/functions-before.json','utf8'))
const deductionOwner=fixture(),deductionComparisons=[]
for(const d of ['full','none','unknown']) {
 query(`UPDATE profiles SET default_deduction_entitlement=${q(d)} WHERE id=${q(deductionOwner.u)};`)
 for(const r of [null,'','profile_default','full','none',' full ',' none ','invalid']) {
  const statement=call('resolve_purchase_input_vat_deduction',{p_user_id:deductionOwner.u,p_requested_entitlement:r})
  // Return text as JSON for the temporary protected probe.
  const sql=statement.replace('SELECT public.','SELECT to_jsonb(public.').replace(/;$/,');')
  const old=query('BEGIN;'+beforeDefs.filter(f=>['resolve_purchase_input_vat_deduction','assert_full_input_vat_deduction_allowed'].includes(f.name)).map(f=>f.definition+';').join('\n')+tryFn+auth(deductionOwner.u)+'RESET ROLE;SELECT pg_temp.try_5e('+q(sql.replace(/;$/,''))+');ROLLBACK;')[0]
  const current=query('BEGIN;'+tryFn+auth(deductionOwner.u)+'RESET ROLE;SELECT pg_temp.try_5e('+q(sql.replace(/;$/,''))+');ROLLBACK;')[0]
  assert.deepEqual(current,old,'Shared deduction wrapper parity '+d+'/'+r);deductionComparisons.push({d,r,result:current})
 }
}
pass('Pre-5E committed legacy attempt remains replayable; 24 shared purchase-deduction wrapper combinations match original',{legacyReceipt,deductionComparisons:deductionComparisons.length})

const oldFunctions=JSON.parse(fs.readFileSync('coverage/kan153-5E/45f0d7ef-1cd5-4cdd-b987-cb9b4132e134/all-functions-before.json','utf8'))
const changed=new Set(beforeDefs.map(f=>f.signature))
const actualFunctions=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text,'definer',prosecdef,'volatility',provolatile) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
for(const f of oldFunctions) {
 const actual=actualFunctions.find(x=>x.signature===f.signature);assert(actual)
 assert.equal(actual.acl,f.acl,'Existing effective ACL boundary '+f.signature)
 if(!changed.has(f.signature))assert.equal(actual.definition,f.definition,'Out-of-scope function unchanged '+f.signature)
}
const added=actualFunctions.filter(f=>!oldFunctions.some(x=>x.signature===f.signature))
assert.equal(added.length,6)
for(const f of added) {
 const rights=read(`SELECT jsonb_build_object('public',EXISTS(SELECT 1 FROM aclexplode(coalesce(proacl,acldefault('f',proowner))) a WHERE a.grantee=0 AND privilege_type='EXECUTE'),'anon',has_function_privilege('anon',oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',oid,'EXECUTE'),'service_role',has_function_privilege('service_role',oid,'EXECUTE')) FROM pg_proc WHERE oid=${q('public.'+f.signature)}::regprocedure;`)[0]
 if(f.signature==='preview_ordinary_booking(jsonb)'){assert.deepEqual(rights,{public:false,anon:false,authenticated:true,service_role:true});assert.equal(f.volatility,'s')}
 else {assert.deepEqual(rights,{public:false,anon:false,authenticated:false,service_role:false});assert.equal(f.volatility,'i');assert.equal(f.definer,false)}
}
const denied=tryCall(call('ordinary_booking_plan_v1',{p_payload:A.p,p_context:{user_id:A.u}}),A.u)
assert.equal(denied.ok,false);assert.equal(denied.code,'42501')
const protocol=read("SELECT jsonb_build_object('legacy',public.get_standard_booking_protocol(),'etapp3',public.get_kan153_attempt_protocol(),'admin',to_regclass('public.admin_deletion_settings')); ")[0]
assert.deepEqual(protocol,{legacy:1,etapp3:'kan153-3e-v1',admin:null})
pass('Exactly six existing functions changed and six scoped functions added; all old ACL preserved, pure helpers private, preview authenticated only',{added:added.map(f=>f.signature),unchanged:oldFunctions.length-changed.size,denied,protocol})

const variants=[['ordinary',{success:true}],['periodized',{success:true}],['customer_invoice',{success:true}],['customer_invoice',{success:false,outcome:'rejected',attempt_closed:true}],['foreign_closed',{success:false,outcome:'rejected',attempt_closed:true}],['asset_closed',{success:false,outcome:'rejected',attempt_closed:true}],['correction_year',{success:true}],['correction_year',{success:false,outcome:'rejected'}],['correction_year_legacy',{success:false,outcome:'legacy_closed'}]]
for(const [kind,result] of variants) query(`BEGIN;INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(A.u)},${q(randomUUID())},${q(kind)},'{}',${j(result)});ROLLBACK;`)
const closedKey=randomUUID(),request={review_version:1,expected_review:{}},bound={success:false,confirmed_rejection:true,outcome:'rejected',attempt_closed:true,review_contract:'ordinary-review-v1',attempt_user:A.u,attempt_key:closedKey,attempt_request:request}
query(`BEGIN;INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(A.u)},${q(closedKey)},'ordinary',${j(request)},${j(bound)});ROLLBACK;`)
for(const altered of [{...bound,attempt_user:B.u},{...bound,attempt_key:randomUUID()},{...bound,attempt_request:{}},{...bound,confirmed_rejection:false}]) {
 const r=query('BEGIN;'+tryFn+`SELECT pg_temp.try_5e(${q(`INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(A.u)},${q(closedKey)},'ordinary',${j(request)},${j(altered)}) RETURNING '{}'::jsonb`)});ROLLBACK;`)[0]
 assert.equal(r.ok,false);assert.equal(r.code,'23514')
}
const reserve=sqlResult(`INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(A.u)},${q(randomUUID())},'correction_year','{}','{"success":false,"outcome":"reserved"}');SET CONSTRAINTS ALL IMMEDIATE;`,A.u)
// authenticated cannot insert at all; the preexisting deferred terminal guard is
// additionally checked as the DB owner below, in a rollback transaction.
assert.equal(reserve.ok,false);assert.equal(reserve.code,'42501')
const terminal=query('BEGIN;'+tryFn+`SELECT pg_temp.try_5e(${q(`INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(A.u)},${q(randomUUID())},'correction_year','{}','{"success":false,"outcome":"reserved"}');SET CONSTRAINTS ALL IMMEDIATE;SELECT '{}'::jsonb`)});ROLLBACK;`)[0]
assert.equal(terminal.ok,false);assert.equal(terminal.code,'23514')
pass('Nine old receipt variants preserved; new terminal ordinary rejection binds owner/key/request; forged closure and unfinished reservation denied',{variants:variants.length,boundCheck:true,terminal})

class Worker {
 async open() {
  this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',m.database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false
  this.child.stdout.on('data',b=>{this.output+=b.toString();const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}})
  this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}})
  this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this
 }
 run(sql){assert(!this.pending);this.output='';const end='KAN153_5E_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('5E worker timeout'))},25000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(resolve=>this.child.once('exit',resolve));this.child.stdin.end('\\q\n');await ended}}
}
const races=[]
try {
 const one=await new Worker().open(),two=await new Worker().open()
 async function race(name,f,firstSql,secondSql,check) {
  const first=(await one.run('BEGIN;'+auth(f.u)+firstSql))[0]
  let done=false;const pending=two.run('BEGIN;'+auth(f.u)+secondSql).then(r=>{done=true;return r[0]})
  let waiting=false
  for(let i=0;i<80;i++){waiting=read(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${two.pid} AND datname=${q(m.database)};`)[0]?.waiting===true;if(waiting)break;await new Promise(r=>setTimeout(r,25))}
  assert(waiting,name+':actual lock wait');assert.equal(done,false)
  await one.run('COMMIT;');const second=await pending;await two.run('COMMIT;')
  check(first,second);races.push({name,waitObserved:true,pids:[one.pid,two.pid],state:census(f.u)})
 }
 let f=fixture(),p=confirmPayload(f.p,preview(f.p,f.u))
 await race('same reviewed key',f,call('book_transaction_atomic',{p_payload:p}),call('book_transaction_atomic',{p_payload:p}),(a,b)=>{assert.equal(a.success,true);assert.equal(b.idempotent_replay,true);assert.equal(a.transaction_id,b.transaction_id);assert.equal(census(f.u).transactions,1)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u))
 await race('profile update wins',f,`RESET ROLE;UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`,call('book_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);assert.equal(b.attempt_closed,true);noEconomicEffect(f)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u))
 await race('confirmation wins before profile update',f,call('book_transaction_atomic',{p_payload:p}),`RESET ROLE;UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`,a=>{assert.equal(a.success,true);assert.equal(census(f.u).transactions,1)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u))
 await race('category update wins',f,`RESET ROLE;UPDATE accounts SET debit_account='6110' WHERE user_id=${q(f.u)};`,call('book_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);noEconomicEffect(f)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u))
 await race('VAT month lock then period close wins',f,`RESET ROLE;SELECT public.lock_vat_months(${q(f.u)},ARRAY['2026-05-15'::date]);UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id=${q(f.u)};`,call('book_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);noEconomicEffect(f)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u))
 await race('period row update wins independently',f,`RESET ROLE;UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id=${q(f.u)};`,call('book_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);noEconomicEffect(f)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u))
 await race('year exclusive gate wins',f,`RESET ROLE;SELECT public.lock_accounting_year_boundary(${q(f.u)},true);INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2026);`,call('book_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);noEconomicEffect(f)})
 f=fixture({createPeriod:false});p=confirmPayload(f.p,preview(f.p,f.u))
 await race('profile-locked period insertion wins',f,`RESET ROLE;SELECT id FROM profiles WHERE id=${q(f.u)} FOR UPDATE;INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(f.u)},'2026-01-01','2026-12-31','year','open','sololedger');`,call('book_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);noEconomicEffect(f)})
 f=fixture();p=confirmPayload(f.p,preview(f.p,f.u));query(`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`)
 await race('terminal rejection precedes delayed duplicate',f,call('book_transaction_atomic',{p_payload:p}),call('book_transaction_atomic',{p_payload:p}),(a,b)=>{assert.equal(a.success,false);assert.equal(b.idempotent_replay,true);assert.equal(b.attempt_closed,true);assert.equal(census(f.u).receipts,1);noEconomicEffect(f)})
 pass('Nine real lock-wait races: receipts, profile/category, VAT months/rows, year gate, period insertion and late rejected duplicate',{races})
} finally {for(const w of workers)if(!w.dead)await w.close()}
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,checkGroups:checks.length,previewCount:47,reviewedEconomicCases:reviewedEconomic.length,changedCases:stale.length,races,legacyReference:baselineFile,scope:'Ordinary booking technical foundation only',hosted:false,adminActivation:false,sharedRolesChanged:false,limitations:['No UI implementation, full project regression or hosted HTTP/Auth/Storage parity','Planned attachment path is bound; object existence/history still validated by KAN128 only at confirmation']})
console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
