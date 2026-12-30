// Actual form, review hook/service and page handlers; only SDK/Auth boundary simulated.
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'

export async function buildForeignReviewPreview(nonce) {
 const source=await readFile('src/app/page.tsx','utf8'),tree=ts.createSourceFile('page.tsx',source,99,true,4),handlers={},declarations={}
 const names=['handleFileUpload','startOrdinaryReview','finishStandardBooking','runStandardBooking','handleAddTransaction','startPeriodizedReview','runForeignPurchase','handleVatV2RuntimeBooking','resumeForeignPurchase']
 function visit(node){if(ts.isFunctionDeclaration(node)&&names.includes(node.name?.text))handlers[node.name.text]=node.getText(tree);if(ts.isVariableDeclaration(node)&&['ordinaryReviewScope','ordinaryReview','periodizedReview','foreignReviewScope','foreignReview'].includes(node.name.getText(tree)))declarations[node.name.getText(tree)]=node.getText(tree);ts.forEachChild(node,visit)}visit(tree)
 if(Object.keys(handlers).length!==9||Object.keys(declarations).length!==5)throw Error('Missing actual Home integration')
 const client=`
function send(name,args,token){const owner=window.fx.owner;const mode=window.fx.mode;window.fx.calls.push({name,args,owner,token});
 if((name==='preview_ordinary_booking'||name==='preview_periodized_booking'||name==='preview_foreign_booking')&&mode==='missing-preview')return Promise.resolve({data:null,error:{code:'PGRST202',message:'Granskningsfunktionen saknas i det simulerade svaret.'}});
 return fetch('/api/rpc',{method:'POST',headers:{'Content-Type':'application/json','X-Sololedger-Preview':window.fx.nonce},body:JSON.stringify({name,args,owner,token})}).then(r=>r.json()).then(async result=>{
 if(((name==='preview_ordinary_booking'||name==='preview_periodized_booking'||name==='preview_foreign_booking')&&mode==='hold-preview')||((name==='book_transaction_atomic'||name==='book_periodized_transaction_atomic'||name==='book_vat_v2_eu_service_reverse_charge_atomic')&&mode==='hold-write'))await new Promise(resolve=>window.fx.release=resolve);
 if((name==='book_transaction_atomic'||name==='book_periodized_transaction_atomic'||name==='book_vat_v2_eu_service_reverse_charge_atomic')&&mode==='lost-write')throw Error('Simulerat förlorat svar efter verklig lokal commit');
 if((name==='preview_ordinary_booking'||name==='preview_periodized_booking'||name==='preview_foreign_booking')&&mode==='malformed-preview'&&result.data)result.data.context.user_id='00000000-0000-4000-8000-000000000000';
 return result;});}
export const supabase={auth:{getSession:async()=>({data:{session:{access_token:'synthetic-local:'+window.fx.owner}},error:null}),getUser:async token=>({data:{user:{id:token?token.replace('synthetic-local:',''):window.fx.owner}},error:null})},
rpc(name,args){let token='Bearer synthetic-local:'+window.fx.owner;return{setHeader(key,value){if(key==='Authorization')token=value;return this},then(resolve,reject){return send(name,args,token).then(resolve,reject)}}},
storage:{from(bucket){return{async upload(name,file){window.fx.calls.push({name:'storage-upload',path:name,file:file.name});const r=await fetch('/api/attachment',{method:'POST',headers:{'Content-Type':'application/json','X-Sololedger-Preview':window.fx.nonce},body:JSON.stringify({owner:window.fx.owner,path:name,mime:file.type,filename:file.name,size:file.size})});return r.json()}}}},
from(table){const filters={};return{select(){return this},eq(k,v){filters[k]=v;return this},order(){return this},async maybeSingle(){if(table!=='closed_years')throw Error('Unsupported preview read');const r=await fetch('/api/year?owner='+encodeURIComponent(window.fx.owner)+'&year='+encodeURIComponent(filters.year));return r.json()},then(resolve,reject){if(table!=='favorites')return Promise.reject(Error('Unsupported preview table')).then(resolve,reject);return Promise.resolve({data:[],count:0,error:null}).then(resolve,reject)}}}};
`
 const entry=`
import React,{useEffect,useRef,useState}from'react';import{createRoot}from'react-dom/client';
import ForeignBookingReview from './src/components/ForeignBookingReview';import{useForeignBookingReview}from'./src/hooks/useForeignBookingReview';import{foreignReviewInput}from'./src/lib/foreignBookingReview';import{usePurchaseBookingAttempt}from'./src/hooks/usePurchaseBookingAttempt';import{makePurchaseBookingAttempt,PurchaseBookingUncertainError,PurchaseBookingRejectedError}from'./src/lib/purchaseBookingAttempt';import PurchaseBookingRecovery from './src/components/PurchaseBookingRecovery';
import PeriodizedBookingReview from './src/components/PeriodizedBookingReview';import{usePeriodizedBookingReview}from'./src/hooks/usePeriodizedBookingReview';import TransactionForm from './src/components/TransactionForm';import OrdinaryBookingReview from './src/components/OrdinaryBookingReview';
import{useOrdinaryBookingReview}from'./src/hooks/useOrdinaryBookingReview';import{ordinaryReviewKey,plannedOrdinaryAttachment}from'./src/lib/ordinaryBookingReview';
import{parseStandardBookingAmount}from'./src/lib/standardBookingAmount';import{readStandardBookingAttempt,saveStandardBookingAttempt,clearStandardBookingAttempt,StandardBookingSubmissionError}from'./src/lib/standardBookingAttempt';
import{requireProfileContext,isCurrentProfileContext,beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';import{verifyProfileWrite}from'./src/lib/profileWriteGuard';
import{bookStandardBookingAttempt,buildForeignPurchasePayload,isYearClosed,updateTransaction}from'./src/lib/accountingService';import{canCreateTransactions}from'./src/lib/subscriptionLimits';
import{categoryRedirectsToFixedAssets}from'./src/lib/accountCategoryUi';import{newBookingCategoryError}from'./src/lib/bookingCategoryVisibility';
import{isTransactionSystemManagedInUi,transactionSourceUiLabel}from'./src/lib/transactionSourceUi';import{formatLocalDateOnly}from'./src/lib/vatLifecycleUi';
import{profileToCompanyVatProfile}from'./src/lib/vatProfileAdapter';import{useEconomicAction}from'./src/hooks/useEconomicAction';import{economicActionMessages}from'./src/lib/economicAction';import EconomicActionNotice from'./src/components/EconomicActionNotice';import{supabase}from'./src/lib/supabaseClient';
function App({config}){
 const user={id:config.owner};const[profile]=useState(config.profile);const[ticket]=useState(()=>{const t=beginProfileContext(user.id);acceptProfileContext(t,user.id);return t});
 const verifyProfile=()=>verifyProfileWrite(ticket);const profileContextReady=true,profileContextKey=ticket.sequence;
 const[formData,setFormData]=useState({date:'2026-12-23',description:'',amount:'',type:'',vatRate:0,inputVatDeduction:'profile_default',file:null});
 const[periodisera,setPeriodisera]=useState(false),[periodMonth,setPeriodMonth]=useState('2027-01'),[activeTab,setActiveTab]=useState('dashboard');
 const selectedYear=2026,editingId=null,editingBooked=false,isYearLocked=false,kontoplan=config.chart,kontoplanLoaded=true,kontoplanLoading=false,kontoplanError=null;
 const[uploading,setUploading]=useState(false),submitInFlightRef=useRef(false),[pendingBooking,setPendingBooking]=useState(null),[bookingStorageError,setBookingStorageError]=useState(null),bookingOwnerLoaded=user.id;
 const[retainedBookingAttachment,setRetainedBookingAttachment]=useState(null),uploadedOrdinaryFile=useRef(null),[lastSubmitted,setLastSubmitted]=useState(null);
 const purchaseBooking=usePurchaseBookingAttempt(user.id,true),correctionYear={busy:false};
 const[foreignDraftKey,setForeignDraftKey]=useState(''),[foreignBookingGeneration,setForeignBookingGeneration]=useState(0),uploadedForeignFile=useRef(null);
 const paymentAccountRoles={configuredRoles:config.roles};const{action:economicAction,state:economicState}=useEconomicAction();
 const[showLimitPaywall,setShowLimitPaywall]=useState(false),[db,setDb]=useState({transactions:[],bankBalance:0}),transactions=db.transactions;
 const refreshFreeUsageCount=async()=>0;
 const refreshDataWithStatus=async()=>{const r=await fetch('/api/state?owner='+encodeURIComponent(user.id));if(!r.ok)return{ok:false};const data=await r.json();if(window.fx.mode==='hold-refresh')await new Promise(resolve=>window.fx.releaseRefresh=resolve);setDb(data);return{ok:true}};
 const cancelEdit=()=>{throw Error('Endast nya vanliga bokningar ingår i denna provvy.')};const isSystemManagedTransaction=isTransactionSystemManagedInUi,describeSystemManagedTransaction=transactionSourceUiLabel;
 const ${declarations.ordinaryReviewScope};const ${declarations.ordinaryReview};const ${declarations.periodizedReview};const ${declarations.foreignReviewScope};const ${declarations.foreignReview};
 useEffect(()=>{window.fx.readyOwner=user.id;const read=()=>{try{setPendingBooking(readStandardBookingAttempt(localStorage,user.id));setBookingStorageError(null)}catch(e){setBookingStorageError(e.message)}};read();window.addEventListener('storage',read);void refreshDataWithStatus();return()=>window.removeEventListener('storage',read)},[user.id]);
 ${Object.values(handlers).join('\n')}
 return <><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8"><div className="text-xl font-black tracking-tight text-emerald-800">SoloLedger<span className="ml-2 text-xs font-medium text-slate-500">Lokalt prov</span></div><div className="text-xs text-slate-600">Jessikas provfirma · 2026</div></div></header>
 <main className="mx-auto max-w-6xl px-3 py-5 sm:px-8 sm:py-8">
 <details className="mb-5 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900"><summary className="cursor-pointer font-semibold">Isolerad lokal provvy – så fungerar den</summary><p className="mt-2">Formuläret, granskningsöversikten och bokningshanteringen använder produktens kod. Granskning, bokföring, journal, kvitton och verifikationsnummer körs på riktigt i en separat syntetisk lokal PostgreSQL-databas. Inloggning, prenumeration och övrig sidram är simulerade. Valda filer ersätts av syntetisk filmetadata; inga filbytes laddas upp. Inga verkliga kunduppgifter eller externa tjänster används.</p><button className="mt-3 underline" onClick={()=>void window.fx.newCompany()}>Öppna ett nytt syntetiskt företag</button></details>
 <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Bokföring</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Registrera en affärshändelse</h1></div><span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">2026</span></div>
 <div className="mb-5 grid grid-cols-2 gap-3"><div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Bokförda verifikationer i provföretaget</p><p className="mt-1 text-xl font-bold">{db.transactions.length}</p></div><div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Företagskonto 1930</p><p className="mt-1 text-xl font-bold">{Number(db.bankBalance).toLocaleString('sv-SE',{minimumFractionDigits:2,maximumFractionDigits:2})} kr</p></div></div>
 <PurchaseBookingRecovery pending={purchaseBooking.pending} error={purchaseBooking.error} ready={purchaseBooking.ready} busy={uploading||economicState.busy} onRefresh={purchaseBooking.refresh} onResume={()=>void resumeForeignPurchase()} onClose={()=>void runForeignPurchase(true,undefined,true).catch(e=>alert(e.message))}/>
 <EconomicActionNotice id="bookkeeping-economic-status" state={economicState}/>
 {foreignReview.error&&<p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{foreignReview.error}</p>}
 {periodizedReview.error&&<p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{periodizedReview.error}</p>}
 {ordinaryReview.error&&<p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{ordinaryReview.error}</p>}
 {bookingStorageError&&<p role="alert">{bookingStorageError}</p>}
 {pendingBooking&&<section aria-label="Sparat bokningsförsök" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm"><p>Återuppta samma sparade bokningsförsök. Skapa inte en ny bokning när utfallet är oklart.</p><button className="mt-3 rounded-xl bg-slate-800 px-4 py-3 font-semibold text-white" disabled={uploading} onClick={()=>void runStandardBooking(true)}>Återuppta samma bokningsförsök</button></section>}
 <fieldset disabled={Boolean(pendingBooking||bookingStorageError||purchaseBooking.pending||!purchaseBooking.ready)} className="min-w-0"><TransactionForm formData={formData} setFormData={setFormData} kontoplan={kontoplan} kontoplanReady={true} isYearLocked={false} editingId={null} editingBooked={false} uploading={uploading||ordinaryReview.loading||periodizedReview.loading||foreignReview.loading} reviewing={ordinaryReview.loading||periodizedReview.loading||foreignReview.loading}
 externalBusy={economicState.busy} externalStatusId={economicState.busy?'bookkeeping-economic-status':undefined} externalBlockReason={pendingBooking||purchaseBooking.pending?'Återuppta samma sparade försök först.':!purchaseBooking.ready?'Kontrollerar sparade försök.':null}
 periodisera={periodisera} setPeriodisera={setPeriodisera} periodMonth={periodMonth} setPeriodMonth={setPeriodMonth}
 onSubmit={handleAddTransaction} onVatV2Submit={handleVatV2RuntimeBooking} onForeignDraftChange={setForeignDraftKey} foreignBookingGeneration={foreignBookingGeneration} onCancelEdit={cancelEdit} userId={user.id} onUploadAttachment={handleFileUpload}
 vatStatus={profile.vat_status} domesticSalesVatTreatment={profile.domestic_sales_vat_treatment} companyVatProfileResult={profileToCompanyVatProfile(profile)}
 lastSubmitted={lastSubmitted} onSaveFavorite={async()=>setLastSubmitted(null)} onDismissFavorite={()=>setLastSubmitted(null)} paymentAccountRoles={config.roles} paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null} onRefreshPaymentAccountRoles={async()=>{}} onOpenPaymentAccountSettings={()=>{}} onOpenCustomerInvoices={()=>{}} onOpenFixedAssets={()=>{}} onOpenChart={()=>{}}
 onClearAttachmentDraft={()=>{setRetainedBookingAttachment(null);uploadedOrdinaryFile.current=null}} hasRetainedAttachmentDraft={retainedBookingAttachment?.userId===user.id}/></fieldset>
 {foreignReview.review&&<ForeignBookingReview draft={foreignReview.review} busy={uploading} onBack={()=>{if(!submitInFlightRef.current)foreignReview.close()}} onConfirm={()=>runForeignPurchase(false,foreignReview.review).catch(e=>alert(e.message))}/>}
 {periodizedReview.review&&<PeriodizedBookingReview draft={periodizedReview.review} busy={uploading} onBack={()=>{if(!submitInFlightRef.current)periodizedReview.close()}} onConfirm={()=>runStandardBooking(false,periodizedReview.review)}/>}
 {ordinaryReview.review&&<OrdinaryBookingReview draft={ordinaryReview.review} busy={uploading} onBack={()=>{if(!submitInFlightRef.current)ordinaryReview.close()}} onConfirm={()=>runStandardBooking(false,ordinaryReview.review)}/>}
 {showLimitPaywall&&<p role="alert">Gratisgränsen är nådd.</p>}
 {db.transactions.length>0&&<section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Senaste bokföring i provföretaget</h2>{db.transactions.map(tx=><div key={tx.id} className="mt-3 border-t border-slate-100 pt-3 text-sm"><p className="font-semibold">VER-{tx.ver_nr} · {tx.description}</p><p className="mt-1 text-slate-600">{tx.date} · {Number(tx.amount).toLocaleString('sv-SE')} kr</p></div>)}</section>}
 </main></>;
}
async function boot(){const query=new URLSearchParams(location.search);const config=await fetch('/api/session'+(query.has('cohort')?'?cohort='+encodeURIComponent(query.get('cohort')):'')).then(r=>r.json());window.fx={owner:config.owner,nonce:${JSON.stringify(nonce)},mode:'normal',calls:[],release:null};const root=createRoot(document.getElementById('root'));function install(c){window.fx.owner=c.owner;window.fx.config=c;root.render(<App key={c.owner} config={c}/>)};window.fx.install=install;window.fx.newCompany=async()=>{const c=await fetch('/api/cohort',{method:'POST',headers:{'X-Sololedger-Preview':window.fx.nonce}}).then(r=>r.json());history.replaceState(null,'','/?cohort='+c.owner);install(c);return c};install(config)}void boot();
`
 const result=await build({stdin:{contents:entry,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',plugins:[{name:'isolated-local-sdk',setup(b){b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'local-preview'}));b.onLoad({filter:/.*/,namespace:'local-preview'},()=>({contents:client,loader:'ts',resolveDir:process.cwd()}))}}]})
 const js=result.outputFiles[0].text
 if(js.includes('supabase.co')||js.includes('SUPABASE_SERVICE_ROLE'))throw Error('External client accidentally included')
 const css=await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})
 const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
 return{html:`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · Granska bokföring · Lokal provvy</title><style>${css.css}\n</style></head><body style="background:#f8fafc"><div id="root"></div><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`,csp,handlers:Object.keys(handlers),entry}
}
