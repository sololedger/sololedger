// Preparation only. Never creates approval, activates a candidate or moves pins.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,bindCandidateReview,verifyCandidateReview,productionRevision} from '../../../scripts/check-kan124-product-integrity.mjs'
const dir='docs/reviews/KAN-163',file=dir+'/candidate-manifest.json'
const base='65e49d98031e562246f06c65b1e7acc4117ed308',integrityTree='15c1c365156ef051f33d6a36fb86446fd0ea9583',integrityManifestSha256='bc1379db3c070fc5f56771ff98b6abdc1a3f206b19b72c8e3619b13357003654'
const changes=['package.json','src/lib/sieExport.ts','src/lib/sieImport.ts','src/lib/sieImportPayload.ts','src/lib/sieImportServer.ts','src/lib/sieParser.ts','supabase/migrations/20270102125412_kan163_sie_integrity.sql']
const reused=JSON.parse(fs.readFileSync(dir+'/reused-evidence.json','utf8')),verified=JSON.parse(fs.readFileSync(dir+'/verification.json','utf8'))
const reviews=['AGENTS.md','docs/PRODUCT-INTEGRITY.md','Architecture.md','docs/reviews/KAN-157/FINDINGS.md','docs/reviews/KAN-157/README.md','docs/reviews/KAN-157/sie.mjs','docs/reviews/KAN-157/local.mjs','docs/reviews/KAN-159-160/README.md','docs/reviews/KAN-153-5V/README.md',
 ...reused.evidence.map(x=>x.path),...verified.groups.filter(x=>x.evidence?.startsWith('coverage/')).map(x=>x.evidence),
 ...fs.readdirSync(dir).filter(p=>!['candidate-manifest.json','preparation.json'].includes(p)).map(p=>dir+'/'+p)]
const hash=b=>createHash('sha256').update(b).digest('hex'),git=(...args)=>execFileSync('git',args,{windowsHide:true,maxBuffer:80e6}),text=(...args)=>git(...args).toString('utf8').trim()
assert.equal(fs.realpathSync('.').toLowerCase(),'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(text('branch','--show-current'),'codex/KAN-163-sie-integrity');git('merge-base','--is-ancestor',base,'HEAD')
assert.equal(productionRevision,'4fd6b1b4ebf7be7200c2ad376e1815678d00a8c0');assert.equal(text('rev-parse',productionRevision+'^{tree}'),integrityTree)
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')), {})
const c=loadIntegrityContext(),basePaths=new Set(git('ls-tree','-r','-z','--name-only',base).toString().split('\0').filter(Boolean))
assert.equal(c.baselineFiles.size,454);assert.equal(c.currentFiles.size,455)
for(const [p,before] of c.baselineFiles){if(changes.includes(p))continue;const actual=c.readWorkingFile(p);assert(actual.equals(before)||(!before.includes(13)&&actual.equals(Buffer.from(before.toString().replaceAll('\n','\r\n')))),'Unexpected product delta: '+p)}
const proposed={version:3,issue:'KAN-163',baseRevision:base,baseTree:text('rev-parse',base+'^{tree}'),integrityRevision:productionRevision,integrityTree,integrityManifestSha256,
 files:changes.map(path=>{const before=c.baselineFiles.get(path),after=c.readWorkingFile(path);if(before){assert.deepEqual(before,git('cat-file','blob',base+':'+path));assert.notEqual(hash(before),hash(after))}else assert(!basePaths.has(path));return{operation:before?'modify':'add',path,beforeSha256:before?hash(before):null,afterSha256:hash(after)}}),
 supportFiles:[...c.supportPaths].sort().map(path=>({path,sha256:hash(c.readSupportFile(path))})),reviewFiles:bindCandidateReview([...new Set(reviews)]),
 migrationOrder:[...c.currentFiles].filter(p=>p.startsWith('supabase/migrations/')).sort().map(path=>({path,sha256:hash(c.readWorkingFile(path))})),
}
assert.equal(proposed.migrationOrder.length,104);assert.equal(proposed.migrationOrder.at(-1).path,changes.at(-1));verifyCandidateReview(proposed.reviewFiles)
if(process.argv[2]==='--freeze')fs.writeFileSync(file,JSON.stringify(proposed,null,2)+'\n');else assert.equal(process.argv[2],'--verify')
assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),proposed)
assert.throws(()=>verifyProductIntegrity(c),/Unapproved new protected file/)
assert.throws(()=>verifyCandidateIntegrity(c,fs.readFileSync(file)),/Candidate has no project-owner approval/)
const result={status:'PASS_PREPARATION_ONLY',manifest:file,manifestSha256:hash(fs.readFileSync(file)),baseRevision:base,productFiles:changes.length,supportFiles:proposed.supportFiles.length,reviewFiles:proposed.reviewFiles.length,protectedFiles:c.currentFiles.size,migrations:104,registry:'EMPTY',ordinaryGate:'DENIED_PRODUCT_CHANGE',candidateGate:'DENIED_NO_PROJECT_OWNER_APPROVAL',permanentReferenceChanged:false,candidateActivated:false}
if(process.argv[2]==='--freeze')fs.writeFileSync(dir+'/preparation.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
