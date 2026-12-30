// Authorized 5D: new schema-only synthetic database; source and old evidence preserved.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { cli, raw, parse, connection, identitySql, guardFor, q, saveNew } from './kan153-5d-db.mjs'

assert.equal(process.env.SOLOLEDGER_KAN153_5D_GO,'isolated-synthetic')
const source='sololedger_kan153_3f1_20261223_4b2b6bfe'
const sourceExpected={oid:'110054',marker:'KAN153 3F1 disposable synthetic only 4b2b6bfe-ded0-4591-918c-3a4b01413a1b'}
const token=randomUUID(), database='sololedger_kan153_5d_'+new Date().toISOString().slice(0,10).replaceAll('-','')+'_'+token.slice(0,8)
const dir='coverage/kan153-5D/'+token
fs.mkdirSync(dir,{recursive:true})
const sourceId=parse(raw(source,identitySql,true))[0]
for(const [key,value] of Object.entries({...sourceExpected,database:source,address:'127.0.0.1',port:5432,major:17,user:'postgres',foreignServers:0,subscriptions:0})) assert.equal(sourceId[key],value,'Source identity '+key)
const sourceTables=parse(raw(source,"SELECT jsonb_agg(quote_ident(schemaname)||'.'||quote_ident(tablename) ORDER BY schemaname,tablename) FROM pg_tables WHERE schemaname IN ('public','auth');",true))[0]
const fingerprintSql=`SELECT jsonb_build_object('counts',(SELECT jsonb_object_agg(name,n) FROM (${sourceTables.map(t=>`SELECT ${q(t)} name,count(*) n FROM ${t}`).join(' UNION ALL ')}) c),'functions',(SELECT jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,pg_get_functiondef(p.oid),p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p WHERE p.pronamespace IN ('public'::regnamespace,'auth'::regnamespace) AND p.prokind='f'),'constraints',(SELECT jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname) FROM pg_constraint WHERE connamespace='public'::regnamespace),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(t.oid) ORDER BY t.tgrelid::regclass::text,t.tgname) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal));`
const before=parse(raw(source,fingerprintSql,true))[0]
saveNew(dir+'/source-before.json',{identity:sourceId,...before})
assert.equal(raw('postgres',`SELECT count(*) FROM pg_database WHERE datname=${q(database)};`,true).trim(),'0','Never overwrite an existing DB')
const schema=cli('pg_dump',[...connection,'-d',source,'--schema-only','--no-owner'],undefined,true)
assert(!/CREATE (?:FOREIGN SERVER|SUBSCRIPTION)|CREATE ROLE|ALTER ROLE/i.test(schema),'No foreign connections or shared-role mutations')
fs.writeFileSync(dir+'/source-schema.sql',schema,{flag:'wx'})
cli('createdb',[...connection,'--template=template0','--encoding=UTF8',database])
let identity=parse(raw(database,identitySql,true))[0]
for(const [key,value] of Object.entries({database,address:'127.0.0.1',port:5432,major:17,user:'postgres',foreignServers:0,subscriptions:0})) assert.equal(identity[key],value)
const marker='KAN153 5D disposable synthetic only '+token
raw(database,`COMMENT ON DATABASE "${database}" IS ${q(marker)};`)
identity={...identity,marker,syntheticOnly:true,source,sourceOid:sourceId.oid,evidenceDirectory:dir}
saveNew(dir+'/identity.json',identity)
const guard=guardFor(identity), query=sql=>parse(raw(database,guard+'\n'+sql))
query(schema)
assert.equal(query('SELECT jsonb_build_object(\'auth\',(SELECT count(*) FROM auth.users),\'transactions\',(SELECT count(*) FROM transactions),\'receipts\',(SELECT count(*) FROM standard_booking_idempotency));')[0].auth,0)
const emptyCounts=query('SELECT jsonb_build_object(\'auth\',(SELECT count(*) FROM auth.users),\'transactions\',(SELECT count(*) FROM transactions),\'receipts\',(SELECT count(*) FROM standard_booking_idempotency));')[0]
assert.deepEqual(emptyCounts,{auth:0,transactions:0,receipts:0})
const hosted=JSON.parse(fs.readFileSync('tests/fixtures/kan153-5d-hosted-contract.json','utf8'))
const functionsSql="SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'definition',pg_get_functiondef(p.oid),'acl',p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.prokind='f';"
const copied=query(functionsSql)[0]
const shared=hosted.functions.filter(f=>!['record_accounting_attachment_reference()','validate_accounting_attachment(uuid,text)'].includes(f.signature))
for(const f of shared) assert.equal(copied.find(x=>x.signature===f.signature)?.definition,f.definition,'Hosted/source definition '+f.signature)
const contract=JSON.parse(fs.readFileSync('tests/fixtures/kan128-live-contract.json','utf8'))
assert.equal(query("SELECT jsonb_build_object('storage',to_regnamespace('storage'),'history',to_regclass('public.accounting_attachment_history'),'delete',md5(replace(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure),chr(13),''))); ")[0].delete,'f5f30e0a29e2d5f927d016890fc3f1f9')
const storage=`CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean NOT NULL DEFAULT false);INSERT INTO storage.buckets VALUES('attachments',false);CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text NOT NULL,name text NOT NULL,metadata jsonb,owner_id text,UNIQUE(bucket_id,name));ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;${contract.storage.foldername};${contract.storage.policies.map(p=>`CREATE POLICY "${p.policyname.replaceAll('"','""')}" ON storage.objects AS ${p.permissive} FOR ${p.cmd} TO ${p.roles.join(',')} ${p.qual?'USING ('+p.qual+')':''} ${p.with_check?'WITH CHECK ('+p.with_check+')':''};`).join('\n')}`
query('BEGIN;'+storage+fs.readFileSync('supabase/migrations/20261101213818_kan128_attachment_history.sql','utf8')+fs.readFileSync('supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql','utf8')+'COMMIT;')
const afterFunctions=query(functionsSql)[0]
for(const f of hosted.functions) {
  const actual=afterFunctions.find(x=>x.signature===f.signature)
  assert.equal(actual?.definition,f.definition,'Hosted/combined definition '+f.signature)
  assert.equal(actual.acl,f.acl,'Hosted/combined ACL '+f.signature)
}
for(const f of copied.filter(f=>/kan153|customer_invoice.*core_kan153/.test(f.signature))) assert.deepEqual(afterFunctions.find(x=>x.signature===f.signature),f,'Etapp 3 function/ACL preserved '+f.signature)
const sourceAfter=parse(raw(source,fingerprintSql,true))[0]
assert.deepEqual(sourceAfter,before,'Existing source must remain unchanged')
saveNew(dir+'/source-after.json',{identity:parse(raw(source,identitySql,true))[0],...sourceAfter})
saveNew(dir+'/setup.json',{status:'PASS',identity,emptyCounts,hostedFunctionsCompared:hosted.functions.map(f=>f.signature),hostedReference:hosted.capturedIn,sourceUnchanged:true,storage:'Synthetic metadata/RLS only; no HTTP Storage or file bytes',sharedRolesChanged:false,adminProtocolInstalled:query("SELECT jsonb_build_object('settings',to_regclass('public.admin_deletion_settings')); ")[0].settings!==null,adminActivation:false,inputs:['supabase/migrations/20261101213818_kan128_attachment_history.sql','supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql','supabase/migrations/20261222194017_kan153_invoice_receipts_and_purchase_close.sql','supabase/migrations/20261223072138_kan153_correction_year_receipts.sql'].map(file=>({file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')})),note:'3E/3F.1 copied as schema from exact approved source, not replayed; KAN128/KAN145 installed unchanged only in new DB'})
console.log(JSON.stringify({status:'PASS',database,oid:identity.oid,marker,manifest:dir+'/identity.json',sourceUnchanged:true}))
