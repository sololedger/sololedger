// Preparation only; no approval, activation, reference transition or publication.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,bindCandidateReview,verifyCandidateReview,productionRevision} from '../../../scripts/check-kan124-product-integrity.mjs'
const dir='docs/reviews/KAN-162',file=dir+'/candidate-manifest.json'
const base='c119d236cf74c2c6e4b57d6312a7c02108dd3486',integrityTree='b8fa9ec29755a15260b9d8fbd140a3a4e9c17377',integrityManifestSha256='c967587b3cfa9fc9ab4f5694ea4adea9359a9d96dd42dde6b093248bd6ce01a6'
const changes=['src/app/page.tsx','src/components/PeriodizedBookingReview.tsx','src/components/TransactionForm.tsx','src/lib/accountingService.ts','src/lib/periodizedBookingReview.ts','src/lib/standardBookingAttempt.ts','supabase/migrations/20270102075647_kan162_prepaid_payment_date.sql']
const reviews=['AGENTS.md','docs/PRODUCT-INTEGRITY.md','Architecture.md','docs/reviews/KAN-157/FINDINGS.md','docs/reviews/KAN-157/README.md','docs/reviews/KAN-157/local.mjs','coverage/kan153-5H/review-ea5d9540-d563-4414-a785-53010712b9c7/readonly.json',
 ...fs.readdirSync(dir).filter(p=>!['candidate-manifest.json','preparation.json'].includes(p)).map(p=>dir+'/'+p)]
const hash=b=>createHash('sha256').update(b).digest('hex'),git=(...args)=>execFileSync('git',args,{windowsHide:true,maxBuffer:80e6}),text=(...args)=>git(...args).toString('utf8').trim()
assert.equal(fs.realpathSync('.').toLowerCase(),'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(text('branch','--show-current'),'codex/KAN-162-prepaid-costs');git('merge-base','--is-ancestor',base,'HEAD')
assert.equal(productionRevision,'b389bdd03d48516ac117f5b64995ca0fa8adb564');assert.equal(text('rev-parse',productionRevision+'^{tree}'),integrityTree)
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')), {})
const c=loadIntegrityContext(),basePaths=new Set(git('ls-tree','-r','-z','--name-only',base).toString().split('\0').filter(Boolean))
assert.equal(c.baselineFiles.size,453);assert.equal(c.currentFiles.size,454)
for(const [p,before] of c.baselineFiles){if(changes.includes(p))continue;const actual=c.readWorkingFile(p);assert(actual.equals(before)||(!before.includes(13)&&actual.equals(Buffer.from(before.toString().replaceAll('\n','\r\n')))),'Unexpected product delta: '+p)}
const proposed={version:3,issue:'KAN-162',baseRevision:base,baseTree:text('rev-parse',base+'^{tree}'),integrityRevision:productionRevision,integrityTree,integrityManifestSha256,
 files:changes.map(path=>{const before=c.baselineFiles.get(path),after=c.readWorkingFile(path);if(before){assert.deepEqual(before,git('cat-file','blob',base+':'+path));assert.notEqual(hash(before),hash(after))}else assert(!basePaths.has(path));return{operation:before?'modify':'add',path,beforeSha256:before?hash(before):null,afterSha256:hash(after)}}),
 supportFiles:[...c.supportPaths].sort().map(path=>({path,sha256:hash(c.readSupportFile(path))})),reviewFiles:bindCandidateReview(reviews),
 migrationOrder:[...c.currentFiles].filter(p=>p.startsWith('supabase/migrations/')).sort().map(path=>({path,sha256:hash(c.readWorkingFile(path))})),
}
assert.equal(proposed.migrationOrder.length,103);assert.equal(proposed.migrationOrder.at(-1).path,changes.at(-1));verifyCandidateReview(proposed.reviewFiles)
if(process.argv[2]==='--freeze')fs.writeFileSync(file,JSON.stringify(proposed,null,2)+'\n');else assert.equal(process.argv[2],'--verify')
assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),proposed)
assert.throws(()=>verifyProductIntegrity(c),/Unapproved new protected file/)
assert.throws(()=>verifyCandidateIntegrity(c,fs.readFileSync(file)),/Candidate has no project-owner approval/)
const result={status:'PASS_PREPARATION_ONLY',manifest:file,manifestSha256:hash(fs.readFileSync(file)),productFiles:changes.length,protectedFiles:c.currentFiles.size,migrations:103,registry:'EMPTY',ordinaryGate:'DENIED_PRODUCT_CHANGE',candidateGate:'DENIED_NO_PROJECT_OWNER_APPROVAL',permanentReferenceChanged:false,candidateActivated:false}
if(process.argv[2]==='--freeze')fs.writeFileSync(dir+'/preparation.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
