import assert from 'node:assert/strict'
import fs from 'node:fs'
import {loadSieTestApi} from './sie-export-test-fixtures.mjs'
import {run,fixture,book,register,rejected,apply,j,q,auth,journal,snapshot,migration} from './kan163-db.mjs'
const api=await loadSieTestApi(),before=snapshot(),results=[]
const source='#FNAMN "Syntetisk"\n#ORGNR 5561234567\n#RAR 0 20260101 20261231\n#VER A 1 20261215 "Insattning"\n{\n#TRANS 1930 {} 125\n#TRANS 2018 {} -125\n}\n'
const p=await api.buildSieImportPayload(api.parseSieFile(source,{strictImport:true}),'synthetic.se')
const census=`RESET ROLE; SELECT jsonb_build_object('tx',(select count(*) from transactions where user_id=auth.uid()),'journal',(select count(*) from journal_entries where user_id=auth.uid()),'batch',(select count(*) from import_batches where user_id=auth.uid()),'seq',(select to_jsonb(s) from ver_nr_sequences s where user_id=auth.uid()),'inputs',(select count(*) from sie_import_inputs where user_id=auth.uid())); SET LOCAL ROLE authenticated;`
const check=(name,sql)=>{const s=run(sql);assert.deepEqual(s.at(-1),s.at(-2),name);results.push(name);console.log('PASS '+name)}
{
 const a=fixture(),other=fixture();check('foreign receipt cannot be consumed or read',a.seed+other.seed+register(a.u,p)+auth(other.u)+census+rejected('P2075')+census)
 check('arbitrary client accounting payload denied',a.seed+census+rejected('P2075',`public.import_sie_batch(${j(p)})`)+census)
 check('service registration requires service JWT',a.seed+census+rejected('42501',`public.register_sie_import_input('${a.u}',${j(p)},'2026-01-01','2026-12-31','${'a'.repeat(64)}')`)+census)
}
for(const [name,patch,code] of [['currency',{currency:'EUR'},'P2166'],['old contract',{import_contract:'old'},'P2075']]){
 const a=fixture(),s=run(a.seed+`RESET ROLE;SET LOCAL ROLE service_role;SET LOCAL request.jwt.claim.role='service_role';`+rejected(code,`public.register_sie_import_input('${a.u}',${j({...p,...patch})},'2026-01-01','2026-12-31','${'a'.repeat(64)}')`)+auth(a.u)+journal)
 assert.equal(s.at(-1).transactions.length,0);results.push('registration rejects '+name)
}
{
 const a=fixture(),bad=structuredClone(p);bad.verifications.push({...structuredClone(p.verifications[0]),ver_number:'2'});bad.verifications[1].rows[0].amount=126
 check('second verification error rolls back first, batch, sequence and receipt consumption',a.seed+register(a.u,bad)+census+rejected('22023')+census)
}
{
 const a=fixture(),trigger=`RESET ROLE;
 CREATE FUNCTION pg_temp.kan163_skew() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN
   IF NEW.user_id='${a.u}' AND NEW.account_number='1930' THEN NEW.debit:=NEW.debit+0.01; END IF; RETURN NEW; END $f$;
 CREATE TRIGGER kan163_synthetic_skew BEFORE INSERT ON journal_entries FOR EACH ROW EXECUTE FUNCTION pg_temp.kan163_skew();`
 check('actual stored journal rechecked after a synthetic storage change; full rollback',a.seed+trigger+register(a.u,p)+census+rejected('P2163')+census)
}
for(const [name,setup] of [
 ['locked accounting year',a=>`INSERT INTO closed_years(user_id,year) VALUES('${a.u}',2026);`],
 ['closed VAT period',a=>`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount) VALUES('${a.u}','2026-01-01','2026-12-31','year','closed','sololedger',0);`],
]){
 const a=fixture(),vat=structuredClone(p);vat.verifications[0].rows[1].account_number='2611'
 check(name+' remains enforced',a.seed+'RESET ROLE;'+setup(a)+register(a.u,vat)+census+rejected('23514')+census)
}
{
 const a=fixture(),s=run(a.seed+register(a.u,p)+census+rejected('25001')+census,true,'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;')
 assert.deepEqual(s.at(-1),s.at(-2));results.push('repeatable-read denied before writes')
}
{
 // Do not disable the native requirement for a separate undo transaction.
 // Full undo/replay reuses unchanged KAN-153-5V evidence, see README.
 const a=fixture(),statement=`public.confirm_sie_undo_review((SELECT id FROM import_batches WHERE user_id=auth.uid()),gen_random_uuid(),1,'{}')`
 check('native undo refuses same-transaction lock upgrade',a.seed+book(a.u,p)+census+rejected('25001',statement)+census)
 const s=run(a.seed+book(a.u,p)+`RESET ROLE;UPDATE import_batches SET status='undone' WHERE user_id='${a.u}';`+register(a.u,{...p,file_hash:'b'.repeat(64)})+census+rejected('P2164')+census)
 assert.deepEqual(s.at(-1),s.at(-2));results.push('synthetic undone batch still reserves original identity (not native undo execution)')
}
{
 const a=fixture(),checks=`SELECT jsonb_agg(jsonb_build_array(r.rolname,p.oid::regprocedure::text,has_function_privilege(r.oid,p.oid,'EXECUTE')) ORDER BY r.rolname,p.proname) FROM pg_roles r CROSS JOIN pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN ('import_sie_batch','register_sie_import_input','is_admin','enforce_domestic_sales_vat_treatment','enforce_manual_equipment_purchase_redirect');`
 const s=run(checks+'RESET ROLE;'+migration+checks,false);assert.deepEqual(s[0],s[1]);results.push('all roles effective EXECUTE identical, including Kontrollcenter boundaries')
}
assert.deepEqual(snapshot(),before)
fs.writeFileSync('docs/reviews/KAN-163/safety.json',JSON.stringify({status:'PASS',groups:results.length,results,rollbackUnchanged:true},null,2)+'\n')
console.log('PASS '+results.length+' safety groups')
