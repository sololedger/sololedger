// Explicit local-only official CLI continuation, no history repair or include-all.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {read,save,functionSql,schemaSql,env,database,oid} from './kan153-9c2-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_9C2_GO,'scoped-lf-and-chain')
const prep=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-9C2/preparation.json','utf8')),dir=prep.dir
assert.equal(prep.oid,oid);assert.equal(prep.database,database)
const digest=b=>createHash('sha256').update(b).digest('hex')
const prior=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-9C1/complete/migration-inventory.json','utf8'))
for(const p of prior)assert.equal(digest(fs.readFileSync(p.file)),p.sha256,'Existing migration must remain exact')
assert.equal(digest(fs.readFileSync(prep.migration)),prep.sha256)
const ledgerSql="SELECT coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name,'statements',statements) ORDER BY version),'[]'::jsonb) FROM supabase_migrations.schema_migrations;"
const beforeLedger=read(ledgerSql)[0];assert.equal(beforeLedger.length,7);save(dir+'/ledger-before.json',beforeLedger)
const executable='C:/Users/Familjedator/AppData/Local/npm-cache/_npx/0e23c24576954b26/node_modules/@supabase/cli-windows-x64/bin/supabase.exe',home=path.resolve('docs/reviews/KAN-153-9C2/cli-home')
function install(label,files){
 const cwd=path.resolve(dir,label);fs.mkdirSync(path.join(cwd,'supabase','migrations'),{recursive:true})
 for(const p of files){const b=fs.readFileSync(p);fs.writeFileSync(path.join(cwd,'supabase','migrations',path.basename(p)),b,{flag:'wx'})}
 read('SELECT 1;') // exact target, identity and disabled flag immediately before CLI
 const r=spawnSync(executable,['migration','up','--db-url','postgresql://postgres@localhost:5432/'+database+'?sslmode=disable','--workdir',cwd],{env:{...env,USERPROFILE:home,HOME:home,APPDATA:home,LOCALAPPDATA:home,PGAPPNAME:'kan153-9c2-'+prep.token},encoding:'utf8',windowsHide:true,timeout:55000,maxBuffer:40e6})
 fs.writeFileSync(dir+'/'+label+'.log',(r.stdout??'')+(r.stderr??''),{flag:'wx'})
 save(dir+'/'+label+'-ledger.json',read(ledgerSql)[0])
 if(r.status!==0){save(dir+'/'+label+'-stop.json',{status:'STOP',exit:r.status,error:r.error?.message,functions:read(functionSql)[0],schema:read(schemaSql)[0]});throw Error('New migration deviation: '+dir+'/'+label+'.log; stop without repair')}
}
install('repair-only',[...prior.slice(0,7).map(p=>p.file),prep.migration])
const before=JSON.parse(fs.readFileSync(dir+'/functions-before.json','utf8')),after=read(functionSql)[0],schemaBefore=JSON.parse(fs.readFileSync(dir+'/schema-before.json','utf8'))
const expected=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-9C1/complete/three-way-comparison.json','utf8'))[0]
assert.deepEqual(after,before.map(f=>f.signature===expected.signature?{...f,definition:expected.rawDefinitions.expected}:f),'Only exact LF representation may change')
assert.deepEqual(read(schemaSql)[0],schemaBefore)
const repairLedger=read(ledgerSql)[0];assert.equal(repairLedger.length,8);assert.deepEqual(repairLedger.slice(0,7),beforeLedger)
assert.equal(repairLedger.at(-1).version,prep.version)
save(dir+'/repair-preservation.json',{status:'PASS',functionOidOwnerAclSecurityAttributesAndEffectivePrivilegesUnchanged:true,allOtherFunctionsAndSchemaUnchanged:true,definition:expected.rawDefinitions.expected,ledgerVersion:prep.version})
save(dir+'/functions-after-repair.json',after)
const files=fs.readdirSync('supabase/migrations').filter(p=>/^\d{14}_kan153_.*\.sql$/.test(p)).sort().map(p=>'supabase/migrations/'+p)
assert.equal(files.length,21);assert.equal(files[7],prep.migration)
save(dir+'/migration-order.json',files.map((file,i)=>({order:i+1,file,sha256:digest(fs.readFileSync(file))})))
install('complete-chain',files)
const ledger=read(ledgerSql)[0];assert.deepEqual(ledger.map(r=>r.version),files.map(p=>path.basename(p).slice(0,14)))
for(const row of ledger){assert.equal(row.name,path.basename(files.find(p=>path.basename(p).startsWith(row.version))).slice(15,-4));assert(row.statements.length>0)}
assert.deepEqual(ledger.slice(0,8),repairLedger)
save(dir+'/functions-after-chain.json',read(functionSql)[0]);save(dir+'/schema-after-chain.json',read(schemaSql)[0])
save(dir+'/installation.json',{status:'PASS',database,oid,registered:21,versions:ledger.map(r=>r.version),existingLedgerPreserved:true,allTwentyExistingSqlBytesPreserved:true,repairPreservation:dir+'/repair-preservation.json',adminEnabled:false})
console.log(JSON.stringify({status:'PASS',registered:21,database,oid,evidence:dir+'/installation.json'}))
