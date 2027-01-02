// Test infrastructure only: fixed approved Git revision/tree/manifest.
// Never updates its own pins or derives approval from HEAD/working files.
// Unknown, missing and changed protected files fail closed.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const readCandidateApprovals=()=>JSON.parse(readRegularFile(fs.realpathSync(process.cwd()),'scripts/product-candidate-approvals.json').toString('utf8'))

// Historical export name retained for callers. This pins the explicitly
// approved local product checkpoint; it does not assert a Production release.
export const productionRevision='82fee4fa4e786ed3445f13282ccd7e07f8d017ae'
const productionTree='516eee86750cfe35653ac232c9b7f227858f9a40'
const manifestHash='9f67454f23abfc602c302beaf7578720a28ffded2ad5ce380dea6cd9fad831e1'
const protectedFileCount=456
const kan122='supabase/migrations/20261031133758_kan122_closed_year_boundary.sql'
const kan122Hash='ccea0bda6cad36470d81a1dfcf8613933eaf2c123525240ec5970863b0cf01de'
const migration='supabase/migrations/20261031204304_kan124_generic_vat_correction_guard.sql'
const kan124Hash='b7bef556583827457303d6a129e0c618ef2de984378645b7e38d03f2d97d5e90'
// Previously reviewed KAN-145 artifact: mandatory exact LF bytes, not a general exception.
const requiredMigration='supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql'
const requiredMigrationHash='1e3d75e7578d6d5e8a60bb725d27b5e8b97c156806d467b03235cfe4f501c64d'
const approved=new Map()
const scopes=['src','supabase','package.json','package-lock.json','next.config.ts','next.config.js','next.config.mjs','tsconfig.json','eslint.config.mjs','.gitignore']
const hash=b=>createHash('sha256').update(b).digest('hex')
// Exact Git bytes or whole-file LF -> CRLF only. Mixed/lone CR is rejected.
const matchesBaseline=(actual,baseline)=>{
 if(actual.equals(baseline))return true
 const text=baseline.toString('utf8')
 return !text.includes('\r')&&Buffer.from(text).equals(baseline)&&
  actual.equals(Buffer.from(text.replaceAll('\n','\r\n')))
}
const verifyBaseline=baselineFiles=>{
 assert.equal(baselineFiles.size,protectedFileCount,'Protected baseline file count changed')
 const manifest=[...baselineFiles].sort(([a],[b])=>Buffer.compare(Buffer.from(a),Buffer.from(b)))
  .map(([p,b])=>p+'\0'+hash(b)+'\n').join('')
 assert.equal(hash(Buffer.from(manifest)),manifestHash,'Protected baseline manifest changed')
 assert.equal(hash(baselineFiles.get(kan122)),kan122Hash,'KAN122 differs in accepted Git baseline')
 assert.equal(hash(baselineFiles.get(migration)),kan124Hash,'KAN124 differs in accepted Git baseline')
 assert.equal(approved.size,0,'Local product exceptions are not approved')
}
const paths=b=>b.toString('utf8').split('\0').filter(Boolean)
const configPaths=new Set(scopes.filter(p=>p!=='src'&&p!=='supabase'))
const digestPattern=/^[a-f0-9]{64}$/
const sourcePath=p=>/^src\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:ts|tsx|css)$/.test(p)
const migrationPath=p=>/^supabase\/migrations\/\d{14}_[a-z0-9_]+\.sql$/.test(p)
const edgePath=p=>/^supabase\/functions\/[a-z0-9][a-z0-9-]*\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.ts$/.test(p)
const supportPath=p=>/^(?:scripts\/[A-Za-z0-9_-]+\.(?:mjs|json|ts|tsx)|tests\/fixtures\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:mjs|json|ts|tsx))$/.test(p)&&p!=='scripts/product-candidate-approvals.json'
const assertUniquePaths=items=>{
 const seen=new Set()
 for(const p of items){assert.equal(typeof p,'string','Exact pathname required');const key=p.toLowerCase();assert(!seen.has(key),'Duplicate or case-aliased path: '+p);seen.add(key)}
}
// Every physical segment must retain its exact spelling and be a regular path.
// This rejects symlinks/junctions, Windows case aliases and alternate data streams.
function readRegularFile(root,p){
 assert(typeof p==='string'&&!p.includes('\\')&&!p.includes(':')&&!path.isAbsolute(p),'Invalid bound path')
 const parts=p.split('/');assert(parts.every(s=>s&&s!=='.'&&s!=='..'),'Invalid bound path')
 let current=root
 for(let i=0;i<parts.length;i++){
  assert(fs.readdirSync(current).includes(parts[i]),'Non-canonical or missing bound path: '+p)
  current=path.join(current,parts[i]);const stat=fs.lstatSync(current)
  assert(!stat.isSymbolicLink()&&(i===parts.length-1?stat.isFile():stat.isDirectory()),'Bound path must be regular, without links: '+p)
 }
 assert.equal(fs.realpathSync(current),current,'Bound path resolves outside its canonical location: '+p)
 return fs.readFileSync(current)
}

// KAN-156: bind decision evidence directly, without freezing administrative
// handoff. PROJECT_STATE.md is navigation/status only, never decision authority.
// Callers must inventory ALL decision inputs; no directory-wide exclusions.
const requiredReviewPaths=['AGENTS.md','docs/PRODUCT-INTEGRITY.md']
const reviewPath=p=>typeof p==='string'&&/^(?:AGENTS\.md|Architecture\.md|PROJECT_ARCHIVE\.md|docs\/[A-Za-z0-9_./-]+|coverage\/[A-Za-z0-9_./-]+)$/.test(p)&&
 p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/^(?:\.env|\.auth$|\.temp$|cli-home$)|pgpass|credential/i.test(s))
export function bindCandidateReview(reviewPaths,readFile=p=>readRegularFile(fs.realpathSync(process.cwd()),p)){
 assert(Array.isArray(reviewPaths),'Exact decision-input inventory required')
 assertUniquePaths(reviewPaths)
 const bound=reviewPaths.filter(p=>p!=='PROJECT_STATE.md')
 for(const p of bound)assert(reviewPath(p),'Invalid decision-input path: '+p)
 for(const p of requiredReviewPaths)assert(bound.includes(p),'Required decision input missing: '+p)
 return bound.sort().map(path=>({path,sha256:hash(readFile(path))}))
}
export function verifyCandidateReview(reviewFiles,readFile=p=>readRegularFile(fs.realpathSync(process.cwd()),p)){
 assert(Array.isArray(reviewFiles)&&reviewFiles.length>0,'Exact decision-input hashes required')
 assertUniquePaths(reviewFiles.map(f=>f.path))
 assert(!reviewFiles.some(f=>f.path==='PROJECT_STATE.md'),'Administrative handoff must stay outside decision binding')
 const actual=bindCandidateReview(reviewFiles.map(f=>f.path),readFile)
 assert.deepEqual(reviewFiles,actual,'Candidate decision-input inventory or raw bytes changed')
 return actual.length
}

export function loadIntegrityContext(){
 assert.equal(execFileSync('git',['rev-parse',productionRevision+'^{tree}'],{encoding:'utf8'}).trim(),productionTree,'Accepted Git tree changed')
 const baselinePaths=paths(execFileSync('git',['ls-tree','-r','-z','--name-only',productionRevision,'--',...scopes]))
 assert(baselinePaths.length>0,'Production Git baseline is missing')
 assert(baselinePaths.every(p=>!/[\r\n]/.test(p)),'Unexpected baseline pathname')
 const batch=spawnSync('git',['cat-file','--batch'],{input:baselinePaths.map(p=>productionRevision+':'+p+'\n').join(''),maxBuffer:80e6,windowsHide:true})
 assert.equal(batch.status,0,'Cannot read accepted baseline')
 const baselineFiles=new Map();let offset=0
 for(const p of baselinePaths){const end=batch.stdout.indexOf(10,offset);const header=batch.stdout.subarray(offset,end).toString();assert.match(header,/^[a-f0-9]+ blob \d+$/);const size=Number(header.split(' ')[2]);baselineFiles.set(p,batch.stdout.subarray(end+1,end+1+size));offset=end+size+2}
 assert.equal(offset,batch.stdout.length)
 verifyBaseline(baselineFiles)
 const root=fs.realpathSync(process.cwd())
 const supportPaths=new Set(paths(execFileSync('git',['ls-files','-z','--cached','--others','--','scripts','tests/fixtures'])).filter(supportPath))
 const currentFiles=new Set(paths(execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard','--',...scopes])))
 // Ignoring a new source in .gitignore must not hide it from product integrity.
 const sourcePaths=paths(execFileSync('git',['ls-files','-z','--cached','--others','--','src']))
 for(const p of sourcePaths)currentFiles.add(p)
 // SQL/Edge sources must not disappear behind an ignore rule either. Generated
 // CLI state outside these two source directories is not added to the scope.
 const serverPaths=paths(execFileSync('git',['ls-files','-z','--cached','--others','--','supabase/migrations','supabase/functions']))
 for(const p of serverPaths)currentFiles.add(p)
 return {baselineFiles,currentFiles,supportPaths,readWorkingFile:p=>readRegularFile(root,p),readSupportFile:p=>readRegularFile(root,p)}
}

function verifyWorkingProduct({baselineFiles,currentFiles,readWorkingFile},changes=new Map()){
 verifyBaseline(baselineFiles)
 const all=new Set([...baselineFiles.keys(),...currentFiles,...changes.keys(),requiredMigration])
 assertUniquePaths(all)
 // Reject unknown paths BEFORE reading them, including untracked protected files.
 for(const p of all)assert(baselineFiles.has(p)||p===requiredMigration||changes.get(p)?.operation==='add','Unapproved new protected file: '+p)
 for(const p of all){
  let actual;try{actual=readWorkingFile(p)}catch{assert.fail('Missing protected product file: '+p)}
  if(changes.has(p))assert.equal(hash(actual),changes.get(p).afterSha256,'Candidate product bytes changed: '+p)
  else if(p===requiredMigration)assert.equal(hash(actual),requiredMigrationHash,'Required migration hash changed: '+p)
  else assert(matchesBaseline(actual,baselineFiles.get(p)),'Protected product file changed: '+p)
 }
 return {productionRevision,productionTree,manifestHash,protectedFiles:all.size,approvedChanges:[],kan122Unchanged:true,kan124Unchanged:true,requiredMigration:{file:requiredMigration,sha256:requiredMigrationHash}}
}
export function verifyProductIntegrity(context){return verifyWorkingProduct(context)}
// Approval is deliberately separate from the proposed manifest. This registry
// stays empty until the project owner approves exact bytes and an expiry. A
// manifest, CLI flag, environment variable or current HEAD cannot approve itself.
export function verifyCandidateIntegrity(context,manifestBytes){
 verifyBaseline(context.baselineFiles)
 const candidate=JSON.parse(manifestBytes.toString('utf8'))
 const candidateApprovals=readCandidateApprovals()
 const approval=Object.hasOwn(candidateApprovals,candidate.issue)?candidateApprovals[candidate.issue]:null
 assert(approval,'Candidate has no project-owner approval')
 const digest=hash(manifestBytes)
 assert.equal(digest,approval.manifestSha256,'Candidate manifest differs from approval')
 const utc=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value
 assert(utc(approval.approvedAt)&&utc(approval.expiresAt),'Approval requires exact UTC approvedAt and expiresAt')
 const now=Date.now(),start=Date.parse(approval.approvedAt),end=Date.parse(approval.expiresAt)
 assert(start<=now&&end>now&&end>start&&end-start<=24*60*60*1000,'Approval window must be current and at most 24 hours')
 assert(candidate.version===1||candidate.version===2||candidate.version===3,'Unsupported candidate manifest')
 assert.equal(candidate.integrityRevision,productionRevision,'Candidate integrity reference changed')
 assert.match(candidate.baseRevision,/^[a-f0-9]{40}$/,'Exact candidate base required')
 const baseType=execFileSync('git',['cat-file','-t',candidate.baseRevision],{encoding:'utf8',stdio:'pipe',windowsHide:true}).trim()
 assert.equal(baseType,'commit','Candidate base is not an exact commit')
 if(candidate.version===3){
  assert.equal(candidate.integrityTree,productionTree,'Candidate integrity tree changed')
  assert.equal(candidate.integrityManifestSha256,manifestHash,'Candidate integrity manifest changed')
  assert.match(candidate.baseTree,/^[a-f0-9]{40}$/,'Exact candidate base tree required')
  assert.equal(execFileSync('git',['rev-parse',candidate.baseRevision+'^{tree}'],{encoding:'utf8',windowsHide:true}).trim(),candidate.baseTree,'Candidate work base tree changed')
 }
 assert(Array.isArray(candidate.files)&&candidate.files.length>0,'Candidate files required')
 assertUniquePaths(candidate.files.map(file=>file.path))
 const basePaths=new Set(paths(execFileSync('git',['ls-tree','-r','-z','--name-only',candidate.baseRevision,'--',...scopes])))
 const changes=new Map()
 for(const file of candidate.files){
  const legacy=candidate.version===1,operation=legacy?'modify':file.operation
  assert(legacy?/^src\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:ts|tsx)$/.test(file.path):sourcePath(file.path)||configPaths.has(file.path)||(candidate.version===3&&(migrationPath(file.path)||edgePath(file.path))),'Invalid candidate product path')
  assert(operation==='modify'||operation==='add','Unsupported candidate operation')
  if(candidate.version===3)assert(context.currentFiles.has(file.path),'Candidate file missing from working inventory')
  if(migrationPath(file.path)){
   assert.equal(operation,'add','Existing migrations remain immutable')
   assert(![kan122,migration,requiredMigration].includes(file.path),'Locked migration cannot be a candidate')
  }
  assert.equal(typeof file.afterSha256,'string');assert.match(file.afterSha256,digestPattern)
  if(operation==='add'){
   assert.equal(file.beforeSha256,null,'Added file must have no before hash')
   const folded=file.path.toLowerCase()
   assert(![...context.baselineFiles.keys(),...basePaths].some(p=>p.toLowerCase()===folded),'Added file already exists in a base')
   assert(context.currentFiles.has(file.path),'Added file missing from working inventory')
  }else{
   assert(context.baselineFiles.has(file.path),'Unknown candidate path')
   assert.equal(typeof file.beforeSha256,'string');assert.match(file.beforeSha256,digestPattern)
   assert.notEqual(file.beforeSha256,file.afterSha256,'Candidate must change listed file')
   assert.equal(hash(context.baselineFiles.get(file.path)),file.beforeSha256,'Candidate before hash differs from integrity reference')
   const before=execFileSync('git',['cat-file','blob',candidate.baseRevision+':'+file.path],{maxBuffer:10e6,windowsHide:true})
   assert.equal(hash(before),file.beforeSha256,'Candidate before hash differs from work base')
  }
  changes.set(file.path,{operation,afterSha256:file.afterSha256})
 }
 // One policy for both modes: unchanged files stay strict; every approved change
 // and addition is checked by exact raw bytes. No file is masked or ignored.
 const strict=verifyWorkingProduct(context,changes)
 if(candidate.version===3){
  // Full active migration inventory, not merely the new tail. Raw hashes bind
  // even otherwise accepted baseline line endings; versions must be unique.
  const migrationFiles=[...new Set([...context.baselineFiles.keys(),...context.currentFiles,requiredMigration])].filter(p=>p.startsWith('supabase/migrations/')).sort()
  assert(migrationFiles.every(migrationPath),'Non-canonical migration pathname')
  const versions=migrationFiles.map(p=>p.slice('supabase/migrations/'.length, 'supabase/migrations/'.length+14))
  assert.equal(new Set(versions).size,versions.length,'Duplicate migration version')
  const baseMigrations=[...new Set([...context.baselineFiles.keys(),...basePaths,requiredMigration])].filter(p=>p.startsWith('supabase/migrations/'))
  assert(baseMigrations.every(migrationPath),'Non-canonical base migration pathname')
  const lastBaseVersion=baseMigrations.map(p=>p.slice('supabase/migrations/'.length, 'supabase/migrations/'.length+14)).sort().at(-1)
  for(const [p,change]of changes)if(migrationPath(p))assert(change.operation==='add'&&p.slice('supabase/migrations/'.length,'supabase/migrations/'.length+14)>lastBaseVersion,'Candidate migrations must append after both bases and locks')
  assert(Array.isArray(candidate.migrationOrder),'Exact migration order required')
  assert.deepEqual(candidate.migrationOrder,migrationFiles.map(p=>({path:p,sha256:hash(context.readWorkingFile(p))})),'Candidate migration order or raw bytes changed')
 }
 assert(Array.isArray(candidate.supportFiles)&&candidate.supportFiles.length>0,'Reviewable control/test hashes required')
 assertUniquePaths(candidate.supportFiles.map(file=>file.path))
 const support=new Set()
 for(const file of candidate.supportFiles){
  assert(candidate.version===1?/^scripts\/[A-Za-z0-9_-]+\.(?:mjs|json)$/.test(file.path)&&file.path!=='scripts/product-candidate-approvals.json':supportPath(file.path),'Invalid candidate support path')
  support.add(file.path)
  assert.equal(typeof file.sha256,'string');assert.match(file.sha256,digestPattern)
  assert.equal(hash((context.readSupportFile??(p=>readRegularFile(fs.realpathSync(process.cwd()),p)))(file.path)),file.sha256,'Candidate control/test bytes changed: '+file.path)
 }
 for(const file of ['scripts/check-kan124-product-integrity.mjs','scripts/test-ne-ux.mjs'])assert(support.has(file),'Required control/test hash missing: '+file)
 if(candidate.version>=2){
  assert(context.supportPaths instanceof Set,'Complete support inventory required')
  assertUniquePaths(context.supportPaths)
  assert.deepEqual([...support].sort(),[...context.supportPaths].sort(),'Candidate support inventory incomplete or unknown')
  assert(support.has('scripts/test-product-candidate-integrity.mjs'),'Candidate mechanism test hash required')
  if(candidate.version===3)assert(support.has('scripts/test-product-server-candidate-integrity.mjs'),'Server candidate mechanism test hash required')
  verifyCandidateReview(candidate.reviewFiles,context.readSupportFile)
 }
 return {...strict,mode:'candidate',issue:candidate.issue,manifestSha256:digest,expiresAt:approval.expiresAt,approvedChanges:[...changes.keys()]}
}
export function checkProductIntegrity(options={}){
 const context=loadIntegrityContext()
 return options.candidateManifestPath
  ?verifyCandidateIntegrity(context,fs.readFileSync(options.candidateManifestPath))
  :verifyProductIntegrity(context)
}

if(import.meta.url.startsWith('file:')&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),candidateIndex=args.indexOf('--candidate')
 if(candidateIndex!==-1){
  assert.equal(args.length,2,'Use only --candidate <approved manifest>')
  assert.equal(candidateIndex,0,'Use --candidate <approved manifest>')
  assert(args[1],'Candidate manifest path required')
  console.log(JSON.stringify(checkProductIntegrity({candidateManifestPath:args[1]})))
  process.exit(0)
 }
 assert(args.every(arg=>arg==='--self-test'),'Unknown integrity option')
 const context=loadIntegrityContext(),result=verifyProductIntegrity(context)
 if(process.argv.includes('--self-test')){
  // All mutations stay in memory; no protected files or Git objects are written.
  const synthetic={...context,readWorkingFile:p=>p===requiredMigration?context.readWorkingFile(p):context.baselineFiles.get(p)}
  const altered=(file,change)=>({...synthetic,readWorkingFile:p=>p===file?change(synthetic.readWorkingFile(p)):synthetic.readWorkingFile(p)})
  verifyProductIntegrity(synthetic)
  for(const change of [b=>Buffer.concat([b,Buffer.from('\n-- changed\n')]),b=>Buffer.from(b.toString().replace('REVOKE','GRANT')),b=>Buffer.from(b.toString().replaceAll('\n','\r\n'))]){
   assert.throws(()=>verifyProductIntegrity(altered(requiredMigration,change)),/Required migration hash changed/)
  }
  assert.throws(()=>verifyProductIntegrity({...synthetic,currentFiles:new Set([...context.currentFiles].filter(p=>p!==requiredMigration)),readWorkingFile:p=>{if(p===requiredMigration)throw Error('ENOENT');return synthetic.readWorkingFile(p)}}),/Missing protected product file/)
  const renamed=requiredMigration.replace('_kan145_','_renamed_kan145_')
  assert.throws(()=>verifyProductIntegrity({...synthetic,currentFiles:new Set([...context.currentFiles,renamed]),readWorkingFile:p=>{assert.notEqual(p,renamed,'Must not read unknown file');return synthetic.readWorkingFile(p)}}),/Unapproved new protected file/)
  let converted=0,mixed=0
  for(const [file,bytes] of context.baselineFiles){
   const changedError=file===requiredMigration?/Required migration hash changed/:/Protected product file changed/
   assert.throws(()=>verifyProductIntegrity(altered(file,b=>Buffer.concat([b,Buffer.from('\n// unauthorized edit\n')]))),changedError)
   assert.throws(()=>verifyProductIntegrity({...synthetic,currentFiles:new Set([...context.currentFiles].filter(p=>p!==file)),readWorkingFile:p=>{if(p===file)throw Error('ENOENT');return synthetic.readWorkingFile(p)}}),/Missing protected product file/)
   const text=bytes.toString('utf8')
   if(file!==requiredMigration&&!text.includes('\r')&&Buffer.from(text).equals(bytes)&&text.includes('\n')){
    verifyProductIntegrity(altered(file,b=>Buffer.from(b.toString().replaceAll('\n','\r\n'))));converted++
    assert.throws(()=>verifyProductIntegrity(altered(file,b=>Buffer.concat([b,Buffer.from('\r')]))),/Protected product file changed/)
    if(text.indexOf('\n')!==text.lastIndexOf('\n')){
     assert.throws(()=>verifyProductIntegrity(altered(file,b=>Buffer.from(b.toString().replace('\n','\r\n')))),/Protected product file changed/);mixed++
    }
   }
  }
  for(const scope of scopes){
   const unexpected=['src','supabase'].includes(scope)?scope+'/unauthorized-file.ts':scope+'.unauthorized'
   assert.throws(()=>verifyProductIntegrity({...synthetic,currentFiles:new Set([...context.currentFiles,unexpected]),readWorkingFile:p=>{assert.notEqual(p,unexpected,'Must not read unknown file');return synthetic.readWorkingFile(p)}}),/Unapproved new protected file/)
  }
  const file='src/lib/resultEngine.ts'
  const forged=new Map(context.baselineFiles);forged.set(file,Buffer.concat([forged.get(file),Buffer.from('unauthorized')]))
  assert.throws(()=>verifyProductIntegrity({...synthetic,baselineFiles:forged,readWorkingFile:p=>forged.get(p)}),/Protected baseline manifest changed/)
  const removed=new Map(context.baselineFiles);removed.delete(file)
  assert.throws(()=>verifyProductIntegrity({...synthetic,baselineFiles:removed}),/Protected baseline file count changed/)
  // Matching forged working bytes or a caller's HEAD label cannot approve a baseline.
  assert.throws(()=>verifyProductIntegrity({...synthetic,productionRevision:'HEAD',baselineFiles:forged}),/Protected baseline manifest changed/)
  // Exercise incorrect pins in isolated in-memory module copies, never on disk.
  const source=fs.readFileSync(fileURLToPath(import.meta.url),'utf8')
  // data: modules cannot resolve the real relative JSON import. The isolated
  // negative probes get an empty registry, never a saved approval or bypass.
  const isolatedSource=source.replace("const readCandidateApprovals=()=>JSON.parse(readRegularFile(fs.realpathSync(process.cwd()),'scripts/product-candidate-approvals.json').toString('utf8'))",'const readCandidateApprovals=()=>Object.freeze({})')
  for(const [pin,replacement,error] of [
   [productionRevision,'6cbba7b8437d6424de408882408583054e0bd802',/Accepted Git tree changed/],
   [productionTree,'0'.repeat(40),/Accepted Git tree changed/],
   [manifestHash,'0'.repeat(64),/Protected baseline manifest changed/],
  ]){
   const isolatedModule=await import('data:text/javascript;base64,'+Buffer.from(isolatedSource.replace(pin,replacement)).toString('base64'))
   assert.throws(()=>isolatedModule.loadIntegrityContext(),error)
  }
  const wrongHash=await import('data:text/javascript;base64,'+Buffer.from(isolatedSource.replace(requiredMigrationHash,'0'.repeat(64))).toString('base64'))
  assert.throws(()=>wrongHash.verifyProductIntegrity(synthetic),/Required migration hash changed/)
  const checkerSource=source.slice(0,source.indexOf('\nif(import.meta.url'))
  assert.doesNotMatch(checkerSource,/fs\.(?:write|append|rename|unlink|rm|mkdir)|git[^\n]*\b(?:update-ref|commit|add|checkout|switch)\b/,'Integrity check must remain read-only')
  console.log(JSON.stringify({status:'PASS',changedRejected:protectedFileCount,missingRejected:protectedFileCount,exactGitAccepted:true,crlfAccepted:converted,mixedRejected:mixed,newPathRejected:scopes.length,forgedBaselineRejected:true,incorrectPinsRejected:3,requiredMigrationAccepted:true,requiredMigrationChangesRejected:3,requiredMigrationMissingRejected:true,renamedMigrationRejectedBeforeRead:true,incorrectRequiredHashRejected:true,readOnly:true}))
 }
 console.log(JSON.stringify(result))
}
