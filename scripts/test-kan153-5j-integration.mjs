import assert from 'node:assert/strict'
import fs from 'node:fs'
import {m,read,query,evidence,fixture,preview,reviewed,confirm,census,snapshotSql,q,auth,call,saveNew} from './kan153-5j-db.mjs'
const dir=evidence('integration'),checks=[]
for(const deduction of ['full','none'])for(const role of ['business_payment_account','owner_private_payment']){
 const f=fixture({deduction,role}),p=reviewed(f.p,preview(f.p,f.u)),result=confirm(p,f.u);assert(result.success)
 const trap=`CREATE FUNCTION pg_temp.try_5j(command text) RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('ok',true,'value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END $f$;`
 const correction=query('BEGIN;'+trap+auth(f.u)+'SELECT pg_temp.try_5j('+q(call('create_correction_transaction_atomic',{p_original_tx_id:result.transaction_id}).replace(/;$/,''))+');ROLLBACK;')[0]
 assert.equal(correction.ok,false);assert.equal(correction.code,'23514');assert.match(correction.message,/VAT V2/);assert.equal(census(f.u).tx,1)
 const legacy=fixture({deduction,role}),lr=confirm(legacy.p,legacy.u)
 const legacyCorrection=query('BEGIN;'+trap+auth(legacy.u)+'SELECT pg_temp.try_5j('+q(call('create_correction_transaction_atomic',{p_original_tx_id:lr.transaction_id}).replace(/;$/,''))+');ROLLBACK;')[0]
 assert.deepEqual(correction,legacyCorrection,'Existing unsupported generic correction is identical for reviewed and legacy VAT V2')
 query(`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2026);`)
 const blocked=query(`BEGIN;CREATE FUNCTION pg_temp.try_5j(command text) RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN EXECUTE command INTO r;RETURN jsonb_build_object('ok',true,'value',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE);END $f$;`+auth(f.u)+'SELECT pg_temp.try_5j('+q(call('create_correction_transaction_atomic',{p_original_tx_id:result.transaction_id}).replace(/;$/,''))+');ROLLBACK;')[0]
 assert.equal(blocked.ok,false);assert.equal(blocked.code,'23514');assert.equal(census(f.u).tx,1)
 checks.push({deduction,role,correction,blocked,status:'PASS'})
}
const prep=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),prior=JSON.parse(fs.readFileSync(prep.dataBefore,'utf8'));assert.deepEqual(read(prior.dataSql)[0],prior.hashes)
const catalog=read(`SELECT jsonb_build_object('constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname) FROM pg_constraint WHERE connamespace='public'::regnamespace),'indexes',(SELECT jsonb_agg(to_jsonb(x)) FROM pg_indexes x WHERE schemaname='public'),'policies',(SELECT jsonb_agg(to_jsonb(x)) FROM pg_policies x WHERE schemaname IN ('public','storage')),'tableRights',(SELECT jsonb_agg(jsonb_build_object('name',relname,'rls',relrowsecurity,'acl',relacl::text)) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(t.oid)) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal));`)[0]
assert.deepEqual(catalog,JSON.parse(fs.readFileSync(prep.catalogBefore,'utf8')),'Constraints, indexes, policies, grants and triggers unchanged')
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,historicalRowsUnchanged:true,catalogUnchanged:true,hosted:false})
console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
