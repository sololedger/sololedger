import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {randomUUID} from 'node:crypto'
const dir='coverage/kan153-8C/model-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const bundle=await build({entryPoints:['src/lib/fixedAssetStatus.ts'],bundle:true,write:false,platform:'node',format:'esm',plugins:[{name:'no-sdk',setup(b){b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const supabase={};',loader:'js'}))}}]})
const lib=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64')),owner=randomUUID(),id=randomUUID(),cycle=randomUUID(),other=randomUUID(),checks=[]
const context={contract:'fixed-asset-status-context-v1',user_id:owner,asset_id:id,cycle_id:cycle,earliest_date:'2026-12-31',allowed:true,reason:null,basis:{asset:{id,user_id:owner,name:'Syntetisk utrustning',status:'retired',retired_at:'2026-12-31'},events:[{id:cycle,user_id:owner,asset_id:id,event_type:'retirement',event_date:'2026-12-31',created_at:'2026-12-28T12:00:00Z',audit_snapshot:{}}]}}
const request=lib.assetStatusRequest(context,'2026-12-31','  Felaktigt avslut  ',randomUUID()),receipt={contract:'fixed-asset-status-receipt-v1',found:true,success:true,user_id:owner,event_id:randomUUID(),asset_id:id,request,status:'expensed',journalEffect:'none'}
const check=name=>checks.push(name)
assert.equal(request.reason,'Felaktigt avslut');assert(lib.assetStatusSucceeded({version:1,owner,request,receipt}));check('Valid context, trimmed reason and exact receipt')
for(const change of [r=>r.reason='',r=>r.reason=' ',r=>r.reason='x'.repeat(501),r=>r.date='2026-02-31',r=>r.request_key='bad',r=>r.expected_cycle='bad',r=>r.expected_basis.asset.user_id=other,r=>r.extra=true,r=>r.contract='unknown']){const r=structuredClone(request);change(r);assert.throws(()=>lib.validateAssetStatusRequest(r,owner));check('Invalid request rejected')}
for(const change of [r=>r.user_id=other,r=>r.request.reason='changed',r=>r.status='active',r=>r.journalEffect='new_journal',r=>r.found=false,r=>r.asset_id=other,r=>r.event_id='bad']){const r=structuredClone(receipt);change(r);assert.equal(lib.assetStatusSucceeded({version:1,owner,request,receipt:r}),false);check('Malformed/foreign receipt stays unknown')}
const store=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),m}}
const locks=()=>{const held=new Set();return{request:async(n,o,f)=>{if(held.has(n))return f(null);held.add(n);try{return await f({name:n})}finally{held.delete(n)}}}}
const options=(storage=store(),l=locks())=>({owner,storage,locks:l,assertOwner:()=>{},changed:()=>{}})
{
 const o=options();let sent=0;const a=await lib.runAssetStatus({...o,request,send:async(a,check)=>{sent++;assert.equal(check,false);assert.deepEqual(JSON.parse(o.storage.getItem(lib.assetStatusKey(owner))).request,a.request);return receipt}})
 assert.equal(sent,1);assert(lib.assetStatusSucceeded(a));assert(lib.assetStatusSucceeded(lib.readAssetStatus(o.storage,owner)));check('Full command stored and verified before transport')
}
{
 const o=options();let sent=0;await assert.rejects(()=>lib.runAssetStatus({...o,request,storage:{getItem:()=>null,setItem:()=>{throw Error('quota')}},send:async()=>{sent++}}));assert.equal(sent,0);check('Storage failure gives zero sends')
}
{
 const o=options(),send=async()=>{throw Error('lost response')};const a=await lib.runAssetStatus({...o,request,send});assert(!lib.assetStatusSucceeded(a));await assert.rejects(()=>lib.runAssetStatus({...o,request:{...request,request_key:randomUUID()},send}));let checkOnly=false
 const b=await lib.runAssetStatus({...o,send:async(a,c)=>{checkOnly=c;return{found:false}}});assert(checkOnly);assert(!lib.assetStatusSucceeded(b));assert(o.storage.getItem(lib.assetStatusKey(owner)));const c=await lib.runAssetStatus({...o,replay:true,send:async(a,c)=>{assert.equal(c,false);return receipt}});assert(lib.assetStatusSucceeded(c));check('Lost reply retained; new intent blocked; absent read retained; explicit identical replay')
}
{
 const o=options();let release,entered,send=async()=>{entered?.();await new Promise(r=>release=r);return receipt};const ready=new Promise(r=>entered=r),first=lib.runAssetStatus({...o,request,send});await ready
 await assert.rejects(()=>lib.runAssetStatus({...o,request,send}),/annan flik/);release();assert(lib.assetStatusSucceeded(await first));check('Concurrent same-owner attempt rejected under Web Lock')
}
{
 const o=options();await lib.runAssetStatus({...o,request,send:async()=>null});let changed=false
 await assert.rejects(()=>lib.runAssetStatus({...o,replay:true,assertOwner:()=>{if(changed)throw Error('profile changed')},send:async()=>{changed=true;return receipt}}));assert(!lib.assetStatusSucceeded(lib.readAssetStatus(o.storage,owner)));check('Changed profile cannot expose a success; original owner keeps unresolved request')
}
fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks},null,2));console.log(JSON.stringify({status:'PASS',checks:checks.length,result:dir+'/result.json'}))
