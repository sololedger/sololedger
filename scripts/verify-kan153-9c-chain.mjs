// Continue the sole 9C disposable database; preserve every prior attempt/log.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {raw,parse,env,saveNew} from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_9C_GO,'new-isolated-synthetic')
const dir='coverage/kan153-9C/0c4b6c76-9953-4c27-9ca8-383453fa177f'
const m=JSON.parse(fs.readFileSync(dir+'/identity.json','utf8')),guard=JSON.parse(fs.readFileSync(dir+'/guard.json','utf8')).guard
assert.equal(m.database,'sololedger_kan153_9c_20261229_0c4b6c76');assert.equal(m.oid,'116922')
const query=sql=>parse(raw(m.database,guard+'\n'+sql))
const functionsSql="SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'md5',md5(pg_get_functiondef(oid)),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';"
const old=query(functionsSql)[0]
const snapshot='coverage/kan153-5J/prepare-2359082f-684d-41bc-8c24-a8d6dc6ad2e3/functions-before.json'
const reviewed=JSON.parse(fs.readFileSync(snapshot,'utf8'))
// KAN117 and the reviewed 5D fixture use differing embedded CR bytes in this
// pre-existing native core. Restore ONLY its exact reviewed pre-KAN153 shape;
// verify that no non-CR byte or ACL differs. Never change SQL/preflight hashes.
const signature='book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(jsonb)'
const before=old.find(f=>f.signature===signature),expected=reviewed.find(f=>f.signature===signature)
assert.equal(before.md5,'77343713b083712e028c224c64cefcf7');assert.equal(expected.md5,'c6642dc9042f605f85bc112ded2e5187')
assert.equal(before.definition.replaceAll('\r',''),expected.definition.replaceAll('\r',''));assert.equal(before.acl,expected.acl)
saveNew(dir+'/exact-prerequisite-before.json',{snapshot,sha256:createHash('sha256').update(fs.readFileSync(snapshot)).digest('hex'),before,expected,reason:'Verified KAN117 baseline differs only in embedded CR; exact reviewed 5J prerequisite restored in NEW synthetic DB only'})
// Base64 keeps psql's line reader from altering embedded CR in the body.
query("DO $restore$ BEGIN EXECUTE convert_from(decode('"+Buffer.from(expected.definition).toString('base64')+"','base64'),'UTF8'); END $restore$;")
const restored=query(functionsSql)[0].find(f=>f.signature===signature)
assert.deepEqual(restored,expected)
saveNew(dir+'/exact-prerequisite-after.json',restored)
const cliDir=path.resolve(dir,'cli'),home=path.resolve(dir,'cli-home')
const run=spawnSync('C:/Users/Familjedator/AppData/Local/npm-cache/_npx/0e23c24576954b26/node_modules/@supabase/cli-windows-x64/bin/supabase.exe',['migration','up','--db-url','postgresql://postgres@localhost:5432/'+m.database+'?sslmode=disable','--workdir',cliDir],{env:{...env,USERPROFILE:home,HOME:home,LOCALAPPDATA:home,APPDATA:home},encoding:'utf8',windowsHide:true,timeout:55000,maxBuffer:40e6})
fs.writeFileSync(dir+'/cli-install-exact-prerequisite.log',(run.stdout??'')+(run.stderr??''),{flag:'wx'})
const ledger=query('SELECT coalesce(jsonb_agg(jsonb_build_object(\'version\',version,\'name\',name,\'statements\',statements) ORDER BY version),\'[]\'::jsonb) FROM supabase_migrations.schema_migrations;')[0]
saveNew(dir+'/migration-ledger-final.json',ledger)
saveNew(dir+'/functions-after-chain.json',query(functionsSql)[0])
const result={exit:run.status,versions:ledger.map(r=>r.version),admin:query("SELECT jsonb_build_object('enabled',(SELECT enabled FROM admin_deletion_settings WHERE singleton));")[0],log:dir+'/cli-install-exact-prerequisite.log'}
saveNew(dir+'/chain-result.json',result);console.log(JSON.stringify(result))
if(run.status!==0)process.exitCode=1
