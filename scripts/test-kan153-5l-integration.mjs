import assert from 'node:assert/strict'
import fs from 'node:fs'
import {m,read,query,evidence,fixture,preview,reviewed,confirm,census,q,auth,call,saveNew,randomUUID} from './kan153-5l-db.mjs'
const dir=evidence('integration'),checks=[]
const trap=`CREATE FUNCTION pg_temp.try_5l(command text) RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('ok',true,'value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END $f$;`
for(const deduction of ['full','none'])for(const role of ['business_payment_account','owner_private_payment']){
 const results=[]
 for(const reviewedPath of [false,true]){const f=fixture({deduction,role}),p=reviewedPath?reviewed(f.p,preview(f.p,f.u)):f.p,result=confirm(p,f.u);assert(result.success)
  const correction=query('BEGIN;'+trap+auth(f.u)+'SELECT pg_temp.try_5l('+q(call('create_correction_transaction_atomic',{p_original_tx_id:result.transaction_id}).replace(/;$/,''))+');ROLLBACK;')[0]
  results.push({...correction,value:correction.ok?null:correction.value})
  query(`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2026);`)
  const blocked=query('BEGIN;'+trap+auth(f.u)+'SELECT pg_temp.try_5l('+q(call('create_correction_transaction_atomic',{p_original_tx_id:result.transaction_id}).replace(/;$/,''))+');ROLLBACK;')[0];assert.equal(blocked.ok,false);assert.equal(census(f.u).tx,1)
 }
 assert.deepEqual(results[0],results[1]);checks.push({deduction,role,correctionParity:results[0]})
}
// First build a durable group that stays below the existing threshold.
const group=fixture({group:true,net:10000});group.p.expected_reclassification_amount=0
const linked=confirm(reviewed(group.p,preview(group.p,group.u)),group.u);assert(linked.success)
const ids=read(`SELECT jsonb_agg(id ORDER BY id) FROM fixed_assets WHERE user_id=${q(group.u)};`)[0]
const next={...group.p,idempotency_key:randomUUID(),date:'2026-10-01',gross_amount:25000,expected_threshold_basis_amount:40000,expected_prior_asset_ids:ids,expected_reclassification_amount:20000,connected_asset_ids:[linked.asset_id],acquisition_group_id:null}
const plan=preview(next,group.u);assert.equal(plan.group.prior_assets.length,2);assert.equal(plan.amounts.reclassification,20000)
query(`UPDATE fixed_asset_acquisition_groups SET name='Ändrad grupp' WHERE user_id=${q(group.u)};`)
const rejection=confirm(reviewed(next,plan),group.u);assert(rejection.attempt_closed);assert.equal(census(group.u).tx,2)
const updated=preview(next,group.u),booked=confirm(reviewed({...next,idempotency_key:randomUUID()},updated),group.u);assert(booked.success);assert.equal(census(group.u).tx,4);assert.equal(census(group.u).groups,1)
checks.push({existingGroupClosure:true,changedGroupSameAmountsRejected:true,booked})
// Actual annual depreciation establishes the existing lock on later activation.
const f=fixture({net:40000,life:'more_than_three_years_or_unknown'}),fr=confirm(reviewed(f.p,preview(f.p,f.u)),f.u);assert(fr.success)
const dp=query('BEGIN;'+auth(f.u)+call('get_fixed_asset_depreciation_preview',{p_fiscal_year:2026})+'COMMIT;')[0];assert.equal(dp.status,'ready')
const dep=query('BEGIN;'+auth(f.u)+call('book_fixed_asset_depreciation_checked',{p_payload:{fiscal_year:2026,year_start:'2026-01-01',year_end:'2026-12-31',normal_calendar_year_confirmed:true,all_purchases_complete:true,expected_signature:dp.signature,expected_amount:dp.depreciation_amount}})+'COMMIT;')[0];assert(dep.success)
const nextActive={...f.p,idempotency_key:randomUUID()};let denied=false;try{preview(nextActive,f.u)}catch{denied=true}assert(denied)
const legacyDenial=query('BEGIN;'+trap+auth(f.u)+'SELECT pg_temp.try_5l('+q(call('book_fixed_asset_acquisition_atomic',{p_payload:nextActive}).replace(/;$/,''))+');ROLLBACK;')[0];assert.equal(legacyDenial.ok,false)
const small={...f.p,idempotency_key:randomUUID(),gross_amount:1250,expected_threshold_basis_amount:1000,useful_life_answer:null}
const direct=confirm(reviewed(small,preview(small,f.u)),f.u);assert(direct.success);assert.equal(direct.decision_type,'immediate_expense_small_value')
checks.push({annualDepreciationUnchanged:dep,lateActivationBlocked:true,safeDirectExpenseStillAllowed:true})
const prep=JSON.parse(fs.readFileSync(process.argv[2])),prior=JSON.parse(fs.readFileSync(prep.dataBefore));assert.deepEqual(read(prior.dataSql)[0],prior.hashes)
const catalog=read(`SELECT jsonb_build_object('constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname) FROM pg_constraint WHERE connamespace='public'::regnamespace),'indexes',(SELECT jsonb_agg(to_jsonb(x)) FROM pg_indexes x WHERE schemaname='public'),'policies',(SELECT jsonb_agg(to_jsonb(x)) FROM pg_policies x WHERE schemaname IN ('public','storage')),'tableRights',(SELECT jsonb_agg(jsonb_build_object('name',relname,'rls',relrowsecurity,'acl',relacl::text)) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(t.oid)) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal));`)[0]
assert.deepEqual(catalog,JSON.parse(fs.readFileSync(prep.catalogBefore)),'Constraints, indexes, policies, grants and triggers unchanged')
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,historicalRowsUnchanged:true,catalogUnchanged:true,hosted:false})
console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
