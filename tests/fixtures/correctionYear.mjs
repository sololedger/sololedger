// Synthetic SDK only; the actual profile/token guard and service are bundled.
export const correctionYearClient = `
export const supabase = {
 auth: {
  getSession: async () => { const token=globalThis.fx.sessionOwner||globalThis.fx.owner; if(globalThis.fx.pauseAuth)await new Promise(r=>globalThis.releaseAuth=r); return { data:{session:{access_token:token}},error:null } },
  getUser: async token => ({data:{user:{id:token}},error:null})
 },
 from(table) {
  const q={table,filters:{},single:false};
  const b={select(columns,options){q.columns=columns;q.count=options?.count;return b},eq(k,v){q.filters[k]=v;return b},limit(n){q.limit=n;return b},maybeSingle(){q.single=true;return b},
   setHeader(k,v){q.token=v.slice(7);return b},then(resolve,reject){return globalThis.synthetic3fRead(q).then(resolve,reject)}}; return b;
 },
 rpc(name,args){return{setHeader(k,v){return globalThis.synthetic3fRpc({name,args,owner:v.slice(7)})}}}
};`

export const correctionYearApp = `
import React,{useState}from'react';import{createRoot}from'react-dom/client';
import{beginProfileContext,acceptProfileContext,requireProfileContext}from'./src/lib/profileContext';
import{useCorrectionYearAttempt}from'./src/hooks/useCorrectionYearAttempt';
import{planFor}from'./tests/fixtures/correctionReview.mjs';
import Recovery from'./src/components/CorrectionYearRecovery';import{useConfirmation}from'./src/hooks/useConfirmation';import ConfirmationDialog from'./src/components/ConfirmationDialog';
import Dialog from'./src/components/CorrectionBlockedDialog';
import{actionAvailability}from'./src/lib/actionAvailability';
const A='00000000-0153-4000-8000-000000000001',B='00000000-0153-4000-8000-000000000002',TX='00000000-0153-4000-8000-000000000003';
function App(){
 const[,setRevision]=useState(0);window.forceSyntheticRender=()=>setRevision(n=>n+1);
 const[owner,setOwner]=useState(A),[selectedYear,setYear]=useState(2025),[locked,setLocked]=useState(false),[correctionBlocked,setCorrectionBlocked]=useState(null);
 const[initialized]=useState(()=>{window.fx.owner=A;acceptProfileContext(beginProfileContext(A),A);return true});
 const correctionYear=useCorrectionYearAttempt(owner,true);const confirmation=useConfirmation(owner+':'+selectedYear);const[pageResult,setPageResult]=useState(null);const showResult=(message)=>setPageResult(message);
 // This fixture isolates 3F.1 lifecycle after a prepared synthetic review.
 // Actual preview/dialog interaction is covered by the SQL-backed 5U suite.
 const correctionReview={loading:false,start:async target=>{await runCorrectionYear(target,'Syntetisk bokning',planFor(owner,target))}};
 const profileContextReady=true;
 const economicAction={current:{busy:false}},isYearLocked=!!window.fx.locked;
 const journalMap={[TX]:[{ver_nr:3}]},isSystemManagedTransaction=()=>!!window.fx.system,describeSystemManagedTransaction=()=> 'Systembokning';
 const yearCloseDateBlockReason=y=>window.fx.dateBlocked?'Året är inte avslutat':null;
 const refreshDataWithStatus=async()=>{window.fx.refreshes++;if(window.fx.failRefresh)throw Error('Synthetic display failure');return{ok:true}};
 __HANDLERS__
 function login(value){window.fx.owner=value;window.fx.sessionOwner=value;acceptProfileContext(beginProfileContext(value),value);setOwner(value)}
 return <main><h1>Syntetiskt prov av rättelser och årslås</h1><button onClick={()=>login(A)}>Användare A</button><button onClick={()=>login(B)}>Användare B</button><button onClick={()=>{setYear(2024);setLocked(false)}}>Byt till 2024</button>
 <output data-owner>{owner}</output><output data-year>{selectedYear}</output><output data-locked>{String(locked)}</output>
 <ConfirmationDialog controller={confirmation}/>{pageResult&&<p role="alert">{pageResult}</p>}<Recovery key={owner} controller={correctionYear} onResolved={refreshDataWithStatus}/>
 <button disabled={correctionYear.blocked||correctionYear.busy} onClick={()=>void handleDelete({id:TX,description:'Syntetisk bokning'})}>Rätta VER-3</button>
 <button disabled={correctionYear.blocked||correctionYear.busy} onClick={()=>void handleLockYear()}>Lås år</button>
 {correctionBlocked&&<Dialog notice={correctionBlocked} onClose={()=>setCorrectionBlocked(null)} onOpenVatReport={()=>setCorrectionBlocked(null)}/>}
 </main>
}createRoot(document.getElementById('root')).render(<App/>);
`
