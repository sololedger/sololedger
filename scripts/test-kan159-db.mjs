// Only the existing audit database; all DDL and synthetic rows roll back.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {raw,parse,q,j,auth,identitySql} from './kan153-5d-db.mjs'
import {read,uuid} from '../docs/reviews/KAN-157/local.mjs'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
import {vatDeclarationAmounts} from '../src/lib/vatDeclarationAmounts.ts'
import {calculateBusinessResult} from '../src/lib/resultEngine.ts'
import {dashboardVatBreakdownFromReportResult} from '../src/lib/dashboardVat.ts'
import {buildVatReportPresentation,vatReportNeedsReview} from '../src/lib/vatReportPresentation.ts'
import {buildWithdrawalAssessment} from '../src/lib/withdrawalAssessment.ts'
import {build} from 'esbuild'
const bundle=await build({entryPoints:['src/lib/neSourceSnapshot.ts'],bundle:true,write:false,platform:'node',format:'esm'})
const {validateNeSourceSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const database='sololedger_kan153_9c_20261229_0c4b6c76'
const marker='KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f'
const guard=`DO $identity$ BEGIN IF current_database()<>${q(database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM '116922' OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN159 identity mismatch'; END IF; END $identity$;`
read(identitySql)
const originals=JSON.parse(fs.readFileSync('docs/reviews/KAN-159-160/live-originals.json','utf8')).functions
for(const original of originals) {
  const [local]=read(`SELECT jsonb_build_object('definition',pg_get_functiondef(${q('public.'+original.proname+'('+original.args.replace(/\b(p_vat_period_id|v_period) /g,'')+')')}::regprocedure));`)
  assert.equal(local.definition,original.definition,'Live/local definition mismatch: '+original.proname)
}
const before=read(`SELECT jsonb_build_object('users',(select count(*) from auth.users),'journal',(select count(*) from journal_entries),'functions',(select count(*) from pg_proc where pronamespace='public'::regnamespace));`)
if(process.argv[2]==='--inspect'){console.log(JSON.stringify({identity:'PASS',liveLocalDefinitions:'MATCH',before}));process.exit(0)}
const migration=fs.readFileSync('supabase/migrations/20270101130000_kan159_vat_closing_rounding.sql','utf8')
assert(!/\b(COMMIT|ROLLBACK|TRUNCATE|DROP|ALTER|DELETE)\b/i.test(migration))
const results=[]
function run(sql){return parse(raw(database,guard+'\nBEGIN;\n'+migration+'\n'+sql+'\nSET CONSTRAINTS ALL IMMEDIATE;\nROLLBACK;'))}
function setup(deduction='full'){
 const u=uuid(),period=uuid(),sale=uuid(),buy=uuid()
 const seed=`INSERT INTO auth.users(id,email) VALUES('${u}','${u}@example.invalid');
 UPDATE profiles SET company_name='KAN159 syntetisk',vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement='${deduction}',vat_period_type='year',vat_management_from='2026-01-01',foreign_purchase_reporting='required' WHERE id='${u}';
 INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES('${u}','business_payment_account','1930');
 INSERT INTO accounts(id,user_id,name,debit_account,credit_account,hidden_from_new_booking) VALUES('${sale}','${u}','KAN159 sale',1930,3010,false),('${buy}','${u}','KAN159 buy',6110,1930,false);
 INSERT INTO vat_periods(id,user_id,period_start,period_end,period_type,status,source) VALUES('${period}','${u}','2026-01-01','2026-12-31','year','open','sololedger');
 ${auth(u)}`
 const book=(kind,amount,rate,date='2026-12-29')=>{const p={date,amount,type:kind==='sale'?sale:buy,description:'KAN159 syntetisk',vat_rate:rate,input_vat_deduction_entitlement:'profile_default',file_url:null};return `SELECT book_transaction_atomic(${j(p)} || jsonb_build_object('review_version',1,'expected_review',preview_ordinary_booking(${j(p)}),'idempotency_key','${uuid()}'));`}
 return{u,period,seed,book}
}
const journal=`SELECT jsonb_build_object('journalRows',(select coalesce(jsonb_agg(to_jsonb(e)),'[]') from journal_entries e where user_id=auth.uid()),'transactions',(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from transactions t where user_id=auth.uid()),'vatV2Snapshots',(select coalesce(jsonb_agg(to_jsonb(s)),'[]') from vat_audit_snapshots s where user_id=auth.uid()),'vatPeriods',(select coalesce(jsonb_agg(to_jsonb(p)),'[]') from vat_periods p where user_id=auth.uid()));`
function report(rows,u){const result=calculateVatReportFromLoadedRows({userId:u,startDate:'2026-01-01',endDate:'2026-12-31',rows});assert.equal(result.status,'ready');return result.report}
function checkedClose(period,key){const args={p_vat_period_id:period};return `SELECT preview_vat_action_review('close',${j(args)}); SELECT confirm_vat_action_review('close',${j(args)},'${key}',1,preview_vat_action_review('close',${j(args)}));`}
for(const [output,input,expected,difference] of [[25,4.90,21,0.90],[25.90,4,21,-0.90],[4.90,25,-21,-0.90],[4,25.90,-21,0.90]]){
 const a=setup(),key=uuid()
 const sql=a.seed+a.book('sale',output*5,25)+a.book('buy',input*5,25)+journal+checkedClose(a.period,key)+journal+`
 SELECT get_withdrawal_context('2027-01-01');
 SELECT declare_vat_period_atomic('${a.period}','2027-01-01');
 SELECT record_vat_settlement_atomic('${a.period}','2027-01-01',${Math.abs(expected)},'${uuid()}');
 SELECT jsonb_build_object('balance2650',coalesce(sum(debit-credit),0)) FROM journal_entries WHERE user_id=auth.uid() AND account_number='2650';`
 const data=run(sql),beforeRows=data.find(x=>x.journalRows),afterRows=data.filter(x=>x.journalRows).at(-1)
 const calculated=report(beforeRows,a.u),afterReport=report(afterRows,a.u)
 assert.equal(vatDeclarationAmounts(calculated.fields)['49'],expected)
 assert.equal(afterReport.closingReconciliationRequired,false)
 assert.equal(vatReportNeedsReview(buildVatReportPresentation(afterReport),true,expected),false,'Actual report declaration gate accepts the documented rounding')
 assert.equal(dashboardVatBreakdownFromReportResult({status:'ready',report:afterReport,errors:[]}).momsNetto,expected)
 const withdrawal=buildWithdrawalAssessment(data.find(x=>x.protocol===3)).result
 assert.equal(withdrawal.vatOre,Math.max(0,expected)*100)
 assert(!withdrawal.issues.some(message=>/Momsunderlaget|265x/.test(message)))
 const closing=data.find(x=>x.closing_transaction_id)
 assert.equal(closing.success,true);assert.equal(closing.closing_amount,expected)
 const roundRows=afterRows.journalRows.filter(e=>e.account_number==='3740')
 assert.equal(roundRows.length,1);assert.equal(Number(roundRows[0].debit)-Number(roundRows[0].credit),difference)
 const balances=Object.fromEntries(['3010','6110','3740'].map(account=>[account,afterRows.journalRows.filter(e=>e.account_number===account).reduce((s,e)=>s+Number(e.debit)-Number(e.credit),0)]))
 const result=calculateBusinessResult(balances)
 assert.equal(result.bokfortResultat,Math.round((output*4-input*4-difference)*100)/100)
 // Preserve the established 37xx review; do not guess NE R1/R2.
 assert.equal(result.unresolvedResultEffect,-difference)
 assert.equal(result.reconciliationDifference,0)
 assert.equal(data.at(-1).balance2650,0)
 results.push({output,input,closing:expected,rounding:difference,settledBalance:0,result:result.bokfortResultat,neReviewPreserved:true})
}
function mirror(a,changedAccount=false){const id=uuid();return `RESET ROLE;
 INSERT INTO transactions(id,user_id,date,description,amount,booked,source) VALUES('${id}','${a.u}','2026-12-29','KAN159 synthetic mirror',1250,true,'manual');
 INSERT INTO journal_entries(transaction_id,user_id,date,ver_nr,account_number,debit,credit,description)
 SELECT '${id}',user_id,date,2,${changedAccount?"CASE WHEN account_number='6110' THEN '6210' ELSE account_number END":'account_number'},credit,debit,'KAN159 synthetic mirror' FROM journal_entries WHERE user_id='${a.u}';
 ${auth(a.u)}`}
{
 const a=setup(),key=uuid(),args={p_vat_period_id:a.period}
 const data=run(a.seed+a.book('buy',1250,25)+mirror(a)+`
 SELECT set_config('kan159.review',preview_vat_action_review('close',${j(args)})::text,true);
 SELECT confirm_vat_action_review('close',${j(args)},'${key}',1,current_setting('kan159.review')::jsonb);
 SELECT confirm_vat_action_review('close',${j(args)},'${key}',1,current_setting('kan159.review')::jsonb);
 `+journal)
 const receipts=data.filter(x=>x.review_contract==='vat-action-review-v1')
 assert.equal(receipts.length,2);assert.equal(receipts[0].success,true);assert.equal(receipts[0].closing_amount,0)
 assert.equal(receipts[0].transaction_created,false);assert.equal(receipts[0].closing_transaction_id,null)
 assert.equal(receipts[1].idempotent_replay,true)
 assert.equal(data.at(-1).journalRows.length,6)
 assert.equal(data.at(-1).transactions.length,2)
 assert.equal(report(data.at(-1),a.u).closingReconciliationRequired,false)
 assert.throws(()=>run(a.seed+a.book('buy',1250,25)+mirror(a)+checkedClose(a.period,uuid())+a.book('buy',125,25)),/momsperiod/i)
 results.push({zero:'paired full vouchers',closing:0,newTransactions:0,replay:true,postClosingWrite:'blocked'})
}
{
 const a=setup()
 assert.throws(()=>run(a.seed+a.book('buy',1250,25)+mirror(a,true)+checkedClose(a.period,uuid())),/parvis avstämda/)
 results.push({zero:'unmatched vouchers with zero VAT',blocked:true})
}
{
 const a=setup(),id=uuid()
 assert.throws(()=>run(a.seed+`RESET ROLE;
 INSERT INTO transactions(id,user_id,date,description,amount,booked,source) VALUES('${id}','${a.u}','2026-01-01','KAN159 synthetic IB',1250,true,'sie_opening_balance');
 INSERT INTO journal_entries(transaction_id,user_id,date,ver_nr,account_number,debit,credit) VALUES('${id}','${a.u}','2026-01-01',1,'1930',1250,0),('${id}','${a.u}','2026-01-01',1,'2010',0,1000),('${id}','${a.u}','2026-01-01',1,'2611',0,250);
 ${auth(a.u)}`+checkedClose(a.period,uuid())),/Ingående momsbalanser/)
 results.push({openingVat:'blocked server side; no closing write'})
}
{
 const a=setup('none'),data=run(a.seed+a.book('buy',1250,25)+checkedClose(a.period,uuid())+journal)
 assert.equal(data.find(x=>x.review_contract==='vat-action-review-v1').transaction_created,false)
 assert.equal(report(data.at(-1),a.u).fields['48'],0)
 results.push({noDeduction:true,closing:0,transactionCreated:false})
}
{
 const a=setup(),args={p_vat_period_id:a.period}
 const data=run(a.seed+a.book('buy',1250,25)+`
 SELECT set_config('kan159.review',preview_vat_action_review('close',${j(args)})::text,true);
 `+mirror(a)+`SELECT confirm_vat_action_review('close',${j(args)},'${uuid()}',1,current_setting('kan159.review')::jsonb);`+journal)
 assert.equal(data.find(x=>x.review_contract==='vat-action-review-v1').outcome,'rejected')
 assert.equal(data.at(-1).vatPeriods[0].status,'open')
 results.push({staleReview:'rejected after ledger change',closingWritten:false})
}
{
 const a=setup();assert.throws(()=>run(a.seed+auth(uuid())+checkedClose(a.period,uuid())),/tillhör inte dig/)
 const [acl]=run(`SELECT jsonb_build_object('helper',has_function_privilege('authenticated','public.vat_zero_activity_is_paired_v1(vat_periods)','execute'),'anon',has_function_privilege('anon','public.vat_zero_activity_is_paired_v1(vat_periods)','execute'),'core',has_function_privilege('authenticated','public.close_vat_period_atomic_core_kan153_5t(uuid)','execute'));`)
 assert.deepEqual(acl,{helper:false,anon:false,core:false})
 results.push({ownerIsolation:'PASS',privateExecute:'DENIED'})
}
for(const deduction of ['full','none']){
 const a=setup(deduction),key=uuid(),base=128.14,vat=32.04
 const payload={date:'2026-12-29',description:'KAN160 syntetisk EU',treatment_code:'EU_SERVICE_REVERSE_CHARGE',calculation_rate:25,deduction_entitlement:deduction,taxable_base:base,output_vat_amount:vat,deductible_input_vat_amount:deduction==='full'?vat:0,acquisition_base_field:'21',output_vat_report_field:'30',deductible_input_vat_report_field:deduction==='full'?'48':null,payment_account_role:'business_payment_account',rule_version:'vat-rules-v1',facts_version:'vat-facts-v1',file_url:null,business_facts:{schemaVersion:'vat-v2-business-facts-v1',supplierCountry:'IE',customerCountry:'SE',purchaseClassification:'software_subscription_service',goodsOrService:'service',supplierVatCharged:'no',calculationRate:25,taxableBase:base,currency:'SEK',deductionEntitlement:deduction,deductionEntitlementSource:'company_profile_default'}}
 assert.throws(()=>run(a.seed+`SELECT preview_foreign_booking(${j({...payload,output_vat_amount:32.03,deductible_input_vat_amount:deduction==='full'?32.03:0})});`),/25 procent av beskattningsunderlaget/)
 const command=`SELECT book_vat_v2_eu_service_reverse_charge_atomic(${j(payload)}||jsonb_build_object('idempotency_key','${key}','review_version',1,'expected_review',preview_foreign_booking(${j(payload)})));`
 const data=run(a.seed+command+command+journal+checkedClose(a.period,uuid())+journal+`SELECT get_ne_source_snapshot(2026); SELECT get_withdrawal_context('2027-01-01');`)
 const loaded=data.filter(x=>x.journalRows)
 const calculated=report(loaded[0],a.u)
 assert.deepEqual(['21','30','48','49'].map(k=>calculated.fields[k]),[128.14,32.04,deduction==='full'?32.04:0,deduction==='full'?0:32.04])
 assert.equal(loaded[0].transactions.length,1,'same foreign key cannot double-book')
 assert.equal(data.find(x=>x.review_contract==='vat-action-review-v1').closing_amount,deduction==='full'?0:32)
 assert.equal(report(loaded[1],a.u).closingReconciliationRequired,false)
 const ne=validateNeSourceSnapshot(data.find(x=>x.income_year===2026),a.u,2026)
 assert.equal(ne.report.R11,deduction==='full'?-128.14:-160.14)
 assert.equal(ne.report.B9,0,'No customer receivable from this cash-paid purchase')
 assert.equal(Number(ne.calculationSources.cumulativeBalances['1930']),-128.14)
 const withdrawal=buildWithdrawalAssessment(data.find(x=>x.protocol===3)).result
 assert.equal(withdrawal.vatOre,deduction==='full'?0:3200)
 assert(!withdrawal.issues.some(message=>/Momsunderlaget|265x/.test(message)))
 results.push({eu:base,outputVat:vat,deduction,serverRejectsWrongOre:true,replay:'no duplicate',closing:deduction==='full'?0:32,method:'cash',vatPeriod:'year',neR11:ne.report.R11,bank:-128.14,customerReceivable:0,withdrawalVatOre:withdrawal.vatOre})
}
for(const original of originals){
 const [after]=read(`SELECT jsonb_build_object('definition',pg_get_functiondef(${q('public.'+original.proname+'('+original.args.replace(/\b(p_vat_period_id|v_period) /g,'')+')')}::regprocedure));`)
 assert.equal(after.definition,original.definition,'Rollback must restore exact function bytes')
}
assert.deepEqual(read(`SELECT jsonb_build_object('users',(select count(*) from auth.users),'journal',(select count(*) from journal_entries),'functions',(select count(*) from pg_proc where pronamespace='public'::regnamespace));`),before)
fs.mkdirSync('coverage/kan159-160',{recursive:true})
fs.writeFileSync('coverage/kan159-160/db-final.json',JSON.stringify({database,marker,mode:'ROLLBACK_ONLY',before,results},null,2)+'\n')
console.log('PASS KAN159 rollback DB:',results.length,'rounded closings/settlements; target and preserved state verified')
