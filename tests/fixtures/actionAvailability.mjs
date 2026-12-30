import {actionSupplierReview} from './actionSupplierReview.mjs'
export const actionPreviewApp = `
import React,{useState}from'react';import{createRoot}from'react-dom/client';
import TransactionForm from'./src/components/TransactionForm';
import SupplierYearEndPanel from'./src/components/SupplierYearEndPanel';
import TransactionTable from'./src/components/TransactionTable';
import{actionAvailability}from'./src/lib/actionAvailability';import{beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';
import{profileToCompanyVatProfile}from'./src/lib/vatProfileAdapter';
const owner='00000000-0153-4000-8000-000000000001',txId='00000000-0153-4000-8000-000000000003';
acceptProfileContext(beginProfileContext(owner),owner);
const chart=[{id:'expense',user_id:owner,name:'Programvara',debit_account:'5420',credit_account:'1930',default_vat_rate:25,hidden_from_new_booking:false}];
const tx={id:txId,user_id:owner,date:'2026-03-01',description:'Syntetisk programvara',amount:125,type:'expense',vat_rate:25,source:'manual',booked:true,is_correction:false,file_url:owner+'/synthetic.pdf'};
const journalMap={[txId]:[{id:'j1',transaction_id:txId,user_id:owner,date:'2026-03-01',ver_nr:3,account_number:'5420',debit:100,credit:0},{id:'j2',transaction_id:txId,user_id:owner,date:'2026-03-01',ver_nr:3,account_number:'2641',debit:25,credit:0},{id:'j3',transaction_id:txId,user_id:owner,date:'2026-03-01',ver_nr:3,account_number:'1930',debit:0,credit:125}]};
const tx2='00000000-0153-4000-8000-000000000004';journalMap[tx2]=journalMap[txId].map((e,i)=>({...e,id:'k'+i,transaction_id:tx2,ver_nr:4}));const historyTransactions=[tx,{...tx,id:tx2,description:'Syntetisk licens med gemensam bilaga'}];
function App(){
 const[view,setView]=useState('book'),[scenario,setScenario]=useState('normal'),[generation,setGeneration]=useState(0),[receipt,setReceipt]=useState('');
 const[formData,setFormData]=useState({date:'2026-12-23',description:'',amount:'',type:'',vatRate:0,inputVatDeduction:'profile_default',file:null});
 const[periodisera,setPeriodisera]=useState(false),[periodMonth,setPeriodMonth]=useState('2027-01');
 const[waiting,setWaiting]=useState(false),[foreignBookingGeneration,setForeignBookingGeneration]=useState(0);
 const isYearLocked=scenario==='locked',profileContextReady=scenario!=='profile';
 const economicAction={current:{busy:waiting||scenario==='busy'}};
 const correctionReview={loading:false};
 const correctionYear={busy:false,blocked:scenario==='unknown',attempt:scenario==='unknown'?{outcome:{kind:'unknown'}}:null,error:null};
 __CORRECTION_AVAILABILITY__
 __EDIT_AVAILABILITY__
 function choose(value){setScenario(value);localStorage.removeItem('sololedger.supplierYearEnd.'+owner);if(value==='unknown')localStorage.setItem('sololedger.supplierYearEnd.'+owner,JSON.stringify({owner,command:{action:'book',request_key:'00000000-0153-4000-8000-000000000009',fiscal_year:2026}}));setGeneration(n=>n+1)}
 async function submit(kind,payload){window.fx.calls.push({kind,payload});setWaiting(true);setReceipt('');await new Promise(r=>window.fx.release=r);setWaiting(false);setReceipt('Syntetiskt svar: '+kind+' är klart. Ingen verklig bokföring har skapats.')}
 const externalBlockReason=scenario==='unknown'?'Återuppta samma sparade bokningsförsök först.':scenario==='profile'?'Företagsprofilen behöver kontrolleras först.':null;
 return <main className="mx-auto max-w-7xl p-4 sm:p-8"><header className="mb-6 rounded-xl border bg-white p-4"><h1 className="text-xl font-bold">KAN-153 4B.3 · Syntetisk förhandsvisning</h1><p className="mt-2 text-sm">Ordinarie produktkomponenter med syntetiska uppgifter. Inga externa anrop eller verkliga bokningar.</p>
 <nav aria-label="Välj område" className="mt-4 flex flex-wrap gap-3">{[['book','Bokföring och utlandsköp'],['history','Historik och rättelser'],['supplier','Bokslutsskulder']].map(([value,label])=><button type="button" className="rounded border px-3 py-2" aria-pressed={view===value} onClick={()=>setView(value)}>{label}</button>)}</nav>
 <nav aria-label="Välj provläge" className="mt-3 flex flex-wrap gap-2">{[['normal','Grundläge'],['locked','Låst år'],['busy','Pågår'],['unknown','Oklart försök'],['profile','Profil ej klar']].map(([value,label])=><button type="button" className="rounded border px-3 py-2" aria-pressed={scenario===value} onClick={()=>choose(value)}>{label}</button>)}</nav>
 <button type="button" className="mt-3 rounded bg-slate-800 px-3 py-2 text-white" onClick={()=>{window.fx.release?.();window.fx.release=null}}>Slutför syntetiskt svar</button></header>
 {receipt&&<p role="status" className="mb-4 rounded border border-emerald-300 bg-emerald-50 p-4">{receipt}</p>}
 {<section hidden={view!=='book'} aria-label="Bokföringsformulär" className="rounded-xl bg-white p-4"><TransactionForm formData={formData} setFormData={setFormData} kontoplan={chart} kontoplanReady={true} isYearLocked={isYearLocked} editingId={null} editingBooked={false} uploading={waiting||scenario==='busy'} externalBlockReason={externalBlockReason}
 periodisera={periodisera} setPeriodisera={setPeriodisera} periodMonth={periodMonth} setPeriodMonth={setPeriodMonth} onSubmit={e=>{e.preventDefault();void submit('Vanlig bokföring',{...formData,periodisera,periodMonth})}} foreignBookingGeneration={foreignBookingGeneration} onVatV2Submit={async(request,file)=>{await submit('Utlandsköp',request);setForeignBookingGeneration(n=>n+1)}} onCancelEdit={()=>{}} userId={owner}
 vatStatus="registered" domesticSalesVatTreatment="taxable" companyVatProfileResult={profileToCompanyVatProfile({vat_status:'registered',domestic_sales_vat_treatment:'taxable',foreign_purchase_reporting:'required',vat_period_type:'year',vat_management_from:'2026-01-01',default_deduction_entitlement:'full'})}
 lastSubmitted={null} onSaveFavorite={async()=>{}} onDismissFavorite={()=>{}} paymentAccountRoles={[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}]} paymentAccountRolesLoaded={true} paymentAccountRolesLoading={false} paymentAccountRolesError={null} onRefreshPaymentAccountRoles={async()=>{}} onOpenPaymentAccountSettings={()=>setReceipt('Navigering: Profil')} onOpenCustomerInvoices={()=>setReceipt('Navigering: Fakturor')} onOpenFixedAssets={()=>setReceipt('Navigering: Inventarier')} onOpenChart={()=>setReceipt('Navigering: Kontoplan')}/></section>}
 {view==='history'&&<section aria-label="Historik"><TransactionTable transactions={historyTransactions} journalMap={journalMap} kontoplan={chart} isYearLocked={isYearLocked} editingId={null} selectedYear={2026}
 getCorrectionAvailability={getCorrectionAvailability} getEditAvailability={getEditAvailability} onEdit={()=>{if(!getEditAvailability().disabled)setReceipt('Syntetisk redigering öppnad.')}}
 onDelete={target=>{if(!getCorrectionAvailability(target).disabled)void submit('Rättelse',{id:target.id})}} onFavorite={()=>{}}/></section>}
 {view==='supplier'&&<SupplierYearEndPanel key={generation} owner={owner} selectedYear={2026} isYearLocked={isYearLocked} accountingReady={profileContextReady} externalBusy={scenario==='busy'} externalActionReason={scenario==='busy'?'En åtgärd pågår. Vänta tills den är klar.':!profileContextReady?'Företagsprofilen behöver kontrolleras först.':null}
 onUploadAttachment={async(_file,path)=>path??owner+'/synthetic.pdf'} onBookkeepingChanged={async()=>{}} onOpenBookkeeping={()=>setView('history')}/>}
 </main>
}window.fx={calls:[],release:null};createRoot(document.getElementById('root')).render(<App/>);
`

export const actionPreviewClient = `
const chain={select(){return this},eq(){return this},in(){return this},order(){return this},range(){return this},limit(){return this},then(resolve){return Promise.resolve({data:[],count:0,error:null}).then(resolve)}};
export const supabase={from(){return Object.create(chain)},auth:{getUser:async()=>({data:{user:{id:'00000000-0153-4000-8000-000000000001'}},error:null})},rpc(){throw Error('Unexpected non-synthetic RPC')},storage:{from(){throw Error('Attachments are synthetic')}}};
`
export const actionPreviewSupplier = actionSupplierReview+`
export class SupplierRejectedError extends Error{};
export const supplierExpenseChoices=[['6110','Kontorsmaterial'],['6212','Mobiltelefon'],['6310','Företagsförsäkring'],['6540','IT-tjänster'],['5910','Annonsering'],['5420','Programvara']];
export async function getSupplierYearEndInvoices(year,owner){return [{id:'00000000-0153-4000-8000-000000000010',user_id:owner,supplier_name:'Syntetisk leverantör',supplier_identity:'5560000000',invoice_number:'SYN-1',invoice_date:'2026-12-01',received_date:'2026-12-01',fiscal_year:2026,gross_amount:1250,invoice_vat:250,deductible_vat:250,expense_account:'6110',status:'booked',year_end_transaction_id:'synthetic-tx',attachment_path:owner+'/synthetic.pdf',events:[{kind:'year_end',event_date:'2026-12-31',ver_nr:4}]}]}
export async function openSupplierAttachment(){}
export async function submitSupplierCommand(owner,command){const expected=window.fx.reviewedSupplier;if(command.review_version!==1||JSON.stringify(command.expected_review)!==JSON.stringify(expected)||expected.context.user_id!==owner)throw Error('Synthetic supplier review mismatch');window.fx.calls.push({kind:'Bokslutsskuld',owner,payload:command});await new Promise(r=>window.fx.release=r);return{success:true,invoice_id:'synthetic-invoice',transaction_id:'synthetic-tx',ver_nr:5,idempotent_replay:false}}
`
