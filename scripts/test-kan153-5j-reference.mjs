// Reproducible before/after economic evidence. Bookings always roll back.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {fixture,evidence,query,read,auth,call,m,saveNew,snapshotSql} from './kan153-5j-db.mjs'
const dir=evidence('reference'),ix=process.argv.indexOf('--compare'),old=ix<0?null:JSON.parse(fs.readFileSync(process.argv[ix+1],'utf8'))
const cases=[]
if(old)cases.push(...old.cases.map(c=>c.input));else{
 for(const deduction of ['full','none'])for(const role of ['business_payment_account','owner_private_payment'])for(const base of [1000,0.01,0.02,0.03,0.06,1234.56])cases.push({...fixture({deduction,role,base}),name:deduction+'-'+role+'-'+base})
 for(const o of [{attachment:'valid'},{noPeriod:true},{payload:{business_facts:{schemaVersion:'vat-v2-business-facts-v1',supplierCountry:'DE',customerCountry:'SE',purchaseClassification:'other_service',goodsOrService:'service',supplierVatCharged:'no',calculationRate:25,taxableBase:1000,currency:'SEK',deductionEntitlement:'full',deductionEntitlementSource:'transaction_override'}}}])cases.push({...fixture(o),name:'variant-'+cases.length})
 for(const o of [{period:'closed'},{period:'declared'},{overlap:true},{lockedYear:2026},{lockedYear:2027},{attachment:'missing'},{profileDeduction:'none'},{payload:{calculation_rate:12}},{payload:{taxable_base:1.001}},{payload:{deduction_entitlement:'partial'}}])cases.push({...fixture(o),name:'blocked-'+cases.length})
}
async function pure(entry){const b=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'esm',target:'es2022'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const [{aggregateVatReport},{calculateNeReport},{parseNeSalesSummary},{calculateDashboard}]=await Promise.all(['src/lib/vatReportAggregation.ts','src/lib/neCalculation.ts','src/lib/neSalesClassification.ts','src/lib/calculations.ts'].map(pure))
const outputs=[]
for(const c of cases){
 const before=read('BEGIN READ ONLY;'+auth(c.u)+snapshotSql(c.u)+'COMMIT;')[0]
 const result=query(`BEGIN;${auth(c.u)}DO $capture$ DECLARE r jsonb;BEGIN BEGIN r:=public.book_vat_v2_eu_service_reverse_charge_atomic(${"'"+JSON.stringify(c.p).replaceAll("'","''")+"'::jsonb"});r:=r-'transaction_id'-'vat_audit_snapshot_id';EXCEPTION WHEN OTHERS THEN r:=jsonb_build_object('success',false,'error_code',SQLSTATE,'message',SQLERRM);END;PERFORM set_config('kan153.test_result',r::text,true);END $capture$;SELECT current_setting('kan153.test_result')::jsonb;${snapshotSql(c.u)}ROLLBACK;`)
 const [r,s]=result
 const annual=s.annual,cumulative=s.cumulative
 const vat=aggregateVatReport({transactions:s.transactions.map((t,i)=>({...t,id:'tx'+i,inReportPeriod:true})),journalRows:s.journal.map(x=>({transactionId:'tx0',accountNumber:x.account_number,debit:x.debit,credit:x.credit,date:x.date,inReportPeriod:true})),vatV2Snapshots:s.snapshots.map(snapshot=>({transactionId:'tx0',snapshot}))})
 const ne=calculateNeReport({annualBalances:annual,cumulativeBalances:cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(s.ne)})
 const output={r,s,reports:{vat,ne,dashboard:calculateDashboard(annual,30,{utgaendeMoms:c.p.output_vat_amount,ingaendeMoms:c.p.deductible_input_vat_amount,momsNetto:c.p.output_vat_amount-c.p.deductible_input_vat_amount,manualReviewRequired:vat.errors.length>0,manualReviewMessage:null})}}
 if(old)assert.deepEqual(JSON.parse(JSON.stringify(output)),old.cases.find(x=>x.input.name===c.name).output,c.name+':exact economic parity')
 if(c.name.startsWith('blocked'))assert.equal(r.success,false,c.name)
 else {assert.equal(r.success,true,JSON.stringify(r));assert.equal(s.journal.length,4);assert.equal(s.snapshots.length,1);assert.equal(s.journal.reduce((n,x)=>n+Math.round(x.debit*100)-Math.round(x.credit*100),0),0)}
 assert.deepEqual(read('BEGIN READ ONLY;'+auth(c.u)+snapshotSql(c.u)+'COMMIT;')[0],before,'rollback preserves cohort')
 outputs.push({input:c,output})
}
saveNew(dir+'/baseline.json',{status:'PASS',identity:m,cases:outputs,caseCount:cases.length,comparison:old?process.argv[ix+1]:null})
console.log(JSON.stringify({status:'PASS',cases:cases.length,baseline:dir+'/baseline.json'}))
