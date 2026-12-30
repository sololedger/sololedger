export const settingsClient=`
const chain={table:'',write:false,select(){return this},eq(){return this},order(){return this},single(){return this},setHeader(){return this},update(data){this.write=true;this.payload=data;return this},insert(data){this.write=true;this.payload=data;return this},then(resolve,reject){return (this.write?window.fx.perform(this.table,this.payload).then(()=>({data:{id:'synthetic-a'},error:null})) : Promise.resolve({data:[],error:null})).then(resolve,reject)}};
export const supabase={from(table){return Object.assign(Object.create(chain),{table})},auth:{getUser:async()=>({data:{user:{id:'synthetic-a'}},error:null})},rpc(){throw Error('Unexpected RPC')},storage:{from(){throw Error('Unexpected storage')}}};
`
export const settingsArchive=`
export async function loadDeclarationIndex(){return []}
export async function loadDeclarationPreview(){return {locked:true,source_fingerprint:'synthetic'}}
export async function submitDeclarationVersion(owner,id,command){await window.fx.perform('declaration',{owner,id,command});return{id:'synthetic-version',revision_no:1}}
export async function loadDeclarationVersion(){throw Error('Synthetic history not available')}
export async function loadDeclarationExport(){throw Error('Export outside this test')}
`
export const settingsApp=`
import React,{useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import Kontoplan from './src/components/Kontoplan'
import ProfileSettings from './src/components/ProfileSettings'
import NEBilaga from './src/components/NEBilaga'
import NEDeclarationArchive from './src/components/NEDeclarationArchive'
import WithdrawalBufferForm from './src/components/WithdrawalBufferForm'
import WithdrawalBankForm from './src/components/WithdrawalBankForm'
import WithdrawalCoverageForm from './src/components/WithdrawalCoverageForm'
import WithdrawalOtherForm from './src/components/WithdrawalOtherForm'
import WithdrawalIncomeForm from './src/components/WithdrawalIncomeForm'
import WithdrawalTaxAccountForm from './src/components/WithdrawalTaxAccountForm'
import {emptyWithdrawal,addWithdrawalTx,addWithdrawalFact,sealWithdrawal,checkWithdrawalTax} from './tests/fixtures/withdrawalFixtures'
import {buildWithdrawalAssessment} from './src/lib/withdrawalAssessment'
import {useActionForm} from './src/hooks/useActionForms'
import {passwordActionReason} from './src/lib/actionAvailability'
import ActionReason from './src/components/ActionReason'
import ResultNotice from './src/components/ResultNotice'
import EconomicActionNotice from './src/components/EconomicActionNotice'
function AuthSurface({recovery=false}) {
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[isRegistering,setIsRegistering]=useState(false),[showResetForm,setShowResetForm]=useState(false),[authNotice,setAuthNotice]=useState(null)
 const [recoveryPassword,setRecoveryPassword]=useState(''),[recoveryPasswordConfirm,setRecoveryPasswordConfirm]=useState(''),[recoverySaving,setRecoverySaving]=useState(false),[recoveryNotice,setRecoveryNotice]=useState(null)
 const dismissAuthNotice=()=>setAuthNotice(null),exitPasswordRecoveryMode=()=>{}
 const handleAuth=async(e,credentials)=>{e.preventDefault();await window.fx.perform('auth',credentials);setAuthNotice({type:'success',text:'Syntetisk inloggning klar.'})}
 const resetPassword=async(email)=>{await window.fx.perform('reset',{email});setAuthNotice({type:'success',text:'Syntetiskt svar. Inget skickades.'})}
 const updatePassword=async(password)=>{await window.fx.perform('password',{password});return{success:true}}
 __AUTH_HOOKS__
 return recovery?__AUTH_RECOVERY__:__AUTH_LOGIN__
}
const initialProfile={id:'synthetic-a',company_name:'Syntetisk firma',org_nr:'',vat_number:'',vat_status:'not_registered',vat_period_type:null,vat_management_from:null,domestic_sales_vat_treatment:'exempt',foreign_purchase_reporting:'not_required',default_deduction_entitlement:'none',subscription_type:'free'}
const chart=[{id:'bank',name:'Företagskonto',debit_account:'1930',credit_account:'2018',default_vat_rate:0,hidden_from_new_booking:false},{id:'private',name:'Egen insättning',debit_account:'1930',credit_account:'2018',default_vat_rate:0,hidden_from_new_booking:false}]
function Withdrawal({scenario}) {
 const [kind,setKind]=useState('buffer'),[saving,setSaving]=useState(false),[year,setYear]=useState('2025'),[revision,setRevision]=useState(0)
 const s=emptyWithdrawal('2026-12-23');addWithdrawalTx(s,'sale','2026-12-23','manual',[['1930',1250],['3010',-1000],['2611',-250]])
 addWithdrawalFact(s,'rate:2025',{rate:30});checkWithdrawalTax(s,0);sealWithdrawal(s);s.revision.id='revision-'+revision
 const data={snapshot:s,assessment:buildWithdrawalAssessment(s)}
 const model={data:scenario==='missing'?null:data,saving,save:async facts=>{setSaving(true);try{await window.fx.perform('withdrawal',facts);return scenario==='uncertain'?'uncertain':'updated'}finally{setSaving(false)}}}
 const props={model,onStart:()=>{}}
 return <section><label>Kontroll<select aria-label="Kontroll" value={kind} onChange={e=>setKind(e.target.value)}>{['buffer','bank','coverage','other','tax','income'].map(v=><option key={v}>{v}</option>)}</select></label><button type="button" className="p-3 underline" onClick={()=>setRevision(n=>n+1)}>Simulera ändrat underlag</button><div className="mt-4 rounded-xl border bg-white p-4" key={kind}>
 {kind==='buffer'&&<WithdrawalBufferForm model={model}/>}{kind==='bank'&&<WithdrawalBankForm {...props}/>}{kind==='coverage'&&<WithdrawalCoverageForm {...props}/>}{kind==='other'&&<WithdrawalOtherForm {...props}/>}{kind==='tax'&&<WithdrawalTaxAccountForm {...props} asOf="2026-12-23"/>}{kind==='income'&&<WithdrawalIncomeForm {...props} asOf="2026-12-23" yearText={year} onYearChange={setYear} onOpenTax={()=>setKind('tax')}/>}</div></section>
}
function SyntheticNE({scenario}) {
 const [locked,setLocked]=useState(false),[result,setResult]=useState({kind:'idle',message:'',busy:false})
 const resultRef=useRef(null),pending=useRef(false),isLocked=locked||scenario==='locked'
 async function lockYear() {
  if(pending.current||isLocked||scenario==='missing')return
  pending.current=true
  setResult({kind:'pending',message:'Syntetiskt prov: räkenskapsår 2026 låses. Vänta tills svaret är klart.',busy:true})
  try {
   await window.fx.perform('year-lock',{})
   setLocked(true)
   setResult({kind:'succeeded',message:'Syntetiskt prov: räkenskapsår 2026 är låst. Ingen verklig bokföring har ändrats.',busy:false})
   requestAnimationFrame(()=>{resultRef.current?.focus({preventScroll:true});resultRef.current?.scrollIntoView({block:'nearest'})})
  } finally {pending.current=false}
 }
 return <><NEBilaga neData={{R17:0}} selectedYear={2026} isYearLocked={isLocked} externalYearCloseBlockReason={scenario==='missing'?'Årsunderlaget kunde inte läsas.':null} onLockYear={lockYear}/><div ref={resultRef} tabIndex={-1} aria-label="Syntetiskt resultat för årslåsning"><EconomicActionNotice state={result}/></div><NEDeclarationArchive owner="synthetic-a" year={2026} locked={isLocked} ready={!result.busy} error={scenario==='missing'?'Syntetiskt läsfel':null}/></>
}
function App(){
 const [view,setView]=useState('Kontoplan'),[scenario,setScenario]=useState('normal'),[seed,setSeed]=useState(0),[profile,setProfile]=useState(initialProfile),[receipt,setReceipt]=useState(''),[recovery,setRecovery]=useState(false)
 window.fx.perform=async(kind,payload)=>{window.fx.calls.push({kind,payload});setReceipt('Syntetisk åtgärd pågår.');await new Promise(resolve=>window.fx.release=resolve);window.fx.release=null;setReceipt('Syntetiskt svar klart. Inga verkliga uppgifter ändrades.')}
 return <><header className="border-b bg-white p-4 space-y-3"><h1 className="font-bold text-xl">SoloLedger · 4C.1 · lokal syntetisk förhandsvisning</h1><p>Ordinarie produktkomponenter. Inga verkliga konton, utskick eller bokföringsändringar.</p><nav className="flex flex-wrap gap-2">{['Kontoplan','Profil','Inloggning','NE','Uttagskontroller'].map(v=><button type="button" className="border rounded-lg p-3" aria-pressed={view===v} onClick={()=>{setView(v);setScenario('normal');setSeed(n=>n+1)}} key={v}>{v}</button>)}</nav><div className="flex flex-wrap gap-3"><label>Provläge<select aria-label="Provläge" className="border p-2" value={scenario} onChange={e=>setScenario(e.target.value)}><option value="normal">Grundläge</option><option value="missing">Underlag saknas / läsfel</option><option value="locked">Låst år (NE)</option><option value="uncertain">Oklart uttagssvar</option></select></label><button type="button" className="border p-2" onClick={()=>window.fx.release?.()}>Slutför syntetiskt svar</button><button type="button" className="border p-2" onClick={()=>{setSeed(n=>n+1);setProfile(initialProfile)}}>Börja nytt syntetiskt exempel</button></div><p role="status">{receipt}</p></header><main className="max-w-6xl mx-auto p-4" key={view+seed}>
 {view==='Kontoplan'&&<Kontoplan/>}
 {view==='Profil'&&<ProfileSettings user={{id:'synthetic-a'}} profile={scenario==='missing'?{...profile,id:'other'}:profile} verifyProfile={async()=> 'synthetic-token'} onProfileUpdate={setProfile} onUpdatePassword={async password=>{await window.fx.perform('password',{password});return {success:true}}} kontoplan={chart} kontoplanLoading={false} kontoplanLoaded={true} kontoplanError={null} paymentAccountRoles={[]} paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null} onRefreshPaymentAccountRoles={async()=>{}} onSavePaymentAccountRole={async(role,accountNumber)=>{await window.fx.perform('payment-role',{role,accountNumber});return {role,accountNumber}}} onClearPaymentAccountRole={async role=>{await window.fx.perform('clear-role',{role})}}/>}
 {view==='Inloggning'&&<><button type="button" className="p-3 underline" onClick={()=>setRecovery(v=>!v)}>{recovery?'Visa inloggning':'Visa nytt lösenord från återställningslänk'}</button><AuthSurface key={String(recovery)} recovery={recovery}/></>}
 {view==='NE'&&<SyntheticNE scenario={scenario}/>}
 {view==='Uttagskontroller'&&<Withdrawal scenario={scenario}/>}
 </main></>}
window.fx={calls:[],release:null};createRoot(document.getElementById('root')).render(<App/>);
`
