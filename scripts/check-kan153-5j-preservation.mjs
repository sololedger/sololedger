import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import {execFileSync} from 'node:child_process'
import {m,read,evidence,saveNew} from './kan153-5j-db.mjs'
const dir=evidence('preservation'),root='coverage/kan153-5J/start/files',allowed=new Set(['src/app/page.tsx','src/components/TransactionForm.tsx','src/lib/accountingService.ts','src/lib/purchaseBookingAttempt.ts','PROJECT_STATE.md','Architecture.md'])
const changed=[]
function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else{const file=path.relative(root,p).replaceAll('\\','/');assert(fs.existsSync(file),'Preserve prior file '+file);if(!fs.readFileSync(file).equals(fs.readFileSync(p))){assert(allowed.has(file),'Unrelated earlier work changed: '+file);changed.push(file)}}}}
walk(root)
function handlers(s){const out={},tree=ts.createSourceFile('page.tsx',s,99,true,4);function visit(n){if(ts.isFunctionDeclaration(n)&&n.name)out[n.name.text]=n.getText(tree);ts.forEachChild(n,visit)}visit(tree);return out}
const before=handlers(fs.readFileSync(root+'/src/app/page.tsx','utf8')),after=handlers(fs.readFileSync('src/app/page.tsx','utf8'))
for(const name of Object.keys(before)){if(['HomeSession','runForeignPurchase','handleVatV2RuntimeBooking'].includes(name))continue;assert.equal(after[name],before[name],name+' must remain identical')}
const prep=JSON.parse(fs.readFileSync('coverage/kan153-5J/prepare-2359082f-684d-41bc-8c24-a8d6dc6ad2e3/preparation.json','utf8')),prior=JSON.parse(fs.readFileSync(prep.dataBefore,'utf8'));assert.deepEqual(read(prior.dataSql)[0],prior.hashes)
assert.equal(execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim(),'codex/KAN-153-admin-delete-safety');assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),'e714b5bab647080ae79597deb29ac45347efef02');assert.equal(execFileSync('git',['diff','--cached','--name-only'],{encoding:'utf8'}).trim(),'')
saveNew(dir+'/result.json',{status:'PASS',identity:m,changedPriorFiles:changed,priorSourceAndMigrationFilesPreserved:true,nonForeignPageHandlersIdentical:true,historicalPublicRowsUnchanged:true,tableCount:Object.keys(prior.hashes).length,noCommit:true})
console.log(JSON.stringify({status:'PASS',changedPriorFiles:changed,result:dir+'/result.json'}))
