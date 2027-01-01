// Preparation only. Never activates a candidate or changes integrity references.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,bindCandidateReview,verifyCandidateReview,productionRevision} from '../../../scripts/check-kan124-product-integrity.mjs'
const dir='docs/reviews/KAN-159-160',file=dir+'/candidate-manifest.json'
const base='07b0051a602e7a6fc4cb57dd543cf530df4548f0'
const integrityTree='60746206e372e0e7d776e8c0680b8087824888ad'
const integrityManifestSha256='a145b470f5f014606416752ae0051ebbf4547a10b32b6cb745fb9d764363863a'
const changes=['package.json','src/components/Momsrapport.tsx','src/components/OverviewCards.tsx','src/components/VatActionReviewDialog.tsx','src/lib/accountingService.ts','src/lib/calculations.ts','src/lib/dashboardVat.ts','src/lib/sieVatHistory.ts','src/lib/vatJournalPlan.ts','src/lib/vatReportAggregation.ts','src/lib/vatReportPresentation.ts','src/lib/vatReportService.ts','src/lib/vatRuntimeBooking.ts','src/lib/vatTreatmentDecision.ts','src/lib/withdrawalAssessment.ts','src/lib/vatDeclarationAmounts.ts','src/lib/vatOre.ts','supabase/migrations/20270101130000_kan159_vat_closing_rounding.sql']
const reviews=['AGENTS.md','docs/PRODUCT-INTEGRITY.md','Architecture.md',dir+'/README.md',dir+'/verification.json',dir+'/economic.json',dir+'/initial-focused.json',dir+'/final-focused.json',dir+'/lint.json',dir+'/live-originals.json',dir+'/prepare-sql.mjs',dir+'/prepare-candidate.mjs',dir+'/report-mobile.png',dir+'/report-desktop.png','docs/reviews/KAN-157/FINDINGS.md','docs/reviews/KAN-157/README.md','docs/reviews/KAN-153-5T/README.md']
const hash=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',args,{windowsHide:true,maxBuffer:80e6})
const text=(...args)=>git(...args).toString('utf8').trim()
assert.equal(fs.realpathSync('.').toLowerCase(),'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(text('branch','--show-current'),'codex/KAN-159-vat-rounding')
git('merge-base','--is-ancestor',base,'HEAD')
assert.equal(productionRevision,'60c997a872d25edf352397faad9b77c45a10c024')
assert.equal(text('rev-parse',productionRevision+'^{tree}'),integrityTree)
assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')), {})
const c=loadIntegrityContext(),basePaths=new Set(git('ls-tree','-r','-z','--name-only',base).toString().split('\0').filter(Boolean))
assert.equal(c.baselineFiles.size,449);assert.equal(c.currentFiles.size,452)
for(const [p,before] of c.baselineFiles){
 if(changes.includes(p))continue
 const actual=c.readWorkingFile(p)
 assert(actual.equals(before)||(!before.includes(13)&&actual.equals(Buffer.from(before.toString().replaceAll('\n','\r\n')))),'Unexpected product delta: '+p)
}
const proposed={version:3,issue:'KAN-159',baseRevision:base,baseTree:text('rev-parse',base+'^{tree}'),integrityRevision:productionRevision,integrityTree,integrityManifestSha256,
 files:changes.map(path=>{const before=c.baselineFiles.get(path),after=c.readWorkingFile(path);if(before){assert.deepEqual(before,git('cat-file','blob',base+':'+path));assert.notEqual(hash(before),hash(after))}else assert(!basePaths.has(path));return{operation:before?'modify':'add',path,beforeSha256:before?hash(before):null,afterSha256:hash(after)}}),
 supportFiles:[...c.supportPaths].sort().map(path=>({path,sha256:hash(c.readSupportFile(path))})),reviewFiles:bindCandidateReview(reviews),
 migrationOrder:[...c.currentFiles].filter(p=>p.startsWith('supabase/migrations/')).sort().map(path=>({path,sha256:hash(c.readWorkingFile(path))})),
}
assert.equal(proposed.migrationOrder.length,101)
assert.equal(proposed.migrationOrder.at(-1).path,changes.at(-1))
verifyCandidateReview(proposed.reviewFiles)
if(process.argv[2]==='--freeze')fs.writeFileSync(file,JSON.stringify(proposed,null,2)+'\n',{flag:'wx'})
else assert.equal(process.argv[2],'--verify')
assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),proposed)
assert.throws(()=>verifyProductIntegrity(c),/Unapproved new protected file/)
assert.throws(()=>verifyCandidateIntegrity(c,fs.readFileSync(file)),/Candidate has no project-owner approval/)
console.log(JSON.stringify({status:'PASS_PREPARATION_ONLY',manifest:file,manifestSha256:hash(fs.readFileSync(file)),productFiles:changes.length,protectedFiles:c.currentFiles.size,migrations:101,registry:'EMPTY',ordinaryGate:'DENIED_PRODUCT_CHANGE',candidateGate:'DENIED_NO_PROJECT_OWNER_APPROVAL',permanentReferenceChanged:false,candidateActivated:false},null,2))
