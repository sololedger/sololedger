import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {ESLint} from 'eslint'
const lint=new ESLint(),files=['src/app/page.tsx','src/components/TransactionForm.tsx','src/components/PeriodizedBookingReview.tsx','src/lib/periodizedBookingReview.ts','src/lib/standardBookingAttempt.ts','src/lib/accountingService.ts'],results=[]
for(const file of files){
 const old=execFileSync('git',['show','c119d236cf74c2c6e4b57d6312a7c02108dd3486:'+file],{encoding:'utf8',windowsHide:true}),now=fs.readFileSync(file,'utf8')
 const [a]=await lint.lintText(old,{filePath:file}),[b]=await lint.lintText(now,{filePath:file})
 const messages=(r,source)=>r.messages.map(m=>({rule:m.ruleId,severity:m.severity,line:source.split(/\r?\n/)[m.line-1]?.trim()}))
 assert.deepEqual(messages(a,old),messages(b,now),file+': no new lint issues')
 results.push({file,errors:b.errorCount,warnings:b.warningCount,unchangedFromCheckpoint:true})
}
fs.writeFileSync('docs/reviews/KAN-162/lint.json',JSON.stringify({results,noNewIssues:true},null,2)+'\n');console.log(JSON.stringify({noNewIssues:true,results}))
