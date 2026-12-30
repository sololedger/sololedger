import assert from 'node:assert/strict'
import fs from 'node:fs'
import {m,read,query,evidence,fixture,preview,reviewed,confirm,census,snapshotSql,q,j,auth,call,randomUUID,saveNew} from './kan153-5h-db.mjs'
const dir=evidence('integration'),checks=[]
const f=fixture(),p=reviewed(f.p,preview(f.p,f.u)),result=confirm(p,f.u);assert(result.success)
const [correction,s]=query('BEGIN;'+auth(f.u)+call('create_correction_transaction_atomic',{p_original_tx_id:result.transaction_id})+snapshotSql(f.u)+'ROLLBACK;')
assert(correction.success);assert(correction.reversal_correction_transaction_id);assert.equal(s.transactions.length,4)
for(const y of s.years)assert(Object.values(y.annual).every(n=>Number(n)===0),'Pair correction neutralizes each affected year')
checks.push({name:'Existing correction includes original and reversal; all annual balances neutralized',status:'PASS'})
query(`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2027);`)
const attempt=`CREATE FUNCTION pg_temp.try_5h(command text) RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('ok',true,'value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE);END $f$;`
const blocked=query('BEGIN;'+attempt+auth(f.u)+'SELECT pg_temp.try_5h('+q(call('create_correction_transaction_atomic',{p_original_tx_id:result.transaction_id}).replace(/;$/,''))+');ROLLBACK;')[0]
assert.equal(blocked.ok,false);assert.equal(blocked.code,'23514');assert.equal(census(f.u).transactions,2)
checks.push({name:'Closed reversal year blocks correction with no partial result',status:'PASS'})
const key=randomUUID(),request={review_version:1,expected_review:{contract:'periodized-review-v1'}},bound={success:false,confirmed_rejection:true,outcome:'rejected',attempt_closed:true,review_contract:'periodized-review-v1',attempt_user:f.u,attempt_key:key,attempt_request:request}
function receipt(r){return `INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(f.u)},${q(key)},'periodized',${j(request)},${j(r)}) RETURNING '{}'::jsonb`}
query('BEGIN;'+receipt(bound)+';ROLLBACK;')
for(const r of [{...bound,attempt_user:randomUUID()},{...bound,attempt_key:randomUUID()},{...bound,attempt_request:{}},{...bound,attempt_closed:false},{...bound,review_contract:'ordinary-review-v1'}]){const v=query('BEGIN;'+attempt+'SELECT pg_temp.try_5h('+q(receipt(r))+');ROLLBACK;')[0];assert.equal(v.ok,false);assert.equal(v.code,'23514')}
checks.push({name:'Private receipt CHECK rejects five mismatched closure bindings',status:'PASS'})
const prep=JSON.parse(fs.readFileSync('coverage/kan153-5H/prepare-e8d705e6-2fff-46d1-a004-c237718ebd01/data-before.json','utf8'));assert.deepEqual(read(prep.dataSql)[0],prep.hashes)
checks.push({name:'All previous public data preserved, including all 5D/5E/5F cohorts and earlier 5H fixtures',status:'PASS'})
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,correction,blocked,hosted:false})
console.log(JSON.stringify({status:'PASS',checks,result:dir+'/result.json'}))
