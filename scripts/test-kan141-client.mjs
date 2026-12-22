// --candidate requires exact candidate approval; --baseline requires ordinary
// strict integrity against the separately approved permanent product checkpoint.
// --harness-check bundles the same graph but mounts only a synthetic probe.
// It never mounts Home/NE/invoice components or runs product assertions.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {chromium,expect} from '@playwright/test'
import {checkProductIntegrity} from './check-kan124-product-integrity.mjs'

const technicalOnly=process.argv.length===3&&process.argv[2]==='--harness-check'
const baselineOnly=process.argv.length===3&&process.argv[2]==='--baseline'
if(technicalOnly){
 assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),{},'Technical verification requires an empty approval registry')
 checkProductIntegrity()
 // Check locator contracts in the unchanged product source without mounting it.
 const neSource=fs.readFileSync('src/components/NEBilaga.tsx','utf8')
 assert.equal((neSource.match(/id="ne-year-lock"/g)??[]).length,1)
 assert.match(neSource,/<button\s+onClick=\{onLockYear\}/)
 const homeSource=fs.readFileSync('src/app/page.tsx','utf8')
 assert.equal((homeSource.match(/aria-label="Ekonomikontroller"/g)??[]).length,1)
 assert.match(homeSource,/<select\s+aria-label="Räkenskapsår"\s+value=\{selectedYear\}/)
 const invoiceSource=fs.readFileSync('src/components/CustomerInvoicesPanel.tsx','utf8')
 assert.match(invoiceSource,/expandedInvoiceId === invoice.id/)
 assert.match(invoiceSource,/obetalda fakturor är bokförda som kundfordran vid bokslut/)
}else if(baselineOnly){
 checkProductIntegrity()
}else{
 assert.equal(process.argv[2],'--candidate','Use --harness-check, --baseline or --candidate <approved manifest>')
 assert.equal(process.argv.length,4,'Use --candidate <manifest>')
 checkProductIntegrity({candidateManifestPath:process.argv[3]})
}

const forbid=`const deny=()=>{window.forbidden++;throw Error('Forbidden transport/write')};`
const mock={
 Layout:`export default function Layout(p){return <><nav aria-label="Testnavigation"><button onClick={()=>p.setActiveTab('fakturor')}>Fakturor</button><button onClick={()=>p.setActiveTab('ne')}>NE-bilaga</button><button onClick={()=>p.setActiveTab('dashboard')}>Bokföring</button></nav>{p.children}</>}`,
 useAuth:forbid+`import{useSyncExternalStore}from'react';export function useAuth(){const f=useSyncExternalStore(cb=>{window.listeners.add(cb);return()=>window.listeners.delete(cb)},()=>window.fixture);return{user:{id:f.owner,email:f.owner+'@example.invalid'},profile:{id:f.owner,company_name:'Syntetiskt företag',subscription_type:'paid',role:'user',vat_status:'not_registered',domestic_sales_vat_treatment:'exempt'},profileContextKey:1,profileContextReady:true,profileError:null,authLoading:false,passwordRecoveryMode:false,authNotice:null,verifyProfile:async()=>f.owner,retryProfile:deny,setProfile:deny,handleAuth:deny,handleLogout:deny,resetPassword:deny,updatePassword:deny,dismissAuthNotice:deny,exitPasswordRecoveryMode:deny}}`,
 useAccountingData:forbid+`export const useAccountingData=()=>({accountingDataReady:true,accountingDataError:null,isYearLocked:false,setIsYearLocked:deny,transactions:[],balances:{},balanceSheetBalances:{},journalMap:{},neData:window.zeroReport,momsBreakdown:{},transactionHistoryComplete:true,transactionHistoryError:null,transactionHistoryLoading:false,kontoplan:[],kontoplanLoaded:true,kontoplanLoading:false,kontoplanError:null,loadKontoplanOptions:deny,refreshData:async()=>{},refreshDataWithStatus:async()=>({ok:true}),retryAccountingData:deny});`,
 usePaymentAccountRoleConfiguration:`export const usePaymentAccountRoleConfiguration=()=>({configuredRoles:[],loaded:true,loading:false,error:null});`,
 subscriptionLimits:`export const FREE_TRANSACTION_LIMIT=15;export const getFreeTransactionUsage=async()=>0;export const canCreateTransactions=()=>true;`,
 accountingService:forbid+`export const getCustomerInvoices=year=>new Promise((resolve,reject)=>window.reads.push({year,owner:window.fixture.owner,resolve,reject}));
 export const bookCustomerInvoiceYearEndReceivable=async(id,year)=>{window.syntheticBookings++;window.invoice={...window.invoice,bookings:[{id:'synthetic-booking',invoiceId:id,bookingKind:'year_end_receivable',fiscalYear:year,bookingDate:year+'-12-31',transactionId:'synthetic-tx',grossAmount:100,netAmount:100,vatAmount:0,reversesBookingId:null}]};};
 export const getNEData=deny,getUserId=deny;
 export const createCustomerInvoice=deny,updateCustomerInvoiceUnbooked=deny,recordCustomerInvoicePayment=deny,settleCustomerInvoiceReceivable=deny,undoCustomerInvoicePayment=deny;
 export const isYearClosed=async()=>false;export const closeYear=deny,bookStandardBookingAttempt=deny,bookVatV2EuServiceReverseChargeTransaction=deny,createCorrectionTransaction=deny,updateTransaction=deny;`,
 supabaseClient:forbid+`export const supabase={from:deny,rpc:deny,storage:{from:deny}};`,
}
const entry=`import React from'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';import Home from'./src/app/page';
 import{calculateNeBalanceRows,calculateNeBalanceDiff}from'./src/lib/neBalance';import{buildNeReview}from'./src/lib/neReview';import{neReviewSummary}from'./src/lib/nePresentation';
 const zero={...Object.fromEntries(Array.from({length:17},(_,i)=>['R'+(i+1),0])),...calculateNeBalanceRows({},0),IB_kapital:0,insattningar:0,uttag:0,bank:0,B13_forutbetalda:0,warnings:[],taxReviews:[],accountCoverage:[],reviewSources:{annual:{},cumulative:{}},neSalesClassification:{available:true,reviewRequired:false,r2Reallocation:0,unresolvedCount:0,unresolvedAmount:0}};
 window.zeroReport=zero;window.fixture={owner:'synthetic-a'};window.listeners=new Set();window.reads=[];window.forbidden=0;window.syntheticBookings=0;
 window.invoice={id:'synthetic-invoice',invoiceNumber:'SYN-141',customerName:'Syntetisk kund',invoiceDate:'2025-12-01',serviceDate:'2025-12-01',dueDate:'2025-12-31',grossAmount:100,netAmount:100,vatAmount:0,vatRate:0,vatTreatment:'exempt',paymentStatus:'unpaid',paidAt:null,attachmentUrl:null,bookings:[]};
 window.setOwner=owner=>flushSync(()=>{window.fixture={owner};for(const cb of window.listeners)cb()});
 window.finish=(index,kind='current')=>{const r=window.reads[index];if(kind==='error')r.reject(Error('Syntetiskt läsfel'));else r.resolve(kind==='open'?[{...window.invoice,bookings:[]}]:kind==='empty'?[]:[structuredClone(window.invoice)]);};
 window.boundaryProof=()=>{const out=[];for(const amount of [0,.01,.02,.5,1,1.01,-.01,-.02,-.5,-1,-1.01]){const data={...zero,...calculateNeBalanceRows({'1930':100},100-amount)};out.push({amount,diff:calculateNeBalanceDiff(data),review:buildNeReview(data,[]).reviews.some(r=>r.account==='Balansräkningen'),summary:neReviewSummary(data).areas.includes('Balansräkningen')});}return out;};
 createRoot(document.getElementById('root')).render(<Home/>);`
// Technical mode exercises the real mock modules, React runtime and locator
// contracts on a probe. Product components are bundled/exported, never mounted.
const rootStatement="createRoot(document.getElementById('root')).render(<Home/>);"
assert.equal(entry.split(rootStatement).length,2,'Exactly one product mount must be replaced in technical mode')
const probe=`
 import{useAuth as probeAuth}from'./src/hooks/useAuth';
 import{useAccountingData as probeData}from'./src/hooks/useAccountingData';
 import{getCustomerInvoices as probeRead,bookCustomerInvoiceYearEndReceivable as probeBook,closeYear as probeDeny,getNEData as probeNe,getUserId as probeUser}from'./src/lib/accountingService';
 window.bundledProductExport=Home;
 function Probe(){const auth=probeAuth();const data=probeData();const [status,setStatus]=React.useState('ready');
 return <main data-harness-only="true"><nav aria-label="Testnavigation"><button>Fakturor</button><button>NE-bilaga</button><button>Bokföring</button></nav>
 <div role="group" aria-label="Ekonomikontroller"><select defaultValue="2025"><option>2025</option><option>2024</option></select></div>
 <output aria-label="Probe status">{auth.user.id+':'+status+':'+data.accountingDataReady}</output>
 <button onClick={()=>probeRead(2025).then(rows=>setStatus('read-'+rows.length)).catch(()=>setStatus('read-error'))}>Probe read</button>
 <button onClick={()=>probeBook(window.invoice.id,2025).then(()=>setStatus('booked'))}>Probe book</button>
 <button onClick={()=>{for(const deny of [probeDeny,probeNe,probeUser]){try{deny()}catch{}}setStatus('denied')}}>Probe forbidden</button>
 <section id="ne-year-lock"><button disabled>Lås räkenskapsår 2025</button></section></main>}
 createRoot(document.getElementById('root')).render(<Probe/>);`
const compiledEntry=technicalOnly?entry.replace(rootStatement,probe):entry
const bundle=await build({stdin:{contents:compiledEntry,resolveDir:process.cwd(),loader:'tsx'},tsconfig:'tsconfig.json',bundle:true,write:false,metafile:true,platform:'browser',format:'iife',jsx:'automatic',plugins:[{name:'kan141-synthetic',setup(b){
 b.onResolve({filter:/.*/},a=>{const leaf=a.path.split('/').at(-1).replace(/\.(?:tsx?|jsx?)$/,'');if(mock[leaf])return{path:leaf,namespace:'synthetic'};
  if(leaf==='AccountingAttachmentHistory')return{path:'empty',namespace:'synthetic'};
  if(a.importer.replaceAll('\\','/').endsWith('/src/app/page.tsx')&&a.path.startsWith('@/components/')&&!['NEBilaga','CustomerInvoicesPanel','AccountingDataBoundary'].includes(leaf))return{path:'empty',namespace:'synthetic'};});
 b.onLoad({filter:/.*/,namespace:'synthetic'},a=>({contents:mock[a.path]??'export default function Empty(p){return <>{p.children}</>} export function TaxSettingsSection(){throw Error("Tax settings outside KAN-141 fixture scope")}',loader:'tsx',resolveDir:process.cwd()}));
}}]})
assert(!Object.keys(bundle.metafile.inputs).some(p=>/(?:^|\/)src\/lib\/(supabaseClient|accountingService)\.ts$/.test(p.replaceAll('\\','/'))),'Live services must not enter the harness')
const browser=await chromium.launch({headless:true})
try{
 const page=await browser.newPage(),external=[],errors=[]
 await page.route('**/*',r=>{if(r.request().url()==='https://kan141.test/')return r.fulfill({contentType:'text/html',body:'<div id="root"></div>'});external.push(r.request().url());return r.abort()})
 page.on('pageerror',e=>errors.push(e.message))
 await page.clock.install({time:new Date('2026-12-13T12:00:00Z')})
 await page.goto('https://kan141.test/');await page.addScriptTag({content:bundle.outputFiles[0].text})
 if(technicalOnly){
  await expect(page.locator('[data-harness-only="true"]')).toBeVisible()
  assert.equal(await page.evaluate(()=>typeof window.bundledProductExport),'function')
  await expect(page.getByRole('navigation',{name:'Testnavigation'}).getByRole('button',{name:'NE-bilaga',exact:true})).toHaveCount(1)
  await expect(page.getByRole('group',{name:'Ekonomikontroller'}).getByRole('combobox')).toHaveValue('2025')
  await expect(page.locator('#ne-year-lock button')).toBeDisabled()
  const status=page.getByRole('status',{name:'Probe status'})
  await page.getByRole('button',{name:'Probe read',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.reads.length)).toBe(1)
  await page.evaluate(()=>window.finish(0));await expect(status).toHaveText('synthetic-a:read-1:true')
  await page.getByRole('button',{name:'Probe read',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.reads.length)).toBe(2)
  await page.evaluate(()=>window.finish(1,'error'));await expect(status).toHaveText('synthetic-a:read-error:true')
  await page.getByRole('button',{name:'Probe book',exact:true}).click();await expect(status).toHaveText('synthetic-a:booked:true')
  assert.equal(await page.evaluate(()=>window.syntheticBookings),1)
  assert.equal(await page.evaluate(()=>window.invoice.bookings[0].fiscalYear),2025)
  await page.getByRole('button',{name:'Probe forbidden',exact:true}).click();await expect(status).toHaveText('synthetic-a:denied:true')
  assert.equal(await page.evaluate(()=>window.forbidden),3)
  await page.evaluate(()=>window.setOwner('synthetic-b'));await expect(status).toHaveText('synthetic-b:denied:true')
  assert.deepEqual(external,[]);assert.deepEqual(errors,[])
  assert.deepEqual(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json','utf8')),{})
  console.log('PASS HARNESS ONLY: full module graph/bundle, browser/React startup, real synthetic modules, deferred success/failure, synthetic booking, deny-only exports and unambiguous probe selectors; no product components mounted or product assertions run; registry empty')
 }else{
 const nav=page.getByRole('navigation',{name:'Testnavigation'})
 const ne=()=>nav.getByRole('button',{name:'NE-bilaga',exact:true}).click()
 const invoices=()=>nav.getByRole('button',{name:'Fakturor',exact:true}).click()
 const year=page.getByRole('group',{name:'Ekonomikontroller'}).getByRole('combobox')
 const lock=page.locator('#ne-year-lock button') // scoped to the real control; independent of emoji/whitespace
 const reads=async n=>expect.poll(()=>page.evaluate(()=>window.reads.length)).toBe(n)
 const finish=(i,kind)=>page.evaluate(({i,kind})=>window.finish(i,kind),{i,kind})
 await expect(year).toHaveValue('2026');await year.selectOption('2025');await ne();await reads(1);await expect(lock).toBeDisabled()
 await finish(0,'open');await expect(lock).toBeDisabled();await expect(page.getByText(/SYN-141 är obetald/)).toBeVisible()
 await invoices();await reads(2);await finish(1,'open')
 const card=page.getByTestId('customer-invoice-card').filter({hasText:'SYN-141'})
 await expect(card).toHaveCount(1)
 const disclosure=card.locator('button[aria-controls="invoice-details-synthetic-invoice"]')
 await expect(disclosure).toHaveAttribute('aria-expanded','false')
 await expect(card.locator('.invoice-details')).toBeHidden()
 await expect(page.getByRole('button',{name:'Bokför kundfordran',exact:true})).toHaveCount(0)
 await disclosure.press('Enter')
 await expect(disclosure).toHaveAttribute('aria-expanded','true')
 await expect(card.locator('.invoice-details')).toBeVisible()
 await expect(card.getByRole('button',{name:'Bokför kundfordran',exact:true})).toHaveCount(1)
 // Keep the disclosure check, but book through the original aggregate action.
 // Its count/year notice and the complete subsequent NE chain remain unchanged.
 await disclosure.press('Enter')
 await expect(disclosure).toHaveAttribute('aria-expanded','false')
 await expect(card.locator('.invoice-details')).toBeHidden()
 await expect(page.getByRole('button',{name:'Bokför kundfordran',exact:true})).toHaveCount(0)
 await expect.poll(()=>page.evaluate(()=>window.syntheticBookings)).toBe(0)
 const batch=page.locator('details.invoice-year-end')
 await expect(batch).toHaveCount(1)
 await expect(batch).not.toHaveAttribute('open','')
 await batch.locator(':scope > summary').press('Enter')
 await expect(batch).toHaveAttribute('open','')
 const book=batch.getByRole('button',{name:'Bokför kundfordran',exact:true});await expect(book).toHaveCount(1);await book.click();await reads(3);await finish(2)
 await expect.poll(()=>page.evaluate(()=>window.syntheticBookings)).toBe(1)
 await expect(page.getByText('1 obetalda fakturor är bokförda som kundfordran vid bokslut 2025.',{exact:true})).toBeVisible()
 await ne();await reads(4);await expect(lock).toBeDisabled();await finish(3);await expect(lock).toBeEnabled()
 // Leave a NE read unresolved, act in the invoice panel, then return. An old
 // read arriving after a newer confirmed result must not reintroduce a blocker.
 await invoices();await reads(5);await finish(4);await ne();await reads(6)
 await invoices();await reads(7);await finish(6);await ne();await reads(8);await finish(7);await expect(lock).toBeEnabled()
 await finish(5,'open');await expect(lock).toBeEnabled()
 // Failure and explicit retry both keep locking disabled until success.
 await invoices();await reads(9);await finish(8);await ne();await reads(10);await finish(9,'error');await expect(lock).toBeDisabled()
 await page.getByRole('button',{name:'Kontrollera kundfakturor igen',exact:true}).click();await reads(11);await expect(lock).toBeDisabled();await finish(10);await expect(lock).toBeEnabled()
 // Changing owner or year invalidates even a previously successful clearance.
 await page.evaluate(()=>window.setOwner('synthetic-b'));await expect(year).toHaveValue('2026');await year.selectOption('2025');await ne();await reads(12);await expect(lock).toBeDisabled()
 await page.evaluate(()=>window.setOwner('synthetic-a'));await expect(year).toHaveValue('2026');await year.selectOption('2025');await ne();await reads(13);await expect(lock).toBeDisabled();await finish(12);await expect(lock).toBeEnabled()
 await finish(11,'error');await expect(lock).toBeEnabled()
 await year.selectOption('2024');await reads(14);await expect(lock).toBeDisabled();await year.selectOption('2025');await reads(15);await finish(14);await expect(lock).toBeEnabled();await finish(13,'error');await expect(lock).toBeEnabled()
 for(const p of await page.evaluate(()=>window.boundaryProof())){assert.equal(p.review,Math.abs(p.amount)>.01);assert.equal(p.summary,Math.abs(p.amount)>.01)}
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>window.forbidden),0)
 console.log('PASS KAN-141: real invoice action -> NE, loading, delayed response, read failure/retry, owner/year isolation and review/summary öre boundaries; no live data/network/writes')
 }
}finally{await browser.close()}
