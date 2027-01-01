// Existing disposable audit database only. Every DDL/fixture change rolls back.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {raw,parse,q,j,auth,identitySql,env,bin,connection} from './kan153-5d-db.mjs'
import {read,uuid} from '../docs/reviews/KAN-157/local.mjs'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
import {build} from 'esbuild'
const bundle=async file=>{const r=await build({entryPoints:['src/lib/'+file+'.ts'],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'))}
const {calculateNeReport}=await bundle('neCalculation')
const {parseNeSalesSummary}=await bundle('neSalesClassification')
const {validateNeSourceSnapshot}=await bundle('neSourceSnapshot')
const {calculateDashboard}=await bundle('calculations')
const database='sololedger_kan153_9c_20261229_0c4b6c76'
const identity=read(identitySql)[0]
const guard=`DO $identity$ BEGIN IF current_database()<>${q(database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM '116922' OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM 'KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f' OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN161 identity mismatch'; END IF; END $identity$;`
const priorMigration=fs.readFileSync('supabase/migrations/20270101130000_kan159_vat_closing_rounding.sql','utf8')
const migration=fs.readFileSync('supabase/migrations/20270101180000_kan161_invoice_year_end_guards.sql','utf8')
const snapshot=()=>read(`SELECT jsonb_build_object('users',(select count(*) from auth.users),'journal',(select count(*) from journal_entries),'functions',(select jsonb_object_agg(oid::regprocedure::text,jsonb_build_array(md5(pg_get_functiondef(oid)),proacl::text,proowner)) from pg_proc where pronamespace='public'::regnamespace and prokind='f'));`)
const before=snapshot()
function run(sql){return parse(raw(database,guard+'\nBEGIN;\n'+priorMigration+'\n'+migration+'\n'+sql+'\nSET CONSTRAINTS ALL IMMEDIATE;\nROLLBACK;'))}
const actions={create:'create_customer_invoice_atomic',pay:'record_customer_invoice_payment_atomic',undo:'undo_customer_invoice_payment_atomic',book:'book_customer_invoice_year_end_receivable_atomic',settle:'settle_customer_invoice_receivable_atomic'}
function fixture(year=2026,advance=false){
 const u=uuid(),i=uuid(),period=uuid(),file=u+'/synthetic.pdf'
 const payload={invoice_number:'KAN161-'+i,customer_name:'Syntetisk kund',customer_country:'SE',currency:'SEK',invoice_date:year+'-12-10',service_date:(advance?year+1:year)+(advance?'-01-15':'-12-10'),due_date:(year+1)+'-01-20',gross_amount:advance?7500:1250,vat_treatment:'taxable',vat_rate:25,attachment_url:file}
 const seed=`INSERT INTO auth.users(id,email) VALUES('${u}','${u}@example.invalid');
 UPDATE profiles SET company_name='KAN161 syntetisk',vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement='full',vat_period_type='year',vat_management_from='${year}-01-01' WHERE id='${u}';
 INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(file)},'${u}','{"synthetic":true}');
 INSERT INTO vat_periods(id,user_id,period_start,period_end,period_type,status,source) VALUES('${period}','${u}','${year}-01-01','${year}-12-31','year','open','sololedger');
 ${auth(u)}`
 return{u,i,period,payload,seed,year}
}
function args(a,action,values={}){return action==='create'?j({p_payload:a.payload}):`${j(values)}||jsonb_build_object('p_invoice_id',(SELECT id FROM customer_invoices WHERE user_id=auth.uid()))`}
function step(a,action,values={}){
 return `DO $step$ DECLARE action text:=${q(actions[action])};args jsonb:=${args(a,action,values)};plan jsonb;r jsonb;BEGIN
 plan:=preview_customer_invoice_review(action,args);
 IF action='create_customer_invoice_atomic' THEN args:=jsonb_build_object('p_payload',(args->'p_payload')||jsonb_build_object('idempotency_key',gen_random_uuid(),'review_version',1,'expected_review',plan));
 ELSE args:=args||jsonb_build_object('p_idempotency_key',gen_random_uuid(),'p_review_version',1,'p_expected_review',plan);END IF;
 r:=confirm_customer_invoice_review(action,args);IF r->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION '%',r->>'message';END IF;
 IF confirm_customer_invoice_review(action,args)->>'idempotent_replay' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Replay failed';END IF;
 END $step$;`
}
function blocked(sql,message){return `DO $blocked$ BEGIN BEGIN ${sql} RAISE EXCEPTION 'Missing expected guard';EXCEPTION WHEN check_violation THEN IF position(${q(message)} in SQLERRM)=0 THEN RAISE;END IF;END;END $blocked$;`}
function previewBlocked(a,action,values,message){return blocked(`PERFORM preview_customer_invoice_review(${q(actions[action])},${args(a,action,values)});`,message)}
const journal=`SELECT jsonb_build_object('journalRows',(SELECT coalesce(jsonb_agg(to_jsonb(e)),'[]') FROM journal_entries e WHERE user_id=auth.uid()),'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM transactions t WHERE user_id=auth.uid()),'summary',get_ne_sales_summary(2026),'annual',(SELECT jsonb_object_agg(account_number,balance) FROM get_period_account_balances('2026-01-01','2026-12-31')),'cumulative',(SELECT jsonb_object_agg(account_number,balance) FROM get_cumulative_account_balances('2026-12-31')),'invoice',(SELECT to_jsonb(i) FROM customer_invoices i WHERE user_id=auth.uid()),'bookings',(SELECT coalesce(jsonb_agg(to_jsonb(b)),'[]') FROM customer_invoice_bookings b WHERE user_id=auth.uid()));`
function totals(a,s,year=2026){
 const r=calculateVatReportFromLoadedRows({userId:a.u,startDate:year+'-01-01',endDate:year+'-12-31',rows:{transactions:s.transactions,journalRows:s.journalRows,vatV2Snapshots:[]}});assert.equal(r.status,'ready')
 const ne=calculateNeReport({annualBalances:s.annual??{},cumulativeBalances:s.cumulative??{},balanceSheetBalances:Object.fromEntries(Object.entries(s.cumulative??{}).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(s.summary)})
 const vat=r.report.fields['10']??0
 const dashboard=calculateDashboard(s.annual??{},30,{utgaendeMoms:vat,ingaendeMoms:0,momsNetto:vat,manualReviewRequired:false,manualReviewMessage:null})
 assert.equal(dashboard.intakter,ne.R1);assert.equal(dashboard.bankSaldo,ne.B9);assert.equal(dashboard.bokfortResultat,ne.R11)
 return {R1:ne.R1,R11:ne.R11,B7:ne.B7,B9:ne.B9,B16:ne.B16,vat:r.report.fields['10']??0}
}
const results=[]
const vatArgs=a=>j({p_vat_period_id:a.period})
const close=a=>`DO $close$ DECLARE args jsonb:=${vatArgs(a)};plan jsonb;r jsonb;k uuid:=gen_random_uuid();BEGIN
 plan:=preview_vat_action_review('close',args);r:=confirm_vat_action_review('close',args,k,1,plan);
 IF r->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION '%',r->>'message';END IF;
 IF confirm_vat_action_review('close',args,k,1,plan)->>'idempotent_replay' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'VAT replay';END IF;END $close$;`
if(process.argv[2]==='--mutex'){
 const [a]=JSON.parse(fs.readFileSync('coverage/kan161/yearlock-fixtures.json','utf8'))
 const holder=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],{env,windowsHide:true})
 let stderr='';holder.stderr.on('data',d=>stderr+=d.toString())
 try{
  const ready=new Promise((resolve,reject)=>{let output='';holder.stdout.on('data',d=>{output+=d.toString();if(output.includes('"locked": true'))resolve()});holder.on('error',reject);holder.on('exit',code=>{if(code)reject(Error(stderr))})})
  holder.stdin.write(guard+`\nBEGIN;SELECT pg_advisory_xact_lock(hashtextextended('sololedger:invoice_vat_close:'||'${a.u}',0));SELECT jsonb_build_object('locked',true);\n`)
  await ready
  const operations=[
   `PERFORM close_vat_period_atomic('${a.period}');`,
   `PERFORM confirm_vat_action_review('close',${vatArgs(a)},gen_random_uuid(),1,'{}');`,
   `PERFORM create_customer_invoice_atomic_core_kan153_3e('${JSON.stringify(a.payload).replaceAll("'","''")}'::jsonb);`,
   `PERFORM update_customer_invoice_unbooked_atomic_core_kan153_3e((SELECT id FROM customer_invoices WHERE user_id=auth.uid()),'{}');`
  ]
  for(const operation of operations)run(auth(a.u)+`RESET ROLE;SET LOCAL lock_timeout='250ms';DO $wait$ BEGIN BEGIN ${operation} RAISE EXCEPTION 'Missing shared mutex';EXCEPTION WHEN lock_not_available THEN NULL;END;END $wait$;`)
  const other=fixture();run(other.seed+step(other,'create'))
  fs.writeFileSync('coverage/kan161/mutex.json',JSON.stringify({actualCandidateEntryPoints:operations.length,competingSession:'same owner blocked',otherOwner:'unaffected',ddlAndRows:'rollback only'},null,2)+'\n')
  console.log('PASS four actual candidate entry points wait for competing owner mutex; other owner unaffected')
 }finally{holder.stdin.end('ROLLBACK;\n\\q\n');await new Promise(resolve=>holder.on('exit',resolve))}
 assert.deepEqual(snapshot(),before)
 process.exit(0)
}
if(process.argv[2]==='--yearlock'){
 // A real year lock requires its own transaction. Preserve two new identified
 // synthetic cohorts using unchanged installed code; never install candidate DDL.
 const file='coverage/kan161/yearlock-fixtures.json';fs.mkdirSync('coverage/kan161',{recursive:true})
 let cohorts
 if(fs.existsSync(file))cohorts=JSON.parse(fs.readFileSync(file,'utf8'))
 else{
  cohorts=[fixture(),fixture(2026,true)]
  for(const [index,a] of cohorts.entries()){
   const check=`DO $new$ BEGIN IF EXISTS(SELECT 1 FROM auth.users WHERE id='${a.u}') THEN RAISE EXCEPTION 'Existing fixture';END IF;END $new$;`
   raw(database,guard+'\nBEGIN;\n'+check+a.seed+step(a,'create')+(index?step(a,'pay',{p_payment_date:'2026-12-20'}):step(a,'book',{p_fiscal_year:2026}))+close(a)+'SET CONSTRAINTS ALL IMMEDIATE;COMMIT;')
  }
  fs.writeFileSync(file,JSON.stringify(cohorts,null,2)+'\n',{flag:'wx'})
 }
 const preserved=snapshot()
 for(const a of cohorts)assert.equal(read(`SELECT jsonb_build_array(count(*)) FROM auth.users WHERE id='${a.u}' AND email='${a.u}@example.invalid';`)[0][0],1)
 const a=cohorts[0]
 const locked=run(auth(a.u)+`SELECT close_year_atomic(2026);`+journal+
 `SELECT jsonb_build_object('locked',(SELECT count(*) FROM closed_years WHERE user_id=auth.uid() AND year=2026),'snapshot',get_ne_source_snapshot(2027));`+
 step(a,'settle',{p_payment_date:'2027-01-20'})+'SELECT get_ne_source_snapshot(2027);'+step(a,'undo')+'SELECT get_ne_source_snapshot(2027);')
 assert.equal(locked[0].success,true)
 assert.equal(locked[2].locked,1)
 const opening=validateNeSourceSnapshot(locked[2].snapshot,a.u,2027).openingBalances
 assert.equal(Number(opening['1510']),1250)
 assert.equal(Number(opening['2650']),-250)
 assert.equal(validateNeSourceSnapshot(locked[2].snapshot,a.u,2027).report.B10_total,1000)
 const paid=validateNeSourceSnapshot(locked[3],a.u,2027),undone=validateNeSourceSnapshot(locked[4],a.u,2027)
 assert.equal(paid.report.R1,0);assert.equal(paid.report.R11,0);assert.equal(paid.report.B7,0);assert.equal(paid.report.B9,1250)
 assert.equal(undone.report.R1,0);assert.equal(undone.report.B7,1250);assert.equal(undone.report.B9,0)
 assert.deepEqual(paid.openingBalances,opening);assert.deepEqual(undone.openingBalances,opening)
 const b=cohorts[1]
 run(auth(b.u)+blocked('PERFORM close_year_atomic(2026);','olika år stöds inte'))
 assert.deepEqual(snapshot(),preserved)
 fs.writeFileSync('coverage/kan161/yearlock.json',JSON.stringify({normal:{owner:a.u,lock:locked[0],opening,NE2027:{paid:paid.report,undone:undone.report}},legacyAdvance:{owner:b.u,blocked:true},candidateDdlRestored:true,fixturesPreserved:true},null,2)+'\n')
 console.log('PASS real year lock + IB 2027; legacy advance blocks lock; candidate DDL rolled back, synthetic cohorts preserved')
 process.exit(0)
}
// 157-01: no incorrect automatic cross-year reversal; original bank/revenue/VAT unchanged.
{
 const a=fixture()
 const data=run(a.seed+step(a,'create')+step(a,'pay',{p_payment_date:'2026-12-28'})+journal+
 previewBlocked(a,'undo',{},'över ett årsskifte')+
 'RESET ROLE;'+blocked(`PERFORM undo_customer_invoice_payment_atomic_core_kan153_3e((SELECT id FROM customer_invoices WHERE user_id=auth.uid()),gen_random_uuid());`,'över ett årsskifte')+auth(a.u)+journal)
 assert.deepEqual(data[0],data[1]);assert.equal(data[0].bookings.length,1)
 assert.deepEqual(totals(a,data[0]),{R1:1000,R11:1000,B7:0,B9:1250,B16:0,vat:250})
 results.push({finding:'157-01',crossYearUndo:'blocked in preview and write core',originalUnchanged:true,replay:true,totals:totals(a,data[0])})
}
// 157-03: stop both new cross-year advances and actions on pre-existing ones.
{
 const a=fixture(2026,true)
 assert.throws(()=>run(a.seed+step(a,'create')),/olika år stöds inte/)
 // Reproduce an already registered legacy invoice using the inspected original
 // plan, then restore the new definition in the same rollback-only transaction.
 const originals=JSON.parse(fs.readFileSync('docs/reviews/KAN-161/live-originals.json','utf8')).functions
 const old=originals.find(f=>f.name==='customer_invoice_registration_plan_v1').definition
 const legacy=a.seed+'RESET ROLE;'+old+';'+auth(a.u)+step(a,'create')+'RESET ROLE;'+
 `DO $restore$ BEGIN EXECUTE ${q(migration.match(/CREATE OR REPLACE FUNCTION public\.customer_invoice_registration_plan_v1[\s\S]*?END \$function\$/)[0])};END $restore$;`+auth(a.u)
 const data=run(legacy+journal+
 previewBlocked(a,'pay',{p_payment_date:'2026-12-20'},'olika år stöds inte')+
 previewBlocked(a,'pay',{p_payment_date:'2027-01-20'},'olika år stöds inte')+
 previewBlocked(a,'book',{p_fiscal_year:2026},'olika år stöds inte')+
 previewBlocked(a,'book',{p_fiscal_year:2027},'olika år stöds inte')+
 blocked(`PERFORM preview_vat_action_review('close',${vatArgs(a)});`,'olika år stöds inte')+
 'RESET ROLE;'+blocked(`PERFORM record_customer_invoice_payment_atomic_core_kan153_3e((SELECT id FROM customer_invoices WHERE user_id=auth.uid()),'2026-12-20',gen_random_uuid());`,'olika år stöds inte')+auth(a.u)+journal)
 assert.deepEqual(data[0],data[1]);assert.deepEqual(data[0].journalRows,[]);assert.equal(data[0].invoice.payment_status,'unpaid')
 results.push({finding:'157-03',newRegistration:'blocked',legacyDecemberPayment:'blocked',legacyJanuaryPayment:'blocked',legacyReceivable:'blocked',finalVatClosing:'blocked',noJournal:true})
}
// Rejection must be terminal/replayable even after the underlying blocker resolves.
{
 const a=fixture(),originals=JSON.parse(fs.readFileSync('docs/reviews/KAN-161/live-originals.json','utf8')).functions
 const names=['customer_invoice_action_facts_3_v1','undo_customer_invoice_payment_atomic_core_kan153_3e']
 let legacy='RESET ROLE;'
 for(const [index,name] of names.entries()){
  const f=originals.find(f=>f.name===name)
  legacy+=`SELECT set_config('kan161.restore_${index}',pg_get_functiondef(${q(f.signature)}::regprocedure),true);`+f.definition+';'
 }
 legacy+=auth(a.u)+step(a,'undo')+'RESET ROLE;'
 for(const [index] of names.entries())legacy+=`DO $restore$ BEGIN EXECUTE current_setting('kan161.restore_${index}');END $restore$;`
 const data=run(a.seed+step(a,'create')+step(a,'pay',{p_payment_date:'2026-12-28'})+legacy+auth(a.u)+journal+
 previewBlocked(a,'book',{p_fiscal_year:2026},'tidigare ångrad fakturabetalning')+
 blocked(`PERFORM preview_vat_action_review('close',${vatArgs(a)});`,'tidigare ångrad fakturabetalning')+journal)
 assert.deepEqual(data[0],data[1]);assert.equal(data[0].bookings.length,2)
 results.push({historicalCrossYearUndo:'new receivable and VAT close blocked',historicalJournal:'unchanged'})
}
for(const [type,start] of [['month','2026-12-01'],['quarter','2026-10-01']]){
 const a=fixture()
 run(a.seed+'RESET ROLE;'+`UPDATE profiles SET vat_period_type='${type}' WHERE id='${a.u}';UPDATE vat_periods SET period_type='${type}',period_start='${start}' WHERE id='${a.period}';`+auth(a.u)+step(a,'create')+
 blocked(`PERFORM preview_vat_action_review('close',${vatArgs(a)});`,'Obetalda kundfakturor')+step(a,'book',{p_fiscal_year:2026})+close(a))
 results.push({finalPeriod:type,unpaidInvoice:'blocked',bookThenClose:'success'})
}
// Non-final VAT periods do not require a December receivable prematurely.
{
 const a=fixture()
 run(a.seed+'RESET ROLE;'+`UPDATE profiles SET vat_period_type='month' WHERE id='${a.u}';UPDATE vat_periods SET period_type='month',period_start='2026-11-01',period_end='2026-11-30' WHERE id='${a.period}';`+auth(a.u)+step(a,'create')+close(a))
 results.push({nonFinalPeriod:'unchanged zero close'})
}
{
 const a=fixture(),key=uuid()
 const data=run(a.seed+`SELECT set_config('kan161.empty_plan',preview_vat_action_review('close',${vatArgs(a)})::text,true);`+
 step(a,'create')+`SELECT confirm_vat_action_review('close',${vatArgs(a)},'${key}',1,current_setting('kan161.empty_plan')::jsonb);`+
 step(a,'book',{p_fiscal_year:2026})+`SELECT confirm_vat_action_review('close',${vatArgs(a)},'${key}',1,current_setting('kan161.empty_plan')::jsonb);`+journal+close(a))
 const receipts=data.filter(r=>r.review_contract==='vat-action-review-v1')
 assert.equal(receipts[0].success,false);assert.match(receipts[0].message,/Obetalda kundfakturor/)
 assert.equal(receipts[1].success,false);assert.equal(receipts[1].idempotent_replay,true)
 assert.equal(data.find(r=>r.journalRows).journalRows.length,3)
 results.push({staleZeroPlan:'terminal rejection',replayAfterBooking:'still rejected',newReviewedAttempt:'success'})
}
// A foreign invoice id is never readable/writable, even with fabricated review data.
{
 const a=fixture(),other=uuid(),key=uuid()
 const data=run(a.seed+step(a,'create')+'RESET ROLE;'+`INSERT INTO auth.users(id,email) VALUES('${other}','${other}@example.invalid');SELECT set_config('kan161.foreign_id',(SELECT id::text FROM customer_invoices WHERE user_id='${a.u}'),true);`+auth(other)+
 `SELECT confirm_customer_invoice_review('record_customer_invoice_payment_atomic',jsonb_build_object('p_invoice_id',current_setting('kan161.foreign_id'),'p_payment_date','2026-12-20','p_idempotency_key','${key}','p_review_version',1,'p_expected_review','{}'::jsonb));`+
 `SELECT jsonb_build_array(has_function_privilege('authenticated','public.customer_invoice_registration_plan_v1(jsonb)','EXECUTE'),has_function_privilege('anon','public.customer_invoice_registration_plan_v1(jsonb)','EXECUTE'));`)
 // The exact known foreign id still cannot cross the owner boundary.
 assert.equal(data[0].success,false);assert.deepEqual(data[1],[false,false])
 results.push({ownerIsolation:'foreign id hidden/rejected',privateHelperExecute:'denied authenticated/anon'})
}
{
 const a=fixture()
 const data=run(a.seed+step(a,'create')+journal+
 `SELECT update_customer_invoice_unbooked_atomic((SELECT id FROM customer_invoices WHERE user_id=auth.uid()),jsonb_build_object('service_date','2027-01-15','idempotency_key',gen_random_uuid()));`+journal)
 assert.deepEqual(data[0],data[2]);assert.equal(data[1].success,false);assert.match(data[1].message,/olika år stöds inte/)
 results.push({editCannotIntroduceAdvance:true,invoiceAndJournalUnchanged:true})
}
// 157-02: closing zero with a known unpaid invoice must fail; booking first succeeds.
{
 const a=fixture()
 const data=run(a.seed+step(a,'create')+journal+
 blocked(`PERFORM preview_vat_action_review('close',${vatArgs(a)});`,'Obetalda kundfakturor')+
 blocked(`PERFORM close_vat_period_atomic('${a.period}');`,'Obetalda kundfakturor')+journal+
 step(a,'book',{p_fiscal_year:2026})+journal+close(a)+
 step(a,'settle',{p_payment_date:'2027-01-20'})+journal+
 `SELECT jsonb_build_array(status,closing_amount) FROM vat_periods WHERE id='${a.period}';`)
 assert.deepEqual(data[0],data[1]);assert.deepEqual(totals(a,data[2]),{R1:1000,R11:1000,B7:1250,B9:0,B16:0,vat:250})
 const end=data[3]
 assert.equal(end.invoice.payment_status,'paid');assert.equal(end.bookings.length,2)
 assert.equal(end.journalRows.filter(e=>e.date.startsWith('2027')&&e.account_number==='3010').length,0)
 assert.equal(end.journalRows.filter(e=>e.date.startsWith('2027')&&e.account_number.startsWith('26')).length,0)
 assert.deepEqual(data[4],['closed',250])
 assert.equal(end.journalRows.filter(e=>e.account_number==='1510').reduce((s,e)=>s+e.debit-e.credit,0),0)
 // Late registration behind a closed final period must fail before any new facts.
 assert.throws(()=>run(a.seed+close(a)+step(a,'create')),/sista momsperiod är redan/)
 results.push({finding:'157-02',prematureClosing:'blocked in preview and legacy write',receivable:totals(a,data[2]),closing:250,januarySettlement:'bank/1510 only',lateRegistration:'blocked',replay:true})
}
assert.deepEqual(snapshot(),before,'DDL and synthetic rows must roll back exactly')
fs.mkdirSync('coverage/kan161',{recursive:true})
fs.writeFileSync('coverage/kan161/db.json',JSON.stringify({identity,results,restored:true},null,2)+'\n')
console.log(JSON.stringify({scenarios:results.length,restored:true,results}))
