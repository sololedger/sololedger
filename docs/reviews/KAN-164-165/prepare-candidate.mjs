// Preparation only: never writes approvals, moves references or activates a candidate.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,bindCandidateReview,verifyCandidateReview,productionRevision} from '../../../scripts/check-kan124-product-integrity.mjs'
const dir='docs/reviews/KAN-164-165',file=dir+'/candidate-manifest.json'
const base='dabae2fc0f0c122175d9b08ea982f7c678096849'
const integrityTree='ad486fbb631af14f59d6a055ee2dc2a3e1dab415'
const integrityManifestSha256='8b62b9e298f20c3b6a6456631ef3b42a898aa14c12e857c5a02cdab7f913c545'
const changes=['package.json','src/app/page.tsx','src/components/ProfileSettings.tsx','src/hooks/useActionForms.ts','src/hooks/useAuth.ts','src/lib/profileSettingsDraft.ts','src/lib/profileSettingsPatch.ts']
const hash=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',args,{windowsHide:true,maxBuffer:80e6})
const text=(...args)=>git(...args).toString('utf8').trim()
assert.equal(fs.realpathSync('.').toLowerCase(),'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(text('branch','--show-current'),'codex/KAN-164-165-session-profile')
git('merge-base','--is-ancestor',base,'HEAD')
assert.equal(productionRevision,'62e78482b6537348eaabca087a004662d31366d5')
assert.equal(text('rev-parse',productionRevision+'^{tree}'),integrityTree)
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')), {})
const c=loadIntegrityContext(),basePaths=new Set(git('ls-tree','-r','-z','--name-only',base).toString().split('\0').filter(Boolean))
assert.equal(c.baselineFiles.size,455);assert.equal(c.currentFiles.size,456)
for(const [p,before] of c.baselineFiles){
  if(changes.includes(p))continue
  const actual=c.readWorkingFile(p)
  assert(actual.equals(before)||(!before.includes(13)&&actual.equals(Buffer.from(before.toString().replaceAll('\n','\r\n')))),'Unexpected product delta: '+p)
}
const verification=JSON.parse(fs.readFileSync(dir+'/verification.json','utf8'))
assert(verification.groups.every(g=>g.status==='PASS'))
for(const entry of [...verification.files,...verification.groups.map(g=>({path:g.evidence,sha256:g.sha256})),{path:verification.lint.evidence,sha256:verification.lint.sha256},{path:verification.before.profile.evidence,sha256:verification.before.profile.sha256}])assert.equal(hash(fs.readFileSync(entry.path)),entry.sha256,'Verification bytes changed: '+entry.path)
const reviews=['AGENTS.md','docs/PRODUCT-INTEGRITY.md','Architecture.md','PROJECT_STATE.md',
  'docs/reviews/KAN-156/README.md','docs/reviews/KAN-157/FINDINGS.md','docs/reviews/KAN-157/README.md','docs/reviews/KAN-157/session.mjs',
  ...fs.readdirSync('coverage/kan164-165').map(p=>'coverage/kan164-165/'+p),
  ...fs.readdirSync(dir).filter(p=>!['candidate-manifest.json','preparation.json'].includes(p)).map(p=>dir+'/'+p)]
const proposed={version:3,issue:'KAN-164-165',baseRevision:base,baseTree:text('rev-parse',base+'^{tree}'),integrityRevision:productionRevision,integrityTree,integrityManifestSha256,
  files:changes.map(path=>{
    const before=c.baselineFiles.get(path),after=c.readWorkingFile(path)
    if(before){assert.deepEqual(before,git('cat-file','blob',base+':'+path));assert.notEqual(hash(before),hash(after))}
    else assert(!basePaths.has(path))
    return{operation:before?'modify':'add',path,beforeSha256:before?hash(before):null,afterSha256:hash(after)}
  }),
  supportFiles:[...c.supportPaths].sort().map(path=>({path,sha256:hash(c.readSupportFile(path))})),
  reviewFiles:bindCandidateReview([...new Set(reviews)]),
  migrationOrder:[...c.currentFiles].filter(p=>p.startsWith('supabase/migrations/')).sort().map(path=>({path,sha256:hash(c.readWorkingFile(path))})),
}
verifyCandidateReview(proposed.reviewFiles)
assert.equal(proposed.migrationOrder.length,104)
assert(proposed.supportFiles.some(f=>f.path==='scripts/test-product-server-candidate-integrity.mjs'))
if(process.argv[2]==='--freeze')fs.writeFileSync(file,JSON.stringify(proposed,null,2)+'\n')
else assert.equal(process.argv[2],'--verify')
assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),proposed)
assert.throws(()=>verifyProductIntegrity(c),/Unapproved new protected file/)
assert.throws(()=>verifyCandidateIntegrity(c,fs.readFileSync(file)),/Candidate has no project-owner approval/)
const result={status:'PASS_PREPARATION_ONLY',version:3,manifest:file,manifestSha256:hash(fs.readFileSync(file)),baseRevision:base,baseTree:proposed.baseTree,integrityTree,integrityManifestSha256,productFiles:changes.length,supportFiles:proposed.supportFiles.length,reviewFiles:proposed.reviewFiles.length,protectedFiles:c.currentFiles.size,migrations:104,newMigrations:0,registry:'EMPTY',ordinaryGate:'DENIED_PRODUCT_CHANGE',candidateGate:'DENIED_NO_PROJECT_OWNER_APPROVAL',permanentReferenceChanged:false,candidateActivated:false}
if(process.argv[2]==='--freeze')fs.writeFileSync(dir+'/preparation.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
