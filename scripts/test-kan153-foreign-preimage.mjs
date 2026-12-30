// Scoped local synthetic compatibility verification. No hosted target or product gate bypass.
import assert from'node:assert/strict';import fs from'node:fs';import path from'node:path';import{createHash}from'node:crypto';import{spawnSync}from'node:child_process';
import{guard,database,oid}from'./kan153-9c2-db.mjs';import{env,connection,bin}from'./kan153-5d-db.mjs';
assert.equal(process.env.SOLOLEDGER_KAN153_9F5_GO,'local-rollback-only');
const[fixtureFile,output]=process.argv.slice(2);assert(fixtureFile&&output);const root=path.resolve('coverage/kan153-9F5')+path.sep;assert(path.resolve(fixtureFile).startsWith(root));assert(path.resolve(output).startsWith(root));assert(!fs.existsSync(output));
const f=JSON.parse(fs.readFileSync(fixtureFile,'utf8')),hash=s=>createHash('sha256').update(s).digest('hex');assert.equal(hash(f.current),'063fa3051cbee73c00a5e92aca1547c2479e049035eb84f641a84cff44844ece');assert.equal(hash(f.expected),'7388acf6c3d0e416316569ea734c7236f60538cb814df1f910e5d51de3ab5982');
const migration='supabase/migrations/20261224110000_kan153_foreign_core_exact_preimage.sql',sql=fs.readFileSync(migration,'utf8');assert.equal((sql.match(/^BEGIN;$/gm)||[]).length,1);assert.equal((sql.match(/^COMMIT;$/gm)||[]).length,1);const body=sql.replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');
const live=JSON.parse(fs.readFileSync(path.join(path.dirname(fixtureFile),'staging-preimages.json'),'utf8')),wrapper=live.find(x=>x.signature==='public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb)').definition;
const execute=d=>"DO $fixture$ BEGIN EXECUTE convert_from(decode('"+Buffer.from(d).toString('base64')+"','base64'),'UTF8'); END $fixture$;";
const psql=s=>spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],{env,input:s,encoding:'utf8',windowsHide:true,timeout:55000,maxBuffer:40e6});
const scope="p.oid IN(to_regprocedure('public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb)'),to_regprocedure('public."+f.signature+"'))";
const snapshot="SELECT jsonb_build_object('functions',(SELECT jsonb_agg(to_jsonb(p) ORDER BY oid) FROM pg_proc p WHERE "+scope+"),'ledger',(SELECT jsonb_agg(to_jsonb(m) ORDER BY version) FROM supabase_migrations.schema_migrations m),'admin',(SELECT enabled FROM admin_deletion_settings WHERE singleton));";
const start=psql('BEGIN READ ONLY;'+guard+snapshot+'ROLLBACK;');assert.equal(start.status,0,start.stderr);const baseline=JSON.parse(start.stdout.trim());
const results=[];
for(const[label,definition,extra,expectedError]of[
 ['inspected-staging',f.current,'',null],['already-correct',f.expected,'',null],
 ['normalized-LF-denied',f.current.replaceAll('\r',''),'','unexpected foreign core preimage'],
 ['other-CR-change-denied',f.current.replace('\r\n','\n'),'','unexpected foreign core preimage'],
 ['functional-change-denied',f.current.replace('BEGIN','BEGIN\n RAISE EXCEPTION \'synthetic tampering\';'),'','unexpected foreign core preimage'],
 ['missing-core-denied',f.current,'ALTER FUNCTION public.'+f.signature+' RENAME TO synthetic_9f5_missing_core;','missing exact foreign core'],
 ['changed-wrapper-denied',f.current,execute(wrapper.replace('BEGIN','BEGIN\n RAISE EXCEPTION \'synthetic wrapper\';')),'unexpected foreign wrapper']
]){
 const setup=execute(wrapper)+execute(definition)+extra;
 const before="CREATE TEMP TABLE synthetic_9f5_catalog ON COMMIT DROP AS SELECT oid,to_jsonb(p)-'prosrc' AS attributes FROM pg_proc p WHERE "+scope+";";
 const post="DO $assert$ BEGIN IF md5(pg_get_functiondef('public."+f.signature+"'::regprocedure))<>'c6642dc9042f605f85bc112ded2e5187' OR EXISTS(SELECT 1 FROM synthetic_9f5_catalog b JOIN pg_proc p ON p.oid=b.oid WHERE (to_jsonb(p)-'prosrc') IS DISTINCT FROM b.attributes) THEN RAISE EXCEPTION 'Test preservation failure'; END IF; END $assert$;";
 const r=psql('BEGIN;'+guard+setup+before+body+(!expectedError?post+body+post:'')+'ROLLBACK;');
 if(expectedError){assert.notEqual(r.status,0,label);assert(r.stderr.includes(expectedError),label+': '+r.stderr)}else assert.equal(r.status,0,label+': '+r.stderr);
 const after=psql('BEGIN READ ONLY;'+guard+snapshot+'ROLLBACK;');assert.equal(after.status,0,after.stderr);assert.deepEqual(JSON.parse(after.stdout.trim()),baseline,'Local database must be fully restored');results.push({label,status:'PASS',rollbackRestored:true});
}
const result={status:'PASS',database,oid,host:'127.0.0.1',port:5432,checks:results.length,results,positiveBranches:2,idempotentReexecution:true,metadataAndExistingLedgerPreserved:true,allWritesRolledBack:true,externalConnections:0};fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
