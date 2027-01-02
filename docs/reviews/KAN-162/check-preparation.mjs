import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
for(const p of ['src/app/page.tsx','src/components/PeriodizedBookingReview.tsx','src/components/TransactionForm.tsx','src/lib/accountingService.ts','src/lib/periodizedBookingReview.ts','src/lib/standardBookingAttempt.ts']){
 const before=execFileSync('git',['cat-file','blob','c119d236cf74c2c6e4b57d6312a7c02108dd3486:'+p],{windowsHide:true,maxBuffer:2e6}).toString(),after=fs.readFileSync(p,'utf8')
 const eol=s=>({crlf:(s.match(/\r\n/g)??[]).length,lf:(s.replaceAll('\r\n','').match(/\n/g)??[]).length})
 console.log(p,JSON.stringify({before:eol(before),after:eol(after)}))
 if(process.argv[2]==='--preserve-eol' && eol(before).crlf>0 && eol(before).lf===0)fs.writeFileSync(p,after.replaceAll('\r\n','\n').replaceAll('\n','\r\n'))
}
