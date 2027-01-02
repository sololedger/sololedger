// Historical pre-KAN162 snapshot; its 31 December expectation is audit defect 157-09.
// Current economic oracle is test-kan162-db.mjs; do not renew this old baseline.
// Capture before migration; all bookings roll back, synthetic input owners persist.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {fixture,evidence,query,read,auth,call,m,saveNew,snapshotSql,canonical} from './kan153-5h-db.mjs'
const dir=evidence('reference'),arg=process.argv.indexOf('--compare'),old=arg<0?null:JSON.parse(fs.readFileSync(process.argv[arg+1],'utf8'))
const cases=[]
const add=(name,o={},success=true,code='23514')=>cases.push({name,...fixture(o),expected:{success,code}})
if(old)cases.push(...old.cases.map(x=>x.input));else{
 for(const rate of [0,6,12,25])for(const deduction of ['full','none','unknown'])add('rate-'+rate+'-'+deduction,{deduction,payload:{vat_rate:rate}})
 add('explicit-none',{payload:{input_vat_deduction_entitlement:'none'}})
 add('explicit-full-denied',{deduction:'none',payload:{input_vat_deduction_entitlement:'full'}},false)
 add('invalid-deduction',{payload:{input_vat_deduction_entitlement:'invalid'}},false,'22023')
 add('zero-rate-ignores-deduction',{payload:{vat_rate:0,input_vat_deduction_entitlement:'invalid'}})
 for(const amount of [0.01,0.03,9999999999999.99])add('amount-'+amount,{payload:{amount,vat_rate:amount>100?0:25}})
 for(const amount of [0,-1,1.001,10000000000000])add('invalid-amount-'+amount,{payload:{amount}},false,'22023')
 add('year-original',{lockedYear:2026},false);add('year-reversal',{lockedYear:2027},false);add('earlier-year',{lockedYear:2028},false)
 add('closed-vat',{period:'closed'},false);add('declared-vat',{period:'declared'},false);add('overlap',{overlap:true},false)
 add('closed-vat-no-vat-effect',{period:'closed',payload:{vat_rate:0}})
 add('hidden-category',{hidden:true},false);add('equipment-trigger',{debit:'5410'},false)
 add('invalid-cost-account',{debit:'1930'},false);add('future-same-year',{payload:{future_date:'2026-12-31'}},false,'22023')
 add('future-later-year',{payload:{future_date:'2028-04-01'}})
 add('invalid-date',{payload:{date:'2026-02-30'}},false,'22023')
 add('unregistered-vat',{vatStatus:'not_registered'},false)
 add('attachment-valid',{attachment:'valid'});add('attachment-missing',{attachment:'missing'},false,'23503');add('attachment-foreign',{attachment:'foreign'},false,'42501')
}
async function pure(entry){const b=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'esm',target:'es2022'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const [{aggregateVatReport},{calculateNeReport},{parseNeSalesSummary},{calculateDashboard}]=await Promise.all(['src/lib/vatReportAggregation.ts','src/lib/neCalculation.ts','src/lib/neSalesClassification.ts','src/lib/calculations.ts'].map(pure))
const outputs=[]
for(const c of cases){
 const before=query('BEGIN;'+auth(c.u)+snapshotSql(c.u)+'ROLLBACK;')[0]
 const [r,s]=query('BEGIN;'+auth(c.u)+call('book_periodized_transaction_atomic',{p_payload:c.p})+snapshotSql(c.u)+'ROLLBACK;')
 assert.equal(r.success,c.expected.success,c.name+':outcome '+JSON.stringify(r))
 if(!r.success){assert.equal(r.error_code,c.expected.code,c.name);assert.deepEqual(s,before,c.name+':full rollback')}
 else {
  assert.equal(s.transactions.length,2);assert.equal(s.sequence,2)
  assert.equal(s.transactions[0].date,'2026-12-31');assert.equal(s.transactions[1].date,c.p.future_date)
  const vat=c.p.vat_rate?Math.round((c.p.amount-c.p.amount/(1+c.p.vat_rate/100))*100)/100:0
  const deductible=c.o.deduction!=='none'&&c.o.deduction!=='unknown'&&c.p.input_vat_deduction_entitlement!=='none'?vat:0
  assert.equal(s.journal.filter(x=>x.account_number==='2641').reduce((n,x)=>n+x.debit,0),deductible,c.name+':fixed VAT expectation')
  assert.equal(s.journal.find(x=>x.date===c.p.future_date&&x.debit>0).debit,Math.round((c.p.amount-deductible)*100)/100)
  for(const tx of s.transactions){const rows=s.journal.filter(x=>x.transaction_id===tx.id);assert.equal(rows.reduce((n,x)=>n+Math.round(x.debit*100)-Math.round(x.credit*100),0),0)}
  assert.equal(s.history.length,c.o.attachment==='valid'?2:0)
 }
 const reports=s.years.map(y=>{
  const annual=Object.fromEntries(Object.entries(y.annual).map(([k,v])=>[k,Number(v)])),cumulative=Object.fromEntries(Object.entries(y.cumulative).map(([k,v])=>[k,Number(v)]))
  const vat=aggregateVatReport({transactions:s.transactions.map(t=>({...t,inReportPeriod:t.date.startsWith(String(y.year))})),journalRows:s.journal.map(x=>({transactionId:x.transaction_id,accountNumber:x.account_number,debit:x.debit,credit:x.credit,date:x.date,inReportPeriod:x.date.startsWith(String(y.year))})),vatV2Snapshots:[]})
  const ne=calculateNeReport({annualBalances:annual,cumulativeBalances:cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(y.ne)})
  const input=Number(annual['2641']??0),output=-['2611','2621','2631'].reduce((n,a)=>n+Number(annual[a]??0),0)
  return {year:y.year,vat,ne,dashboard:calculateDashboard(annual,30,{utgaendeMoms:output,ingaendeMoms:input,momsNetto:output-input,manualReviewRequired:vat.errors.length>0,manualReviewMessage:null})}
 })
 const output=canonical({r,s,reports},s)
 if(old)assert.deepEqual(output,old.cases.find(x=>x.input.name===c.name).output,c.name+':exact economic parity')
 outputs.push({input:c,output});assert.deepEqual(query('BEGIN;'+auth(c.u)+snapshotSql(c.u)+'ROLLBACK;')[0],before)
}
saveNew(dir+'/baseline.json',{status:'PASS',identity:m,cases:outputs,caseCount:cases.length,comparison:arg<0?null:process.argv[arg+1]})
console.log(JSON.stringify({status:'PASS',cases:cases.length,baseline:dir+'/baseline.json'}))
