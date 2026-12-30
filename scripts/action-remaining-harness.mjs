import{currentServiceExports,noTransportSdk}from'../tests/fixtures/currentServiceInterface.mjs'
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {categoryApp,categoryClient} from '../tests/fixtures/clearDrafts.mjs'
import {invoiceApp,invoiceService,assetApp,assetWrites,sieApp,sieService,utilitiesApp,client,sieExamples,syntheticPdf} from '../tests/fixtures/actionRemaining.mjs'
import {assetServices} from '../tests/fixtures/fixedAssetsPresentation.mjs'
import {vatApp,vatServices} from '../tests/fixtures/vatPresentation.mjs'
import {buildActionAvailabilityPreview} from './action-availability-harness.mjs'
import {actionPreviewApp} from '../tests/fixtures/actionAvailability.mjs'
import {protocolApp,protocolMocks,adminShellCss} from '../tests/fixtures/adminDeleteProtocol.mjs'

export async function buildRemainingPreview({only}={}){
 const css=(await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})).css
 const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'self'"
 const scenes={}
 const adminMock=protocolMocks.replace("if(body.action==='confirm'){", "if(body.action==='confirm')return reply({code:'ADMIN_DELETE_DISABLED'},false);if(body.action==='confirm'){")
 const vatScene=vatApp.replace('Designstudio','SoloLedger · 4D').replace('KAN-152 · Moms · lokal förhandsvisning','Momsrapport · syntetisk förhandsvisning').replace(/<div className="studio-tabs"[\s\S]*?<\/div>/,'').replace('Designförslag för granskning · ekonomiska funktioner är simulerade · ingen kandidat eller publicering.','Lokalt syntetiskt prov · ingen verklig bokföring eller deklarationsinlämning.')
 const definitions={invoices:{app:invoiceApp,service:invoiceService},assets:{app:assetApp,service:currentServiceExports(['previewFixedAssetAcquisition'])+assetServices+assetWrites},sie:{app:sieApp,service:sieService},utilities:{app:utilitiesApp,service:''},vat:{app:vatScene,service:vatServices},admin:{app:protocolApp.replace('</header>', '<button type="button" onClick={()=>state.pending.shift()?.resolve()}>Slutför syntetisk förhandsvisning</button></header>'),service:adminMock}}
 if(only?.includes('category'))definitions.category={app:categoryApp,service:'',client:categoryClient}
 for(const [name,definition] of Object.entries(definitions).filter(([name])=>!only||only.includes(name))){
  const bundle=await build({stdin:{contents:definition.app,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_SUPABASE_URL':'"SYNTHETIC_TRANSPORT_ONLY"'},plugins:[{name:'synthetic-boundaries',setup(b){
   b.onResolve({filter:/^fixture-current-accounting-service$/},()=>({path:path.resolve('src/lib/accountingService.ts')}))
   b.onResolve({filter:/^real-service$/},()=>({path:path.resolve('src/lib/accountingService.ts')}))
   b.onResolve({filter:/^(vat-before|admin-proposal)$/},a=>({path:path.resolve(a.path==='vat-before'?'src/components/Momsrapport.tsx':'src/components/AdminPanel.tsx')}))
   b.onResolve({filter:/supabaseClient$/},()=>({path:name==='admin'?'service':'client',namespace:'mock'}))
   b.onResolve({filter:/accountingService$|vatReportService$|vatPeriodCreation$|sieImport$|subscriptionLimits$|^services$|^\.\/mocks$/},()=>({path:'service',namespace:'mock'}))
   b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:a.path==='service'?definition.service:name==='admin'?adminMock:definition.client??(name==='assets'?noTransportSdk:name==='vat'?`import{available,reviewRpc}from'services';const query=table=>{const q=new Proxy({},{get:(_,key)=>key==='then'?resolve=>{const data=available(table);resolve({data,count:data.length,error:null})}:()=>q});return q};export const supabase={auth:{getSession:async()=>({data:{session:{access_token:'synthetic-vat'}},error:null}),getUser:async()=>({data:{user:{id:'synthetic-vat'}},error:null})},rpc(name,args){return{setHeader(k,v){if(k!=='Authorization'||v!=='Bearer synthetic-vat')throw Error('Token mismatch');return this},then(resolve,reject){return reviewRpc(name,args).then(resolve,reject)}}},from:query};`:client),loader:'tsx',resolveDir:process.cwd()}))
  }}]})
  const js=bundle.outputFiles[0].text
  if(js.includes('supabase.co')||js.includes('SUPABASE_SERVICE_ROLE'))throw Error('Unexpected real transport')
  scenes[name]=`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · ${only?'4E':'4D'} · ${name}</title><style>${css}${name==='admin'?adminShellCss:''}</style></head><body style="background:#f8fafc"><div id="root"></div><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`
 }
 if(!only||only.includes('favorites'))scenes.favorites=(await buildActionAvailabilityPreview({app:actionPreviewApp.replace('lastSubmitted={null}', 'lastSubmitted={{type:"expense",amount:"125",vatRate:25}}').replace('onSaveFavorite={async()=>{}}', "onSaveFavorite={async name=>submit('Favorit',{name})}")})).html
 const links=[['invoices','Fakturor'],['vat','Momsrapport'],['assets','Inventarier'],['sie','SIE-import'],['admin','Admin'],['utilities','Bilagor, favoriter och återhämtning'],['favorites','Spara favorit'],['category','Ny manuell kategori']].filter(([key])=>scenes[key])
 const html=`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · KAN-153 ${only?'4E':'4D'}</title><style>body{margin:0;font:15px/1.5 Arial;background:#f8fafc;color:#1e293b}header{padding:16px;background:white;border-bottom:1px solid #cbd5e1}h1{font-size:20px;margin:0}nav{display:flex;gap:8px;flex-wrap:wrap}a{padding:10px;border:1px solid #cbd5e1;border-radius:8px;color:#065f46;background:#fff}iframe{display:block;width:100%;height:calc(100vh - 190px);min-height:650px;border:0}</style></head><body><header><h1>SoloLedger · ${only?'4E':'4D'} · lokal syntetisk förhandsvisning</h1><p>Ordinarie produktkomponenter. Inga verkliga dataändringar eller externa anslutningar.</p><nav>${links.map(([key,label])=>`<a href="/${key}" target="preview">${label}</a>`).join('')}<a href="/synthetic.pdf" download>Hämta syntetisk PDF-bilaga</a></nav></header><iframe name="preview" title="Produktförhandsvisning" src="/invoices"></iframe></body></html>`
 return{html,csp,scenes,files:{...sieExamples,'synthetic.pdf':syntheticPdf}}
}
