// Only the already identified disposable audit DB; candidate DDL/fixtures ROLLBACK.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {raw,parse,q,j,auth,call,identitySql} from './kan153-5d-db.mjs'
import {read,uuid} from '../docs/reviews/KAN-157/local.mjs'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
const bundle=async file=>{const b=await build({entryPoints:['src/lib/'+file+'.ts'],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const {calculateNeReport}=await bundle('neCalculation'),{parseNeSalesSummary}=await bundle('neSalesClassification'),{calculateDashboard}=await bundle('calculations'),{validateNeSourceSnapshot}=await bundle('neSourceSnapshot')
const identity=read(identitySql)[0],database='sololedger_kan153_9c_20261229_0c4b6c76',marker='KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f'
assert.deepEqual(identity,{database,address:'127.0.0.1',port:5432,major:17,oid:'116922',user:'postgres',marker,foreignServers:0,subscriptions:0})
export const guard=`DO $identity$ BEGIN IF current_database()<>${q(database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM '116922' OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN162 identity mismatch'; END IF; END $identity$;`
export const migration=fs.readFileSync('supabase/migrations/20270102075647_kan162_prepaid_payment_date.sql','utf8')
const prior=fs.readFileSync('supabase/migrations/20270101130000_kan159_vat_closing_rounding.sql','utf8')+fs.readFileSync('supabase/migrations/20270101180000_kan161_invoice_year_end_guards.sql','utf8')
export const snap=()=>read("SELECT jsonb_build_object('users',(select count(*) from auth.users),'journal',(select count(*) from journal_entries),'transactions',(select count(*) from transactions),'receipts',(select count(*) from standard_booking_idempotency),'functions',(select jsonb_object_agg(oid::regprocedure::text,jsonb_build_array(md5(pg_get_functiondef(oid)),proacl::text,proowner)) from pg_proc where pronamespace='public'::regnamespace and prokind='f'));")
const before=snap()
export function run(sql,candidate=true){return parse(raw(database,guard+'\nBEGIN;\n'+(candidate?prior+migration:'')+'\n'+sql+'\nSET CONSTRAINTS ALL IMMEDIATE;\nROLLBACK;'))}
export function cohort(name,after=()=>''){
 const file='docs/reviews/KAN-162/cohort-'+name+'.json'
 if(fs.existsSync(file)){const a=JSON.parse(fs.readFileSync(file,'utf8'));assert.deepEqual(read(`SELECT jsonb_build_array(count(*)) FROM auth.users WHERE id='${a.u}' AND email='${a.u}@example.invalid';`),[[1]]);return a}
 const a=fixture()
 // Preserve new synthetic cohort, never reset existing identities or old fixtures.
 raw(database,guard+`BEGIN;DO $new$ BEGIN IF EXISTS(SELECT 1 FROM auth.users WHERE id='${a.u}') THEN RAISE EXCEPTION 'Existing fixture';END IF;END $new$;`+a.seed+after(a)+'SET CONSTRAINTS ALL IMMEDIATE;COMMIT;')
 fs.writeFileSync(file,JSON.stringify(a,null,2)+'\n',{flag:'wx'});return a
}
export function fixture(o={}){
 const u=uuid(),type='kan162-'+u
 const p={date:'2026-09-15',future_date:'2027-01-01',description:'KAN162 enskild ej påbörjad tjänst',amount:7500,type,vat_rate:25,input_vat_deduction_entitlement:'profile_default',file_url:null,prepayment_basis:'single_unstarted_delivery',...o.payload}
 const periods=o.periods??[['2026-01-01','2026-12-31','year','open']]
 const seed=`INSERT INTO auth.users(id,email) VALUES('${u}','${u}@example.invalid');
 UPDATE profiles SET company_name='KAN162 synthetic only',vat_status=${q(o.vatStatus??'registered')},domestic_sales_vat_treatment='taxable',default_deduction_entitlement=${q(o.deduction??'full')},vat_period_type=${o.vatStatus==='not_registered'?'NULL':q(o.periodType??'year')},vat_management_from=${o.vatStatus==='not_registered'?'NULL':"'2026-01-01'"} WHERE id='${u}';
 INSERT INTO accounts(id,user_id,name,debit_account,credit_account,hidden_from_new_booking) VALUES('${type}','${u}','Enskild tjänst',${q(o.debit??'5420')},'1930',false);
 ${periods.map(([start,end,kind,status])=>`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount,declared_at) VALUES('${u}','${start}','${end}','${kind}','${status}','sololedger',${status==='open'?'NULL':0},${status==='declared'?'now()':'NULL'});`).join('')}
 ${auth(u)}`
 return{u,type,p,seed}
}
export const request=(a,p=a.p)=>({...p,idempotency_key:uuid()})
export function book(a,p=request(a),review=true){return `DO $book$ DECLARE p jsonb:=${j(p)};r jsonb;BEGIN ${review?"p:=p||jsonb_build_object('review_version',1,'expected_review',preview_periodized_booking(p-'idempotency_key'));":''} r:=book_periodized_transaction_atomic(p); IF r->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION '%',r;END IF; IF book_periodized_transaction_atomic(p)->>'idempotent_replay' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Replay failed';END IF;END $book$;`}
export const journal=`SELECT jsonb_build_object('journalRows',(SELECT coalesce(jsonb_agg(to_jsonb(e)),'[]') FROM journal_entries e WHERE user_id=auth.uid()),'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM transactions t WHERE user_id=auth.uid()),'years',(SELECT jsonb_agg(jsonb_build_object('year',y,'annual',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_period_account_balances(make_date(y,1,1),make_date(y,12,31))),'cumulative',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_cumulative_account_balances(make_date(y,12,31))),'summary',get_ne_sales_summary(y)) ORDER BY y) FROM generate_series(2026,2027) y));`
function vat(a,s,start,end){const r=calculateVatReportFromLoadedRows({userId:a.u,startDate:start,endDate:end,rows:{transactions:s.transactions,journalRows:s.journalRows,vatV2Snapshots:[]}});assert.equal(r.status,'ready',JSON.stringify(r));return r.report.fields['48']??0}
function amounts(s,year){const y=s.years.find(x=>x.year===year);const ne=calculateNeReport({annualBalances:y.annual,cumulativeBalances:y.cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(y.cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(y.summary)})
 const dashboard=calculateDashboard({...y.annual,'1930':y.cumulative['1930']??0},30,{utgaendeMoms:0,ingaendeMoms:year===2026?1500:0,momsNetto:year===2026?-1500:0,manualReviewRequired:false,manualReviewMessage:null})
 assert.equal(dashboard.bokfortResultat,ne.R11);assert.equal(dashboard.bankSaldo,y.cumulative['1930']??0);assert.equal(ne.B13_forutbetalda,y.cumulative['1790']??0);return{R6:ne.R6,R11:ne.R11,bank:y.cumulative['1930']??0,prepaid:y.cumulative['1790']??0,inputVat:y.annual['2641']??0}}
const results=[]
if(pathToFileURL(process.argv[1]).href===import.meta.url){
 // Audit reproduction uses identical date/amount/economic case, before candidate.
 {const a=fixture(),p={...a.p};delete p.prepayment_basis;const [s]=run(a.seed+book(a,request(a,p))+journal,false);assert.equal(s.transactions[0].date,'2026-12-31');assert.equal(vat(a,s,'2026-07-01','2026-09-30'),0);results.push({before:{firstDate:'2026-12-31',Q3:0,Q4:vat(a,s,'2026-10-01','2026-12-31')}})}
 for(const kind of ['year','quarter','month'])for(const deduction of ['full','none']){
  const periods=kind==='year'?[['2026-01-01','2026-12-31',kind,'open']]:kind==='quarter'?[['2026-07-01','2026-09-30',kind,'open'],['2026-10-01','2026-12-31',kind,'closed']]:[['2026-09-01','2026-09-30',kind,'open'],['2026-12-01','2026-12-31',kind,'closed']]
  const a=fixture({deduction,periodType:kind,periods}),[plan,s]=run(a.seed+call('preview_periodized_booking',{p_payload:a.p})+book(a)+journal)
  assert.equal(plan.bookings[0].date,a.p.date);assert.equal(plan.normalized.booking_date,a.p.date)
  for(const [i,t] of s.transactions.sort((a,b)=>a.date.localeCompare(b.date)).entries())assert.equal(t.date,i===0?a.p.date:a.p.future_date)
  const cost=deduction==='full'?6000:7500,iv=deduction==='full'?1500:0
  for(const [year,expected] of [[2026,{R6:0,R11:0,bank:-7500,prepaid:cost,inputVat:iv}],[2027,{R6:cost,R11:-cost,bank:-7500,prepaid:0,inputVat:0}]])assert.deepEqual(amounts(s,year),expected)
  assert.equal(vat(a,s,'2026-01-01','2026-12-31'),iv);assert.equal(vat(a,s,'2026-07-01','2026-09-30'),iv);assert.equal(vat(a,s,'2026-09-01','2026-09-30'),iv);assert.equal(vat(a,s,'2026-10-01','2026-12-31'),0);assert.equal(vat(a,s,'2027-01-01','2027-12-31'),0)
  assert.equal(s.transactions.length,2);assert.equal(s.journalRows.length,iv?5:4)
  if(kind==='year'&&deduction==='full')fs.writeFileSync('docs/reviews/KAN-162/review-plan.json',JSON.stringify(plan,null,2)+'\n')
  for(const t of s.transactions)assert.equal(s.journalRows.filter(e=>e.transaction_id===t.id).reduce((s,e)=>s+e.debit-e.credit,0),0)
  results.push({kind,deduction,NE2026:amounts(s,2026),NE2027:amounts(s,2027),vatSeptember:iv,vatQ4:0,replay:true,closedDecemberIgnored:kind!=='year'})
 }
 for(const [vatStatus,rate,amount,cost,iv] of [['registered',0,6000,6000,0],['not_registered',0,6000,6000,0],['registered',6,6360,6000,360],['registered',12,6720,6000,720]]){
  const a=fixture({vatStatus,payload:{amount,vat_rate:rate}}),[s]=run(a.seed+book(a)+journal)
  assert.equal(amounts(s,2026).prepaid,cost);assert.equal(amounts(s,2027).R6,cost);assert.equal(vat(a,s,'2026-09-01','2026-09-30'),iv);results.push({vatStatus,rate,amount,cost,inputVat:iv})
 }
 // Boundary: exclusive deductible VAT, inclusive non-deductible VAT; no rounding guesses.
 for(const [deduction,amount,ok] of [['full',6250,false],['full',6250.01,true],['none',5000,false],['none',5000.01,true]]){
  const a=fixture({deduction,payload:{amount}});const p=request(a)
  const [r]=run(a.seed+call('book_periodized_transaction_atomic',{p_payload:p}));assert.equal(r.success,ok,JSON.stringify(r));if(!ok)assert.match(r.message,/högst 5 000/)
  results.push({threshold:{deduction,amount,accepted:ok}})
 }
 for(const o of [{payload:{prepayment_basis:null}},{debit:'6310'},{debit:'8410'},{debit:'7010'},{payload:{future_date:'2028-01-01'}},{payload:{future_date:'2027-01-15'}}]){
  const a=fixture(o),[r,s]=run(a.seed+call('book_periodized_transaction_atomic',{p_payload:request(a)})+journal);assert.equal(r.success,false,JSON.stringify(r));assert.equal(s.journalRows.length,0);results.push({unsupported:o,rejected:r.message})
 }
 for(const status of ['closed','declared']){
  const a=fixture({periodType:'quarter',periods:[['2026-07-01','2026-09-30','quarter',status]]}),[r,s]=run(a.seed+call('book_periodized_transaction_atomic',{p_payload:request(a)})+journal);assert.equal(r.success,false);assert.match(r.message,/stängd eller deklarerad/);assert.equal(s.journalRows.length,0);results.push({paymentPeriod:status,blocked:true})
 }
 assert.deepEqual(snap(),before,'Candidate DDL, ACL and synthetic rows restored')
 fs.writeFileSync('docs/reviews/KAN-162/economic.json',JSON.stringify({identity,results,restored:true},null,2)+'\n')
 console.log(JSON.stringify({scenarios:results.length,restored:true}))
}
