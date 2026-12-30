import {adminShellCss} from './adminPresentation.mjs'
export {adminShellCss}
export const protocolApp = `import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import Admin from 'admin-proposal'
import {state,reset,syntheticFetch} from './mocks'
function App(){const[seed,setSeed]=useState(0),[scenario,setScenario]=useState(state.scenario)
Object.assign(window,{adminProtocol:{state,remount:()=>setSeed(n=>n+1),reset:()=>{reset();setSeed(n=>n+1)},release:()=>state.release?.()}})
return <><header className="review-header"><div className="review-brand">SoloLedger <span>KAN-153 · 2D · lokalt serverkontrakt</span></div><p>Enbart syntetiska uppgifter och simulerad server. Ingen verklig radering eller extern anslutning.</p><div className="review-controls"><label>Exempel<select aria-label="Exempel" value={scenario} onChange={e=>{reset();state.scenario=e.target.value;setScenario(e.target.value);setSeed(n=>n+1)}}>{Object.entries({normal:'Normalt simulerat flöde',changed:'Ändrat underlag vid bekräftelse',expired:'Utgången granskning vid bekräftelse',missing:'Saknade räknare',partial:'Delvis genomfört – målprofil saknas',hold:'Pågående radering',lost:'Förlorat svar efter slutförd radering',race:'Fördröjda förhandsvisningar',forbidden:'Server nekar åtkomst'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label><button onClick={()=>{reset();setSeed(n=>n+1)}}>Återställ syntetiska uppgifter</button><button onClick={()=>setSeed(n=>n+1)}>Simulera återbesök</button></div></header><main><div className="page-heading"><h1>Admin</h1></div><p className="synthetic-notice">Produktens verkliga Admin-komponent. Förhandsvisningens serverstatus är syntetisk och sparas endast lokalt i denna provvy. DB-/serverprov är separata.</p><Admin key={seed}/></main></>}
window.fetch=syntheticFetch as any
window.XMLHttpRequest=class{constructor(){throw Error('XHR blocked')}} as any
window.WebSocket=class{constructor(){throw Error('WebSocket blocked')}} as any
createRoot(document.getElementById('root')!).render(<App/> )`
export const protocolMocks = `import {ADMIN_DELETE_DRY_RUN_COUNT_KEYS as keys} from './src/lib/adminDeleteDryRun.ts'
const actor='10000000-0000-4000-8000-000000000001'
const initialUsers=[{id:actor,email:'admin@example.invalid',company_name:'Administratör',role:'admin',subscription_type:'paid',subscription_end:null},{id:'20000000-0000-4000-8000-000000000001',email:'atelje@example.invalid',company_name:'Exempelateljén',role:'user',subscription_type:'paid',subscription_end:null},{id:'20000000-0000-4000-8000-000000000002',email:'konsult@example.invalid',company_name:'Exempelkonsulten',role:'user',subscription_type:'free',subscription_end:null}]
const saved=()=>{try{return JSON.parse(localStorage.getItem('kan153-2D-synthetic')||'null')}catch{return null}}
export const state:any={users:saved()?.users??[...initialUsers],operations:saved()?.operations??[],scenario:'normal',calls:[],pending:[],release:null}
const persist=()=>localStorage.setItem('kan153-2D-synthetic',JSON.stringify({users:state.users,operations:state.operations}))
export function reset(){state.users=[...initialUsers];state.operations=[];state.calls=[];state.pending=[];state.release=null;localStorage.removeItem('kan153-2D-synthetic')}
export const supabase={auth:{getSession:async()=>{if(state.holdSession)await new Promise<void>(resolve=>state.sessionRelease=resolve);return {data:{session:state.noSession?null:{access_token:'synthetic-only',user:{id:state.actorId??actor}}}}}},from(){const q:any={select:()=>q,order:()=>q,then:async(resolve:any)=>resolve({data:[...state.users],error:null})};return q}}
export async function syntheticFetch(url:unknown,init:any){
if(String(url)!=='SYNTHETIC_TRANSPORT_ONLY/functions/v1/delete-user')throw Error('External transport denied')
const body=JSON.parse(init.body);state.calls.push(body)
const reply=(data:any,ok=true)=>({ok,status:ok?200:409,json:async()=>({protocol:'admin-delete-v1',success:ok,...data})})
if(body.protocol!=='admin-delete-v1')return reply({code:'ADMIN_DELETE_PROTOCOL_REQUIRED'},false)
if(state.scenario==='forbidden')return reply({code:'ADMIN_DELETE_FORBIDDEN'},false)
if(body.action==='status')return body.operationId?reply({action:'status',operation:state.operations.find((o:any)=>o.operationId===body.operationId)}):reply({action:'status',operations:state.operations.filter((o:any)=>['reserved','executing','needs_review','succeeded'].includes(o.state))})
if(body.action==='preview'){
 if(state.scenario==='race')await new Promise<void>(resolve=>state.pending.push({target:body.targetId,resolve}))
 const user=state.users.find((u:any)=>u.id===body.targetId)
 if(!user||user.role==='admin')return reply({code:'ADMIN_DELETE_INVALID_TARGET'},false)
 if(state.operations.some((o:any)=>o.userId===user.id&&['reserved','executing','needs_review'].includes(o.state)))return reply({code:'ADMIN_DELETE_BLOCKED'},false)
 const o={protocol:'admin-delete-v1',operationId:crypto.randomUUID(),revision:crypto.randomUUID(),actorId:actor,userId:user.id,email:user.email,hasStripeSubscription:user.subscription_type==='paid',counts:Object.fromEntries(keys.map(k=>[k,k==='profiles'?1:k==='transactions'?32:0])),createdAt:new Date().toISOString(),expiresAt:new Date(Date.now()+120000).toISOString(),phase:0,pendingStep:null,state:'previewed'}
 if(state.scenario==='missing')delete o.counts.transactions
 state.operations.push(o);persist();return reply({action:'preview',operation:{...o}})
}
if(body.action==='confirm'){
 const o=state.operations.find((o:any)=>o.operationId===body.operationId)
 if(!o||o.revision!==body.revision||o.userId!==body.targetId)return reply({code:'ADMIN_DELETE_REVIEW_MISMATCH'},false)
 if(o.state!=='previewed')return reply({action:'confirm',operation:{...o}})
 if(state.scenario==='changed'||state.scenario==='expired'){o.state=state.scenario==='changed'?'rejected':'expired';persist();return reply({action:'confirm',operation:{...o}})}
 o.state='executing';o.phase=1;persist()
 if(state.scenario==='hold')await new Promise<void>(resolve=>state.release=resolve)
 state.users=state.users.filter((u:any)=>u.id!==o.userId)
 o.state=state.scenario==='partial'?'needs_review':'succeeded';o.phase=state.scenario==='partial'?3:6;persist()
 if(state.scenario==='lost')throw Error('Syntetiskt förlorat svar')
 return reply({action:'confirm',operation:{...o}})
}
return reply({code:'ADMIN_DELETE_PROTOCOL_REQUIRED'},false)
}`
