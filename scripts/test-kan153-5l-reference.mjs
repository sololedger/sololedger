import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {fixture,evidence,query,read,auth,j,m,saveNew,snapshotSql} from './kan153-5l-db.mjs'
const dir=evidence('reference'),ix=process.argv.indexOf('--compare'),old=ix<0?null:JSON.parse(fs.readFileSync(process.argv[ix+1],'utf8'))
const cases=[]
if(old)cases.push(...old.cases.map(c=>c.input));else{
 for(const deduction of ['full','none'])for(const role of ['business_payment_account','owner_private_payment'])for(const rate of [0,6,12,25])cases.push({...fixture({deduction,role,rate,net:1000}),name:`${deduction}-${role}-${rate}`})
 for(const net of [29599.99,29600,29600.01])for(const life of ['max_three_years','more_than_three_years_or_unknown'])cases.push({...fixture({net,life}),name:`threshold-${net}-${life}`})
 for(const o of [{group:true},{group:true,deduction:'none'},{group:true,shortPrior:true},{net:40000,life:'more_than_three_years_or_unknown'},{rate:25,gross:0.03,net:0.02}])cases.push({...fixture(o),name:'variant-'+cases.length})
 for(const o of [{period:'closed'},{period:'declared'},{lockedYear:2026},{profileDeduction:'none',deduction:'full'},{payload:{supplier_country:'DE'}},{payload:{connection_assessment:'uncertain'}},{payload:{vat_deduction_entitlement:'partial'}},{payload:{expected_threshold_basis_amount:999}},{payload:{gross_amount:1.001}},{net:40000}])cases.push({...fixture(o),name:'blocked-'+cases.length})
}
async function pure(entry){const b=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const [{aggregateVatReport},{calculateNeReport},{parseNeSalesSummary},{calculateDashboard}]=await Promise.all(['src/lib/vatReportAggregation.ts','src/lib/neCalculation.ts','src/lib/neSalesClassification.ts','src/lib/calculations.ts'].map(pure))
const outputs=[]
for(const c of cases){
 const before=read('BEGIN READ ONLY;'+auth(c.u)+snapshotSql(c.u)+'COMMIT;')[0]
 const [r,s]=query(`BEGIN;${auth(c.u)}DO $capture$ DECLARE r jsonb;BEGIN BEGIN r:=public.book_fixed_asset_acquisition_atomic(${j(c.p)});r:=r-'transaction_id'-'asset_id'-'acquisition_group_id'-'reclassification_transaction_id';EXCEPTION WHEN OTHERS THEN r:=jsonb_build_object('success',false,'error_code',SQLSTATE,'message',SQLERRM);END;PERFORM set_config('kan153.test_result',r::text,true);END $capture$;SELECT current_setting('kan153.test_result')::jsonb;${snapshotSql(c.u)}ROLLBACK;`)
 const annual=s.annual,cumulative=s.cumulative
 const vat=aggregateVatReport({transactions:s.transactions.map((t,i)=>({...t,id:'tx'+i,inReportPeriod:true})),journalRows:s.journal.map(x=>({transactionId:'tx'+s.transactions.findIndex(t=>t.description===x.description||('Ingående moms på '+t.description)===x.description),accountNumber:x.account_number,debit:x.debit,credit:x.credit,date:x.date,inReportPeriod:true})),vatV2Snapshots:[]})
 const ne=calculateNeReport({annualBalances:annual,cumulativeBalances:cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(s.ne)})
 const output={r,s,reports:{vat,ne,dashboard:calculateDashboard(annual,30,{utgaendeMoms:0,ingaendeMoms:r.deductible_vat_amount??0,momsNetto:-(r.deductible_vat_amount??0),manualReviewRequired:vat.errors.length>0,manualReviewMessage:null})}}
 if(old)assert.deepEqual(JSON.parse(JSON.stringify(output)),old.cases.find(x=>x.input.name===c.name).output,c.name+':exact economic parity')
 if(c.name.startsWith('blocked'))assert.equal(r.success,false,c.name)
 else {assert.equal(r.success,true,JSON.stringify({name:c.name,r}));assert.equal(s.journal.reduce((n,x)=>n+Math.round(x.debit*100)-Math.round(x.credit*100),0),0)}
 assert.deepEqual(read('BEGIN READ ONLY;'+auth(c.u)+snapshotSql(c.u)+'COMMIT;')[0],before,'rollback preserves cohort')
 outputs.push({input:c,output})
}
saveNew(dir+'/baseline.json',{status:'PASS',identity:m,cases:outputs,caseCount:cases.length,comparison:old?process.argv[ix+1]:null})
console.log(JSON.stringify({status:'PASS',cases:cases.length,baseline:dir+'/baseline.json'}))
