'use client'
import {useEffect,useLayoutEffect,useRef,useState}from'react'
import {useProfileContextReady}from'./useProfileContextReady'
import {isCurrentProfileContext,requireProfileContext}from'@/lib/profileContext'
import {sameBookingJson}from'@/lib/purchaseBookingAttempt'
import {previewVatAction,readLegacyVatMarkers,readVatReviewAttempt,submitVatReviewAttempt,vatAttemptLockKey,vatAttemptStorageKey,verifyLegacyVatOwner,VatReviewRejectedError,type LegacyVatMarker,type VatReviewAction,type VatReviewAttempt,type VatReviewDraft}from'@/lib/vatActionReview'

export function useVatActionReview(owner:string|undefined,scopeKey:string){
 const profileReady=useProfileContextReady()
 const[review,setReview]=useState<VatReviewDraft|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[snapshot,setSnapshot]=useState<{owner:string;ready:boolean;pending:VatReviewAttempt|null;legacy:LegacyVatMarker[];error:string|null}|null>(null)
 const alive=useRef(false),live=useRef({owner,scopeKey}),current=useRef<VatReviewDraft|null>(null),request=useRef<object|null>(null),running=useRef(false)
 useLayoutEffect(()=>{live.current={owner,scopeKey}},[owner,scopeKey])
 const close=()=>{current.current=null;setReview(null)}
 function refresh(){if(!profileReady||!alive.current||!owner)return;try{if(requireProfileContext().userId!==owner)return;if(!navigator.locks)throw new Error('Webbläsaren saknar stöd för säkra momsförsök.');setSnapshot({owner,ready:true,pending:readVatReviewAttempt(localStorage,owner),legacy:readLegacyVatMarkers(sessionStorage),error:null})}catch(e){setSnapshot({owner,ready:false,pending:null,legacy:[],error:e instanceof Error?e.message:'Försökslagringen kunde inte läsas.'})}}
 const notify=()=>window.dispatchEvent(new Event('sololedger-vat-attempt-changed'))
 useEffect(()=>{alive.current=true;let disposed=false;void Promise.resolve().then(()=>{if(!disposed)refresh()});window.addEventListener('storage',refresh);window.addEventListener('sololedger-vat-attempt-changed',refresh);return()=>{disposed=true;alive.current=false;request.current=null;window.removeEventListener('storage',refresh);window.removeEventListener('sololedger-vat-attempt-changed',refresh)}} ,// Owner-specific listeners never read another owner's persistent request.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 [owner,profileReady])
 useEffect(()=>{if(current.current&&(current.current.owner!==owner||current.current.scopeKey!==scopeKey)){close();setError('Uppgifterna ändrades. Granska igen.')}return()=>{request.current=null}},[owner,scopeKey])
 const assertCurrent=(draft:VatReviewDraft)=>{requireProfileContext(draft.profileTicket);if(!alive.current||current.current!==draft||live.current.owner!==draft.owner||live.current.scopeKey!==draft.scopeKey)throw new Error('Granskningsunderlaget ändrades. Granska igen.')}
 async function start(action:VatReviewAction,args:Record<string,unknown>){if(running.current||loading||!owner)return;const ticket=requireProfileContext(),captured=live.current,token={};request.current=token;const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;close();setLoading(true);setError(null);try{const server=await previewVatAction(owner,action,args);if(!alive.current||request.current!==token||live.current.owner!==owner||live.current.scopeKey!==captured.scopeKey||!isCurrentProfileContext(ticket))return;const draft={owner,scopeKey:captured.scopeKey,input:{action,args},server,profileTicket:ticket,returnFocus:trigger};current.current=draft;setReview(draft)}catch(e){if(alive.current&&request.current===token)setError(e instanceof Error?e.message:'Granskningen kunde inte hämtas.')}finally{if(alive.current)setLoading(false)}}
 async function run(recover:boolean,onDispatch:()=>void,legacy?:LegacyVatMarker){
  if(running.current||!owner)throw new Error('Ett momsförsök hanteras redan.');const ticket=requireProfileContext();if(ticket.userId!==owner)throw new Error('Inloggningen har ändrats.');const draft=current.current
  const assertOwner=()=>{requireProfileContext(ticket);if(!alive.current||live.current.owner!==owner)throw new Error('Inloggningen har ändrats. Behåll försöket.')}
  running.current=true;setBusy(true);setError(null)
  try{
   if(!navigator.locks)throw new Error('Säker återupptagning kräver en uppdaterad webbläsare.')
   return await navigator.locks.request(vatAttemptLockKey(owner),{ifAvailable:true},async lock=>{
    if(!lock)throw new Error('Ett momsförsök hanteras i en annan flik.');assertOwner();let a=readVatReviewAttempt(localStorage,owner)
    if(a&&!recover)throw new Error('Återuppta samma sparade momsförsök först.')
    if(!a){
     if(recover&&!legacy)throw new Error('Det sparade försöket saknas. Ingen ny nyckel skapas.')
     if(legacy){if(sessionStorage.getItem(legacy.storageKey)!==legacy.raw)throw new Error('Den äldre markören ändrades.');await verifyLegacyVatOwner(owner,legacy);assertOwner();a={version:1,owner,key:legacy.key,request:{action:legacy.action,args:legacy.args,legacy:true},legacySource:legacy}}
     else{if(readLegacyVatMarkers(sessionStorage).length)throw new Error('Kontrollera och avsluta det äldre försöket först.');if(!draft)throw new Error('Granska först.');assertCurrent(draft);a={version:1,owner,key:crypto.randomUUID(),request:{action:draft.input.action,args:draft.input.args,review_version:1,expected_review:draft.server}}}
     const raw=JSON.stringify(a);localStorage.setItem(vatAttemptStorageKey(owner),raw);if(localStorage.getItem(vatAttemptStorageKey(owner))!==raw)throw new Error('Försöket kunde inte sparas säkert. Ingen åtgärd skickades.');notify()
    }
    assertOwner();if(!recover&&!legacy&&draft)assertCurrent(draft);if(!sameBookingJson(readVatReviewAttempt(localStorage,owner),a))throw new Error('Försökets underlag ändrades.');onDispatch();const result=await submitVatReviewAttempt(a)
    assertOwner();if(!sameBookingJson(readVatReviewAttempt(localStorage,owner),a))throw new Error('Det sparade försöket ändrades. Behåll resultatet för kontroll.')
    if(a.legacySource&&sessionStorage.getItem(a.legacySource.storageKey)===a.legacySource.raw)sessionStorage.removeItem(a.legacySource.storageKey)
    localStorage.removeItem(vatAttemptStorageKey(owner));if(localStorage.getItem(vatAttemptStorageKey(owner))!==null)throw new Error('Kvittot är bekräftat men lokal avslutning behöver kontrolleras.');notify();close()
    if(result.rejected)throw new VatReviewRejectedError(String(result.data.message));return result.data
   })
  }finally{running.current=false;if(alive.current){setBusy(false);notify()}}
 }
 const s=snapshot?.owner===owner?snapshot:null
 return{review:review&&review.owner===owner&&review.scopeKey===scopeKey?review:null,loading,busy,error:error??s?.error,ready:profileReady&&(s?.ready??false),pending:s?.pending??null,legacy:s?.legacy??[],blocked:!profileReady||!s?.ready||!!s.pending||!!s.legacy.length||busy||loading,start,run,close,assertCurrent}
}
