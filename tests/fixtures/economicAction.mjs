export const economicActionApp = `
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {economicActionMessages} from './src/lib/economicAction';
import {useEconomicAction} from './src/hooks/useEconomicAction';
import EconomicActionNotice from './src/components/EconomicActionNotice';
import SieImportUndoAction from './src/components/SieImportUndoAction';
import SieUndoReviewDialog from './src/components/SieUndoReviewDialog';
import{siePlan}from'./tests/fixtures/sieUndoReview.mjs';
import FixedAssetRetirementAction from './src/components/FixedAssetRetirementAction';
function App(){
 const {action,state}=useEconomicAction();
 const [mode,setMode]=useState('succeeded');const [calls,setCalls]=useState(0);const [open,setOpen]=useState(true);
 const [flow,setFlow]=useState('booking');
 const actions=[['booking','Bokför en händelse'],['foreignPurchase','Bokför ett utlandsköp'],['transactionEdit','Ändra en verifikation'],['invoiceCreate','Registrera en faktura'],['invoiceEdit','Ändra en faktura'],['invoiceReceivable','Bokför en kundfordran'],['invoiceReceivables','Bokför flera kundfordringar'],['invoicePayment','Registrera en fakturabetalning'],['invoicePaymentUndo','Ångra en fakturabetalning'],['correction','Bokför en rättelse'],['sieImport','Importera en SIE-fil'],['sieUndo','Ångra en SIE-import'],['yearLock','Lås ett år'],['vatSettlement','Registrera en momshändelse'],['taxAccountMovement','Registrera en överföring'],['vatClose','Stäng en momsperiod'],['vatDeclare','Markera moms som deklarerad'],['vatPeriods','Skapa momsperioder'],['assetPurchase','Bokför ett inventarieköp'],['assetDepreciation','Bokför årsavskrivning'],['assetRetire','Markera utrustning som inte längre i bruk'],['supplierBook','Bokför en bokslutsskuld'],['supplierPay','Bokför betalning av en skuld'],['supplierUndoPayment','Återför betalning av en skuld'],['supplierCancelDebt','Återför en bokslutsskuld']];
 const [dialog,setDialog]=useState('sie');const[showSie,setShowSie]=useState(false);
 const [finish,setFinish]=useState(null);
 async function run(actionName=flow){
  const wording=economicActionMessages[actionName];
  if(!action.begin(wording))return;
  setCalls(n=>n+1);action.sent();
  await new Promise(resolve=>{window.finishSyntheticAction=resolve;setFinish(()=>resolve)});
  if(mode==='rejected')action.fail(true);
  else if(mode==='unknown')action.fail();
  else {const receipt=['transactionEdit','yearLock','invoiceCreate','invoiceEdit','assetRetire','vatDeclare','vatPeriods'].includes(actionName)?'':' Syntetiskt kvitto VER-42.';action.confirm(wording.done+receipt);if(mode==='refresh_failed')await action.refresh(async()=>{throw Error('synthetic read failed')});}
  action.end();setFinish(null);
 }
 function select(value){setMode(value);window.previewMode=value}
 return <main className="mx-auto max-w-3xl space-y-5 p-4 sm:p-8">
  <header><p className="text-sm font-bold text-emerald-800">SoloLedger · KAN-153 3B.1 · syntetisk förhandsgranskning</p><h1 className="text-2xl font-bold">Resultat och väntelägen</h1><p className="mt-2 text-sm">Inga verkliga uppgifter eller serveranrop används.</p></header>
  <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
   <label className="block">Åtgärd <select aria-label="Åtgärd" disabled={state.busy} value={flow} onChange={e=>setFlow(e.target.value)} className="mt-2 block min-h-11 w-full min-w-0 max-w-full rounded-lg border p-2">{actions.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <p className="text-sm">Välj åtgärd och resultat. Texterna och dialogerna kommer från produkten.</p>
   <div aria-label="Resultatläge" className="flex flex-wrap gap-2">{[['succeeded','Genomförd'],['rejected','Bekräftat avvisad'],['pending','Pågår'],['unknown','Okänt resultat'],['refresh_failed','Genomförd med omladdningsfel']].map(([value,label])=><button key={value} disabled={state.busy} aria-pressed={mode===value} onClick={()=>select(value)} className={'min-h-11 rounded-xl border px-3 py-2 '+(mode===value?'bg-emerald-700 text-white':'bg-white')}>{label}</button>)}</div>
   <button id="synthetic-run" disabled={state.busy} onClick={()=>void run()} className="min-h-11 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white disabled:opacity-50">{state.busy?'Behandlas…':'Visa valt förlopp'}</button>
   <p>Skickade syntetiska åtgärder: <output>{calls}</output></p>
   {finish&&<button onClick={()=>finish()} className="min-h-11 rounded-xl border px-4 py-2">Slutför syntetiskt svar</button>}
  </section>
  <EconomicActionNotice state={state}/>
  <section className="space-y-3 rounded-2xl border bg-white p-5"><h2 className="font-bold">Stängning och bekräftelse</h2>
   <p className="text-sm">Stängning döljer exemplet. En redan skickad åtgärd fortsätter och dess besked visas ovan.</p>
   <button onClick={()=>setOpen(!open)} className="min-h-11 rounded-xl border px-4 py-2">{open?'Stäng visning':'Öppna visning'}</button>
   {open&&<><select aria-label="Dialogexempel" value={dialog} disabled={state.busy} onChange={e=>setDialog(e.target.value)}><option value="sie">SIE-ångring</option><option value="asset">Inventariestatus</option></select>
    {dialog==='sie'?<><SieImportUndoAction filename="syntetiskt-underlag.se" disabled={state.busy} onReview={async()=>setShowSie(true)}/>{showSie&&<SieUndoReviewDialog plan={siePlan()} returnFocus={null} busy={state.busy} onBack={()=>setShowSie(false)} onConfirm={async()=>{await run('sieUndo');setShowSie(false)}}/>}</>:<FixedAssetRetirementAction assetName="Syntetisk utrustning" retirementDate="2026-12-31" disabled={state.busy} onConfirm={()=>run('assetRetire')}/>}</>}
  </section>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
`
