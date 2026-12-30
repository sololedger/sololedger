// Real Edge entrypoint and handler, SDK boundaries replaced. No credentials/network.
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {webcrypto,randomUUID} from 'node:crypto'
import {build} from 'esbuild'
const bundle=await build({entryPoints:['supabase/functions/delete-user/index.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'synthetic-sdk',setup(b){
 b.onResolve({filter:/^https:\/\/esm.sh\//},args=>({path:args.path,namespace:'synthetic'}))
 b.onLoad({filter:/.*/,namespace:'synthetic'},args=>({loader:'js',contents:args.path.includes('stripe@')?'export default class Stripe{constructor(){return globalThis.syntheticStripe}}':'export const createClient=(_url,key)=>globalThis.syntheticClients[key]'}))
}}]})
const actor=randomUUID(),target=randomUUID(),operationId=randomUUID(),revision=randomUUID()
const checks=[]
for(const scenario of ['normal','no-auth','not-admin','legacy','bad-stripe','bad-storage-list','bad-storage-remove','bad-auth-delete','auth-remains','missing-stripe-config']){
 let handler,files=true,removed=false;const log=[]
 const admin={from:()=>({select:()=>({eq:()=>({single:async()=>({data:{role:scenario==='not-admin'?'user':'admin'},error:null})})})}),
  rpc:async(name,args)=>{log.push('rpc:'+name)
   if(name==='admin_delete_claim_v1')return {data:{execute:true,operation:{operationId,userId:target},subscriptionId:'synthetic-sub'},error:null}
   return {data:{operationId,userId:target,state:'succeeded'},error:null}
  },storage:{from:()=>({list:async()=>({data:scenario==='bad-storage-list'?null:files?[{id:'synthetic-file',name:'one.pdf'}]:[],error:null}),remove:async()=>{log.push('storage-remove');files=false;return {error:scenario==='bad-storage-remove'?new Error('synthetic'):null}}})},
  auth:{admin:{deleteUser:async()=>{log.push('auth-delete');removed=true;return {error:scenario==='bad-auth-delete'?new Error('synthetic'):null}},getUserById:async()=>removed&&scenario!=='auth-remains'?{data:{user:null},error:{status:404}}:{data:{user:{id:target}},error:null}}}}
 const env={SUPABASE_URL:'http://synthetic.invalid',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service',SUPABASE_ANON_KEY:'synthetic-anon',STRIPE_SECRET_KEY:scenario==='missing-stripe-config'?undefined:'synthetic-stripe'}
 const anon={auth:{getUser:async()=>scenario==='no-auth'?{data:{user:null},error:new Error('synthetic')}:{data:{user:{id:actor}},error:null}}}
 const stripe={subscriptions:{cancel:async id=>{log.push('stripe-cancel');return {id,status:scenario==='bad-stripe'?'active':'canceled'}}}}
 const context={Request,Response,crypto:webcrypto,console,exports:{},syntheticClients:{'synthetic-service':admin,'synthetic-anon':anon},syntheticStripe:stripe,Deno:{env:{get:key=>env[key]},serve:f=>handler=f}}
 vm.runInNewContext(bundle.outputFiles[0].text,context)
 const body=scenario==='legacy'?{action:'delete',userId:target}:{protocol:'admin-delete-v1',action:'confirm',operationId,targetId:target,revision}
 const response=await handler(new Request('http://127.0.0.1/synthetic',{method:'POST',headers:{Authorization:'Bearer synthetic'},body:JSON.stringify(body)})),data=await response.json()
 if(scenario==='normal'){assert.equal(data.operation.state,'succeeded');assert(log.includes('stripe-cancel'));assert(log.includes('storage-remove'));assert(log.includes('auth-delete'))}
 else if(['no-auth','not-admin','legacy'].includes(scenario)){assert.equal(data.success,false);assert.equal(log.length,0)}
 else{assert.equal(data.code,'ADMIN_DELETE_UNCONFIRMED');assert(!log.includes('rpc:admin_delete_finish_v1'))}
 checks.push(scenario)
}
console.log('PASS actual Edge adapters: '+checks.join(', '))
