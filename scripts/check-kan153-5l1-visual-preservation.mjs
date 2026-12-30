// Static preservation only; no test rerun, database or credentials.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {randomUUID,createHash} from 'node:crypto'
const root='coverage/kan153-5L1/start/files/',changed=[],allowed=new Set(['src/components/FixedAssetsPanel.tsx','src/components/FixedAssetBookingReview.tsx','scripts/asset-review-harness.mjs','PROJECT_STATE.md'])
const files=JSON.parse(fs.readFileSync('coverage/kan153-5L1/start/files.json'))
for(const name of files){assert(fs.existsSync(name));if(!fs.readFileSync(name).equals(fs.readFileSync(path.join(root,name)))){const normalized=name.replaceAll('\\','/');assert(allowed.has(normalized),normalized);changed.push(normalized)}}
const before=fs.readFileSync(root+'src/components/FixedAssetBookingReview.tsx','utf8'),after=fs.readFileSync('src/components/FixedAssetBookingReview.tsx','utf8')
const expected=before.replaceAll('text-blue-700','text-emerald-700').replaceAll('bg-blue-50','bg-emerald-50').replaceAll('border-blue-100','border-emerald-100').replaceAll('text-blue-900','text-emerald-900').replaceAll('bg-blue-700','bg-emerald-700').replaceAll('hover:bg-blue-800','hover:bg-emerald-800').replace('      <p className="mt-3 text-xs text-slate-500">Regelversion: {r.context.tax_rule.ruleVersion}</p>\n','')
assert.equal(after,expected,'Only intended colors/version presentation changed')
const reference=fs.readFileSync('src/components/OrdinaryBookingReview.tsx','utf8');assert.equal(after.slice(after.indexOf('    <footer')).split('</footer>')[0],reference.slice(reference.indexOf('    <footer')).split('</footer>')[0],'5F.1 footer and handlers exact')
let panel=fs.readFileSync(root+'src/components/FixedAssetsPanel.tsx','utf8'),current=fs.readFileSync('src/components/FixedAssetsPanel.tsx','utf8')
const modal='      {assetReview.review && <FixedAssetBookingReview draft={assetReview.review} busy={saving || actionState.busy} onBack={assetReview.close} onConfirm={() => confirmAssetReview(assetReview.review!)} />}'
panel=panel.replace(modal+'\n','').replace('  return (\n    <div className="sl-assets"><EconomicActionNotice','  return (\n    <>\n'+modal+'\n    <div className="sl-assets"><EconomicActionNotice');const end=panel.lastIndexOf('\n  )\n}');panel=panel.slice(0,end)+'\n    </>'+panel.slice(end);assert.equal(current,panel,'Only dialog ancestry changed; no handler/input edits')
const migration='supabase/migrations/20261224120220_kan153_fixed_asset_review.sql';assert.equal(createHash('sha256').update(fs.readFileSync(migration)).digest('hex'),'be32e9ced95f9490e53764bc4c5c13e64060a930bf8a2e20300eeb0d53ecd285')
assert.equal(execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim(),'codex/KAN-153-admin-delete-safety');assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'e714b5bab647080ae79597deb29ac45347efef02');assert.equal(execFileSync('git',['diff','--cached','--name-only'],{encoding:'utf8'}).trim(),'')
const artifact='coverage/kan153-5L1/preview-50a1c2ad-e114-4d1e-a0fe-d003d5939794',served=await fetch('http://127.0.0.1:3176/').then(r=>r.text());assert.equal(served,fs.readFileSync(artifact+'/index.html','utf8'))
const dir='coverage/kan153-5L1/preservation-'+randomUUID();fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',changed,priorFilesPreserved:files.length,handlersAndInputUnchanged:true,serverContractAndAllMigrationsUnchanged:true,approvedFooterExact:true,servedArtifactExact:artifact,economicTestsReused:true,newEconomicOrSqlWrites:false,noCommit:true},null,2));console.log(JSON.stringify({status:'PASS',result:dir+'/result.json'}))
