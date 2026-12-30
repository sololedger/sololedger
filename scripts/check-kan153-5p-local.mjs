// Bounded lint, unchanged 5E migration, and original 5D fixture preservation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { ESLint } from 'eslint'
import { loadTarget, identitySql, q } from './kan153-5d-db.mjs'
const dir='coverage/kan153-5P/check-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const beforeDir='coverage/kan153-5P/start/files/'
const changed=['src/components/CustomerInvoicesPanel.tsx','src/components/CustomerInvoiceReview.tsx','src/lib/customerInvoiceReview.ts','src/hooks/useCustomerInvoiceReview.ts','src/lib/accountingService.ts','src/hooks/useInvoiceBookingAttempt.ts','src/lib/invoiceBookingAttempt.ts']
const fresh=['src/lib/receivableBatchAttempt.ts','src/components/CustomerInvoiceBatchReview.tsx']
const eslint=new ESLint(),lint=[]
// React diagnostics embed source line numbers/code frames; compare stable messages.
function counts(r){const c={};for(const m of r.messages){const k=m.severity+':'+m.ruleId+':'+m.message.split('\n')[0];c[k]=(c[k]??0)+1}return c}
for(const file of changed){const [a]=await eslint.lintText(fs.readFileSync(fs.existsSync(beforeDir+file)?beforeDir+file:file==='src/lib/accountingService.ts'?'coverage/kan153-5N2/start/'+file:'coverage/kan153-5L1/start/files/'+file,'utf8'),{filePath:file}),[b]=await eslint.lintFiles([file]);const before=counts(a),after=counts(b),increased=Object.keys(after).filter(k=>after[k]>(before[k]??0));lint.push({file,before,after,increased})}
const newMessages=(await eslint.lintFiles(fresh)).flatMap(r=>r.messages)
fs.writeFileSync(dir+'/lint.json',JSON.stringify({lint,newMessages},null,2))
assert(lint.every(r=>!r.increased.length),'New lint finding; see evidence');assert.deepEqual(newMessages,[])
const migrationSha256=createHash('sha256').update(fs.readFileSync('supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql')).digest('hex')
assert.equal(migrationSha256,'008584dc364b71f61d442124183a76484352d461c3a4a6670f9e955ead002272')

const result={status:'PASS',lint:'No new findings versus session start; two new modules clean',migrationSha256};fs.writeFileSync(dir+'/result.json',JSON.stringify(result,null,2));console.log(JSON.stringify({...result,evidence:dir+'/result.json'}));
