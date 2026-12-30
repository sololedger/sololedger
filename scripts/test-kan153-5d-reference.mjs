// Pre-implementation ordinary-booking oracle. Replays ONLY rollback transactions.
// First run seeds a new synthetic cohort; --compare reuses its exact immutable inputs.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import { build } from 'esbuild'
import { loadTarget, auth, call, q, j, saveNew } from './kan153-5d-db.mjs'

const {m,query}=loadTarget(), runToken=randomUUID()
const dir=path.join(m.evidenceDirectory,'reference-'+runToken)
fs.mkdirSync(dir,{recursive:true})
const compareIndex=process.argv.indexOf('--compare')
const comparison=compareIndex>=0 ? JSON.parse(fs.readFileSync(process.argv[compareIndex+1],'utf8')) : null
if(comparison) assert.equal(comparison.database,m.database)
const tryFn=`CREATE FUNCTION pg_temp.try_ordinary(command text) RETURNS jsonb LANGUAGE plpgsql AS $try$ DECLARE r jsonb; BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('transport','ok','value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('transport','error','code',SQLSTATE,'message',SQLERRM);END $try$;`
const attemptSql=payload=>'SELECT pg_temp.try_ordinary('+q(call('book_transaction_atomic',{p_payload:payload}).replace(/;$/,''))+');'
const checks=[]
function pass(name,evidence) {checks.push({name,status:'PASS',evidence});console.log('PASS '+name)}
const cases=[]
function add(name,options={}) {
  const owner=randomUUID(),key=randomUUID(),category='5d-'+name
  const profile={vat_status:'registered',domestic_sales_vat_treatment:'taxable',default_deduction_entitlement:'full',...options.profile}
  const income=options.income===true
  cases.push({name,owner,profile,category,debit:options.debit??(income?'1930':'5420'),credit:options.credit??(income?'3010':'1930'),hidden:options.hidden??false,period:options.period??'open',lockedYear:options.lockedYear??null,overlap:options.overlap??false,attachment:options.attachment??null,expected:options.expected??{success:true,vat:options.vat??250,deduction:income?0:(options.deductible??options.vat??250)},payload:{idempotency_key:key,date:'2026-05-15',description:'KAN153 5D synthetic '+name,amount:1250,type:category,vat_rate:25,input_vat_deduction_entitlement:'profile_default',file_url:null,...options.payload}})
}
if(!comparison) {
  for(const [rate,vat] of [[0,0],[6,70.75],[12,133.93],[25,250]]) {
    add('sale-'+rate,{income:true,vat,payload:{vat_rate:rate}})
    add('purchase-'+rate,{vat,payload:{vat_rate:rate}})
  }
  add('purchase-explicit-full',{payload:{input_vat_deduction_entitlement:'full'}})
  add('purchase-explicit-none',{deductible:0,payload:{input_vat_deduction_entitlement:'none'}})
  add('purchase-profile-none',{deductible:0,profile:{default_deduction_entitlement:'none'}})
  add('purchase-profile-unknown',{deductible:0,profile:{default_deduction_entitlement:'unknown'}})
  add('purchase-full-denied',{profile:{default_deduction_entitlement:'none'},payload:{input_vat_deduction_entitlement:'full'},expected:{success:false,code:'23514'}})
  add('purchase-invalid-deduction',{payload:{input_vat_deduction_entitlement:'invalid'},expected:{success:false,code:'22023'}})
  add('zero-rate-ignores-deduction',{vat:0,payload:{vat_rate:0,input_vat_deduction_entitlement:'invalid'}})
  add('sale-ignores-purchase-deduction',{income:true,payload:{input_vat_deduction_entitlement:'invalid'}})
  add('purchase-one-ore',{vat:0,payload:{amount:0.01}})
  add('purchase-three-ore',{vat:0.01,payload:{amount:0.03}})
  add('purchase-maximum',{vat:0,payload:{amount:9999999999999.99,vat_rate:0}})
  for(const [name,amount] of [['zero',0],['negative',-1],['fractional',1.001],['over-limit',10000000000000]]) add('amount-'+name,{payload:{amount},expected:{success:false,code:'22023'}})
  add('rate-invalid',{payload:{vat_rate:7},expected:{success:false,code:'22023'}})
  add('date-invalid',{payload:{date:'2026-02-30'},expected:{success:false,code:'22023'}})
  add('description-empty',{payload:{description:'   '},expected:{success:false,code:'22023'}})
  add('description-trim',{payload:{description:'  KAN153 5D trimmed  '}})
  add('category-hidden',{hidden:true,expected:{success:false,code:'23514'}})
  add('sale-unregistered-vat',{income:true,profile:{vat_status:'not_registered',domestic_sales_vat_treatment:'exempt_other'},expected:{success:false,code:'23514'}})
  add('sale-unregistered-zero',{income:true,vat:0,profile:{vat_status:'not_registered',domestic_sales_vat_treatment:'exempt_other'},payload:{vat_rate:0}})
  add('sale-small-business',{income:true,vat:0,profile:{domestic_sales_vat_treatment:'small_business_exempt'},payload:{vat_rate:0,ne_sales_basis:'small_business_exempt',ne_sales_basis_confirmed:true}})
  add('sale-small-business-unconfirmed',{income:true,profile:{domestic_sales_vat_treatment:'small_business_exempt'},payload:{vat_rate:0,ne_sales_basis:'small_business_exempt',ne_sales_basis_confirmed:false},expected:{success:false,code:'23514'}})
  add('sale-uncertain',{income:true,profile:{domestic_sales_vat_treatment:'unknown'},payload:{vat_rate:0},expected:{success:false,code:'23514'}})
  add('own-contribution',{debit:'1930',credit:'2018',vat:0,payload:{vat_rate:0}})
  add('own-withdrawal',{debit:'2013',credit:'1930',vat:0,payload:{vat_rate:0}})
  add('equipment-expense-blocked',{debit:'5410',expected:{success:false,code:'23514'}})
  add('equipment-asset-blocked',{debit:'1220',expected:{success:false,code:'23514'}})
  add('equipment-depreciation-blocked',{debit:'7830',expected:{success:false,code:'23514'}})
  add('vat-closed',{period:'closed',expected:{success:false,code:'23514'}})
  add('vat-declared',{period:'declared',expected:{success:false,code:'23514'}})
  add('vat-overlap',{overlap:true,expected:{success:false,code:'23514'}})
  add('year-locked',{lockedYear:2026,expected:{success:false,code:'23514'}})
  add('earlier-year-protected',{lockedYear:2026,payload:{date:'2025-05-15',vat_rate:0},expected:{success:false,code:'23514'}})
  add('attachment-valid',{attachment:'valid'})
  add('attachment-missing',{attachment:'missing',expected:{success:false,code:'23503'}})
  add('attachment-foreign',{attachment:'foreign',expected:{success:false,code:'42501'}})
  add('attachment-traversal',{attachment:'traversal',expected:{success:false,code:'42501'}})
  const other=randomUUID()
  query(`INSERT INTO auth.users(id,email) VALUES(${q(other)},${q('5d-'+other+'@example.invalid')});INSERT INTO storage.objects(bucket_id,name,owner_id) VALUES('attachments',${q(other+'/foreign.pdf')},${q(other)});`)
  const sql=cases.map(c=>{
    if(c.attachment) c.payload.file_url=c.attachment==='foreign'?other+'/foreign.pdf':c.owner+(c.attachment==='traversal'?'/../foreign.pdf':'/reference.pdf')
    return `INSERT INTO auth.users(id,email) VALUES(${q(c.owner)},${q('5d-'+c.owner+'@example.invalid')});INSERT INTO profiles(id,email,company_name,vat_status,domestic_sales_vat_treatment,default_deduction_entitlement,vat_period_type,vat_management_from,foreign_purchase_reporting) VALUES(${q(c.owner)},${q('5d-'+c.owner+'@example.invalid')},'KAN153 5D synthetic only',${q(c.profile.vat_status)},${q(c.profile.domestic_sales_vat_treatment)},${q(c.profile.default_deduction_entitlement)},${c.profile.vat_status==='registered'?"'year','2025-01-01'":'NULL,NULL'},'not_required') ON CONFLICT(id) DO UPDATE SET company_name=excluded.company_name,vat_status=excluded.vat_status,domestic_sales_vat_treatment=excluded.domestic_sales_vat_treatment,default_deduction_entitlement=excluded.default_deduction_entitlement,vat_period_type=excluded.vat_period_type,vat_management_from=excluded.vat_management_from,foreign_purchase_reporting=excluded.foreign_purchase_reporting;
      INSERT INTO accounts(id,user_id,name,debit_account,credit_account,default_vat_rate,hidden_from_new_booking) VALUES(${q(c.category)},${q(c.owner)},${q('Synthetic '+c.name)},${q(c.debit)},${q(c.credit)},25,${c.hidden});
      INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount,declared_at) VALUES(${q(c.owner)},'2026-01-01','2026-12-31','year',${q(c.period)},'sololedger',${c.period==='open'?'NULL':'0'},${c.period==='declared'?'now()':'NULL'});
      ${c.overlap?`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(c.owner)},'2026-04-01','2026-06-30','quarter','open','sololedger');`:''}
      ${c.lockedYear?`INSERT INTO closed_years(user_id,year) VALUES(${q(c.owner)},${c.lockedYear});`:''}
      ${c.attachment==='valid'?`INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(c.payload.file_url)},${q(c.owner)},'{"synthetic":true}');`:''}`
  }).join('\n')
  query('BEGIN;'+sql+'COMMIT;')
} else cases.push(...comparison.cases.map(c=>c.input))

function snapshotSql(c) {return `RESET ROLE;SELECT jsonb_build_object(
 'transactions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'date',date,'description',description,'amount',amount,'type',type,'vat_rate',vat_rate,'file_url',file_url,'booked',booked,'source',source) ORDER BY date,description),'[]') FROM transactions WHERE user_id=${q(c.owner)}),
 'journal',(SELECT coalesce(jsonb_agg(jsonb_build_object('transactionId',transaction_id,'accountNumber',account_number,'debit',debit,'credit',credit,'date',date,'description',description,'ver',ver_nr,'inReportPeriod',true) ORDER BY account_number,debit,credit,description),'[]') FROM journal_entries WHERE user_id=${q(c.owner)}),
 'neClassifications',(SELECT coalesce(jsonb_agg(jsonb_build_object('ne_row',ne_row,'basis',basis,'evidence',evidence,'decided_by',decided_by) ORDER BY ne_row,basis),'[]') FROM ne_sales_classifications WHERE user_id=${q(c.owner)}),
 'attachments',(SELECT coalesce(jsonb_agg(jsonb_build_object('path',path,'original_path',original_path,'previous_path',previous_path,'action',action,'actor_id',actor_id,'note',note) ORDER BY id),'[]') FROM accounting_attachment_history WHERE user_id=${q(c.owner)}),
 'receipts',(SELECT coalesce(jsonb_agg(jsonb_build_object('kind',booking_kind,'request',request_payload,'result',result) ORDER BY idempotency_key),'[]') FROM standard_booking_idempotency WHERE user_id=${q(c.owner)}),
 'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(c.owner)}),
 'annualBalances',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM public.get_period_account_balances('2026-01-01','2026-12-31')),
 'cumulativeBalances',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM public.get_cumulative_account_balances('2026-12-31')),
 'neSummary',public.get_ne_sales_summary(2026));`}
async function pure(entry) {
  const bundle=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'esm',target:'es2022'})
  return import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
}
const [{aggregateVatReport},{calculateNeReport},{parseNeSalesSummary},{calculateDashboard}]=await Promise.all([
  pure('src/lib/vatReportAggregation.ts'),pure('src/lib/neCalculation.ts'),pure('src/lib/neSalesClassification.ts'),pure('src/lib/calculations.ts')
])
const evidence=[]
for(const c of cases) {
  const before=query('BEGIN;'+auth(c.owner)+snapshotSql(c)+'ROLLBACK;')[0]
  const [response,snapshot]=query('BEGIN;'+tryFn+auth(c.owner)+attemptSql(c.payload)+snapshotSql(c)+'ROLLBACK;')
  assert.equal(response.transport,'ok',c.name+':transport')
  const result=response.value
  assert.equal(result.success,c.expected.success,c.name+':success '+JSON.stringify(result))
  if(c.expected.success) {
    assert.equal(snapshot.transactions.length,1,c.name);assert.equal(snapshot.receipts.length,1,c.name)
    assert.equal(snapshot.sequence,1,c.name)
    assert.equal(result.ver_nr,1)
    const d=snapshot.journal.reduce((n,r)=>n+Math.round(r.debit*100),0), k=snapshot.journal.reduce((n,r)=>n+Math.round(r.credit*100),0)
    assert.equal(d,k,c.name+':balanced')
    const vat=snapshot.journal.filter(r=>['2611','2621','2631'].includes(r.accountNumber)).reduce((n,r)=>n+r.credit,0)
    const deduction=snapshot.journal.filter(r=>r.accountNumber==='2641').reduce((n,r)=>n+r.debit,0)
    if(c.credit==='3010') assert.equal(vat,c.expected.vat,c.name+':invoice VAT')
    else {assert.equal(deduction,c.expected.deduction,c.name+':deductible VAT');assert.equal(snapshot.journal.find(r=>r.accountNumber===c.debit)?.debit,Math.round((c.payload.amount-c.expected.deduction)*100)/100,c.name+':expense')}
    assert.equal(snapshot.attachments.length,c.attachment==='valid'?1:0,c.name+':history')
    if(c.name==='sale-small-business') assert.equal(snapshot.neClassifications[0]?.ne_row,'R2')
  } else {
    assert.equal(result.confirmed_rejection,true,c.name)
    assert.equal(result.error_code,c.expected.code,c.name+':code')
    assert.deepEqual(snapshot,before,c.name+':rejection fully rolled back')
  }
  assert.deepEqual(query('BEGIN;'+auth(c.owner)+snapshotSql(c)+'ROLLBACK;')[0],before,c.name+':reference execution leaves no accounting or receipt')
  const vatReport=aggregateVatReport({transactions:snapshot.transactions.map(t=>({...t,inReportPeriod:true})),journalRows:snapshot.journal,vatV2Snapshots:[]})
  const annual=Object.fromEntries(Object.entries(snapshot.annualBalances).map(([k,v])=>[k,Number(v)]))
  const cumulative=Object.fromEntries(Object.entries(snapshot.cumulativeBalances).map(([k,v])=>[k,Number(v)]))
  const ne=calculateNeReport({annualBalances:annual,cumulativeBalances:cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(snapshot.neSummary)})
  const inputVat=Number(snapshot.annualBalances['2641']??0),outputVat=-['2611','2621','2631'].reduce((n,a)=>n+Number(snapshot.annualBalances[a]??0),0)
  const dashboard=calculateDashboard(annual,30,{utgaendeMoms:outputVat,ingaendeMoms:inputVat,momsNetto:outputVat-inputVat,manualReviewRequired:vatReport.errors.length>0,manualReviewMessage:null})
  // Compare the persisted JSON contract consistently, including -0 -> 0.
  let value=JSON.parse(JSON.stringify({response,snapshot,vatReport,ne,dashboard}))
  snapshot.transactions.forEach((tx,i)=>{value=JSON.parse(JSON.stringify(value).replaceAll(tx.id,'transaction-'+(i+1)))})
  if(comparison) assert.deepEqual(value,comparison.cases.find(x=>x.input.name===c.name)?.output,c.name+':exact BEFORE/AFTER economic parity')
  evidence.push({input:c,output:value})
}
const files=['src/lib/vatReportAggregation.ts','src/lib/neCalculation.ts','src/lib/resultEngine.ts','src/lib/calculations.ts','src/lib/neSalesClassification.ts']
saveNew(dir+'/baseline.json',{status:'PASS',phase:comparison?'comparison':'pre-implementation',database:m.database,identity:m,cases:evidence,caseCount:cases.length,execution:'Every booking and all accounting/receipt writes rolled back; committed synthetic input cohort retained',applicationFiles:files.map(file=>({file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')}))})
pass((comparison?'Exact repeated comparison':'Pre-implementation economic reference')+' for '+cases.length+' ordinary cases',{baseline:dir+'/baseline.json'})
saveNew(dir+'/result.json',{status:'PASS',checks,caseCount:cases.length,baseline:dir+'/baseline.json',comparisonOf:comparison?process.argv[compareIndex+1]:null})
console.log(JSON.stringify({status:'PASS',caseCount:cases.length,baseline:dir+'/baseline.json'}))
