// Read-only preparation checks apart from one explicit, non-overwriting freeze.
// Uses the existing V3 format and real gate; never writes an approval or pin.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {loadIntegrityContext,verifyProductIntegrity,verifyCandidateIntegrity,bindCandidateReview,verifyCandidateReview,productionRevision} from '../../../scripts/check-kan124-product-integrity.mjs'

const dir='docs/reviews/KAN-158',file=dir+'/candidate-manifest.json'
const base='f3b0f931baee055a1be8855367ef8e80bd9248a5'
const integrityTree='fda59ad500f1bd76a88e95577e13c37ec2303a25'
const integrityManifestSha256='7d5446ecfd5f3f90e94638ffb1d7444d709507cff9912e2a713c192a26c009b3'
const changes=['src/components/FixedAssetsPanel.tsx','src/lib/fixedAssets.ts','supabase/migrations/20270101103000_kan158_fixed_asset_rules_2027.sql']
const reviews=[
  'AGENTS.md','docs/PRODUCT-INTEGRITY.md','Architecture.md',
  dir+'/README.md',dir+'/prepare-candidate.mjs',dir+'/economic.json',dir+'/verification.json',
  dir+'/missing-rule-2027-mobile.png',dir+'/live-fzxqiqenqjzhlyxxpvhg.json',dir+'/live-wbaxmuvudpnkvuliicuy.json',
  'docs/reviews/KAN-157/FINDINGS.md','docs/reviews/KAN-157/README.md','docs/reviews/KAN-157/REPORT.md',
  'docs/reviews/KAN-157/ACCEPTANCE.md','docs/reviews/KAN-157/local.mjs','docs/reviews/KAN-157/helar.mjs',
  'docs/reviews/KAN-153-5W/README.md','docs/reviews/KAN-153-5W/verification.json','docs/reviews/KAN-153-5W/5W1-TECHNICAL-CONTRACT.md',
  'docs/reviews/KAN-153-9C2/README.md','docs/reviews/KAN-153-9C2/verification.json',
  'docs/reviews/KAN-156/README.md','docs/reviews/KAN-156/verification.json',
  'docs/reviews/KAN-155-D/README.md','docs/reviews/KAN-155-D/permanent-reference.json',
  'coverage/kan158/economic.json',
]
const hash=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',args,{windowsHide:true,maxBuffer:80e6})
const text=(...args)=>git(...args).toString('utf8').trim()
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
assert.equal(fs.realpathSync('.').toLowerCase(),'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(text('branch','--show-current'),'codex/KAN-158-inventory-rules-2027')
git('merge-base','--is-ancestor',base,'HEAD')
assert.equal(text('cat-file','-t',base),'commit')
assert.equal(productionRevision,'2ef5b15bc9aeb0915a23eae248c1f89d73dc72ef')
assert.equal(text('rev-parse',productionRevision+'^{tree}'),integrityTree)
assert.deepEqual(json('scripts/product-candidate-approvals.json'),{})
const c=loadIntegrityContext(),basePaths=new Set(git('ls-tree','-r','-z','--name-only',base).toString().split('\0').filter(Boolean))
assert.equal(c.baselineFiles.size,448)
assert.equal(c.currentFiles.size,449)
assert.deepEqual([...c.currentFiles].filter(p=>!c.baselineFiles.has(p)),[changes[2]])
// Preparatory preservation comparison only. No replacement/masked gate context.
for(const [p,before] of c.baselineFiles) {
  if(changes.includes(p))continue
  const actual=c.readWorkingFile(p)
  assert(actual.equals(before)||(!before.includes(13)&&actual.equals(Buffer.from(before.toString().replaceAll('\n','\r\n')))),'Unexpected product delta: '+p)
}
const proposed={version:3,issue:'KAN-158',baseRevision:base,baseTree:text('rev-parse',base+'^{tree}'),
  integrityRevision:productionRevision,integrityTree,integrityManifestSha256,
  files:changes.map(path=>{
    const before=c.baselineFiles.get(path),after=c.readWorkingFile(path)
    if(before){assert.deepEqual(before,git('cat-file','blob',base+':'+path));assert.notEqual(hash(before),hash(after))}
    else assert(!basePaths.has(path))
    return{operation:before?'modify':'add',path,beforeSha256:before?hash(before):null,afterSha256:hash(after)}
  }),
  supportFiles:[...c.supportPaths].sort().map(path=>({path,sha256:hash(c.readSupportFile(path))})),
  reviewFiles:bindCandidateReview(reviews),
  migrationOrder:[...c.currentFiles].filter(p=>p.startsWith('supabase/migrations/')).sort().map(path=>({path,sha256:hash(c.readWorkingFile(path))})),
}
assert.equal(proposed.migrationOrder.length,100)
assert.equal(new Set(proposed.migrationOrder.map(x=>x.path.slice(20,34))).size,100)
assert.equal(proposed.migrationOrder.at(-1).path,changes[2])
assert.deepEqual(fs.readFileSync(dir+'/economic.json'),fs.readFileSync('coverage/kan158/economic.json'))
assert.equal(json(dir+'/economic.json').result.length,24)
verifyCandidateReview(proposed.reviewFiles)
if(process.argv[2]==='--freeze') {
  assert.equal(process.argv.length,3)
  fs.writeFileSync(file,JSON.stringify(proposed,null,2)+'\n',{flag:'wx'})
} else assert.equal(process.argv[2],'--verify')
assert.deepEqual(json(file),proposed,'Frozen product/support/review bytes or inventory changed')
assert.throws(()=>verifyProductIntegrity(c),/Unapproved new protected file/)
assert.throws(()=>verifyCandidateIntegrity(c,fs.readFileSync(file)),/Candidate has no project-owner approval/)
console.log(JSON.stringify({status:'PASS_PREPARATION_ONLY',manifest:file,manifestSha256:hash(fs.readFileSync(file)),
  productFiles:proposed.files.length,protectedFiles:c.currentFiles.size,supportFiles:proposed.supportFiles.length,
  reviewFiles:proposed.reviewFiles.length,migrations:100,registry:'EMPTY',
  ordinaryGate:'DENIED_PRODUCT_CHANGE',candidateGate:'DENIED_NO_PROJECT_OWNER_APPROVAL',
  permanentReferenceChanged:false,candidateActivated:false,databaseConnections:0},null,2))
