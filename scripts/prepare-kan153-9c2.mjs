// One-time preparation and rollback verification; never installs the migration.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {randomUUID,createHash} from 'node:crypto'
import {read,query,save,functionSql,schemaSql,env,database,oid} from './kan153-9c2-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_9C2_GO,'scoped-lf-and-chain')
const token=randomUUID(),dir='coverage/kan153-9C2/'+token;fs.mkdirSync(dir,{recursive:true})
const before=read(functionSql)[0],schemaBefore=read(schemaSql)[0]
const source=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-9C1/complete/three-way-comparison.json','utf8'))[0]
const signature=source.signature,current=before.find(f=>f.signature===signature)
assert.equal(current.definition,source.rawDefinitions.actual)
assert.equal(current.definition.replaceAll('\r',''),source.rawDefinitions.expected)
assert.equal([...current.definition].filter(c=>c==='\r').length,131)
assert.equal(source.aclActual,source.aclExpected)
assert.equal(current.catalog.proacl?.join(','),'postgres=X/postgres')
assert.equal(current.catalog.proowner,'10') // verified postgres owner in this isolated source
save(dir+'/functions-before.json',before);save(dir+'/schema-before.json',schemaBefore)
const cli='C:/Users/Familjedator/AppData/Local/npm-cache/_npx/0e23c24576954b26/node_modules/@supabase/cli-windows-x64/bin/supabase.exe',home=path.resolve('docs/reviews/KAN-153-9C2/cli-home'),authoring=path.resolve(dir,'authoring')
fs.mkdirSync(path.join(authoring,'supabase','migrations'),{recursive:true})
const cliEnv={...env,USERPROFILE:home,HOME:home,APPDATA:home,LOCALAPPDATA:home}
const created=spawnSync(cli,['migration','new','kan153_invoice_registration_lf_preimage','--workdir',authoring],{env:cliEnv,encoding:'utf8',windowsHide:true,timeout:15000})
assert.equal(created.status,0,created.stderr);fs.writeFileSync(dir+'/cli-create.log',created.stdout+created.stderr,{flag:'wx'})
const entries=fs.readdirSync(path.join(authoring,'supabase','migrations'));assert.equal(entries.length,1)
const original=path.join(authoring,'supabase','migrations',entries[0]),file='supabase/migrations/20261225000000_kan153_invoice_registration_lf_preimage.sql'
assert(entries[0].endsWith('_kan153_invoice_registration_lf_preimage.sql'));assert(!fs.existsSync(file))
assert('20261224120220'<'20261225000000'&&'20261225000000'<'20261227070314')
fs.renameSync(original,path.resolve(file)) // only the newly CLI-created empty file
const sha=s=>createHash('sha256').update(s).digest('hex')
const definition=source.rawDefinitions.expected
const sql=`-- KAN-153 9C.2: exact reviewed CRLF/LF preimage alignment only. No accounting/data/grant changes.
-- New unapplied CLI artifact deliberately assigned to the approved gap before 5N.
BEGIN;
DO $kan153_lf$
DECLARE v_fn oid:=to_regprocedure('public.create_customer_invoice_atomic_core_kan153_3e(jsonb)'); v_before jsonb; v_definition text;
BEGIN
 IF v_fn IS NULL THEN RAISE EXCEPTION 'KAN153 9C2 missing exact registration core'; END IF;
 v_definition:=pg_get_functiondef(v_fn);
 IF md5(v_definition)<>'f23573e704d2a16f5218585954b54397'
 OR encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'${sha(source.rawDefinitions.actual)}'
 OR replace(v_definition,chr(13),'') IS DISTINCT FROM $reviewed_lf$${definition}$reviewed_lf$
 THEN RAISE EXCEPTION 'KAN153 9C2 unexpected registration preimage'; END IF;
 SELECT to_jsonb(p)-'prosrc' INTO v_before FROM pg_proc p WHERE oid=v_fn;
 EXECUTE $reviewed_lf$${definition}$reviewed_lf$;
 IF to_regprocedure('public.create_customer_invoice_atomic_core_kan153_3e(jsonb)')::oid IS DISTINCT FROM v_fn
 OR (SELECT to_jsonb(p)-'prosrc' FROM pg_proc p WHERE oid=v_fn) IS DISTINCT FROM v_before
 OR pg_get_functiondef(v_fn) IS DISTINCT FROM $reviewed_lf$${definition}$reviewed_lf$
 OR md5(pg_get_functiondef(v_fn))<>'8603e15dc0ecc7e0b3fe41fb58285191'
 THEN RAISE EXCEPTION 'KAN153 9C2 exact definition or catalog preservation failed'; END IF;
END $kan153_lf$;
COMMIT;
`
assert(!sql.includes('\r'));fs.writeFileSync(file,sql)
const dry=query(sql.replace(/COMMIT;\s*$/,'ROLLBACK;'))
assert.deepEqual(read(functionSql)[0],before);assert.deepEqual(read(schemaSql)[0],schemaBefore)
// Wrong input must fail before DDL; simulate solely within a rollback transaction.
const negativeSql=sql.replace('f23573e704d2a16f5218585954b54397','00000000000000000000000000000000').replace(/COMMIT;\s*$/,'ROLLBACK;')
assert.throws(()=>query(negativeSql),/unexpected registration preimage/)
assert.deepEqual(read(functionSql)[0],before)
const manifest={status:'PASS_PREPARED_ROLLBACK',token,dir,database,oid,migration:file,version:'20261225000000',sha256:sha(fs.readFileSync(file)),cliOriginalFilename:entries[0],assignedBefore:'20261227070314',beforeDefinitionSha256:sha(source.rawDefinitions.actual),afterDefinitionSha256:sha(definition),exactCatalogAndSchemaRestoredAfterRollback:true,unexpectedInputDenied:true}
save(dir+'/preparation.json',manifest);save('docs/reviews/KAN-153-9C2/preparation.json',manifest)
console.log(JSON.stringify(manifest))
