import fs from 'node:fs'
import assert from 'node:assert/strict'
import{query,fixture,payload,q,j,auth,call,saveNew,evidence,randomUUID,snapshotSql}from'./kan153-5p-db.mjs'
const previous=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])):null,dir=evidence('reference'),cases=previous?.cases??[]
if(!previous)for(const rate of [6,12,25,0,null])for(const flow of ['direct','receivable']){const u=fixture();cases.push({u,flow,p:payload(u,{invoice_number:'REF-'+rate+'-'+flow,vat_treatment:rate===null?'unknown':rate===0?'exempt':'taxable',vat_rate:rate,gross_amount:rate===6?106:rate===12?112:1250}),keys:Array.from({length:5},randomUUID)})}
const results=[]
for(const c of cases){const{u,p,keys}=c;let sql='BEGIN;'+auth(u)+`DO $f$ DECLARE i uuid;BEGIN i:=(public.create_customer_invoice_atomic(${j({...p,idempotency_key:keys[0]})})->>'invoice_id')::uuid;`
 if(p.vat_treatment!=='unknown')sql+=c.flow==='direct'?`PERFORM public.record_customer_invoice_payment_atomic(i,'2026-03-10',${q(keys[1])});PERFORM public.undo_customer_invoice_payment_atomic(i,${q(keys[2])});`:`PERFORM public.book_customer_invoice_year_end_receivable_atomic(i,2026,${q(keys[1])});PERFORM public.settle_customer_invoice_receivable_atomic(i,'2027-01-10',${q(keys[2])});PERFORM public.undo_customer_invoice_payment_atomic(i,${q(keys[3])});`
 sql+='END $f$;'+snapshotSql(u)+'ROLLBACK;';results.push(query(sql).at(-1))}
if(previous)assert.deepEqual(results,previous.results)
saveNew(dir+'/baseline.json',{cases,results,status:'PASS',compared:!!previous});console.log(JSON.stringify({status:'PASS',cases:cases.length,baseline:dir+'/baseline.json'}))
