import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {run,cohort,snap,migration,book,journal,request} from './test-kan162-db.mjs'
import {q,j,auth,call} from './kan153-5d-db.mjs'
const b=await build({entryPoints:['src/lib/neSourceSnapshot.ts'],bundle:true,write:false,platform:'node',format:'esm'}),{validateNeSourceSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))
const originals=JSON.parse(fs.readFileSync('docs/reviews/KAN-162/local-originals.json','utf8'))
const restore=originals.filter(f=>['periodized_booking_plan_v1(jsonb,jsonb)','book_periodized_transaction_atomic(jsonb)'].includes(f.signature)).map(f=>f.definition+';').join('\n')
const funcs=snap()[0].functions
const a=cohort('booked',a=>'RESET ROLE;'+migration+`INSERT INTO accounts(id,user_id,name,debit_account,credit_account,hidden_from_new_booking) VALUES('deposit-${a.u}','${a.u}','Egen insättning','1930','2018',false);`+auth(a.u)+call('book_transaction_atomic',{p_payload:{idempotency_key:crypto.randomUUID(),date:'2026-02-01',description:'KAN162 synthetic opening funds',amount:10000,type:'deposit-'+a.u,vat_rate:0,input_vat_deduction_entitlement:'profile_default',file_url:null}})+book(a)+'RESET ROLE;'+restore)
assert.deepEqual(snap()[0].functions,funcs,'Candidate DDL was restored before synthetic fixture commit')
const preserved=snap(),results=[]
// Existing correction path must include both members. VAT periods remain open.
{
 const [r,s]=run(`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES('${a.u}','2027-01-01','2027-12-31','year','open','sololedger');`+auth(a.u)+`SELECT create_correction_transaction_atomic((SELECT id FROM transactions WHERE user_id=auth.uid() AND is_periodized AND NOT is_periodized_reversal));`+journal)
 assert.equal(r.success,true,JSON.stringify(r));assert(r.reversal_correction_transaction_id);assert.equal(s.transactions.length,5)
 for(const y of s.years)assert.equal(y.annual['5420']??0,0)
 assert.equal(s.years[1].cumulative['1790']??0,0);assert.equal(s.years[1].cumulative['2641']??0,0)
 results.push({pairedCorrection:true,costNeutralized:true,closingBalanceAndVatNeutralized:true,years:s.years,receipt:r})
}
// Closing VAT must be committed separately before exclusive year lock.
// Rollback here proves the authoritative VAT close and no duplicate VAT.
{
 const [close,s]=run(auth(a.u)+`SELECT close_vat_period_atomic((SELECT id FROM vat_periods WHERE user_id=auth.uid()));`+journal)
 assert.equal(close.success,true,JSON.stringify(close));const y=s.years[0];assert.equal(y.annual['2641']??0,0);assert.equal(y.annual['2650'],1500);results.push({vatClose:close,remainingInputVat:0,vatReceivable:1500})
}
// Persist only this synthetic cohort's VAT close; no candidate definitions remain.
const lockedFixture=cohort('closed-vat',a=>'RESET ROLE;'+migration+`INSERT INTO accounts(id,user_id,name,debit_account,credit_account,hidden_from_new_booking) VALUES('deposit-${a.u}','${a.u}','Egen insättning','1930','2018',false);`+auth(a.u)+call('book_transaction_atomic',{p_payload:{idempotency_key:crypto.randomUUID(),date:'2026-02-01',description:'KAN162 synthetic opening funds',amount:10000,type:'deposit-'+a.u,vat_rate:0,input_vat_deduction_entitlement:'profile_default',file_url:null}})+book(a)+`DO $close$ DECLARE r jsonb;BEGIN r:=close_vat_period_atomic((SELECT id FROM vat_periods WHERE user_id=auth.uid()));IF r->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION '%',r;END IF;END $close$;RESET ROLE;`+restore)
const latest=snap()
{
 const a=lockedFixture,[lock,snapshot]=run(auth(a.u)+`SELECT close_year_atomic(2026);SELECT get_ne_source_snapshot(2027);`)
 assert.equal(lock.success,true,JSON.stringify(lock));const s=validateNeSourceSnapshot(snapshot,a.u,2027)
 assert.equal(s.openingBalances['1790'],6000);assert.equal(s.openingBalances['1930'],2500);assert.equal(s.openingBalances['2650'],1500);assert.equal(s.report.R6,6000);assert.equal(s.report.R11,-6000);assert.equal(s.report.B9,2500);assert.equal(s.report.B13_forutbetalda,0)
 results.push({yearLock:lock,opening:s.openingBalances,NE2027:{R6:s.report.R6,R11:s.report.R11,B9:s.report.B9,B13:s.report.B13_forutbetalda}})
}
assert.deepEqual(snap(),latest,'Year lock and IB candidate checks restored')
assert.deepEqual(snap()[0].functions,funcs)
fs.writeFileSync('docs/reviews/KAN-162/yearlock.json',JSON.stringify({results,restored:true,syntheticCohortsPreserved:[a.u,lockedFixture.u]},null,2)+'\n')
console.log(JSON.stringify({groups:results.length,yearLockAndOpening:true,restored:true}))
