// Enbart utdrag ur lokala funktioner. Inget nätverk, ingen miljöinläsning, inga riktiga sessioner.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const code=path=>readFileSync(new URL('../../../'+path,import.meta.url),'utf8')
const logout=code('src/hooks/useAuth.ts').split('const handleLogout = useCallback(')[1].split('}, [])')[0]+'}'
let reloaded=0,attempt=0
const noop=()=>{}
await runInNewContext('('+logout+')()',{
  identitySequence:{current:0},verifiedProfile:{},ticketRef:{},beginProfileContext:noop,
  setProfile:noop,setUser:noop,supabase:{auth:{signOut:async()=>{attempt++;return {error:new Error('syntetiskt nätfel')}}}},
  window:{location:{reload:()=>reloaded++}}
})
assert.equal(reloaded,1)
assert.equal(attempt,1)
console.log('signOut returnerar fel, omladdningar',reloaded)
const route=code('src/app/api/webhook/route.ts')
const body=stripTypeScriptTypes(route.slice(route.indexOf('type StripeSubscriptionSummary')).replace('export async function POST','async function POST'))
for(const dbResult of [{error:{message:'syntetiskt avslag'}},{error:null,data:[],count:0}]){
  let calls=0
  const post=runInNewContext(body+'\nPOST',{
    NextResponse:{json:(data,opts)=>({status:opts?.status??200,data})},
    headers:async()=>({get:()=> 'syntetisk'}),
    getWebhookStripeConfig:()=>({ok:true,stripe:{webhooks:{constructEvent:()=>({type:'customer.subscription.deleted',data:{object:{id:'syntetisk'}}})}}}),
    supabaseAdmin:{from:()=>({update:()=>({eq:async()=>{calls++;return dbResult}})})}
  })
  const r=await post({text:async()=>''})
  assert.equal(calls,1)
  assert.equal(r.status,200)
  assert.equal(r.data.received,true)
  console.log(dbResult.error?'Profilskrivning nekad':'Noll profilträffar',r)
}
