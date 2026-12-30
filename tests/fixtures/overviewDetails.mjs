export const overviewDetailsApp = `
import React,{useState}from'react';import{createRoot}from'react-dom/client';
import Overview from'./src/components/OverviewCards';import Before from'overview-before';
import{calculateDashboard}from'./src/lib/calculations';
import{customerInvoiceNeedsYearEndBooking,fmtCustomerInvoiceCurrency}from'./src/lib/customerInvoiceUi';
function InvoiceSummary({invoices,selectedYear}){/* __INVOICE_DECLARATIONS__ */return(/* __INVOICE_SUMMARY__ */)}
function sample(year,many=false,empty=false){
 const transactions=[{id:'ib',source:'sie_opening_balance',date:year+'-01-01',description:'Ingående balans'},{id:'sale',source:'customer_invoice',date:year+'-02-01',description:'Syntetisk kundbetalning'},{id:'expense',source:'manual',date:year+'-02-05',description:'Syntetiskt inköp'},{id:'original',source:'manual',date:year+'-02-07',description:'Rättat inköp'},{id:'correction',source:'manual',date:year+'-02-07',description:'Rättelse av inköp',is_correction:true,corrects_ver_nr:4},{id:'review',source:'manual',date:year+'-02-09',description:'Äldre rättelse som visas för kontroll',is_correction:true}];
 const row=(account,debit,credit,ver)=>({account_number:account,debit,credit,ver_nr:ver});
 const journalMap={ib:[row('1930',10000,0,1),row('2010',0,10000,1)],sale:[row('1930',2500,0,2),row('3010',0,2000,2),row('2611',0,500,2)],expense:[row('1930',0,500,3),row('5410',400,0,3),row('2641',100,0,3)],original:[row('1930',0,400,4),row('5410',320,0,4),row('2641',80,0,4)],correction:[row('1930',400,0,5),row('5410',0,320,5),row('2641',0,80,5)],review:[row('1930',300,0,6),row('2018',0,300,6)]};
 if(many)for(let i=0;i<40;i++){const id='extra-'+i;transactions.push({id,date:year+'-03-'+String(i%28+1).padStart(2,'0'),source:'manual',description:'Syntetisk bankrad '+(i+1)+' – längre beskrivning för mobil och rullning'});journalMap[id]=[{account_number:'1930',debit:100,credit:0,ver_nr:7+i},{account_number:'2018',debit:0,credit:100,ver_nr:7+i}]}
 return empty?{transactions:[],journalMap:{},bank:0}:{transactions,journalMap,bank:12300+(many?4000:0)};
}
const cases=[['normal','Vanligt underlag'],['refund','Moms att få tillbaka'],['zero','Moms i balans'],['vat-review','Moms kräver kontroll'],['tax-review','Preliminärt skatteunderlag'],['missing-tax','Årsprocent saknas'],['result-review','Osäkert resultat'],['long','Lång bankhistorik'],['empty','Tom bankhistorik']];
function App(){
 const[scenario,setScenario]=useState('normal'),[year,setYear]=useState(2026),[modal,setModal]=useState(null),[visible,setVisible]=useState(true),[booked,setBooked]=useState(false);
 const s=sample(String(year),scenario==='long',scenario==='empty');const net=scenario==='refund'?-400:scenario==='zero'?0:400;const taxRate=scenario==='missing-tax'?null:30;
 const data=Object.freeze({...calculateDashboard({'1930':s.bank,'3010':-2000,'5410':400},taxRate??0,{utgaendeMoms:Math.max(net,0),ingaendeMoms:Math.max(-net,0),momsNetto:net,manualReviewRequired:scenario==='vat-review',manualReviewMessage:scenario==='vat-review'?'Syntetiskt underlag: momsen behöver granskas.':null}),taxReviewRequired:scenario==='tax-review'||scenario==='result-review',resultReviewRequired:scenario==='result-review'});
 const props={data,taxRate,selectedYear:year,transactions:s.transactions,journalMap:s.journalMap,activeModal:modal,setActiveModal:setModal,withdrawal:<p className="text-sm">Säkert uttag ligger utanför denna presentationsprovvy.</p>};
 const baseInvoice={invoiceDate:year+'-06-01',serviceDate:year+'-06-01',paymentStatus:'unpaid',vatTreatment:'taxable',bookings:[]};
 const invoices=[{...baseInvoice,id:'not-booked',grossAmount:1250,bookings:booked?[{bookingKind:'year_end_receivable',fiscalYear:year}]:[]},{...baseInvoice,id:'already-booked',grossAmount:2500,bookings:[{bookingKind:'year_end_receivable',fiscalYear:year}]},{...baseInvoice,id:'paid',grossAmount:500,paymentStatus:'paid'}];
 window.overviewFixture={setScenario,setYear,setModal,hide:()=>{setModal(null);setVisible(false)},show:()=>setVisible(true),markBooked:()=>setBooked(true),snapshot:()=>JSON.stringify({data,transactions:s.transactions,journalMap:s.journalMap,invoices})};
 return <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
 <header><p className="text-sm font-semibold text-emerald-800">KAN-153 · 7D · lokal provvy</p><h1 className="text-2xl font-bold">Ekonomiöversiktens detaljer</h1><p className="mt-2 text-sm text-slate-700">Öppna Bank, Skatt, Moms eller Resultat. Detta är produktens riktiga översikt och dialogram med syntetiskt presentationsunderlag. Inga uppgifter sparas och ingen databas kontaktas.</p></header>
 <div className="flex flex-wrap gap-3"><label className="text-sm font-semibold">Provfall <select aria-label="Provfall" value={scenario} onChange={e=>{setModal(null);setScenario(e.target.value)}} className="demo-control ml-2">{cases.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><label className="text-sm font-semibold">År <select aria-label="År" value={year} onChange={e=>{setModal(null);setYear(Number(e.target.value))}} className="demo-control ml-2"><option>2026</option><option>2025</option></select></label></div>
 <div id="actual-overview">{visible&&<Overview {...props}/>}</div>
 <section aria-label="Fakturornas sammanfattning" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><h2 className="mb-3 text-lg font-bold">Kvar att bokföra vid bokslut</h2><p className="mb-3 text-sm text-slate-600">Två fakturor är obetalda. En kundfordran är redan bokförd; den andra återstår att bokföra.</p><div className="sl-invoices" data-invoice-summary><InvoiceSummary invoices={invoices} selectedYear={year}/></div><button className="demo-control mt-4" type="button" disabled={booked} onClick={()=>setBooked(true)}>Simulera att återstående kundfordran redan är bokförd</button></section>
 <p className="text-sm text-slate-600">Stäng med Stäng eller Escape. Prova Tab/Shift+Tab och rulla banklistan med tangentbordet. Provfallen visar även viktiga varningar och saknat underlag.</p>
 <div id="before-overview" hidden aria-hidden="true"><Before {...props}/></div>
 </main>;
}
createRoot(document.getElementById('root')).render(<App/>);
`;
