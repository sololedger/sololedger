// Preparation only. No activation, approval, reference change or publication.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,bindCandidateReview,verifyCandidateReview,productionRevision} from '../../../scripts/check-kan124-product-integrity.mjs'
const dir='docs/reviews/KAN-161',file=dir+'/candidate-manifest.json'
const base='f7c10c5e5214d6f9ec74f8a67b532ceb7bfefe96'
const integrityTree='241d760c538fedfe11707f860d6415e120e0da70'
const integrityManifestSha256='9bcd66128ab3d992c66295c9336597d73224fcda995f93aae28e09451e5428a8'
const changes=['src/components/CustomerInvoicesPanel.tsx','src/lib/customerInvoiceUi.ts','supabase/migrations/20270101180000_kan161_invoice_year_end_guards.sql']
const reviews=['AGENTS.md','docs/PRODUCT-INTEGRITY.md','Architecture.md','docs/reviews/KAN-157/FINDINGS.md','docs/reviews/KAN-157/README.md','docs/reviews/KAN-159-160/README.md',...['README.md','live-originals.json','local-originals.json','economic.json','yearlock.json','mutex.json','browser.json','advance-mobile.png','advance-desktop.png','prepare-candidate.mjs'].map(p=>dir+'/'+p)]
const hash=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',args,{windowsHide:true,maxBuffer:80e6})
const text=(...args)=>git(...args).toString('utf8').trim()
assert.equal(fs.realpathSync('.').toLowerCase(),'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(text('branch','--show-current'),'codex/KAN-161-invoice-year-end')
git('merge-base','--is-ancestor',base,'HEAD')
assert.equal(productionRevision,'faddc5b23997cec968a7fbb4192442934cbc5939')
assert.equal(text('rev-parse',productionRevision+'^{tree}'),integrityTree)
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')), {})
const c=loadIntegrityContext(),basePaths=new Set(git('ls-tree','-r','-z','--name-only',base).toString().split('\0').filter(Boolean))
assert.equal(c.baselineFiles.size,452);assert.equal(c.currentFiles.size,453)
for(const [p,before] of c.baselineFiles){
 if(changes.includes(p))continue
 const actual=c.readWorkingFile(p)
 assert(actual.equals(before)||(!before.includes(13)&&actual.equals(Buffer.from(before.toString().replaceAll('\n','\r\n')))),'Unexpected product delta: '+p)
}
const proposed={version:3,issue:'KAN-161',baseRevision:base,baseTree:text('rev-parse',base+'^{tree}'),integrityRevision:productionRevision,integrityTree,integrityManifestSha256,
 files:changes.map(path=>{const before=c.baselineFiles.get(path),after=c.readWorkingFile(path);if(before){assert.deepEqual(before,git('cat-file','blob',base+':'+path));assert.notEqual(hash(before),hash(after))}else assert(!basePaths.has(path));return{operation:before?'modify':'add',path,beforeSha256:before?hash(before):null,afterSha256:hash(after)}}),
 supportFiles:[...c.supportPaths].sort().map(path=>({path,sha256:hash(c.readSupportFile(path))})),reviewFiles:bindCandidateReview(reviews),
 migrationOrder:[...c.currentFiles].filter(p=>p.startsWith('supabase/migrations/')).sort().map(path=>({path,sha256:hash(c.readWorkingFile(path))})),
}
assert.equal(proposed.migrationOrder.length,102)
assert.equal(proposed.migrationOrder.at(-1).path,changes.at(-1))
verifyCandidateReview(proposed.reviewFiles)
if(process.argv[2]==='--freeze')fs.writeFileSync(file,JSON.stringify(proposed,null,2)+'\n')
else assert.equal(process.argv[2],'--verify')
assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),proposed)
assert.throws(()=>verifyProductIntegrity(c),/Unapproved new protected file/)
assert.throws(()=>verifyCandidateIntegrity(c,fs.readFileSync(file)),/Candidate has no project-owner approval/)
const result={status:'PASS_PREPARATION_ONLY',manifest:file,manifestSha256:hash(fs.readFileSync(file)),productFiles:changes.length,protectedFiles:c.currentFiles.size,migrations:102,registry:'EMPTY',ordinaryGate:'DENIED_PRODUCT_CHANGE',candidateGate:'DENIED_NO_PROJECT_OWNER_APPROVAL',permanentReferenceChanged:false,candidateActivated:false}
if(process.argv[2]==='--freeze')fs.writeFileSync(dir+'/preparation.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result,null,2))
