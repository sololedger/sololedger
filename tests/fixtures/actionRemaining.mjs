import {assetReviewPlanSource} from './legacyAssetReviewAdapter.mjs'
import {customerInvoiceReviewService} from './customerInvoiceReviewService.mjs'
export const prelude=`
import React,{useState,useEffect} from 'react';import{createPortal}from'react-dom';import{createRoot}from'react-dom/client';
import{beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';
const owner='00000000-0153-4000-8000-000000000001';window.fixtureServiceOwner=owner;acceptProfileContext(beginProfileContext(owner),owner);
window.fx={calls:[],release:null,perform:async(kind,payload)=>{window.fx.calls.push({kind,payload});window.fx.notify?.(true);await new Promise(r=>window.fx.release=r);window.fx.release=null;window.fx.notify?.(false)}};
function Controls({scenario,setScenario,vatProfile=false,allowBusy=false,allowMissing=true,allowLocked=true}){const[waiting,setWaiting]=useState(false);useEffect(()=>{window.fx.notify=setWaiting;return()=>{window.fx.notify=null}},[]);const dialog=waiting?document.querySelector('dialog[open]'):null;return <><header className="p-4 border-b bg-white space-y-3"><p>Endast syntetiska uppgifter. Inget skickas till externa tjänster.</p>{(allowLocked||allowMissing||allowBusy||vatProfile)&&<label>Provläge<select aria-label="Provläge" className="border p-2" value={scenario} onChange={e=>setScenario(e.target.value)}><option value="normal">Grundläge</option>{allowLocked&&<option value="locked">Låst år</option>}{allowBusy&&<option value="busy">Pågår</option>}{allowMissing&&<option value="missing">Underlag saknas</option>}{vatProfile&&<option value="vat-exempt">Profilen tillåter inte svensk moms</option>}</select></label>}<button type="button" className="border rounded p-3 ml-2" onClick={()=>window.fx.release?.()}>Slutför syntetiskt svar</button></header>{dialog&&createPortal(<div className="mt-4 border-t p-3"><p>Lokalt syntetiskt prov – inget skickas.</p><button type="button" className="rounded border p-3" onClick={()=>window.fx.release?.()}>Slutför syntetiskt dialogsvar</button></div>,dialog)}</>}
`
export const invoiceApp=prelude+`
import Panel from './src/components/CustomerInvoicesPanel';
function App(){const[scenario,setScenario]=useState('normal');return <><Controls {...{scenario,setScenario}} vatProfile allowMissing={false}/><main className="sl-invoices max-w-6xl mx-auto p-4"><Panel owner={owner} verifyProfile={async()=>owner} selectedYear={2026} isYearLocked={scenario==='locked'} vatStatus={scenario==='vat-exempt'?'not_registered':'registered'} domesticSalesVatTreatment={scenario==='vat-exempt'?'exempt':'taxable'} onUploadAttachment={async(_file,path)=>path??owner+'/synthetic.pdf'} onBookkeepingChanged={async()=>{}}/></main></>}
createRoot(document.getElementById('root')).render(<App/>);
`
export const invoiceService=`
export {buildCustomerInvoicePayload} from 'real-service';
const invoice={id:'00000000-0153-4000-8000-000000000003',invoiceNumber:'SYN-4D',customerName:'Syntetisk kund',invoiceDate:'2026-12-01',serviceDate:'2026-12-01',dueDate:'2026-12-31',grossAmount:125,netAmount:100,vatAmount:25,vatRate:25,vatTreatment:'taxable',paymentStatus:'unpaid',paidAt:null,attachmentUrl:'00000000-0153-4000-8000-000000000001/invoice.pdf',bookings:[]};
export async function getCustomerInvoices(){return [invoice]}
export async function submitInvoiceBookingAttempt(a){await window.fx.perform('invoice',a);return {success:true,review_contract:'customer-invoice-review-v1',invoice_id:invoice.id,...(!['create_customer_invoice_atomic','update_customer_invoice_unbooked_atomic'].includes(a.request.action)?{ver_nr:42,transaction_id:crypto.randomUUID()}:{}),attempt_user:a.userId,attempt_key:a.key,attempt_request:{action:a.request.action,...a.request.args}}}
`+customerInvoiceReviewService
export const assetApp=prelude+`
import Assets from './src/components/FixedAssetsPanel';
function App(){const[scenario,setScenario]=useState('normal');return <><Controls {...{scenario,setScenario}}/><main className="max-w-6xl mx-auto p-4"><Assets owner={owner} verifyProfile={async()=>owner} selectedYear={2026} isYearLocked={scenario==='locked'} companyVatProfileResult={{profile:{defaultDeductionEntitlement:'full'}}} paymentAccountRoles={[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}]} paymentAccountRolesLoaded={scenario!=='missing'} paymentAccountRolesLoading={scenario==='missing'} paymentAccountRolesError={null} onOpenForeignPurchase={()=>{}} onOpenPaymentAccountSettings={()=>{}} onRefreshPaymentAccountRoles={async()=>{}} onBookkeepingChanged={async()=>{}}/></main></>}
createRoot(document.getElementById('root')).render(<App/>);
`
export const assetWrites=assetReviewPlanSource+`
window.fixtureServiceRpc=(name,args)=>{if(name!=='preview_fixed_asset_acquisition')throw Error('Unplanned synthetic asset RPC: '+name);return{data:fixtureAssetReview(args.p_payload,window.fixtureServiceOwner,{rules,assets}),error:null}};
export {buildFixedAssetAcquisitionPayload} from 'real-service';
import{fixedAssetReviewInput}from'./src/lib/fixedAssetBookingReview';
export async function bookPurchaseBookingAttempt(a){if(a.kind!=='asset'||a.userId!==window.fixtureServiceOwner||a.payload.review_version!==1)throw Error('Unplanned synthetic asset attempt');parseFixedAssetBookingReview(a.payload.expected_review,a.userId,fixedAssetReviewInput(a.payload));await window.fx.perform('asset-purchase',a);return{success:true,review_contract:'fixed-asset-review-v1',attempt_user:a.userId,attempt_key:a.payload.idempotency_key,attempt_kind:a.kind,attempt_request:structuredClone(a.payload),transaction_id:crypto.randomUUID(),ver_nr:43,idempotent_replay:false,asset_id:crypto.randomUUID(),decision_type:'immediate_expense_small_value',reclassification_amount:0}}
export async function closePurchaseBookingAttempt(){throw Error('Use established recovery fixture for stored attempts')}
`
export const sieApp=prelude+`
import Sie from './src/components/SieImportModal';
function App(){const[scenario,setScenario]=useState('normal'),[open,setOpen]=useState(false);return <><Controls {...{scenario,setScenario}} allowLocked={false} allowMissing={false}/><main className="p-4"><p className="mb-4">Hämta provfiler innan du öppnar dialogen: <a className="underline" href="/valid.sie" download>giltig syntetisk fil</a> · <a className="underline" href="/invalid.sie" download>ogiltig syntetisk fil</a></p><button type="button" className="border p-3" onClick={()=>setOpen(true)}>Öppna SIE-import</button><Sie isOpen={open} onClose={()=>setOpen(false)} userId={owner} profile={{subscription_type:'paid'}} refreshData={async()=>{}} onUsageChanged={async()=>{}} onLimitReached={()=>{}}/></main></>}
createRoot(document.getElementById('root')).render(<App/>);
`
export const sieService=`
export class SieImportError extends Error{}
export async function importSieBatch(file){await window.fx.perform('sie',{name:file.name});return {success:true,importedCount:1,verificationCount:1,importBatchId:'synthetic'}}
export async function getFreeTransactionUsage(){return 0}
export function canCreateTransactions(){return true}
`
export const utilitiesApp=prelude+`
import Attachments from './src/components/AccountingAttachmentHistory';import Favorites from './src/components/FavoriteChips';import Recovery from './src/components/PurchaseBookingRecovery';import Correction from './src/components/CorrectionYearRecovery';import Subscribe from './src/components/SubscribeButton';
function App(){const[scenario,setScenario]=useState('normal'),[busy,setBusy]=useState(false),[purchasePending,setPurchasePending]=useState(true),[selected,setSelected]=useState(''),[outcome,setOutcome]=useState({kind:'unknown',message:'Syntetiskt sparat försök behöver kontrolleras.'});const perform=async kind=>{setBusy(true);try{await window.fx.perform(kind,{});setSelected('Syntetisk kontroll slutförd.')}finally{setBusy(false)}};
 const resumePurchase=async kind=>{await perform(kind);setPurchasePending(false);setSelected('Syntetiskt köpförsök kontrollerat och avslutat. Ingen verklig bokföring har ändrats.')}
 const controller={ready:scenario!=='missing',busy:busy||scenario==='busy',error:null,attempt:{target:{kind:'yearLock',year:2025},outcome},run:async()=>{await perform('correction-recovery');const next={kind:'succeeded',message:'Syntetiskt kvitto kontrollerat.'};setOutcome(next);return{outcome:next}},refresh:()=>{},isCurrent:()=>true};
 return <><Controls {...{scenario,setScenario}} allowBusy/><main className="max-w-4xl mx-auto p-4 space-y-6"><section className="rounded border p-4"><h2>Bilagor</h2><Attachments owner={owner} entityType="transaction" entityId="synthetic-transaction" locked={scenario==='locked'} onUpload={async()=>owner+'/synthetic.pdf'}/></section><section className="rounded border p-4"><h2>Favoriter</h2><Favorites userId={owner} refreshKey={0} categoryError={id=>id==='hidden'?'Kategorin är dold för ny bokföring. Välj en annan kategori.':null} onSelect={fav=>setSelected('Vald favorit: '+fav.name)}/></section><section className="rounded border p-4"><h2>Återhämtning</h2><Recovery pending={purchasePending?{kind:'asset',payload:{description:'Syntetiskt köp',date:'2026-12-23'}}:null} error={null} ready={scenario!=='missing'} busy={busy||scenario==='busy'} onResume={()=>{void resumePurchase('purchase-recovery')}} onRefresh={()=>{}} onClose={()=>{void resumePurchase('purchase-close')}}/><Correction controller={controller} onResolved={async()=>({ok:true})}/></section><section className="rounded border p-4"><h2>Prenumerationsknapp</h2><Subscribe/></section><p role="status">{selected}</p></main></>}
createRoot(document.getElementById('root')).render(<App/>);
`
export const client=`
let favorites=[{id:'one',name:'Programvara',type:'expense',amount:125,vat_rate:25},{id:'two',name:'Dold kategori',type:'hidden',amount:100,vat_rate:0}];
const chain={table:'',write:false,select(){return this},eq(key,value){if(key==='id')this.target=value;return this},order(){return this},range(){return this},delete(){this.write=true;return this},then(resolve,reject){return(this.write?window.fx.perform('favorite-delete',{id:this.target}).then(()=>{if(window.fx.failDelete)return{data:null,error:{message:'Syntetiskt avslag'}};favorites=favorites.filter(f=>f.id!==this.target);return{data:[],error:null}}):Promise.resolve({data:this.table==='favorites'?favorites:[],count:this.table==='favorites'?favorites.length:0,error:null})).then(resolve,reject)}};
export const supabase={from(table){return Object.assign(Object.create(chain),{table})},auth:{getUser:async()=>({data:{user:{id:'00000000-0153-4000-8000-000000000001'}},error:null}),getSession:async()=>({data:{session:{access_token:'synthetic-only'}}})},rpc:async(name,args)=>{await window.fx.perform('attachment-add',{name,args});return{data:{success:true},error:null}},storage:{from(){throw Error('No external attachment access in this preview')}}};
window.fetch=async()=>{await window.fx.perform('checkout',{});return {json:async()=>({error:'Syntetiskt prov avslutat. Ingen betalning startades.'})}};
`

const example=amount=>['#FLAGGA 0','#PROGRAM "SoloLedger syntetiskt" "1"','#FORMAT PC8','#GEN 20261223','#SIETYP 4','#FNAMN "Syntetisk firma"','#ORGNR "000000-0000"','#RAR 0 20260101 20261231','#KONTO 1930 "Bank"','#KONTO 2018 "Egen insattning"','#VER A 1 20261201 "Syntetisk insattning"','{','#TRANS 1930 {} 100','#TRANS 2018 {} '+amount,'}'].join('\n')
export const sieExamples={'valid.sie':example('-100'),'invalid.sie':example('100')}

const content='BT /F1 14 Tf 30 150 Td (SoloLedger - syntetiskt provunderlag) Tj ET'
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
let pdf='%PDF-1.4\n';const offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}const xref=pdf.length;pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n'
export const syntheticPdf=pdf
