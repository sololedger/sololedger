import {assetReviewPlanSource} from './legacyAssetReviewAdapter.mjs'

export const purchaseApp = `
import React,{useState,useRef}from'react';import{createRoot}from'react-dom/client';
import{beginProfileContext,acceptProfileContext,requireProfileContext}from'./src/lib/profileContext';
import{usePurchaseBookingAttempt}from'./src/hooks/usePurchaseBookingAttempt';
import{useEconomicAction}from'./src/hooks/useEconomicAction';
import{economicActionMessages}from'./src/lib/economicAction';
import{makePurchaseBookingAttempt,PurchaseBookingUncertainError,PurchaseBookingRejectedError}from'./src/lib/purchaseBookingAttempt';
import{useForeignBookingReview}from'./src/hooks/useForeignBookingReview';import ForeignReview from'./src/components/ForeignBookingReview';import{foreignReviewInput}from'./src/lib/foreignBookingReview';
import{buildForeignPurchasePayload}from'./src/lib/accountingService';
import{buildVatV2TransactionPreflight}from'./src/lib/vatTransactionPreflight';
import Recovery from'./src/components/PurchaseBookingRecovery';import Notice from'./src/components/EconomicActionNotice';import Assets from'./src/components/FixedAssetsPanel';
const A='00000000-0153-4000-8000-000000000001',B='00000000-0153-4000-8000-000000000002';
const companyProfile={domesticSalesVatTreatment:'taxable',vatRegistrationStatus:'registered',foreignPurchaseReporting:'required',vatPeriodType:'month',vatReportingFrom:'2026-01-01',defaultDeductionEntitlement:'full'};
const verify=async()=>{if(requireProfileContext().userId!==window.fx.owner)throw Error('Owner changed');return window.fx.owner};
function Foreign({owner}){
 const user={id:owner},profile={subscription_type:'paid',subscription_end:null};
 const purchaseBooking=usePurchaseBookingAttempt(owner);const{action:economicAction,state}=useEconomicAction();
 const submitInFlightRef=useRef(false);const[uploading,setUploading]=useState(false);const[error,setError]=useState('');
 const[formData,setFormData]=useState({date:'2026-12-22',description:'',amount:'100'});
 const foreignReview=useForeignBookingReview(owner,JSON.stringify(formData),null);const setPageResult=()=>{},setForeignBookingGeneration=()=>{},uploadedForeignFile=useRef(null);
 const isYearLocked=!!window.fx.locked,verifyProfile=verify;
 const refreshFreeUsageCount=async()=>0,canCreateTransactions=()=>!window.fx.limit,isYearClosed=async()=>!!window.fx.yearClosed;
 const handleFileUpload=async()=>owner+'/synthetic.pdf',setShowLimitPaywall=()=>{},setLastSubmitted=()=>{},setPeriodisera=()=>{};
 const formatLocalDateOnly=()=> '2026-12-22',refreshDataWithStatus=async()=>({ok:window.fx.readMode!=='fail'});
 __FOREIGN_HANDLER__
 function request(){
  const p=buildVatV2TransactionPreflight({companyProfile,transaction:{enabled:true,supplierCountry:'IE',goodsOrService:'service',supplierVatCharged:'no',calculationRate:25,acquisitionBaseAmount:formData.amount},date:formData.date,description:formData.description,accountingCategoryId:'programvara',ordinaryAmount:'99999'});
  if(p.status!=='ready')throw Error('Synthetic preflight not ready');
  return{date:formData.date,description:formData.description,treatment:p.treatment,paymentAccountNumber:'1930',paymentRole:'business_payment_account',businessFacts:{schemaVersion:'vat-v2-business-facts-v1',supplierCountry:'IE',customerCountry:'SE',purchaseClassification:'software_subscription_service',goodsOrService:'service',supplierVatCharged:'no',calculationRate:25,taxableBase:Number(formData.amount),currency:'SEK',deductionEntitlement:'full',deductionEntitlementSource:'company_profile_default'}};
 }
 const send=(recover)=>(recover?runForeignPurchase(true):foreignReview.start(async()=>foreignReviewInput(buildForeignPurchasePayload({...request(),idempotencyKey:''})))).catch(e=>{if(purchaseBooking.isCurrent())setError(e.message)});
 return <section>{foreignReview.review&&<ForeignReview draft={foreignReview.review} busy={uploading} onBack={foreignReview.close} onConfirm={()=>runForeignPurchase(false,foreignReview.review).catch(e=>{if(purchaseBooking.isCurrent())setError(e.message)})}/>}<Notice state={state}/><Recovery pending={purchaseBooking.pending} error={purchaseBooking.error} ready={purchaseBooking.ready} busy={uploading} onRefresh={purchaseBooking.refresh} onResume={()=>void send(true)} onClose={()=>void runForeignPurchase(true,undefined,true).catch(e=>{if(purchaseBooking.isCurrent())setError(e.message)})}/>
 {error&&<p role="alert">{error}</p>}
 <form onSubmit={e=>{e.preventDefault();void send(false)}}><fieldset disabled={uploading||!purchaseBooking.ready||!!purchaseBooking.pending}>
 <label>Beskrivning<input value={formData.description} onChange={e=>setFormData({...formData,description:e.target.value})}/></label>
 <label>Belopp<input value={formData.amount} onChange={e=>setFormData({...formData,amount:e.target.value})}/></label><button>Bokför utlandsköp</button></fieldset></form>
 <button onClick={()=>setFormData({...formData,description:'Ändrat utkast',amount:'999'})}>Ändra syntetiskt utkast</button></section>
}
function App(){
 const[owner,setOwner]=useState(window.fx.owner||A);const[kind,setKind]=useState(new URL(location.href).searchParams.get('kind')||'foreign');
 const observer=usePurchaseBookingAttempt(owner);
 function login(value){window.fx.owner=value;localStorage.setItem('syntheticAuthOwner',value);acceptProfileContext(beginProfileContext(value),value);setOwner(value)}
 window.syntheticPurchaseLogin=login;
 const[initialized]=useState(()=>{acceptProfileContext(beginProfileContext(owner),owner);window.fx.owner=owner;localStorage.setItem('syntheticAuthOwner',owner);return true});
 return <main><h1>Syntetiska sparade köp</h1><nav><button onClick={()=>login(A)}>Användare A</button><button onClick={()=>login(B)}>Användare B</button><button onClick={()=>setKind(kind==='foreign'?'asset':'foreign')}>Byt köptyp</button></nav><output data-owner={owner}>{owner}</output><output data-observer>{observer.pending?.kind||'empty'}</output>
 {initialized&&(kind==='foreign'?<Foreign key={owner} owner={owner}/>:<Assets key={owner} owner={owner} onOpenForeignPurchase={()=>setKind('foreign')} verifyProfile={verify} selectedYear={2026} isYearLocked={!!window.fx.locked}
 companyVatProfileResult={{profile:{defaultDeductionEntitlement:'full'}}} paymentAccountRoles={[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}]}
 paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null} onRefreshPaymentAccountRoles={()=>{}} onOpenPaymentAccountSettings={()=>{}} onBookkeepingChanged={async()=>{if(window.fx.readMode==='fail')throw Error('Synthetic read failure')}}/>)}</main>
}createRoot(document.getElementById('root')).render(<App/>);
`

export const purchaseReads = `
export {bookPurchaseBookingAttempt,closePurchaseBookingAttempt,buildForeignPurchasePayload,buildFixedAssetAcquisitionPayload,previewFixedAssetAcquisition,previewForeignBooking} from 'real-purchase-service';
export async function getFixedAssets(){return []};export async function getFixedAssetDepreciationRuns(){return []};export async function getFixedAssetDepreciationPreview(){return{status:'empty',book_value:0}};
export async function getTaxRuleParametersForYear(){const r={taxYear:2026,priceBaseAmount:59200,halfPriceBaseAmount:29600,ruleVersion:'synthetic',rules:{fixedAssetsK1:{smallValueComparison:'lt',collectiveFullWriteoffComparison:'lte',ordinaryDecliningBalancePercent:30}}};window.fx.assetRules=r;return r};
export async function bookFixedAssetDepreciation(){throw Error('Out of scope')};export async function retireFixedAsset(){throw Error('Out of scope')};
`

export const purchaseClient = assetReviewPlanSource+`
import {parseForeignBookingReview}from'./src/lib/foreignBookingReview';
function preview(name,args,owner){const input=args.p_payload;window.fx.previewCalls??=[];window.fx.previewCalls.push({name,input,owner});if(name==='preview_fixed_asset_acquisition')return{data:fixtureAssetReview(input,owner,{assets:[],rules:window.fx.assetRules}),error:null};if(input.taxable_base!==100||input.calculation_rate!==25||input.deduction_entitlement!=='full')throw Error('Unsupported synthetic foreign review');const row=(account_number,debit,credit)=>({user_id:owner,date:input.date,description:input.description,account_number,debit,credit});return{data:parseForeignBookingReview({contract:'foreign-review-v1',version:1,input,context:{user_id:owner,profile:{},payment_role:{role:input.payment_account_role,account_number:'1930'},payment_accounts:[],last_closed_year:null,vat_periods:[]},normalized:{date:input.date,description:input.description.trim(),file_url:input.file_url,payment_account_number:'1930',payment_account_role:input.payment_account_role,business_facts:input.business_facts},amounts:{invoice_amount:100,calculation_rate:25,output_vat:25,deductible_vat:25,deduction:'full',vat_due:0,cost:100},journal_rows:[row('4535',100,0),row('1930',0,100),row('2645',25,0),row('2614',0,25)],total_debit:125,total_credit:125,audit_snapshot:{}},owner,input),error:null}}

export const supabase={auth:{getSession:async()=>{const token=localStorage.getItem('syntheticAuthOwner')||window.fx.owner;if(window.fx.pauseAuth)await new Promise(r=>window.releaseSyntheticAuth=r);return{data:{session:{access_token:token}},error:null}},getUser:async token=>({data:{user:{id:token||window.fx.owner}},error:null})},
rpc(name,args){const invoke=token=>name==='preview_fixed_asset_acquisition'||name==='preview_foreign_booking'?Promise.resolve(preview(name,args,token)):window.syntheticPurchaseRpc({name,args,owner:token,mode:window.fx.mode});return{setHeader(_name,value){return invoke(value.slice(7))},then(resolve,reject){return invoke(window.fx.owner).then(resolve,reject)}}}};
`
