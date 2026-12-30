// Explicit 9C GO: one NEW schema-only local synthetic DB; no existing DB writes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {cli,raw,parse,connection,identitySql,q,env,saveNew} from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_9C_GO,'new-isolated-synthetic')
const token=randomUUID(),database='sololedger_kan153_9c_'+new Date().toISOString().slice(0,10).replaceAll('-','')+'_'+token.slice(0,8)
const dir='coverage/kan153-9C/'+token,source='sololedger_kan117_recovery_20261027'
fs.mkdirSync(dir,{recursive:true})
const digest=b=>createHash('sha256').update(b).digest('hex')
const sourceId=parse(raw(source,identitySql,true))[0]
assert.deepEqual(sourceId,{database:source,address:'127.0.0.1',port:5432,major:17,oid:'69031',user:'postgres',marker:'KAN117 recovery synthetic only 168702b9-8608-4e93-b30d-4fbc93490ff2',foreignServers:0,subscriptions:0})
const sourceTables=parse(raw(source,"SELECT jsonb_agg(format('%I.%I',schemaname,tablename) ORDER BY schemaname,tablename) FROM pg_tables WHERE schemaname IN ('public','auth','supabase_migrations');",true))[0]
const fingerprintSql=`SELECT jsonb_build_object('counts',(SELECT jsonb_object_agg(name,n) FROM (${sourceTables.map(t=>`SELECT ${q(t)} name,count(*) n FROM ${t}`).join(' UNION ALL ')}) c),'functions',(SELECT jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,pg_get_functiondef(p.oid),p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p WHERE p.pronamespace IN ('public'::regnamespace,'auth'::regnamespace) AND p.prokind='f'),'constraints',(SELECT jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname) FROM pg_constraint WHERE connamespace='public'::regnamespace),'policies',(SELECT jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname) FROM pg_policies p WHERE schemaname IN ('public','auth')),'triggers',(SELECT jsonb_agg(pg_get_triggerdef(t.oid) ORDER BY t.tgrelid::regclass::text,t.tgname) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal));`
const before=parse(raw(source,fingerprintSql,true))[0]
saveNew(dir+'/source-before.json',{identity:sourceId,...before})
assert.equal(raw('postgres',`SELECT count(*) FROM pg_database WHERE datname=${q(database)};`,true).trim(),'0')
const schema=cli('pg_dump',[...connection,'-d',source,'--schema-only','--no-owner'],undefined,true)
assert(!/CREATE (?:FOREIGN SERVER|SUBSCRIPTION)|(?:CREATE|ALTER|DROP) ROLE/i.test(schema))
fs.writeFileSync(dir+'/source-schema.sql',schema,{flag:'wx'})
cli('createdb',[...connection,'--template=template0','--encoding=UTF8',database])
const identity=parse(raw(database,identitySql,true))[0]
for(const [k,v]of Object.entries({database,address:'127.0.0.1',port:5432,major:17,user:'postgres',foreignServers:0,subscriptions:0}))assert.equal(identity[k],v)
const marker='KAN153 9C disposable synthetic only '+token
raw(database,`COMMENT ON DATABASE "${database}" IS ${q(marker)};`)
const m={...identity,marker,syntheticOnly:true,evidenceDirectory:dir}
saveNew(dir+'/identity.json',m)
const guard=`DO $identity$ BEGIN IF current_database()<>${q(database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(m.oid)} OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN153 9C identity mismatch'; END IF; END $identity$;`
saveNew(dir+'/guard.json',{guard})
const query=sql=>parse(raw(database,guard+'\n'+sql))
const results={identity:m,status:'PREPARING',applied:[],limitations:['Schema-only verified KAN117 source, synthetic Auth and Storage metadata; no hosted services']}
try{
 query(schema)
 assert.deepEqual(query("SELECT jsonb_build_object('auth',(SELECT count(*) FROM auth.users),'transactions',(SELECT count(*) FROM transactions),'ledger',(SELECT count(*) FROM supabase_migrations.schema_migrations));")[0],{auth:0,transactions:0,ledger:0})
 // Reuse the pre-KAN153 deployed function snapshots verified in 3E/3F.1.
 // No later KAN153 schema is copied and no migration preimage is bypassed.
 const snapshots=['docs/reviews/KAN-153-3E/live-rpc-before.json','docs/reviews/KAN-153-3F1/live-rpc-before.json']
 for(const p of snapshots){const defs=JSON.parse(fs.readFileSync(p,'utf8'));query('BEGIN;'+defs.map(d=>d.definition+';').join('\n')+'COMMIT;')}
 const contract=JSON.parse(fs.readFileSync('tests/fixtures/kan128-live-contract.json','utf8'))
 const storage=`CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,public boolean NOT NULL DEFAULT false);INSERT INTO storage.buckets VALUES('attachments',false);CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text NOT NULL,name text NOT NULL,metadata jsonb,owner_id text,UNIQUE(bucket_id,name));ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;${contract.storage.foldername};${contract.storage.policies.map(p=>`CREATE POLICY "${p.policyname.replaceAll('"','""')}" ON storage.objects AS ${p.permissive} FOR ${p.cmd} TO ${p.roles.join(',')} ${p.qual?'USING ('+p.qual+')':''} ${p.with_check?'WITH CHECK ('+p.with_check+')':''};`).join('\n')}`
 query('BEGIN;'+storage+'COMMIT;')
 const prerequisites=['supabase/migrations/20261101213818_kan128_attachment_history.sql','supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql']
 for(const p of prerequisites)query('BEGIN;'+fs.readFileSync(p,'utf8')+'COMMIT;')
 const hosted=JSON.parse(fs.readFileSync('tests/fixtures/kan153-5d-hosted-contract.json','utf8'))
 const functionsSql="SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'definition',pg_get_functiondef(p.oid),'acl',p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.prokind='f';"
 const baseFunctions=query(functionsSql)[0]
 for(const f of hosted.functions){const actual=baseFunctions.find(a=>a.signature===f.signature);assert.equal(actual?.definition,f.definition,'Verified base function '+f.signature);assert.equal(actual.acl,f.acl,'Verified base ACL '+f.signature)}
 saveNew(dir+'/base-functions.json',baseFunctions)
 results.prerequisites=[...snapshots,...prerequisites,'tests/fixtures/kan128-live-contract.json','tests/fixtures/kan153-5d-hosted-contract.json'].map(path=>({path,sha256:digest(fs.readFileSync(path))}))
 // Copy exact migration bytes to an isolated CLI workdir. The real repo's
 // migration history/baseline/.temp/ are never replayed or modified.
 const migrations=fs.readdirSync('supabase/migrations').filter(p=>/^\d{14}_kan153_.*\.sql$/.test(p)).sort()
 assert.equal(migrations.length,20)
 const inventory=fs.readFileSync('docs/reviews/KAN-153-9A/migrations.csv','utf8')
 const cliDir=path.resolve(dir,'cli'),home=path.resolve(dir,'cli-home')
 fs.mkdirSync(path.join(cliDir,'supabase','migrations'),{recursive:true});fs.mkdirSync(home,{recursive:true})
 for(const name of migrations){const bytes=fs.readFileSync('supabase/migrations/'+name);assert(inventory.includes('"'+digest(bytes)+'"'),'9A migration bytes drift');fs.writeFileSync(path.join(cliDir,'supabase','migrations',name),bytes,{flag:'wx'})}
 const executable='C:/Users/Familjedator/AppData/Local/npm-cache/_npx/0e23c24576954b26/node_modules/@supabase/cli-windows-x64/bin/supabase.exe'
 const cliEnv={...env,USERPROFILE:home,HOME:home,LOCALAPPDATA:home,APPDATA:home,PGAPPNAME:'kan153-9c-'+token}
 const version=spawnSync(executable,['--version'],{env:cliEnv,encoding:'utf8',windowsHide:true,timeout:15000})
 assert.equal(version.status,0,version.stderr);results.cliVersion=version.stdout.trim()
 // Exact target is reverified immediately before CLI writes. CLI receives only
 // loopback URL and a schema-only disposable DB, no linked project or tokens.
 query('SELECT 1;')
 const run=spawnSync(executable,['migration','up','--db-url','postgresql://postgres@127.0.0.1:5432/'+database+'?sslmode=disable','--workdir',cliDir],{env:cliEnv,encoding:'utf8',windowsHide:true,timeout:55000,maxBuffer:40e6})
 fs.writeFileSync(dir+'/cli-install.log',(run.stdout??'')+(run.stderr??''),{flag:'wx'})
 results.cliExit=run.status;results.cliError=run.error?.message
 const ledger=query('SELECT coalesce(jsonb_agg(jsonb_build_object(\'version\',version,\'name\',name,\'statements\',statements) ORDER BY version),\'[]\'::jsonb) FROM supabase_migrations.schema_migrations;')[0]
 saveNew(dir+'/migration-ledger.json',ledger)
 results.applied=ledger.map(r=>r.version)
 assert.equal(run.status,0,'Migration chain stopped; inspect cli-install.log, no automatic repair')
 assert.deepEqual(ledger.map(r=>r.version),migrations.map(n=>n.slice(0,14)))
 for(const row of ledger)assert.equal(row.name,migrations.find(n=>n.startsWith(row.version)).slice(15,-4))
 saveNew(dir+'/after-functions.json',query(functionsSql)[0])
 results.status='INSTALLED';results.admin=query("SELECT jsonb_build_object('enabled',(SELECT enabled FROM admin_deletion_settings WHERE singleton));")[0]
 assert.equal(results.admin.enabled,false)
}catch(error){results.status='STOPPED';results.error=error.message}
finally{
 const after=parse(raw(source,fingerprintSql,true))[0]
 saveNew(dir+'/source-after.json',{identity:parse(raw(source,identitySql,true))[0],...after})
 assert.deepEqual(after,before,'Existing source must remain unchanged')
 results.sourceUnchanged=true
 saveNew(dir+'/installation.json',results)
 console.log(JSON.stringify({status:results.status,database,oid:m.oid,marker,evidenceDirectory:dir,error:results.error}))
}
if(results.status!=='INSTALLED')process.exitCode=1
