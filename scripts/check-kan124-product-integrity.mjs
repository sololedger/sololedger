// Test infrastructure only: fixed approved Git revision/tree/manifest.
// Never updates its own pins or derives approval from HEAD/working files.
// Unknown, missing and changed protected files fail closed.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'

export const productionRevision='6cbba7b8437d6424de408882408583054e0bd802'
const productionTree='54322902b8359a43af7b9e723b25ef408ea452d2'
const manifestHash='7f9739eca9f2f11b4f88c392976484d211f782d0810964c582c0d148a4c478a6'
const protectedFileCount=351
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
 return {baselineFiles,currentFiles:new Set(paths(execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard','--',...scopes]))),readWorkingFile:p=>fs.readFileSync(p)}
}

export function verifyProductIntegrity({baselineFiles,currentFiles,readWorkingFile}){
 verifyBaseline(baselineFiles)
 const all=new Set([...baselineFiles.keys(),...currentFiles,requiredMigration])
 // Reject unknown paths BEFORE reading them, including untracked protected files.
 for(const p of all)assert(baselineFiles.has(p)||p===requiredMigration,'Unapproved new protected file: '+p)
 for(const p of all){
  let actual;try{actual=readWorkingFile(p)}catch{assert.fail('Missing protected product file: '+p)}
  if(p===requiredMigration)assert.equal(hash(actual),requiredMigrationHash,'Required migration hash changed: '+p)
  else assert(matchesBaseline(actual,baselineFiles.get(p)),'Protected product file changed: '+p)
 }
 return {productionRevision,productionTree,manifestHash,protectedFiles:all.size,approvedChanges:[],kan122Unchanged:true,kan124Unchanged:true,requiredMigration:{file:requiredMigration,sha256:requiredMigrationHash}}
}
export function checkProductIntegrity(){return verifyProductIntegrity(loadIntegrityContext())}

if(import.meta.url.startsWith('file:')&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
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
   assert.throws(()=>verifyProductIntegrity(altered(file,b=>Buffer.concat([b,Buffer.from('\n// unauthorized edit\n')]))),/Protected product file changed/)
   assert.throws(()=>verifyProductIntegrity({...synthetic,currentFiles:new Set([...context.currentFiles].filter(p=>p!==file)),readWorkingFile:p=>{if(p===file)throw Error('ENOENT');return synthetic.readWorkingFile(p)}}),/Missing protected product file/)
   const text=bytes.toString('utf8')
   if(!text.includes('\r')&&Buffer.from(text).equals(bytes)&&text.includes('\n')){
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
  for(const [pin,replacement,error] of [
   [productionRevision,'de30bf7a302087ea4b3c605426ec44fdd75d16f7',/Accepted Git tree changed/],
   [productionTree,'0'.repeat(40),/Accepted Git tree changed/],
   [manifestHash,'0'.repeat(64),/Protected baseline manifest changed/],
  ]){
   const module=await import('data:text/javascript;base64,'+Buffer.from(source.replace(pin,replacement)).toString('base64'))
   assert.throws(()=>module.loadIntegrityContext(),error)
  }
  const wrongHash=await import('data:text/javascript;base64,'+Buffer.from(source.replace(requiredMigrationHash,'0'.repeat(64))).toString('base64'))
  assert.throws(()=>wrongHash.verifyProductIntegrity(synthetic),/Required migration hash changed/)
  const checkerSource=source.slice(0,source.indexOf('\nif(import.meta.url'))
  assert.doesNotMatch(checkerSource,/fs\.(?:write|append|rename|unlink|rm|mkdir)|git[^\n]*\b(?:update-ref|commit|add|checkout|switch)\b/,'Integrity check must remain read-only')
  console.log(JSON.stringify({status:'PASS',changedRejected:protectedFileCount,missingRejected:protectedFileCount,exactGitAccepted:true,crlfAccepted:converted,mixedRejected:mixed,newPathRejected:scopes.length,forgedBaselineRejected:true,incorrectPinsRejected:3,requiredMigrationAccepted:true,requiredMigrationChangesRejected:3,requiredMigrationMissingRejected:true,renamedMigrationRejectedBeforeRead:true,incorrectRequiredHashRejected:true,readOnly:true}))
 }
 console.log(JSON.stringify(result))
}
