// KAN-153 9B: synthetic manifests/approvals only, no product/SQL/Edge writes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyCandidateIntegrity,verifyProductIntegrity,productionRevision,bindCandidateReview} from './check-kan124-product-integrity.mjs'

const group=process.argv[2]??'all'
assert(process.argv.length<=3&&['all','logical','physical'].includes(group),'Use [all|logical|physical]')
let physical
const hash=b=>createHash('sha256').update(b).digest('hex')
const encode=c=>Buffer.from(JSON.stringify(c))
const source=fs.readFileSync('scripts/check-kan124-product-integrity.mjs','utf8')
const registryReader="const readCandidateApprovals=()=>JSON.parse(readRegularFile(fs.realpathSync(process.cwd()),'scripts/product-candidate-approvals.json').toString('utf8'))"
assert(source.includes(registryReader))
const original=loadIntegrityContext()
const required='supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql'
const locks=['supabase/migrations/20261031133758_kan122_closed_year_boundary.sql','supabase/migrations/20261031204304_kan124_generic_vat_correction_guard.sql',required]
const baseBytes=new Map(original.baselineFiles)
baseBytes.set(required,original.readWorkingFile(required))
const workBytes=new Map(baseBytes)
const edge='supabase/functions/delete-user/index.ts',extraEdge='supabase/functions/delete-user/synthetic-protocol.ts'
const sqlA='supabase/migrations/20990101000000_synthetic_a.sql',sqlB='supabase/migrations/20990101000001_synthetic_b.sql'
assert(baseBytes.has(edge))
for(const p of [edge,'src/app/page.tsx','package.json'])workBytes.set(p,Buffer.concat([baseBytes.get(p),Buffer.from('\n// synthetic change only\n')]))
for(const p of [sqlA,sqlB])workBytes.set(p,Buffer.from('-- synthetic mechanism input only\n-- never executed\n'))
workBytes.set(extraEdge,Buffer.from('// synthetic Edge mechanism input only\nexport const example = true\n'))
const support=new Map(['scripts/check-kan124-product-integrity.mjs','scripts/test-ne-ux.mjs','scripts/test-product-candidate-integrity.mjs','scripts/test-product-server-candidate-integrity.mjs','tests/fixtures/syntheticServer.mjs'].map(p=>[p,Buffer.from('synthetic binding '+p+'\n')]))
const baseTree=execFileSync('git',['rev-parse',productionRevision+'^{tree}'],{encoding:'utf8'}).trim()
const order=bytes=>[...bytes].filter(([p])=>p.startsWith('supabase/migrations/')).sort(([a],[b])=>a.localeCompare(b)).map(([path,b])=>({path,sha256:hash(b)}))
const reviewBytes=new Map(['AGENTS.md','docs/PRODUCT-INTEGRITY.md'].map(p=>[p,Buffer.from('synthetic rule '+p)]))
const candidate={reviewFiles:bindCandidateReview([...reviewBytes.keys()],p=>reviewBytes.get(p)),version:3,issue:'SYNTHETIC-153-9B',baseRevision:productionRevision,baseTree,integrityRevision:productionRevision,integrityTree:baseTree,
 integrityManifestSha256:'7d5446ecfd5f3f90e94638ffb1d7444d709507cff9912e2a713c192a26c009b3',
 files:[edge,'src/app/page.tsx','package.json',extraEdge,sqlA,sqlB].map(path=>({path,operation:baseBytes.has(path)?'modify':'add',beforeSha256:baseBytes.has(path)?hash(baseBytes.get(path)):null,afterSha256:hash(workBytes.get(path))})),
 migrationOrder:order(workBytes),supportFiles:[...support].map(([path,b])=>({path,sha256:hash(b)}))}
const context={...original,currentFiles:new Set(workBytes.keys()),supportPaths:new Set(support.keys()),readWorkingFile:p=>{assert(workBytes.has(p),'Missing synthetic file');return workBytes.get(p)},readSupportFile:p=>{assert(support.has(p)||reviewBytes.has(p),'Missing synthetic support');return support.get(p)??reviewBytes.get(p)}}
const now=Date.now(),approvedAt=new Date(now-60000).toISOString(),expiresAt=new Date(now+3600000).toISOString()
const frozenSource='const Date=class extends globalThis.Date{static now(){return '+now+'}};\n'+source
const approvalFor=c=>({manifestSha256:hash(encode(c)),approvedAt,expiresAt})
let moduleId=0
async function isolated(c=candidate,approval=approvalFor(c),moduleSource=frozenSource){
 const registry=approval?{[c.issue]:approval}:{}
 const replacement='let syntheticRegistry='+JSON.stringify(registry)+';const readCandidateApprovals=()=>syntheticRegistry;export const revokeSynthetic=()=>{syntheticRegistry={}}'
 return import('data:text/javascript;base64,'+Buffer.from(moduleSource.replace(registryReader,replacement)+'\n// isolated synthetic '+moduleId++).toString('base64'))
}
const results=[]
function pass(label){results.push({label,status:'PASS'})}
async function reject(label,mutate=()=>{},ctx=context,error=undefined){
 const c=structuredClone(candidate);mutate(c)
 const api=await isolated(c)
 assert.throws(()=>api.verifyCandidateIntegrity(ctx,encode(c)),error,label);pass(label)
}
if(group==='physical'){
 await physicalChecks()
 assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),{})
 console.log(JSON.stringify({status:'PASS',group,checks:results.length,results,physicalEvidence:physical,realApprovalCreated:false,network:false}))
 process.exit(0)
}
const api=await isolated()
assert.deepEqual(api.verifyCandidateIntegrity(context,encode(candidate)).approvedChanges,candidate.files.map(f=>f.path));pass('v3 exact mixed client/config/SQL/Edge candidate accepted')
assert.throws(()=>verifyCandidateIntegrity(context,encode(candidate)),/no project-owner approval/);pass('real empty registry denies synthetic candidate')
assert.throws(()=>verifyProductIntegrity(context),/Unapproved new protected file/);pass('ordinary mode remains strict')
for(const version of [1,2])await reject('v'+version+' does not inherit server scope',c=>{c.version=version;c.files=c.files.filter(f=>f.path===edge)},context,/Invalid candidate product path/)
for(const key of ['integrityRevision','integrityTree','integrityManifestSha256','baseTree','baseRevision']){
 await reject('forged '+key,c=>{c[key]='0'.repeat(key.includes('Sha256')?64:40)})
 await reject('missing '+key,c=>{delete c[key]})
}
for(const value of ['HEAD',baseTree,execFileSync('git',['rev-parse',productionRevision+':'+edge],{encoding:'utf8'}).trim()])await reject('non-commit work base '+value,c=>{c.baseRevision=value})
const forged=new Map(original.baselineFiles);forged.set(edge,Buffer.from('forged'))
await reject('forged fixed baseline',()=>{},{...context,baselineFiles:forged},/baseline manifest changed/)
for(const p of [sqlA,sqlB,edge,extraEdge]){
 await reject('unlisted server diff '+p,c=>{c.files=c.files.filter(f=>f.path!==p)})
 await reject('missing server bytes '+p,()=>{},{...context,readWorkingFile:q=>{if(q===p)throw Error('missing');return context.readWorkingFile(q)}},/Missing protected product file/)
 await reject('tampered server bytes '+p,()=>{},{...context,readWorkingFile:q=>q===p?Buffer.concat([workBytes.get(q),Buffer.from('tampered')]):context.readWorkingFile(q)},/Candidate product bytes changed/)
 await reject('server file missing inventory '+p,()=>{},{...context,currentFiles:new Set([...context.currentFiles].filter(q=>q!==p))},/Candidate file missing/)
 for(const [label,convert]of [['CRLF',b=>Buffer.from(b.toString().replaceAll('\n','\r\n'))],['mixed',b=>Buffer.from(b.toString().replace('\n','\r\n'))],['lone CR',b=>Buffer.concat([b,Buffer.from('\r')])]]){
  await reject('raw '+label+' change '+p,()=>{},{...context,readWorkingFile:q=>q===p?convert(workBytes.get(q)):context.readWorkingFile(q)},/Candidate product bytes changed/)
 }
}
await reject('wrong Edge before hash',c=>{c.files[0].beforeSha256='0'.repeat(64)},context,/before hash differs/)
// Rebinding exact CRLF bytes requires a new synthetic approval and SQL order hash.
const crlfBytes=new Map(workBytes)
for(const p of [sqlA,extraEdge])crlfBytes.set(p,Buffer.from(workBytes.get(p).toString().replaceAll('\n','\r\n')))
const crlf=structuredClone(candidate)
for(const f of crlf.files)f.afterSha256=hash(crlfBytes.get(f.path))
crlf.migrationOrder=order(crlfBytes)
assert.equal((await isolated(crlf)).verifyCandidateIntegrity({...context,readWorkingFile:p=>crlfBytes.get(p)},encode(crlf)).mode,'candidate');pass('separately rebound exact CRLF candidate accepted')
for(const p of locks){
 await reject('locked migration cannot be listed '+p,c=>{c.files.push({path:p,operation:'modify',beforeSha256:hash(baseBytes.get(p)),afterSha256:hash(Buffer.from('changed'))})},context,/Existing migrations remain immutable/)
 await reject('locked migration cannot be added '+p,c=>{c.files.push({path:p,operation:'add',beforeSha256:null,afterSha256:hash(Buffer.from('changed'))})},context,/Locked migration cannot be a candidate/)
 await reject('locked migration tamper '+p,()=>{},{...context,readWorkingFile:q=>q===p?Buffer.concat([baseBytes.get(q),Buffer.from('-- changed')]):context.readWorkingFile(q)})
 await reject('locked migration missing '+p,()=>{},{...context,readWorkingFile:q=>{if(q===p)throw Error('missing');return context.readWorkingFile(q)}},/Missing protected product file/)
}
const oldMigration=[...baseBytes.keys()].find(p=>p.startsWith('supabase/migrations/')&&!locks.includes(p))
await reject('other historical migration cannot be modified',c=>{c.files.push({path:oldMigration,operation:'modify',beforeSha256:hash(baseBytes.get(oldMigration)),afterSha256:hash(Buffer.from('changed'))})},context,/Existing migrations remain immutable/)
await reject('required KAN145 LF remains exact',()=>{},{...context,readWorkingFile:p=>p===required?Buffer.from(baseBytes.get(p).toString().replaceAll('\n','\r\n')):context.readWorkingFile(p)},/Required migration hash changed/)
const crlfOld=Buffer.from(baseBytes.get(oldMigration).toString().replaceAll('\n','\r\n'))
assert.notDeepEqual(crlfOld,baseBytes.get(oldMigration))
await reject('v3 raw order binds unchanged migration line endings',()=>{},{...context,readWorkingFile:p=>p===oldMigration?crlfOld:context.readWorkingFile(p)},/migration order or raw bytes changed/)
for(const [label,change]of [
 ['missing order',c=>{delete c.migrationOrder}],['reverse order',c=>c.migrationOrder.reverse()],
 ['missing old migration',c=>c.migrationOrder.shift()],['missing new migration',c=>c.migrationOrder.pop()],
 ['duplicate order entry',c=>c.migrationOrder.push(c.migrationOrder[0])],['wrong raw SQL hash',c=>{c.migrationOrder.at(-1).sha256='0'.repeat(64)}]
])await reject(label,change,context,/migration order/)
// Rename synthetic added paths in both context and manifest; approval is still
// synthetically exact, so rejection proves the structural guard, not a stale hash.
async function renamedMigration(label,target,error){
 const c=structuredClone(candidate),b=new Map(workBytes);b.set(target,b.get(sqlB));b.delete(sqlB)
 c.files.find(f=>f.path===sqlB).path=target;c.migrationOrder=order(b)
 const a=await isolated(c)
 assert.throws(()=>a.verifyCandidateIntegrity({...context,currentFiles:new Set(b.keys()),readWorkingFile:p=>b.get(p)},encode(c)),error);pass(label)
}
await renamedMigration('duplicate version denied','supabase/migrations/20990101000000_synthetic_duplicate.sql',/Duplicate migration version/)
await renamedMigration('backdated migration denied','supabase/migrations/20000101000000_synthetic_old.sql',/must append/)
await renamedMigration('malformed migration name denied','supabase/migrations/20990101_bad.sql',/Invalid candidate product path/)
await reject('unlisted server addition',()=>{},{...context,currentFiles:new Set([...context.currentFiles,'supabase/functions/delete-user/unlisted.ts'])},/Unapproved new protected file/)
for(const p of ['supabase/config.toml','supabase/functions/deno.json','supabase/migration_archive/new.sql','supabase/functions/delete-user/.env.ts','supabase/functions/delete-user/index.ts:stream','supabase/functions/delete-user/../index.ts','supabase/functions/Delete-user/new.ts','supabase\\functions\\delete-user\\new.ts'])await reject('invalid server scope '+p,c=>{c.files.at(-1).path=p},context,/Invalid candidate product path/)
await reject('case alias duplicate',c=>{c.files.push({...c.files[0],path:'supabase/functions/delete-user/INDEX.ts'})},context,/Duplicate or case-aliased/)
for(const operation of ['delete','rename'])await reject('unsupported server operation '+operation,c=>{c.files[0].operation=operation},context,/Unsupported candidate operation/)
for(const p of support.keys()){
 await reject('support hash changed '+p,()=>{},{...context,readSupportFile:q=>q===p?Buffer.from('changed'):support.get(q)},/control\/test bytes changed/)
 await reject('support file missing '+p,()=>{},{...context,readSupportFile:q=>{if(q===p)throw Error('missing');return support.get(q)}})
}
await reject('complete support inventory required',c=>{c.supportFiles.pop()},context,/inventory incomplete/)
await reject('server mechanism test binding mandatory',c=>{c.supportFiles=c.supportFiles.filter(f=>f.path!=='scripts/test-product-server-candidate-integrity.mjs')},{...context,supportPaths:new Set([...support.keys()].filter(p=>p!=='scripts/test-product-server-candidate-integrity.mjs'))},/Server candidate mechanism test hash required/)
await reject('registry cannot bind itself',c=>{c.supportFiles.push({path:'scripts/product-candidate-approvals.json',sha256:hash(Buffer.from('{}'))})},context,/Invalid candidate support path/)
await reject('v3 decision binding mandatory',c=>{delete c.reviewFiles},context,/decision-input hashes required/)
await reject('v3 rules cannot be excluded',c=>{c.reviewFiles=c.reviewFiles.filter(f=>f.path!=='AGENTS.md')},context,/Required decision input missing/)
await reject('v3 decision bytes changed',()=>{},{...context,readSupportFile:p=>p==='AGENTS.md'?Buffer.from('changed rule'):context.readSupportFile(p)},/decision-input inventory or raw bytes changed/)
for(const [label,extra]of [
 ['expired',{approvedAt:new Date(now-7200000).toISOString(),expiresAt:new Date(now-3600000).toISOString()}],
 ['longer than 24h',{expiresAt:new Date(Date.parse(approvedAt)+86400001).toISOString()}],
 ['future start',{approvedAt:new Date(now+60000).toISOString()}],['missing start',{approvedAt:undefined}],['missing expiry',{expiresAt:undefined}],
 ['non UTC',{approvedAt:approvedAt.replace('Z','+00:00')}],['invalid date',{approvedAt:'2026-02-30T00:00:00.000Z'}],
 ['wrong approved digest',{manifestSha256:'0'.repeat(64)}]
]){
 const a=await isolated(candidate,{...approvalFor(candidate),...extra})
 assert.throws(()=>a.verifyCandidateIntegrity(context,encode(candidate)),undefined,label);pass(label)
}
const exact24=await isolated(candidate,{...approvalFor(candidate),expiresAt:new Date(Date.parse(approvedAt)+86400000).toISOString()})
assert.equal(exact24.verifyCandidateIntegrity(context,encode(candidate)).mode,'candidate');pass('exact 24-hour approval accepted')
api.verifyCandidateIntegrity(context,encode(candidate));api.revokeSynthetic()
assert.throws(()=>api.verifyCandidateIntegrity(context,encode(candidate)),/no project-owner approval/);pass('same-process revocation re-read')
const approvedApi=await isolated()
const alteredManifest=structuredClone(candidate);alteredManifest.migrationOrder.reverse()
assert.throws(()=>approvedApi.verifyCandidateIntegrity(context,encode(alteredManifest)),/differs from approval/);pass('manifest manipulation fails approved digest')
assert.throws(()=>approvedApi.verifyCandidateIntegrity(context,Buffer.concat([encode(candidate),Buffer.from('\r\n')])),/differs from approval/);pass('manifest raw line ending change fails approval')
// Clock moves only inside this isolated module, never in the process/global Date.
const clockSource=source.replace(registryReader,'let syntheticNow='+now+';const Date=class extends globalThis.Date{static now(){return syntheticNow}};export const expireSynthetic=()=>{syntheticNow='+JSON.stringify(Date.parse(expiresAt))+'};'+registryReader)
const clockApi=await isolated(candidate,approvalFor(candidate),clockSource)
clockApi.verifyCandidateIntegrity(context,encode(candidate));clockApi.expireSynthetic()
assert.throws(()=>clockApi.verifyCandidateIntegrity(context,encode(candidate)),/Approval window/);pass('approval denied at exact expiry in same process')
// Keep real read-only Git semantics; only synthetic ignored server filenames are
// injected into the unfiltered source-inventory response. No .gitignore edits.
const hidden=['supabase/functions/delete-user/ignored-synthetic.ts','supabase/migrations/20990101000002_ignored_synthetic.sql']
const inventorySource=source.replace("import {execFileSync,spawnSync} from 'node:child_process'",
 "import {execFileSync as realExecFileSync,spawnSync} from 'node:child_process';const execFileSync=(bin,args,options)=>{const actual=realExecFileSync(bin,args,options);return args[0]==='ls-files'&&!args.includes('--exclude-standard')&&args.includes('supabase/migrations')?Buffer.concat([actual,Buffer.from("+JSON.stringify(hidden.join('\0')+'\0')+")]):actual}")
const inventoryApi=await isolated(candidate,null,inventorySource)
const inventory=inventoryApi.loadIntegrityContext()
for(const p of hidden){
 assert(inventory.currentFiles.has(p))
 assert.throws(()=>verifyProductIntegrity({...context,currentFiles:new Set([...baseBytes.keys(),p]),readWorkingFile:q=>{assert.notEqual(q,p,'Unknown file must not be read');return baseBytes.get(q)}}),/Unapproved new protected file/)
 pass('ignored server source detected and denied '+p)
}
if(group==='all')await physicalChecks()
// All real paths stay read-only except the synthetic coverage fixtures above.
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),{})
console.log(JSON.stringify({status:'PASS',group,checks:results.length,results,physicalEvidence:physical,versions:[1,2,3],realApprovalCreated:false,realCandidateExecuted:false,productRegressionRun:false,databaseAccess:false,network:false}))

async function physicalChecks(){
// Existing v1/v2 tests exercise the common physical canonical-path/junction
// guard. This probe uses SQL/Edge-shaped synthetic files through that same guard.
physical='coverage/kan153-9B/physical-'+Date.now()
fs.mkdirSync(physical+'/supabase/migrations',{recursive:true})
fs.mkdirSync(physical+'/supabase/functions/synthetic',{recursive:true})
for(const p of ['supabase/migrations/20990101000000_synthetic.sql','supabase/functions/synthetic/index.ts'])fs.writeFileSync(physical+'/'+p,'synthetic only\n')
const physicalApi=await isolated(candidate,null,source+'\nexport const inspectSyntheticFile=readRegularFile')
const root=fs.realpathSync(physical)
for(const p of ['supabase/migrations/20990101000000_synthetic.sql','supabase/functions/synthetic/index.ts']){
 assert.equal(physicalApi.inspectSyntheticFile(root,p).toString(),'synthetic only\n');pass('physical canonical server path accepted '+p)
 assert.throws(()=>physicalApi.inspectSyntheticFile(root,p.replace('supabase','Supabase')),/Non-canonical/);pass('physical server case alias denied '+p)
}
fs.symlinkSync(root+'/supabase/functions/synthetic',root+'/supabase/functions/linked','junction')
assert.throws(()=>physicalApi.inspectSyntheticFile(root,'supabase/functions/linked/index.ts'),/without links/);pass('physical Edge junction denied')
}
