// Document observed focused results and verify the unchanged dependencies used
// for narrowly reused evidence. Never grants candidate or publication rights.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const base='65e49d98031e562246f06c65b1e7acc4117ed308',dir='docs/reviews/KAN-163'
const hash=b=>createHash('sha256').update(b).digest('hex')
const dependencies=[
 'src/lib/vatReportService.ts','src/lib/vatReportAggregation.ts','src/lib/legacyVatInference.ts',
 'src/lib/vatOre.ts','src/lib/neCalculation.ts','src/lib/resultEngine.ts','src/lib/calculations.ts',
 'src/lib/sieUndoReview.ts','src/hooks/useSieUndoReview.ts','src/lib/sieOpeningReview.ts',
 'supabase/migrations/20270101130000_kan159_vat_closing_rounding.sql',
 'supabase/migrations/20261228082131_kan153_sie_undo_review.sql',
 'supabase/migrations/20261228082406_kan153_sie_undo_plan_aliases.sql',
 'scripts/test-kan153-5v-review.mjs','scripts/test-kan153-5v-concurrency.mjs',
]
const evidence=[
 'docs/reviews/KAN-159-160/economic.json','docs/reviews/KAN-159-160/verification.json','docs/reviews/KAN-159-160/final-acceptance.json',
 'coverage/kan153-5V/review-bacd6ffa-e058-4768-bd6c-ca3e566d41b3/result.json',
 'coverage/kan153-5V/concurrency-ee2fbf57-1bb7-4bf2-bb13-4763210e5130/result.json',
 'coverage/kan153-5V/reference-a4c1c727-6091-4d88-bf2e-bd6d87c83b65/result.json',
]
const unchanged=dependencies.map(path=>{
 const git=execFileSync('git',['show',base+':'+path],{windowsHide:true,maxBuffer:40e6}),working=fs.readFileSync(path)
 assert(working.equals(git)||(!git.includes(13)&&working.equals(Buffer.from(git.toString().replaceAll('\n','\r\n')))),path)
 return{path,gitSha256:hash(git),workingSha256:hash(working)}
})
fs.writeFileSync(dir+'/reused-evidence.json',JSON.stringify({baseRevision:base,status:'UNCHANGED_RELEVANT_DEPENDENCIES',unchanged,evidence:evidence.map(path=>({path,sha256:hash(fs.readFileSync(path))})),scope:['KAN-159/160 report rules and server VAT close, including IB exclusion/history guard; no KAN-163 changes to these rules','KAN-153-5V native undo/replay and lock protocol on independently valid complete journals; not an approval of the modified import/parser'],changedDependencies:'Parser/payload/import/export and old fractional-ore expectations are not reused as PASS. Actual imports, journals, IB bridges, report adapters and round trips were verified again by current KAN-163 tests. Receipt contract fields do not enter native undo. Older test fixture decimals are now denied, historical evidence is retained.'},null,2)+'\n')
for(const [file,count] of [['economic.json',30],['safety.json',13]]){const r=JSON.parse(fs.readFileSync(dir+'/'+file));assert.equal(r.status,'PASS');assert.equal(r.groups,count)}
for(const [file,count] of [['browser.json',10],['locks.json',4]]){const r=JSON.parse(fs.readFileSync(dir+'/'+file));assert.equal(r.status,'PASS');assert.equal((r.checks??r.results).length,count)}
const observed={status:'PASS_WITHIN_TARGETED_LOCAL_SCOPE',baseRevision:base,
 groups:[
  {test:'node scripts/test-kan163-sie.mjs',groups:30,evidence:dir+'/economic.json'},
  {test:'node scripts/test-kan163-safety.mjs',groups:13,evidence:dir+'/safety.json'},
  {test:'node scripts/test-kan163-locks.mjs',groups:4,evidence:dir+'/locks.json'},
  {test:'node scripts/test-kan163-browser.mjs',groups:10,evidence:dir+'/browser.json'},
  {test:'node --experimental-vm-modules scripts/test-sie-import.mjs',status:'PASS actual server/parser/route/client, new cases and legacy hash'},
  {test:'node scripts/test-sie-export-completeness.ts',groups:8,status:'PASS'},
  {test:'node scripts/test-sie-export-balances.mjs',groups:22,status:'PASS'},
  {test:'node scripts/test-sie-vat-periods.ts',status:'PASS after compatible independent sales/purchase fixture update; initial old mixed fixture blocked correctly by KAN-159'},
  {test:'node scripts/test-sie-review.mjs',groups:38,evidence:'coverage/kan153-5V/contract-4047b51b-4946-4c0e-bcb4-2e0d04dfef54/result.json'},
  {test:'node scripts/test-kan153-5v3-presentation.mjs',groups:17,evidence:'coverage/kan153-5V3/presentation-1de83288-b213-415c-8b3a-1a236df79a5d/result.json'},
  {test:'npm run typecheck',status:'PASS'},
  {test:'npx eslint src/lib/sieParser.ts src/lib/sieImportPayload.ts src/lib/sieImportServer.ts src/lib/sieImport.ts src/lib/sieExport.ts',status:'PASS zero findings'},
  {test:'git diff --check',status:'PASS'},
 ],notRun:['full system regression','build (no changed bundling or framework API)','hosted Auth/HTTP/write tests or migrations','older 5V opening DB script against a different local environment'],limitations:'Local rollback/synthetic evidence; native undo server evidence reused for unchanged valid journal protocol. No full two-committed-import race. No candidate activation, permanent reference transition, hosted writes or publication.'}
fs.writeFileSync(dir+'/verification.json',JSON.stringify(observed,null,2)+'\n')
console.log('PASS unchanged dependency comparison and focused evidence inventory')
