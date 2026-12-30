// Read-only closeout after 5N preimage stop. Never seeds, repairs or resumes SQL.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {raw,parse,saveNew} from './kan153-5d-db.mjs'
const dir='coverage/kan153-9C/0c4b6c76-9953-4c27-9ca8-383453fa177f'
const m=JSON.parse(fs.readFileSync(dir+'/identity.json','utf8')),guard=JSON.parse(fs.readFileSync(dir+'/guard.json','utf8')).guard
assert.equal(m.database,'sololedger_kan153_9c_20261229_0c4b6c76');assert.equal(m.oid,'116922')
const read=sql=>parse(raw(m.database,guard+'\n'+sql,true))
const catalog=read(`SELECT jsonb_build_object('functions',(SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text,'effective',(SELECT jsonb_object_agg(role,has_function_privilege(role,p.oid,'EXECUTE')) FROM unnest(ARRAY['anon','authenticated','service_role','postgres']) role),'publicExecute',EXISTS(SELECT 1 FROM aclexplode(coalesce(proacl,acldefault('f',proowner))) a WHERE a.grantee=0 AND privilege_type='EXECUTE')) ORDER BY oid::regprocedure::text) FROM pg_proc p WHERE pronamespace='public'::regnamespace AND prokind='f'),'tables',(SELECT jsonb_agg(jsonb_build_object('name',relname,'rls',relrowsecurity,'force',relforcerowsecurity,'acl',relacl::text) ORDER BY relname) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'),'policies',(SELECT jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname) FROM pg_policies p WHERE schemaname IN ('public','storage')),'indexes',(SELECT jsonb_agg(to_jsonb(i) ORDER BY schemaname,indexname) FROM pg_indexes i WHERE schemaname IN ('public','storage')),'constraints',(SELECT jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname) FROM pg_constraint WHERE connamespace='public'::regnamespace),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(t.oid) ORDER BY tgrelid::regclass::text,tgname) FROM pg_trigger t JOIN pg_class c ON c.oid=tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal),'enabled',(SELECT enabled FROM admin_deletion_settings WHERE singleton),'users',(SELECT count(*) FROM auth.users),'transactions',(SELECT count(*) FROM transactions),'failedPreview',to_regprocedure('public.preview_customer_invoice_review(text,jsonb)'));`)[0]
saveNew(dir+'/stopped-catalog.json',catalog)
const checks=[]
const pass=(label,test)=>{assert(test,label);checks.push({label,status:'PASS'})}
pass('Admin remains off and no synthetic user/bookkeeping rows were seeded',catalog.enabled===false&&catalog.users===0&&catalog.transactions===0)
pass('Failed eighth migration rolled back its new preview function',catalog.failedPreview===null)
const ledger=read("SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,'statementCount',array_length(statements,1)) ORDER BY version) FROM supabase_migrations.schema_migrations;")[0]
const migrations=fs.readdirSync('supabase/migrations').filter(p=>/^\d{14}_kan153_.*\.sql$/.test(p)).sort()
assert.deepEqual(ledger.map(r=>r.version),migrations.slice(0,7).map(p=>p.slice(0,14)))
for(const row of ledger){assert.equal(row.name,migrations.find(p=>p.startsWith(row.version)).slice(15,-4));assert(row.statementCount>0)}
pass('Official CLI registered exact first seven versions/names/statements; no failed version',true)
for(const name of ['admin_deletion_settings','admin_deletion_operations','standard_booking_idempotency'])pass('RLS remains enabled: '+name,catalog.tables.find(t=>t.name===name)?.rls)
for(const f of catalog.functions.filter(f=>/^admin_delete_/.test(f.signature))){pass('Private Admin function: '+f.signature,!f.publicExecute&&!f.effective.anon&&!f.effective.authenticated);if(/^admin_delete_(preview|status|claim|step|database|finish|uncertain)_v1/.test(f.signature))pass('Service-role boundary: '+f.signature,f.effective.service_role)}
const deny=catalog.functions.find(f=>f.signature==='delete_user_data_atomic(uuid)')
pass('Legacy delete denied to all application roles',!deny.publicExecute&&!deny.effective.anon&&!deny.effective.authenticated&&!deny.effective.service_role&&deny.definition.includes('ADMIN_DELETE_PROTOCOL_REQUIRED'))
for(const name of ['is_admin()','enforce_domestic_sales_vat_treatment()','enforce_manual_equipment_purchase_redirect()']){const f=catalog.functions.find(f=>f.signature===name);pass('KAN145 PUBLIC revoke and direct grants: '+name,!f.publicExecute&&Object.values(f.effective).every(Boolean))}
for(const name of ['admin_delete_preview_v1','admin_delete_claim_v1','admin_delete_database_v1']){const f=catalog.functions.find(f=>f.signature.startsWith(name+'('));pass('Admin accounting lock retained: '+name,/lock_accounting_year_boundary/.test(f.definition))}
const inventory=fs.readFileSync('docs/reviews/KAN-153-9A/migrations.csv','utf8')
const bindings=migrations.map(name=>{const p='supabase/migrations/'+name,b=fs.readFileSync(p);assert(inventory.includes('"'+createHash('sha256').update(b).digest('hex')+'"'));assert(b.equals(fs.readFileSync(dir+'/cli/supabase/migrations/'+name)));return{path:p,sha256:createHash('sha256').update(b).digest('hex')}})
pass('All twenty migration source/copy bytes still match 9A',true)
const sourceBefore=JSON.parse(fs.readFileSync(dir+'/source-before.json','utf8')),source='sololedger_kan117_recovery_20261027'
const defs=parse(raw(source,"SELECT jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,pg_get_functiondef(p.oid),p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p WHERE p.pronamespace IN ('public'::regnamespace,'auth'::regnamespace) AND p.prokind='f';",true))[0]
assert.deepEqual(defs,sourceBefore.functions);pass('Existing source function bodies/ACL remain unchanged at closeout',true)
saveNew(dir+'/stopped-verification.json',{status:'PARTIAL',checks,ledger,migrations:bindings,blockedMigration:migrations[7],remainingUnapplied:migrations.slice(7),databaseWritesStopped:true,reason:'Eighth migration requires create_customer_invoice_atomic_core_kan153_3e preimage 8603e15dc0ecc7e0b3fe41fb58285191, while the actual exact renamed 3E snapshot is f23573e704d2a16f5218585954b54397. No automatic repair.',fullChainInteractionVerified:false,adminEnabled:false})
console.log(JSON.stringify({status:'PARTIAL',readOnlyChecks:checks.length,registered:ledger.length,total:migrations.length,adminEnabled:false,evidence:dir+'/stopped-verification.json'}))
