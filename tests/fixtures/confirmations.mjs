export const confirmationApp = `
import React,{useEffect,useMemo,useRef,useState} from 'react';
import{createRoot}from'react-dom/client';
import ConfirmationDialog from './src/components/ConfirmationDialog';
import{useConfirmation}from'./src/hooks/useConfirmation';
import{useEconomicAction}from'./src/hooks/useEconomicAction';
import EconomicActionNotice from'./src/components/EconomicActionNotice';
import ResultNotice from'./src/components/ResultNotice';
import{economicActionMessages}from'./src/lib/economicAction';
import{beginProfileContext,acceptProfileContext,requireProfileContext,isCurrentProfileContext}from'./src/lib/profileContext';
import{formActionReason}from'./src/lib/actionAvailability';
import{customerInvoiceVatLabel,formatCustomerInvoiceDate,fmtCustomerInvoiceCurrency}from'./src/lib/customerInvoiceUi';
import{CONFIRM_DECLARATION_BUTTON_LABEL,DECLARATION_DOES_NOT_SUBMIT_COPY,DECLARATION_ALREADY_SUBMITTED_COPY,DECLARATION_SUBMITTED_ON_LABEL,isValidSkvSubmittedOnDate}from'./src/lib/vatLifecycleUi';
import{yearCloseDateBlockReason}from'./src/lib/yearCloseDate';
/* __PAYLOAD__ */
const defaultOwner='00000000-0000-4000-8000-000000000153';
const kinds=[['small','Småföretagarundantaget'],['year','Årslås'],['account','Radera oanvänt konto'],['role','Rensa betalningskonto'],['vat','Inlämnad momsdeklaration'],['invoice','Fakturaredigering']];
const initialForm={invoiceNumber:'FAKTURA-153',customerName:'Syntetisk kund',invoiceDate:'2025-06-01',serviceDate:'2025-06-01',dueDate:'2025-06-30',grossAmount:'1250',vatTreatment:'taxable',vatRate:'25',attachment:null};
const fx={writes:[],uploads:[],reads:[],used:0,identity:null,blocked:false,fail:false,complete:null,uploadComplete:null,delayUpload:false};
function App(){
 const[owner,setOwner]=useState(defaultOwner),[revision,setRevision]=useState(0),[kind,setKind]=useState('small'),[working,setWorking]=useState(false),[error,setError]=useState(''),[editForm,setEditForm]=useState(initialForm),[declarationSubmittedOnValue,setSubmittedOn]=useState('2026-01-12'),[previewInput,setPreviewInput]=useState(null),[count,setCount]=useState(0),[mounted,setMounted]=useState(true);
 const{action,state:actionState}=useEconomicAction(),economicAction=action;
 const confirmation=useConfirmation(useMemo(()=>({}),[owner,revision,editForm,declarationSubmittedOnValue]));
 const ticketRef=useRef(null);useEffect(()=>{const t=beginProfileContext(owner);acceptProfileContext(t,owner);ticketRef.current=t},[owner]);
 const user={id:owner},profile={id:owner,domestic_sales_vat_treatment:'small_business_exempt'};
 const submitInFlightRef=useRef(false),categoryDeletePending=useRef(false),rolePending=useRef(false),declareInFlightRef=useRef(false),closeInFlightRef=useRef(false);
 const selectedYear=2025,profileContextReady=true,isYearLocked=fx.blocked,editingId=null,periodisera=false,bookingOwnerLoaded=owner,bookingStorageError=null,kontoplanLoaded=true,kontoplanLoading=false,kontoplanError=null;
 const formData={date:'2025-06-01',description:'Syntetisk försäljning',amount:'1250',type:'sale',vatRate:0,inputVatDeduction:'profile_default',file:null};
 const kontoplan=[{id:'sale',name:'Svensk försäljning',debit_account:'1930',credit_account:'3010'}],uploadedOrdinaryFile={current:null},retainedBookingAttachment=null;
 const purchaseBooking={ready:true,pending:null};
 const correctionYear={blocked:fx.blocked,busy:working};
 const readStandardBookingAttempt=()=>null,newBookingCategoryError=()=>null,categoryRedirectsToFixedAssets=()=>false,parseStandardBookingAmount=Number,plannedOrdinaryAttachment=()=>owner+'/sample.pdf';
 const verifyProfile=async()=>{requireProfileContext(ticketRef.current);return owner};
 const ordinaryReview={start:async prepare=>{try{const input=await prepare();setPreviewInput(input);fx.reads.push({name:'ordinary-preview',input})}catch(e){setError(e.message)}}};
 const noop=()=>{},showResult=text=>setError(text);
 async function write(name,args){fx.writes.push({name,args});setCount(fx.writes.length);setWorking(true);await new Promise((resolve,reject)=>{fx.complete=()=>{fx.complete=null;fx.fail?reject(new Error('Syntetiskt fel')):resolve()}});return{success:true}}
 const runCorrectionYear=async target=>{requireProfileContext(ticketRef.current);try{await write('year-lock',target)}finally{setWorking(false)}};
 const saving=fx.blocked,visibilityPending=useRef(false),setDeletingId=value=>setWorking(value!==null),setResultError=value=>setError(value||'');
 const supabase={auth:{getUser:async()=>({data:{user:{id:fx.identity??owner}},error:null})},from(table){const args={table,filters:[],deleting:false};const q={select(){return q},delete(){args.deleting=true;return q},eq(...values){args.filters.push(values);return q},then(resolve,reject){if(args.deleting)return write('delete-account',args).then(()=>resolve({error:null}),reject);fx.reads.push({name:'account-usage',args});return Promise.resolve({count:fx.used,error:null}).then(resolve,reject)}};return q}};
 const cancelEdit=()=>setEditForm(initialForm),loadKontoplan=async()=>{},onAccountCreated=async()=>{};
 const paymentRoleSetups=[{role:'business_payment_account',label:'Företagets betalningskonto',accountNumber:'1930'}],paymentRoleDrafts={business_payment_account:'1930'};
 const roleAvailability=()=>({disabled:fx.blocked||rolePending.current}),setPaymentRoleSaving=value=>setWorking(value!==null),setPaymentRoleNotice=value=>setError(value?.type==='error'?value.text:''),setDraft=noop,clearSavedDraftFields=value=>value;
 const onClearPaymentAccountRole=role=>write('clear-payment-role',{role});
 const selectedPeriod={id:'synthetic-vat-period',period_start:'2025-10-01',period_end:'2025-12-31',source:'sololedger',status:'closed'},selectedPeriodContextKey='synthetic-2025-Q4',reportPeriodId=selectedPeriod.id;
 const canDeclareSelectedPeriod=!fx.blocked&&isValidSkvSubmittedOnDate({submittedOn:declarationSubmittedOnValue,periodEnd:selectedPeriod.period_end,todayIso:'2026-12-28'});
 const declarationDateField={checkValidity:()=>canDeclareSelectedPeriod},fmtDate=formatCustomerInvoiceDate,periodLabel=()=> '1 oktober–31 december 2025',selectionContextRef={current:{periodId:selectedPeriod.id,contextKey:selectedPeriodContextKey}};
 const setDeclarationResult=noop,setPeriodError=text=>setError(text||''),setDeclaring=setWorking,setReportContextKey=noop;
 const declareVatPeriod=(id,date)=>write('declare-vat',{id,date}),reloadDeclaredPeriodMetadata=async()=>true,declareSuccessMessage=()=> 'Inlämnad momsdeklaration bekräftades i SoloLedger.';
 const editAttachmentUrl=owner+'/befintlig-faktura.pdf';
 const invoice={id:'00000000-0000-4000-8000-000000000154',...initialForm,invoiceNumber:'FAKTURA-152',grossAmount:1000,vatRate:25,bookings:[],attachmentUrl:editAttachmentUrl};
 const editAvailability=(_invoice,reason)=>({disabled:!!reason||fx.blocked||action.current.busy}),editPolicyReason=()=>null;
 const setNotice=value=>setError(value?.type==='error'?value.text:''),setBusyKey=value=>setWorking(value!==null);
 const onUploadAttachment=async file=>{fx.uploads.push(file.name);if(fx.delayUpload)await new Promise(resolve=>{fx.uploadComplete=resolve});return owner+'/ny-faktura.pdf'};
 const runInvoiceWrite=(name,args)=>write(name,args),refreshAfterAction=async message=>action.confirm(message),invoiceFailure=e=>{action.fail();setError(e.message)};
 /* __HANDLERS__ */
 async function run(value){setKind(value);setError('');setPreviewInput(null);try{if(value==='small')await startOrdinaryReview();else if(value==='year')await handleLockYear();else if(value==='account')await handleDelete('sample-account');else if(value==='role')await handleClearPaymentRole('business_payment_account');else if(value==='vat')await handleDeclarePeriod()}catch(e){setWorking(false);setError(e.message)}}
 useEffect(()=>{window.confirmationFixture={fx,run,changeScope:()=>setRevision(v=>v+1),changeForm:()=>setEditForm(v=>({...v,customerName:'Ändrad i bakgrunden'})),changeDate:()=>setSubmittedOn('2026-02-01'),changeOwner:()=>setOwner('00000000-0000-4000-8000-000000000155'),expireProfile:()=>{const t=beginProfileContext(owner);acceptProfileContext(t,owner)},setBlocked:value=>{fx.blocked=value;setRevision(v=>v+1)},hide:()=>setMounted(false),show:()=>setMounted(true)}});
 return <main className="mx-auto max-w-4xl space-y-5 p-4 sm:p-8">
 <header><p className="text-sm font-semibold text-emerald-800">KAN-153 · 7C · lokal provvy</p><h1 className="text-2xl font-bold">Bekräftelser i SoloLedger</h1><p className="mt-2 text-sm text-slate-700">Alla uppgifter och svar är syntetiska. Verkliga dialoger och åtgärdshandlers används med simulerade tjänster. Inget bokförs och ingen databas eller extern tjänst kontaktas.</p></header>
 <nav aria-label="Berörda dialoger" className="flex flex-wrap gap-2">{kinds.map(([value,label])=><button type="button" className="demo-button" key={value} disabled={working} onClick={()=>{setKind(value);if(value!=='invoice')void run(value)}}>{label}</button>)}</nav>
 <section aria-label="Arbetsyta" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="text-lg font-bold">{kinds.find(([v])=>v===kind)[1]}</h2>
 <p className="mt-2 text-sm">Simulerade skrivningar: <output data-count>{count}</output>. Bilageuppladdningar: <output data-uploads>{fx.uploads.length}</output>.</p>
 {kind==='invoice'&&<form aria-label="Redigera syntetisk faktura" className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={event=>void handleEditInvoice(invoice,event)}>
 {[['invoiceNumber','Fakturanummer','text'],['customerName','Kund','text'],['invoiceDate','Fakturadatum','date'],['serviceDate','Utförandedatum','date'],['dueDate','Förfallodatum','date'],['grossAmount','Belopp','number']].map(([key,label,type])=><label key={key} className="text-sm">{label}<input required type={type} min={type==='number'?'0.01':undefined} step={type==='number'?'0.01':undefined} value={editForm[key]} onChange={e=>setEditForm(v=>({...v,[key]:e.target.value}))} disabled={working} className="mt-1 block min-h-11 w-full rounded-lg border p-2"/></label>)}
 <label className="text-sm sm:col-span-2">Byt fakturabilaga<input type="file" accept=".pdf,.png,.jpg" onChange={e=>setEditForm(v=>({...v,attachment:e.target.files?.[0]??null}))} disabled={working} className="mt-1 block w-full"/></label>
 <button className="demo-button sm:col-span-2" disabled={working} aria-busy={working}>{working?'Sparar…':'Spara ändringar'}</button></form>}
 {kind==='vat'&&<label className="mt-3 block text-sm">Datum då deklarationen lämnades in<input type="date" value={declarationSubmittedOnValue} onChange={e=>setSubmittedOn(e.target.value)} className="ml-2 min-h-11 rounded-lg border p-2"/></label>}
 {kind!=='invoice'&&<button type="button" data-reopen className="demo-button mt-3" disabled={working} aria-busy={working} onClick={()=>void run(kind)}>{working?'Åtgärden pågår…':'Öppna bekräftelsen igen'}</button>}
 {working&&fx.complete&&<button type="button" className="demo-button ml-2" onClick={()=>fx.complete?.()}>Slutför simulerat svar</button>}
 {previewInput&&<ResultNotice kind="info" message="Medgivandet är lämnat. Nästa steg är den befintliga ekonomigranskningen. Ingen bokning skickades."/>}
 {error&&<ResultNotice kind="error" message={error}/>}
 <EconomicActionNotice state={actionState}/>
 </section>
 {mounted&&<ConfirmationDialog controller={confirmation}/>}
 <p className="text-sm text-slate-600">Avbryt eller Escape ska bevara uppgifterna. Enter på den förvalda Avbryt-knappen ska inte spara. Efter bekräftelse simuleras ett väntande svar; välj Slutför simulerat svar.</p>
 </main>;
}
const root=createRoot(document.getElementById('root'));root.render(<App/>);window.unmountConfirmationFixture=()=>root.unmount();
`;
