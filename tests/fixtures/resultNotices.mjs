export const resultNoticesApp = `
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ResultNotice from './src/components/ResultNotice';
import EconomicActionNotice from './src/components/EconomicActionNotice';
import AnnualDepreciationFeedback from './src/components/AnnualDepreciationFeedback';
import SieUndoReviewFeedback from './src/components/SieUndoReviewFeedback';
import annualFixture from './tests/fixtures/annualDepreciationReview.json';
const cases = [['success','Profil sparad'],['receipt','Bokföring klar'],['pending','Väntar på svar'],['error','Bekräftat fel'],['warning','Viktig varning'],['unknown','Okänt bokföringsresultat'],['refresh','Bokfört men visningen misslyckades'],['storage','Bokfört men lagringen misslyckades'],['partial','Delvis genomförd lista'],['annual','Årsavskrivning: återhämtning'],['annual-storage','Årsavskrivning: kvitto ej sparat'],['sie','SIE: återhämtning'],['two','Två framgångar'],['dialog','Besked i öppen dialog']];
const receipt = 'Bokföringen är klar. VER-42.';
function Demo({example,busy,onCheck}) {
  if(example==='success')return <ResultNotice kind="success" message="Profilen är sparad."/>;
  if(example==='warning')return <ResultNotice kind="warning" message="Momsunderlaget behöver granskas. Beloppen är preliminära."/>;
  if(example==='two')return <><ResultNotice kind="success" message="Första inställningen är sparad."/><ResultNotice kind="success" message="Andra inställningen är sparad."/></>;
  if(example==='annual'||example==='annual-storage')return <AnnualDepreciationFeedback attempt={{version:1,userId:annualFixture.result.user_id,request:annualFixture.request,receipt:example==='annual-storage'?annualFixture.result:null,receiptNotStored:example==='annual-storage'?true:undefined}} error={null} busy={busy} onCheck={onCheck} onReplay={onCheck} onRefresh={onCheck}/>;
  if(example==='sie')return <SieUndoReviewFeedback controller={{error:null,attempt:{outcome:{kind:'unknown',message:'SIE-ångringens resultat är okänt. Kontrollera samma sparade försök.'}},busy,review:null}} onRun={async()=>onCheck()}/>;
  const state = example==='pending'?{kind:'pending',message:'Bokföringen behandlas. Vänta tills den är klar.',busy:true}
    :example==='error'?{kind:'rejected',message:'Bokföringen avvisades. Ingen ny bokning genomfördes.',busy:false}
    :example==='unknown'?{kind:'unknown',message:'Vi kunde inte bekräfta om bokföringen genomfördes. Återuppta samma sparade försök.',busy:false}
    :example==='refresh'?{kind:'refresh_failed',message:receipt+' Sidan kunde inte uppdateras. Ladda om uppgifterna. Skicka inte bokningen igen.',busy:false}
    :example==='storage'?{kind:'succeeded',message:receipt+' Det sparade försöket kunde inte avslutas. Återuppta samma sparade försök.',busy:false}
    :example==='partial'?{kind:'succeeded',message:'Listan stoppades. En kundfordran är bekräftad: VER-42. Övriga fakturor är ännu inte behandlade. Ingen automatisk fortsättning sker.',busy:false}
    :{kind:'succeeded',message:receipt,busy};
  return <><EconomicActionNotice id="demo-result" state={state}/>{example==='unknown'&&<button type="button" className="demo-button" onClick={onCheck}>Återuppta samma sparade försök</button>}</>;
}
function DialogDemo({onClose}) {
  const ref=useRef(null);useEffect(()=>{ref.current.showModal();return()=>ref.current?.close()},[]);
  return <dialog ref={ref} aria-label="Syntetisk dialog" className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl bg-white p-5 backdrop:bg-black/40" onCancel={onClose}><h2 className="text-lg font-bold">Syntetisk dialog</h2><Demo example="receipt" busy={false} onCheck={()=>{}}/><button autoFocus type="button" className="demo-button" onClick={onClose}>Stäng provdialog</button></dialog>;
}
function App(){
  const [example,setExample]=useState('warning'),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[owner,setOwner]=useState('A'),[checks,setChecks]=useState(0),[visible,setVisible]=useState(true),[panel,setPanel]=useState('');
  function choose(value){setExample(value);setBusy(value==='receipt');setRevision(v=>v+1);setVisible(true)}
  return <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-8">
    <header><p className="text-sm font-semibold text-emerald-800">KAN-153 · 7B · lokal presentationsprovning</p><h1 className="text-2xl font-bold">Resultatbesked i SoloLedger</h1><p className="mt-2 text-sm text-slate-700">Välj ett exempel. Alla svar är syntetiska; inga uppgifter bokförs och inga externa tjänster kontaktas. Grön toast försvinner efter cirka fem sekunder. Kvitton, fel och viktiga instruktioner ligger kvar.</p></header>
    <nav aria-label="Beskedstyper" className="flex flex-wrap gap-2">{cases.map(([value,label])=><button type="button" className="demo-button" key={value} aria-pressed={example===value} onClick={()=>choose(value)}>{label}</button>)}</nav>
    <label className="block text-sm font-semibold">Panelstil <select className="demo-button" value={panel} onChange={e=>setPanel(e.target.value)}><option value="">Grundvy</option><option value="sl-invoices">Fakturor</option><option value="sl-vat">Moms</option><option value="sl-assets">Inventarier</option></select></label>
    <section aria-label="Berörd åtgärd" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="text-lg font-bold">{cases.find(([v])=>v===example)[1]}</h2>
      <button id="demo-action" type="button" className="demo-button mt-3" disabled={busy||example==='pending'} aria-busy={busy||example==='pending'} onClick={()=>choose(example)}>{busy?'Uppdaterar visningen…':example==='pending'?'Bokför…':'Visa samma besked igen'}</button>
      {busy&&<button type="button" className="demo-button ml-2" onClick={()=>setBusy(false)}>Slutför uppdatering</button>}
      {visible&&example!=='dialog'&&<div className={panel} data-testid={panel==='sl-invoices'?'customer-invoices-panel':undefined}><div id={panel==='sl-invoices'?'invoice-action-status':undefined} key={owner+':'+revision} data-demo-result><Demo example={example} busy={busy} onCheck={()=>setChecks(c=>c+1)}/></div></div>}
      {visible&&example==='dialog'&&<DialogDemo key={owner+':'+revision} onClose={()=>setVisible(false)}/>}
    </section>
    <aside className="rounded-xl bg-slate-100 p-4 text-sm"><p>Provprofil: {owner}. Uttryckliga återhämtningsklick: <output>{checks}</output>. Knapparna räknar bara klick i denna provvy.</p><div className="mt-3 flex flex-wrap gap-2"><button className="demo-button" onClick={()=>{setVisible(false);setOwner(v=>v==='A'?'B':'A')}}>Byt provprofil</button><button className="demo-button" onClick={()=>setVisible(v=>!v)}>Visa/dölj arbetsytan</button></div></aside>
  </main>;
}
createRoot(document.getElementById('root')).render(<App/>);
`;
