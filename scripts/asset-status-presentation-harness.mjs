import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {createHash} from 'node:crypto'

export async function buildAssetStatusPresentation() {
 const evidence=JSON.parse(fs.readFileSync('coverage/kan153-8C/server-9ca486f9-915a-4d18-b101-52a0e754eb40/group-1.json','utf8'))
 const receipt=evidence.value.receipt,request=receipt.request,owner=receipt.user_id
 const retired={contract:'fixed-asset-status-context-v1',user_id:owner,asset_id:request.asset_id,cycle_id:request.expected_cycle,earliest_date:request.date,allowed:true,reason:null,basis:request.expected_basis}
 // Presentation-only added event. The real 8C receipt and its request are reused
 // unchanged; this event/time is explicitly a synthetic display fixture.
 const completed=structuredClone(retired)
 completed.basis.asset.status='expensed';completed.basis.asset.retired_at=null;completed.cycle_id=receipt.event_id
 completed.basis.events.push({id:receipt.event_id,user_id:owner,asset_id:request.asset_id,event_type:'reactivation',event_date:request.date,created_at:'2026-12-28T23:30:45+00:00',audit_snapshot:{request:{reason:request.reason}}})
 const fixture={owner,retired,completed,attempt:{version:1,owner,request,receipt}}
 const client=`export const supabase={auth:{getSession:async()=>({data:{session:{access_token:window.fx.owner}},error:null}),getUser:async token=>({data:{user:{id:token}},error:null})},rpc(name,args){let token;return{setHeader(k,v){token=v;return this},then(resolve,reject){window.fx.calls.push({name,args,token});if(name==='get_fixed_asset_status_context')return Promise.resolve({data:structuredClone(window.fx.context),error:null}).then(resolve,reject);if(name==='get_fixed_asset_status_receipt')return Promise.resolve({data:structuredClone(window.fx.fixture.attempt.receipt),error:null}).then(resolve,reject);return Promise.resolve({data:null,error:{message:'Endast presentationsprov. Inga uppgifter sparas.'}}).then(resolve,reject)}}}};`
 const entry=`import React,{useState}from'react';import{createRoot}from'react-dom/client';import FixedAssetStatusPanel from './src/components/FixedAssetStatusPanel';import{beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';import{assetStatusKey}from'./src/lib/fixedAssetStatus';import{formatStatusRegistrationTime}from'./src/components/FixedAssetStatusPresentation';
 const fixture=${JSON.stringify(fixture)};window.fx={owner:fixture.owner,fixture,context:fixture.retired,calls:[],formatTime:formatStatusRegistrationTime};
 const ticket=beginProfileContext(fixture.owner);acceptProfileContext(ticket,fixture.owner);
 function App(){const[mode,setMode]=useState('retired'),[generation,setGeneration]=useState(0);function choose(value){window.fx.context=structuredClone(value==='receipt'?fixture.completed:fixture.retired);if(value==='blocked'){window.fx.context.allowed=false;window.fx.context.reason='Ett fastställt år skyddar inventariens underlag.'}if(value==='receipt')localStorage.setItem(assetStatusKey(fixture.owner),JSON.stringify(fixture.attempt));else localStorage.removeItem(assetStatusKey(fixture.owner));window.fx.calls=[];setMode(value);setGeneration(n=>n+1)}window.fx.choose=choose;
 return <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8"><header><p className="text-sm font-semibold text-emerald-800">KAN-153 · 8C.1 · lokalt presentationsprov</p><h1 className="text-2xl font-bold">Status, kvitto och historik</h1><p className="mt-2 text-sm text-slate-700">Tekniska ID finns under Tekniska detaljer. Registreringstider visas på svenska i din lokala tidszon. Detta är produktens riktiga panel med sparat syntetiskt underlag. Ingen databas är ansluten. Välj Avbryt i dialogen; funktionella flöden är godkända i 8C.</p></header>
 <nav aria-label="Presentationsexempel" className="flex flex-wrap gap-2">{[['retired','Visa avslut och dialog'],['receipt','Visa återaktiveringskvitto'],['blocked','Visa spärrad status']].map(([value,label])=><button type="button" className="sl-action min-h-11 rounded-lg border border-slate-300 bg-white p-3 text-sm" key={value} onClick={()=>choose(value)}>{label}</button>)}</nav>
 <FixedAssetStatusPanel key={generation} owner={fixture.owner} assetId={fixture.retired.asset_id} year={2026} disabled={false} onChanged={async()=>{}}/>
 <p className="text-sm text-slate-600">Visat exempel: {mode==='receipt'?'Återaktiveringskvitto':mode==='blocked'?'Spärrad status':'Avslut och bekräftelse'}. Tidszonen i webbläsaren är {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p></main>}
 localStorage.removeItem(assetStatusKey(fixture.owner));createRoot(document.getElementById('root')).render(<App/>);`
 const bundle=await build({stdin:{contents:entry,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,metafile:true,platform:'browser',format:'iife',jsx:'automatic',plugins:[{name:'presentation-sdk',setup(b){b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'presentation'}));b.onLoad({filter:/.*/,namespace:'presentation'},()=>({contents:client,loader:'ts'}))}}]})
 const css=await postcss([tailwind()]).process(fs.readFileSync('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})
 const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
 const hash=v=>createHash('sha256').update(v).digest('hex')
 const files=[...Object.keys(bundle.metafile.inputs).filter(p=>p.startsWith('src/')),'src/app/globals.css','scripts/asset-status-presentation-harness.mjs']
 const bindings=Object.fromEntries(files.map(p=>[p,hash(fs.readFileSync(p))]))
 const html=`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · 8C.1 · Statuspresentation</title><style>${css.css}</style></head><body style="background:#f8fafc;color:#0f172a"><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></body></html>`
 return {html,csp,bindings,htmlSha256:hash(html),fixture}
}
