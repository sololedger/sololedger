// Resume only the already created 9C disposable DB, with exact identity guard.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {raw,parse,env,identitySql,saveNew} from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_9C_GO,'new-isolated-synthetic')
const dir='coverage/kan153-9C/0c4b6c76-9953-4c27-9ca8-383453fa177f'
const m=JSON.parse(fs.readFileSync(dir+'/identity.json','utf8')),guard=JSON.parse(fs.readFileSync(dir+'/guard.json','utf8')).guard
assert.equal(m.database,'sololedger_kan153_9c_20261229_0c4b6c76');assert.equal(m.oid,'116922')
const query=sql=>parse(raw(m.database,guard+'\n'+sql))
assert.deepEqual(parse(raw(m.database,identitySql,true))[0],Object.fromEntries(Object.entries(m).filter(([k])=>!['syntheticOnly','evidenceDirectory'].includes(k))))
assert.equal(query('SELECT jsonb_build_object(\'n\',count(*)) FROM supabase_migrations.schema_migrations;')[0].n,0,'No silent rerun of an installed migration')
const cliDir=path.resolve(dir,'cli'),home=path.resolve(dir,'cli-home')
const executable='C:/Users/Familjedator/AppData/Local/npm-cache/_npx/0e23c24576954b26/node_modules/@supabase/cli-windows-x64/bin/supabase.exe'
// Match the established localhost pgpass route. No credentials are read by this tool.
const run=spawnSync(executable,['migration','up','--db-url','postgresql://postgres@localhost:5432/'+m.database+'?sslmode=disable','--workdir',cliDir],{env:{...env,USERPROFILE:home,HOME:home,LOCALAPPDATA:home,APPDATA:home},encoding:'utf8',windowsHide:true,timeout:55000,maxBuffer:40e6})
fs.writeFileSync(dir+'/cli-install-localhost.log',(run.stdout??'')+(run.stderr??''),{flag:'wx'})
const ledger=query('SELECT coalesce(jsonb_agg(jsonb_build_object(\'version\',version,\'name\',name,\'statements\',statements) ORDER BY version),\'[]\'::jsonb) FROM supabase_migrations.schema_migrations;')[0]
saveNew(dir+'/migration-ledger-localhost.json',ledger)
saveNew(dir+'/cli-localhost-result.json',{exit:run.status,error:run.error?.message,versions:ledger.map(r=>r.version),identity:parse(raw(m.database,identitySql,true))[0]})
console.log(JSON.stringify({exit:run.status,versions:ledger.map(r=>r.version),log:dir+'/cli-install-localhost.log'}))
if(run.status!==0)process.exitCode=1
