import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
const group=process.argv[2]
const scripts=group==='browser'?['test-kan164-165-profile.mjs','test-kan164-165-auth.mjs','test-profile-context.mjs','test-profile-drafts.mjs','test-auth-focus.mjs']:['test-kan165-patch.ts','test-profile-draft-domain.ts','test-company-profile.ts','test-vat-profile-adapter.ts','test-domestic-sales-vat-policy.ts','test-vat-treatment-decision.ts','test-action-availability-model.mjs']
const results=[]
for(const name of scripts.filter(name=>!process.argv[3] || name===process.argv[3])){
  const r=spawnSync(process.execPath,['scripts/'+name],{encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:5000000})
  fs.writeFileSync('coverage/kan164-165/'+name+'.log',(r.stdout??'')+(r.stderr??''))
  results.push({test:name,status:r.status===0?'PASS':'FAIL',exit:r.status,evidence:'coverage/kan164-165/'+name+'.log'})
  console.log(name,r.status===0?'PASS':'FAIL')
  if(r.status!==0)console.log((r.stderr??r.error?.message??'').slice(-1500))
}
const prior=process.argv[3]?JSON.parse(fs.readFileSync('coverage/kan164-165/'+group+'.json','utf8')):[]
const merged=prior.filter(x=>!results.some(y=>y.test===x.test)).concat(results)
fs.writeFileSync('coverage/kan164-165/'+group+'.json',JSON.stringify(merged,null,2)+'\n')
if(results.some(x=>x.status!=='PASS'))process.exitCode=1
