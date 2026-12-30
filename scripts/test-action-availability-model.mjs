import assert from 'node:assert/strict'
import { readFile,mkdir,writeFile } from 'node:fs/promises'
import ts from 'typescript'
import { transform } from 'esbuild'

const checks=[]
function declaration(text,name){const tree=ts.createSourceFile('source.tsx',text,99,true,4);let found;function visit(n){if(ts.isFunctionDeclaration(n)&&n.name?.text===name)found=n.getText(tree);ts.forEachChild(n,visit)}visit(tree);assert(found,name);return found}
const supplier=await readFile('src/components/SupplierYearEndPanel.tsx','utf8')
const {code}=await transform(declaration(supplier,'supplierActionConditions'),{loader:'ts',target:'es2022'})
const evaluate=new Function('supplierConditions','paymentDates','isYearLocked','selectedYear',code+';return supplierActionConditions')
const row={id:'synthetic',fiscal_year:2026,events:[{kind:'payment',event_date:'2027-01-02'}]}
const conditions=evaluate({busy:false,blockedReason:null},{synthetic:'2027-01-02'},true,2026)
assert.equal(conditions(row,'pay').blockedReason,null,'Payment in a later open year stays available')
assert.match(conditions(row,'cancel').blockedReason,/låst/,'Original year lock blocks reversal')
assert.equal(conditions(row,'undo_payment').blockedReason,null)
assert.match(conditions({...row,events:[{kind:'payment',event_date:'2026-03-10'}]},'undo_payment').blockedReason,/låst/)
assert.equal(evaluate({busy:false,blockedReason:null},{synthetic:'2026-03-01'},false,2026)(row,'pay').blockedReason,null)
assert.equal(evaluate({busy:true,blockedReason:'Sparat försök'},{},false,2026)(row,'cancel').blockedReason,'Sparat försök')
checks.push('actual supplier action date/known year lock: later-year payment, original reversal, paid reversal, pending')
// One-time before/after comparison uses preserved local evidence. The normal
// regression command never depends on ignored coverage files.
if (process.argv.includes('--compare-before')) {
for(const name of ['perform']){
 assert.equal(declaration(supplier,name),declaration(await readFile('coverage/kan153-4B/before/SupplierYearEndPanel.tsx','utf8'),name),name+' write/replay protocol unchanged')
}
const home=await readFile('src/app/page.tsx','utf8'),before=await readFile('coverage/kan153-4B/before/page.tsx','utf8')
for(const name of ['runStandardBooking','runForeignPurchase','runCorrectionYear','handleLockYear'])assert.equal(declaration(home,name),declaration(before,name),name+' unchanged')
checks.push('economic submit/recovery/year-lock handlers and supplier perform are byte-identical to preserved 3F.1 work')
for(const name of ['book','act']){
 const original=declaration(await readFile('coverage/kan153-4B/before/SupplierYearEndPanel.tsx','utf8'),name)
 const actual=declaration(supplier,name).split('\n').filter(line=>!line.includes('if(formActionAvailability(')).join('\n')
 assert.equal(actual.replaceAll('\r\n','\n'),original.replaceAll('\r\n','\n'),name+' adds only availability guard; command/confirmation intact')
}
checks.push('supplier command payloads, upload ordering, identity, confirmation and replay preserved')
}
const dir='coverage/kan153-4B/model-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true});await writeFile(dir+'/result.json',JSON.stringify({checks,count:checks.length,syntheticOnly:true},null,2))
console.log('PASS '+checks.length+' focused availability/unchanged-write groups; '+dir)
