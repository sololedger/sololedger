// Synthetic in-memory candidates only. Never approves or tests the real KAN-141
// product candidate. Synthetic approvals exist only in isolated module copies.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,productionRevision} from './check-kan124-product-integrity.mjs'

const hash=b=>createHash('sha256').update(b).digest('hex')
const original=loadIntegrityContext()
const required='supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql'
const bytes=new Map(original.baselineFiles)
bytes.set(required,original.readWorkingFile(required))
const context={...original,readWorkingFile:p=>{assert(bytes.has(p),'Missing protected product file: '+p);return bytes.get(p)}}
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
const registryImport="import candidateApprovals from './product-candidate-approvals.json' with {type:'json'}"
assert(source.includes(registryImport))
const future=new Date(Date.now()+3600_000).toISOString()
let moduleId=0,passed=0
async function checker(c=candidate,approval={manifestSha256:hash(encode(c)),expiresAt:future}){
 const registry=approval?{[c.issue]:approval}:{}
 return import('data:text/javascript;base64,'+Buffer.from(source.replace(registryImport,'const candidateApprovals='+JSON.stringify(registry))+'\n// synthetic module '+moduleId++).toString('base64'))
}
async function rejected(label,c=candidate,ctx=working,approval){
 const api=await checker(c,approval)
 assert.throws(()=>api.verifyCandidateIntegrity(ctx,encode(c)),undefined,label);passed++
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
console.log(JSON.stringify({status:'PASS',candidateChecks:passed,strictChangedAndMissingRejected:original.baselineFiles.size,strictCrLfPreserved:true,realCandidateExecuted:false,realApprovalCreated:false,network:false,writes:false}))
