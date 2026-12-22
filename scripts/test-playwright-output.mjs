// Test infrastructure regression: Playwright clears outputDir at startup.
// Resolving configuration must never select historical evidence as that target.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import path from 'node:path'

const root=process.cwd(),parent=path.resolve(root,'coverage/playwright')
const outputs=[]
for(const run of ['first','second']){
 const {default:config}=await import('../playwright.config.ts?output-contract='+run)
 const output=path.resolve(root,config.outputDir)
 assert.equal(path.dirname(output),parent,'Only an isolated coverage/playwright run may be cleared')
 assert.match(path.basename(output),/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/)
 assert(!existsSync(output),'New run must not select an existing evidence directory')
 assert.equal(config.testDir,'./tests/e2e','Run original sources rather than incomplete generated spec copies')
 outputs.push(output)
}
assert.notEqual(outputs[0],outputs[1],'Each configuration evaluation needs its own output directory')
console.log('PASS isolated Playwright output: two distinct new paths; no evidence or source files deleted')
