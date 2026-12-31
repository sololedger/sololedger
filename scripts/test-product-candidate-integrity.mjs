// Synthetic in-memory candidates only. Never approves or tests the real KAN-141
// product candidate. Synthetic approvals exist only in isolated module copies.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,productionRevision,bindCandidateReview,verifyCandidateReview} from './check-kan124-product-integrity.mjs'

const group=process.argv[2]??'all'
assert(process.argv.length<=3&&['all','logical','physical'].includes(group),'Use [all|logical|physical]')
let passed=0
const hash=b=>createHash('sha256').update(b).digest('hex')
const original=loadIntegrityContext()
const required='supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql'
const bytes=new Map(original.baselineFiles)
bytes.set(required,original.readWorkingFile(required))
const context={...original,currentFiles:new Set(bytes.keys()),readWorkingFile:p=>{assert(bytes.has(p),'Missing protected product file: '+p);return bytes.get(p)}}
assert(!Object.hasOwn(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),'SYNTHETIC-141'),'Synthetic approvals must never be saved')
verifyProductIntegrity(context)
const files=['src/app/page.tsx','src/components/CustomerInvoicesPanel.tsx','src/components/NEBilaga.tsx','src/lib/neReview.ts','src/lib/nePresentation.ts']
const changed=new Map(bytes)
for(const p of files)changed.set(p,Buffer.concat([bytes.get(p),Buffer.from('\n// synthetic candidate test only\n')]))
const support=new Map([['scripts/check-kan124-product-integrity.mjs',Buffer.from('synthetic checker')],['scripts/test-ne-ux.mjs',Buffer.from('synthetic test')]])
const candidate={version:1,issue:'SYNTHETIC-141',baseRevision:productionRevision,integrityRevision:productionRevision,
 files:files.map(path=>({path,beforeSha256:hash(bytes.get(path)),afterSha256:hash(changed.get(path))})),
 supportFiles:[...support].map(([path,b])=>({path,sha256:hash(b)}))}
const encode=c=>Buffer.from(JSON.stringify(c))
const working={...context,readWorkingFile:p=>{assert(changed.has(p),'Missing protected product file: '+p);return changed.get(p)},readSupportFile:p=>support.get(p)}
const source=fs.readFileSync('scripts/check-kan124-product-integrity.mjs','utf8')
const registryImport="const readCandidateApprovals=()=>JSON.parse(readRegularFile(fs.realpathSync(process.cwd()),'scripts/product-candidate-approvals.json').toString('utf8'))"
assert(source.includes(registryImport))
const testNow=Date.now()
const future=new Date(testNow+3600_000).toISOString()
const approvedAt=new Date(testNow-60_000).toISOString()
const frozenClock='const Date=class extends globalThis.Date{static now(){return '+testNow+'}};'
let moduleId=0
async function checker(c=candidate,approval={manifestSha256:hash(encode(c)),approvedAt,expiresAt:future}){
 const registry=approval?{[c.issue]:approval}:{}
 return import('data:text/javascript;base64,'+Buffer.from(source.replace(registryImport,frozenClock+'const readCandidateApprovals=()=>('+JSON.stringify(registry)+')')+'\n// synthetic module '+moduleId++).toString('base64'))
}
async function rejected(label,c=candidate,ctx=working,approval){
 const api=await checker(c,approval)
 assert.throws(()=>api.verifyCandidateIntegrity(ctx,encode(c)),undefined,label);passed++
}
if(group==='physical'){
 await physicalChecks()
 assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),{})
 console.log(JSON.stringify({status:'PASS',group,candidateChecks:passed,realApprovalCreated:false,network:false}))
 process.exit(0)
}
const api=await checker()
assert.deepEqual(api.verifyCandidateIntegrity(working,encode(candidate)).approvedChanges,files);passed++
assert.throws(()=>verifyProductIntegrity(working),/Protected product file changed/);passed++
assert.throws(()=>verifyCandidateIntegrity(working,encode(candidate)),/no project-owner approval/);passed++
await rejected('revoked',candidate,working,null)
await rejected('wrong approved digest',candidate,working,{manifestSha256:'0'.repeat(64),expiresAt:future})
await rejected('expired',candidate,working,{manifestSha256:hash(encode(candidate)),expiresAt:'2000-01-01T00:00:00Z'})
await rejected('no expiry',candidate,working,{manifestSha256:hash(encode(candidate))})
const six=new Map(changed);six.set('src/lib/resultEngine.ts',Buffer.from('synthetic unauthorized change'))
await rejected('sixth source changed',candidate,{...working,readWorkingFile:p=>six.get(p)})
await rejected('candidate bytes changed',candidate,{...working,readWorkingFile:p=>p===files[0]?Buffer.from('wrong'):changed.get(p)})
await rejected('partial candidate still has old file',candidate,{...working,readWorkingFile:p=>p===files[0]?bytes.get(p):changed.get(p)})
await rejected('missing protected file',candidate,{...working,readWorkingFile:p=>{if(p===files[0])throw Error('Missing');return changed.get(p)}})
await rejected('unknown protected path',candidate,{...working,currentFiles:new Set([...working.currentFiles,'src/unapproved.ts'])})
await rejected('duplicate candidate path',{...candidate,files:[...candidate.files,candidate.files[0]]})
await rejected('unknown candidate path',{...candidate,files:[{...candidate.files[0],path:'src/unapproved.ts'}]})
await rejected('migration cannot be candidate',{...candidate,files:[{...candidate.files[0],path:required}]})
await rejected('bad before hash',{...candidate,files:[{...candidate.files[0],beforeSha256:'0'.repeat(64)}]})
await rejected('forged integrity reference',{...candidate,integrityRevision:'0'.repeat(40)})
await rejected('previous reference cannot authorize a new candidate',{...candidate,integrityRevision:'6cbba7b8437d6424de408882408583054e0bd802'})
await rejected('old work base cannot supply new before hashes',{...candidate,baseRevision:'a3f335318d930abad6913ae119b4874339701d5d'})
const treeObject=execFileSync('git',['rev-parse',productionRevision+'^{tree}'],{encoding:'utf8'}).trim()
const blobObject=execFileSync('git',['rev-parse',productionRevision+':src/app/page.tsx'],{encoding:'utf8'}).trim()
await rejected('tree object is not a commit base',{...candidate,baseRevision:treeObject})
await rejected('blob object is not a commit base',{...candidate,baseRevision:blobObject})
await rejected('unresolved base',{...candidate,baseRevision:'0'.repeat(40)})
await rejected('no exact base',{...candidate,baseRevision:'HEAD'})
await rejected('candidate with no files',{...candidate,files:[]})
await rejected('wrong support bytes',candidate,{...working,readSupportFile:()=>Buffer.from('changed')})
await rejected('missing checker hash',{...candidate,supportFiles:candidate.supportFiles.slice(1)})
await rejected('registry cannot approve itself',{...candidate,supportFiles:[...candidate.supportFiles,{path:'scripts/product-candidate-approvals.json',sha256:'0'.repeat(64)}]})
for(const p of ['supabase/migrations/20261031133758_kan122_closed_year_boundary.sql','supabase/migrations/20261031204304_kan124_generic_vat_correction_guard.sql',required]){
 await rejected('changed migration '+p,candidate,{...working,readWorkingFile:q=>q===p?Buffer.concat([changed.get(q),Buffer.from('\n-- changed')]):changed.get(q)})
 await rejected('missing migration '+p,candidate,{...working,currentFiles:new Set([...working.currentFiles].filter(q=>q!==p)),readWorkingFile:q=>{if(q===p)throw Error('Missing migration');return changed.get(q)}})
}
await rejected('required migration CRLF',candidate,{...working,readWorkingFile:p=>p===required?Buffer.from(changed.get(p).toString().replaceAll('\n','\r\n')):changed.get(p)})
await rejected('required migration renamed',candidate,{...working,currentFiles:new Set([...working.currentFiles,required.replace('kan145','renamed')])})
// Reuse the old strict self-test principles against immutable synthetic bytes.
for(const [p,b] of original.baselineFiles){
 assert.throws(()=>verifyProductIntegrity({...context,readWorkingFile:q=>q===p?Buffer.concat([b,Buffer.from('changed')]):bytes.get(q)}));
 assert.throws(()=>verifyProductIntegrity({...context,readWorkingFile:q=>{if(q===p)throw Error('Missing');return bytes.get(q)}}));
 if(p!==required&&!b.includes(13)&&b.includes(10))verifyProductIntegrity({...context,readWorkingFile:q=>q===p?Buffer.from(b.toString().replaceAll('\n','\r\n')):bytes.get(q)})
}
const forged=new Map(original.baselineFiles);forged.set(files[0],Buffer.from('forged baseline'))
assert.throws(()=>api.verifyCandidateIntegrity({...working,baselineFiles:forged},encode(candidate)),/manifest changed/);passed++
assert.throws(()=>api.verifyCandidateIntegrity(working,Buffer.from(JSON.stringify({...candidate,issue:'KAN-141'}))),/no project-owner approval/);passed++
// Version 2 uses the same approval check and working-tree policy, with explicit adds.
const css='src/app/globals.css',pkg='package.json',added='src/components/SyntheticIntegrityAddition.tsx',addedCss='src/components/synthetic-integrity.css'
const v2Bytes=new Map(changed)
for(const p of [css,pkg])v2Bytes.set(p,Buffer.concat([bytes.get(p),Buffer.from('\n')]))
v2Bytes.set(added,Buffer.from('export default function Example(){return null}\n'))
v2Bytes.set(addedCss,Buffer.from('.example{color:green}\n'))
const v2Support=new Map(support)
for(const p of ['scripts/test-product-candidate-integrity.mjs','scripts/synthetic-integrity-input.ts','tests/fixtures/syntheticIntegrity.tsx','tests/fixtures/syntheticIntegrity.mjs'])v2Support.set(p,Buffer.from('synthetic '+p))
const reviewBytes=new Map(['AGENTS.md','docs/PRODUCT-INTEGRITY.md','docs/reviews/synthetic/acceptance.json','coverage/synthetic/result.json'].map(p=>[p,Buffer.from('synthetic decision input '+p)]))
const reviewPaths=[...reviewBytes.keys(),'PROJECT_STATE.md']
const v2={reviewFiles:bindCandidateReview(reviewPaths,p=>reviewBytes.get(p)),version:2,issue:'SYNTHETIC-152',baseRevision:productionRevision,integrityRevision:productionRevision,
 files:[...files,css,pkg].map(path=>({path,operation:'modify',beforeSha256:hash(bytes.get(path)),afterSha256:hash(v2Bytes.get(path))})).concat([added,addedCss].map(path=>({path,operation:'add',beforeSha256:null,afterSha256:hash(v2Bytes.get(path))}))),
 supportFiles:[...v2Support].map(([path,b])=>({path,sha256:hash(b)}))}
const v2Context={...context,currentFiles:new Set(v2Bytes.keys()),supportPaths:new Set(v2Support.keys()),readWorkingFile:p=>{assert(v2Bytes.has(p),'Missing protected file');return v2Bytes.get(p)},readSupportFile:p=>v2Support.get(p)??reviewBytes.get(p)}
const v2Api=await checker(v2)
assert.deepEqual(v2Api.verifyCandidateIntegrity(v2Context,encode(v2)).approvedChanges,v2.files.map(f=>f.path));passed++
assert.throws(()=>verifyProductIntegrity(v2Context),/Unapproved new protected file/);passed++
assert.throws(()=>verifyCandidateIntegrity(v2Context,encode(v2)),/no project-owner approval/);passed++
// The same approved manifest survives administrative handoff updates, while
// rules, acceptance and test evidence remain exact inputs to the REAL gate.
for(const status of ['work started','local complete; awaiting review']){
 const read=p=>p==='PROJECT_STATE.md'?Buffer.from(status):reviewBytes.get(p)
 assert.deepEqual(bindCandidateReview(reviewPaths,read),v2.reviewFiles)
 assert.equal(v2Api.verifyCandidateIntegrity({...v2Context,readSupportFile:p=>v2Support.get(p)??read(p)},encode(v2)).mode,'candidate');passed++
}
assert.equal(verifyCandidateReview(v2.reviewFiles,p=>reviewBytes.get(p)),4);passed++
for(const p of reviewBytes.keys()){
 assert.throws(()=>v2Api.verifyCandidateIntegrity({...v2Context,readSupportFile:q=>v2Support.get(q)??(q===p?Buffer.from('changed'):reviewBytes.get(q))},encode(v2)),/decision-input inventory or raw bytes changed/);passed++
 assert.throws(()=>v2Api.verifyCandidateIntegrity({...v2Context,readSupportFile:q=>{if(q===p)throw Error('missing decision input');return v2Support.get(q)??reviewBytes.get(q)}},encode(v2)),/missing decision input/);passed++
}
await rejected('decision binding mandatory',{...v2,reviewFiles:undefined},v2Context)
for(const p of ['AGENTS.md','docs/PRODUCT-INTEGRITY.md'])await rejected('rules cannot be excluded '+p,{...v2,reviewFiles:v2.reviewFiles.filter(f=>f.path!==p)},v2Context)
await rejected('administrative input cannot carry decision evidence',{...v2,reviewFiles:[...v2.reviewFiles,{path:'PROJECT_STATE.md',sha256:hash(Buffer.from('status'))}]},v2Context)
for(const p of ['project_state.md','docs/../AGENTS.md','docs/.env.local','coverage/credentials.json','docs/reviews/acceptance.json:stream']){
 assert.throws(()=>bindCandidateReview([...reviewBytes.keys(),p],()=>{assert.fail('Invalid path must fail before reading')}),/Invalid decision-input path/);passed++
}
assert.throws(()=>bindCandidateReview([...reviewPaths,'agents.md'],p=>reviewBytes.get(p)),/Duplicate or case-aliased/);passed++
await rejected('decision inventory duplicate',{...v2,reviewFiles:[...v2.reviewFiles,v2.reviewFiles[0]]},v2Context)
await rejected('new decision input requires new approval',{...v2,reviewFiles:[...v2.reviewFiles,{path:'docs/new-decision.md',sha256:hash(Buffer.from('new'))}]},v2Context,{manifestSha256:hash(encode(v2)),approvedAt,expiresAt:future})
const clone=()=>structuredClone(v2)
const badFile=async(label,change,ctx=v2Context)=>{const c=clone();change(c.files);await rejected(label,c,ctx)}
await rejected('v2 revoked',v2,v2Context,null)
for(const [label,extra]of [
 ['missing approvedAt',{expiresAt:future}],
 ['more than 24h',{approvedAt,expiresAt:new Date(Date.parse(approvedAt)+86400001).toISOString()}],
 ['approval starts in future',{approvedAt:new Date(testNow+60000).toISOString(),expiresAt:future}],
 ['expired',{approvedAt,expiresAt:approvedAt}],
 ['non UTC',{approvedAt:approvedAt.replace('Z','+00:00'),expiresAt:future}],
 ['invalid time',{approvedAt:'invalid',expiresAt:future}],
 ['wrong approved digest',{approvedAt,expiresAt:future,manifestSha256:'0'.repeat(64)}]
])await rejected(label,v2,v2Context,{manifestSha256:hash(encode(v2)),...extra})
const exactly24={manifestSha256:hash(encode(v2)),approvedAt,expiresAt:new Date(Date.parse(approvedAt)+86400000).toISOString()}
assert.equal((await checker(v2,exactly24)).verifyCandidateIntegrity(v2Context,encode(v2)).issue,v2.issue);passed++
await badFile('add already exists',f=>{f[0].operation='add';f[0].beforeSha256=null})
await badFile('add requires absent before',f=>f.at(-1).beforeSha256='0'.repeat(64))
await badFile('modify requires baseline',f=>{f.at(-1).operation='modify';f.at(-1).beforeSha256='0'.repeat(64)})
await badFile('delete never supported',f=>f[0].operation='delete')
await badFile('duplicate case alias',f=>f.push({...f[0],path:'src/app/PAGE.tsx'}))
for(const p of ['../package.json','src/../package.json','C:/outside.ts','/src/example.ts','src\\example.ts','src/file.ts:stream','supabase/new.sql','src/new.sql','src/.env.ts','scripts/product-candidate-approvals.json'])await badFile('invalid product path '+p,f=>f.at(-1).path=p)
await badFile('new file case aliases old source',f=>f.at(-1).path='src/app/PAGE.tsx')
await rejected('unlisted new product',v2,{...v2Context,currentFiles:new Set([...v2Context.currentFiles,'src/another.ts'])})
await rejected('missing add from inventory',v2,{...v2Context,currentFiles:new Set([...v2Context.currentFiles].filter(p=>p!==added))})
await rejected('missing new file',v2,{...v2Context,readWorkingFile:p=>{if(p===added)throw Error('missing');return v2Bytes.get(p)}})
for(const p of [added,addedCss,css,pkg])await rejected('changed bytes '+p,v2,{...v2Context,readWorkingFile:q=>q===p?Buffer.concat([v2Bytes.get(q),Buffer.from('\r\n')]):v2Bytes.get(q)})
await rejected('unlisted baseline modification',v2,{...v2Context,readWorkingFile:p=>p==='src/lib/resultEngine.ts'?Buffer.from('unauthorized'):v2Bytes.get(p)})
for(const p of [css,pkg])await rejected('missing modified config '+p,v2,{...v2Context,readWorkingFile:q=>{if(q===p)throw Error('missing');return v2Bytes.get(q)}})
await rejected('incomplete fixture binding',{...v2,supportFiles:v2.supportFiles.slice(0,-1)},v2Context)
await rejected('missing mechanism test binding',{...v2,supportFiles:v2.supportFiles.filter(f=>f.path!=='scripts/test-product-candidate-integrity.mjs')},{...v2Context,supportPaths:new Set([...v2Context.supportPaths].filter(p=>p!=='scripts/test-product-candidate-integrity.mjs'))})
await rejected('duplicate support path',{...v2,supportFiles:[...v2.supportFiles,v2.supportFiles[0]]},v2Context)
await rejected('registry self approval',{...v2,supportFiles:[...v2.supportFiles,{path:'scripts/product-candidate-approvals.json',sha256:hash(Buffer.from('{}'))}]},v2Context)
for(const p of v2Support.keys())await rejected('control/test/fixture changed '+p,v2,{...v2Context,readSupportFile:q=>q===p?Buffer.from('modified'):v2Support.get(q)})
for(const p of ['supabase/migrations/20261031133758_kan122_closed_year_boundary.sql','supabase/migrations/20261031204304_kan124_generic_vat_correction_guard.sql',required]){
 await rejected('v2 migration tamper '+p,v2,{...v2Context,readWorkingFile:q=>q===p?Buffer.concat([v2Bytes.get(q),Buffer.from('-- changed')]):v2Bytes.get(q)})
 await rejected('v2 missing migration '+p,v2,{...v2Context,readWorkingFile:q=>{if(q===p)throw Error('missing');return v2Bytes.get(q)}})
 await badFile('v2 cannot list migration '+p,f=>f.push({path:p,operation:'modify',beforeSha256:hash(bytes.get(p)),afterSha256:hash(Buffer.from('changed'))}))
}
await rejected('v2 exact KAN145 LF required',v2,{...v2Context,readWorkingFile:p=>p===required?Buffer.from(v2Bytes.get(p).toString().replaceAll('\n','\r\n')):v2Bytes.get(p)})
// The v1 schema must not inherit v2's broader file/operation support.
for(const p of [css,pkg,added])await rejected('v1 still narrow '+p,{...candidate,files:[{path:p,beforeSha256:hash(bytes.get(css)),afterSha256:hash(v2Bytes.get(p))}]},v2Context)
// Separate permanent-reference transition, simulated only in an isolated module.
const newManifest=[...v2Bytes].sort(([a],[b])=>Buffer.compare(Buffer.from(a),Buffer.from(b))).map(([p,b])=>p+'\0'+hash(b)+'\n').join('')
const transitioned=source.replace(productionRevision,'1'.repeat(40)).replace("const protectedFileCount=448",'const protectedFileCount='+v2Bytes.size).replace("const manifestHash='7d5446ecfd5f3f90e94638ffb1d7444d709507cff9912e2a713c192a26c009b3'","const manifestHash='"+hash(Buffer.from(newManifest))+"'").replace(registryImport,'const readCandidateApprovals=()=>('+JSON.stringify({[v2.issue]:{manifestSha256:hash(encode(v2)),approvedAt,expiresAt:future}})+')')
const transitionApi=await import('data:text/javascript;base64,'+Buffer.from(transitioned).toString('base64'))
assert.equal(transitionApi.verifyProductIntegrity({...v2Context,baselineFiles:v2Bytes}).protectedFiles,v2Bytes.size);passed++
assert.throws(()=>transitionApi.verifyCandidateIntegrity({...v2Context,baselineFiles:v2Bytes},encode(v2)),/integrity reference changed/);passed++
assert.throws(()=>transitionApi.verifyProductIntegrity({...v2Context,baselineFiles:new Map([...v2Bytes].filter(([p])=>p!==added))}),/baseline file count changed/);passed++
// Revoke within one process: the same private registry reader is called again.
const revocableSource=source.replace(registryImport,'let syntheticRegistry='+JSON.stringify({[v2.issue]:{manifestSha256:hash(encode(v2)),approvedAt,expiresAt:future}})+';const readCandidateApprovals=()=>syntheticRegistry;export const revokeSynthetic=()=>{syntheticRegistry={}}')
const revocable=await import('data:text/javascript;base64,'+Buffer.from(revocableSource).toString('base64'))
revocable.verifyCandidateIntegrity(v2Context,encode(v2));revocable.revokeSynthetic()
assert.throws(()=>revocable.verifyCandidateIntegrity(v2Context,encode(v2)),/no project-owner approval/);passed++
if(group==='all')await physicalChecks()
// Exercise the real loader with immutable, synthetic Git responses. No .git writes.
function mockedGitSource(moduleSource,treeFiles,treeId,{ignored=null,baseExtra=[]}={}){
 const list=[...treeFiles.keys()],batch=Buffer.concat(list.flatMap(p=>{const b=treeFiles.get(p);return[Buffer.from('0'.repeat(40)+' blob '+b.length+'\n'),b,Buffer.from('\n')]}))
 const adapter=`const gitPaths=${JSON.stringify(list)},gitBatch=Buffer.from('${batch.toString('base64')}','base64');const execFileSync=(_bin,args)=>{if(args[0]==='rev-parse')return '${treeId}';if(args[0]==='cat-file'&&args[1]==='-t')return 'commit';if(args[0]==='ls-tree')return Buffer.from([...gitPaths,...${JSON.stringify(baseExtra)}].join(String.fromCharCode(0))+String.fromCharCode(0));if(args[0]==='ls-files')return Buffer.from((args.includes('scripts')?${JSON.stringify([...v2Support.keys()])}:[...gitPaths,...(!args.includes('--exclude-standard')&&${JSON.stringify(ignored)}?[${JSON.stringify(ignored)}]:[])]).join(String.fromCharCode(0))+String.fromCharCode(0));throw Error('Unexpected synthetic Git call')};const spawnSync=()=>({status:0,stdout:gitBatch})`
 return moduleSource.replace("import {execFileSync,spawnSync} from 'node:child_process'",adapter)
}
const oldTree='fda59ad500f1bd76a88e95577e13c37ec2303a25'
const baseOnly='src/components/ExistingOnlyInWorkBase.tsx'
const addOnly={...v2,files:[{path:baseOnly,operation:'add',beforeSha256:null,afterSha256:hash(Buffer.from('synthetic'))}]}
const baseOnlyRegistry={[addOnly.issue]:{manifestSha256:hash(encode(addOnly)),approvedAt,expiresAt:future}}
const baseOnlySource=mockedGitSource(source.replace(registryImport,frozenClock+'const readCandidateApprovals=()=>('+JSON.stringify(baseOnlyRegistry)+')'),bytes,oldTree,{baseExtra:[baseOnly]})
const baseOnlyApi=await import('data:text/javascript;base64,'+Buffer.from(baseOnlySource).toString('base64'))
assert.throws(()=>baseOnlyApi.verifyCandidateIntegrity({...v2Context,currentFiles:new Set([...v2Context.currentFiles,baseOnly])},encode(addOnly)),/Added file already exists in a base/);passed++
const ignoredSource=mockedGitSource(source.replace(registryImport,'const readCandidateApprovals=()=>({})'),bytes,oldTree,{ignored:'src/hidden-by-ignore.ts'})
const ignoredApi=await import('data:text/javascript;base64,'+Buffer.from(ignoredSource).toString('base64'))
const ignoredContext=ignoredApi.loadIntegrityContext()
assert(ignoredContext.currentFiles.has('src/hidden-by-ignore.ts'));assert.throws(()=>ignoredApi.verifyProductIntegrity(ignoredContext),/Unapproved new protected file/);passed++
const newTree='2'.repeat(40),transitionLoader=mockedGitSource(transitioned.replace(oldTree,newTree),v2Bytes,newTree)
const loadTransitionApi=await import('data:text/javascript;base64,'+Buffer.from(transitionLoader).toString('base64'))
const loaded=loadTransitionApi.loadIntegrityContext();assert(loaded.baselineFiles.has(added));assert.equal(loaded.baselineFiles.size,v2Bytes.size)
assert.equal(loadTransitionApi.verifyProductIntegrity({...loaded,readWorkingFile:v2Context.readWorkingFile}).protectedFiles,v2Bytes.size);passed++
// Bad pins must fail even when a caller offers matching synthetic working bytes.
for(const [pin,replacement]of [[oldTree,'3'.repeat(40)],['7d5446ecfd5f3f90e94638ffb1d7444d709507cff9912e2a713c192a26c009b3','0'.repeat(64)]]){
 const wrong=await import('data:text/javascript;base64,'+Buffer.from(mockedGitSource(source.replace(registryImport,'const readCandidateApprovals=()=>({})').replace(pin,replacement),bytes,oldTree)).toString('base64'))
 assert.throws(()=>wrong.loadIntegrityContext());passed++
}
const checkerBody=source.slice(0,source.indexOf('\nif(import.meta.url'))
assert.doesNotMatch(checkerBody,/fs\.(?:write|append|rename|unlink|rm|mkdir)|process\.env/)
assert.doesNotMatch(checkerBody,/git[^\n]*\b(?:update-ref|commit|add|checkout|switch)\b/);passed++
const controlTree=ts.createSourceFile('control.mjs',checkerBody,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS)
let readCommands=0
function inspectReadOnlyCalls(node){
 if(ts.isCallExpression(node)&&['execFileSync','spawnSync'].includes(node.expression.getText(controlTree))){
  assert(ts.isStringLiteral(node.arguments[0])&&node.arguments[0].text==='git')
  const args=node.arguments[1];assert(ts.isArrayLiteralExpression(args)&&ts.isStringLiteral(args.elements[0]))
  assert(['rev-parse','ls-tree','ls-files','cat-file'].includes(args.elements[0].text));readCommands++
 }
 ts.forEachChild(node,inspectReadOnlyCalls)
}
inspectReadOnlyCalls(controlTree);assert(readCommands>=6);passed++
assert.equal(original.baselineFiles.size,448)
// No approval is persisted, and none of these calls run a product regression.
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),{})
console.log(JSON.stringify({status:'PASS',group,candidateChecks:passed,versions:[1,2],strictChangedAndMissingRejected:original.baselineFiles.size,strictCrLfPreserved:true,permanentTransitionSimulated:true,physicalCanonicalAndJunctionChecks:group==='all',ignoredSourceDetected:true,realCandidateExecuted:false,realApprovalCreated:false,network:false,syntheticFileWritesOnly:true}))

async function physicalChecks(){
// Inspect regular paths physically, using disposable synthetic files only.
const physical=path.resolve('coverage/kan152-integrity-9A2/physical-'+Date.now())
fs.mkdirSync(path.join(physical,'Source'),{recursive:true});fs.writeFileSync(path.join(physical,'Source','fixture.ts'),'synthetic only')
const physicalApi=await import('data:text/javascript;base64,'+Buffer.from(source.replace(registryImport,'const readCandidateApprovals=()=>({})')+'\nexport const inspectSyntheticFile=readRegularFile').toString('base64'))
assert.equal(physicalApi.inspectSyntheticFile(physical,'Source/fixture.ts').toString(),'synthetic only');passed++
for(const p of ['source/fixture.ts','Source/Fixture.ts','../Source/fixture.ts','Source/../fixture.ts','Source\\fixture.ts','Source/fixture.ts:stream']){assert.throws(()=>physicalApi.inspectSyntheticFile(physical,p));passed++}
fs.symlinkSync(path.join(physical,'Source'),path.join(physical,'linked'),'junction')
assert.throws(()=>physicalApi.inspectSyntheticFile(physical,'linked/fixture.ts'),/without links/);passed++
assert.throws(()=>physicalApi.inspectSyntheticFile(physical,'linked'),/without links/);passed++
assert.throws(()=>physicalApi.inspectSyntheticFile(physical,'Source'),/must be regular/);passed++
// Review binding shares the physical guard; status is never read or hashed.
fs.mkdirSync(path.join(physical,'docs'),{recursive:true})
fs.writeFileSync(path.join(physical,'AGENTS.md'),'synthetic rules')
fs.writeFileSync(path.join(physical,'docs/PRODUCT-INTEGRITY.md'),'synthetic integrity rules')
const read=p=>{assert.notEqual(p,'PROJECT_STATE.md');return physicalApi.inspectSyntheticFile(physical,p)}
const reviews=['AGENTS.md','docs/PRODUCT-INTEGRITY.md','PROJECT_STATE.md']
const binding=physicalApi.bindCandidateReview(reviews,read)
assert.equal(physicalApi.verifyCandidateReview(binding,read),2);passed++
fs.symlinkSync(path.join(physical,'Source'),path.join(physical,'docs/linked'),'junction')
assert.throws(()=>physicalApi.bindCandidateReview([...reviews,'docs/linked/fixture.ts'],read),/without links/);passed++
fs.writeFileSync(path.join(physical,'docs/Evidence.json'),'synthetic evidence')
assert.throws(()=>physicalApi.bindCandidateReview([...reviews,'docs/evidence.json'],read),/Non-canonical/);passed++
}
