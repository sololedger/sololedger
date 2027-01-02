import { ESLint } from 'eslint'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
const changed=['src/app/page.tsx','src/components/ProfileSettings.tsx','src/hooks/useAuth.ts','src/hooks/useActionForms.ts','src/lib/profileSettingsDraft.ts','src/lib/profileSettingsPatch.ts','tests/fixtures/profileContextMocks.ts','tests/fixtures/authFocusMocks.ts','tests/fixtures/authFocusHarness.tsx','scripts/test-kan164-165-auth.mjs','scripts/test-kan164-165-profile.mjs','scripts/test-kan165-patch.ts','scripts/test-profile-context.mjs']
const eslint=new ESLint(),result=[]
for(const path of changed){
  let old='';try{old=execFileSync('git',['show','dabae2f:'+path],{encoding:'utf8',stdio:['ignore','pipe','ignore']})}catch{}
  const [before]=await eslint.lintText(old,{filePath:path}),[after]=await eslint.lintFiles([path])
  // ESLint embeds shifted source line numbers inside React diagnostic text.
  const counts=messages=>messages.reduce((a,m)=>{const k=m.ruleId+':'+m.message.split('\n\n')[0];a[k]=(a[k]??0)+1;return a},{})
  const b=counts(before?.messages??[]),a=counts(after.messages)
  const added=Object.entries(a).filter(([k,n])=>n>(b[k]??0))
  result.push({path,baselineErrors:before?.errorCount??0,errors:after.errorCount,warnings:after.warningCount,added})
}
fs.writeFileSync('coverage/kan164-165/lint.json',JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify(result.map(x=>({path:x.path,errors:x.errors,added:x.added}))))
if(result.some(x=>x.added.length))process.exitCode=1
