// Read-only capture. No migration or fixtures are installed by this script.
import fs from 'node:fs'
import {m,read,evidence,q,saveNew,identitySql} from './kan153-5l-db.mjs'
const dir=evidence('prepare')
const functions=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'md5',md5(pg_get_functiondef(oid)),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
saveNew(dir+'/functions-before.json',functions)
for(const name of ['book_fixed_asset_acquisition_atomic','book_fixed_asset_acquisition_atomic_unchecked_kan54','lock_inventory_boundary','inventory_depreciation_state','close_purchase_attempt_kan153','guard_attempt_receipt_kan153','assert_full_input_vat_deduction_allowed','lock_accounting_year_boundary','ensure_vat_periods','payment_account_is_valid_for_payment_role']){
 const f=functions.find(f=>f.signature.startsWith(name+'('));if(f)fs.writeFileSync(dir+'/'+name+'.sql',f.definition,{flag:'wx'})
}
saveNew(dir+'/catalog-before.json',read(`SELECT jsonb_build_object('constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname) FROM pg_constraint WHERE connamespace='public'::regnamespace),'indexes',(SELECT jsonb_agg(to_jsonb(x)) FROM pg_indexes x WHERE schemaname='public'),'policies',(SELECT jsonb_agg(to_jsonb(x)) FROM pg_policies x WHERE schemaname IN ('public','storage')),'tableRights',(SELECT jsonb_agg(jsonb_build_object('name',relname,'rls',relrowsecurity,'acl',relacl::text)) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(t.oid)) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal));`)[0])
const owners=read("SELECT coalesce(jsonb_agg(id),'[]') FROM profiles;")[0]
const tables=read("SELECT jsonb_agg(jsonb_build_object('name',tablename,'owner',CASE WHEN tablename='profiles' THEN 'id' WHEN EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=('public.'||quote_ident(tablename))::regclass AND attname='user_id' AND NOT attisdropped) THEN 'user_id' ELSE NULL END) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
const dataSql=`SELECT jsonb_object_agg(name,hash) FROM (${tables.map(t=>`SELECT ${q(t.name)} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM public."${t.name}" x ${t.owner?`WHERE x.${t.owner} IN (${owners.map(q).join(',')}) OR x.${t.owner} IS NULL`:''}),'')) hash`).join(' UNION ALL ')}) d;`
saveNew(dir+'/data-before.json',{dataSql,hashes:read(dataSql)[0],owners})
saveNew(dir+'/identity.json',read(identitySql)[0]);saveNew(dir+'/preparation.json',{identity:m,functionsBefore:dir+'/functions-before.json',dataBefore:dir+'/data-before.json',catalogBefore:dir+'/catalog-before.json'})
console.log(JSON.stringify({preparation:dir+'/preparation.json',functions:functions.length,tables:tables.length}))
