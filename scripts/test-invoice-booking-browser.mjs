import {invoiceReviewExports} from '../tests/fixtures/legacyInvoiceReviewAdapter.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { purchaseClient } from '../tests/fixtures/purchaseBooking.mjs'
const A='00000000-0153-4000-8000-000000000001',B='00000000-0153-4000-8000-000000000002',I='00000000-0153-4000-8000-000000000003'
const entry=`import React,{useState}from'react';import{createRoot}from'react-dom/client';import Panel from'./src/components/CustomerInvoicesPanel';import{acceptProfileContext,beginProfileContext}from'./src/lib/profileContext';
const A='${A}',B='${B}';function App(){const[epoch,setEpoch]=useState(0);const[owner,setOwner]=useState(()=>{acceptProfileContext(beginProfileContext(A),A);localStorage.setItem('syntheticAuthOwner',A);return A});
function login(id){window.fx.owner=id;localStorage.setItem('syntheticAuthOwner',id);acceptProfileContext(beginProfileContext(id),id);setOwner(id)}
return <main><button onClick={()=>login(A)}>Användare A</button><button onClick={()=>login(B)}>Användare B</button><output data-owner>{owner}</output>
<button onClick={()=>{window.fx.paid=true;setEpoch(n=>n+1)}}>Betald syntetisk faktura</button><Panel key={owner+epoch} owner={owner} verifyProfile={async()=>owner} selectedYear={2026} isYearLocked={false} vatStatus="registered" domesticSalesVatTreatment="taxable" onUploadAttachment={async()=>owner+'/synthetic.pdf'} onBookkeepingChanged={async()=>{if(window.fx.readFail)throw Error('Synthetic read failure')}}/></main>};createRoot(document.getElementById('root')).render(<App/>);`
const service=invoiceReviewExports+`let invoice;const fixtureInvoice=id=>invoice?.id===id?invoice:null;export{submitInvoiceBookingAttempt,buildCustomerInvoicePayload}from'real-invoice-service';export async function getCustomerInvoices(){const list=window.fx.owner==='${A}'?[{id:'${I}',invoiceNumber:'SYN-153',customerName:'Syntetisk privat A-kund',invoiceDate:'2026-03-01',serviceDate:'2026-03-01',dueDate:'2026-03-31',grossAmount:125,netAmount:100,vatAmount:25,vatRate:25,vatTreatment:'taxable',paymentStatus:window.fx.paid?'paid':'unpaid',paidAt:window.fx.paid?'2026-03-10':null,attachmentUrl:null,bookings:window.fx.paid?[{id:'00000000-0153-4000-8000-000000000004',bookingKind:'payment_same_year',bookingDate:'2026-03-10',grossAmount:125,netAmount:100,vatAmount:25,fiscalYear:2026}]:[]}]:[];invoice=list[0];return list}`
const bundle=await build({stdin:{contents:entry,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',plugins:[{name:'synthetic-invoice-transport',setup(b){
 b.onResolve({filter:/^fixture-current-accounting-service$/},()=>({path:path.resolve('src/lib/accountingService.ts')}))
 b.onResolve({filter:/^real-invoice-service$/},()=>({path:path.resolve('src/lib/accountingService.ts')}))
 b.onResolve({filter:/accountingService$/},()=>({path:'service',namespace:'synthetic'}));b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'synthetic'}))
 b.onLoad({filter:/.*/,namespace:'synthetic'},a=>({contents:a.path==='service'?service:purchaseClient,loader:'ts',resolveDir:process.cwd()}))
}}]});const js=bundle.outputFiles[0].text;assert(!js.includes('supabase.co'))
const dir='coverage/kan153-3E/invoice-browser-'+new Date().toISOString().replaceAll(':','-');await mkdir(dir,{recursive:true});const profile=path.resolve(dir,'isolated-synthetic-profile')
const receipts=new Map(),calls=[],held=[],errors=[],external=[],checks=[];let writes=0
async function open(){const context=await chromium.launchPersistentContext(profile,{headless:true,viewport:{width:390,height:1000}})
 await context.exposeBinding('syntheticPurchaseRpc',async(_source,c)=>{
  if(c.name==='get_kan153_attempt_protocol')return c.mode==='old-server'?{data:null,error:{message:'unavailable'}}:{data:'kan153-3e-v1',error:null}
  if(c.name==='confirm_customer_invoice_review')c={...c,name:c.args.p_action,args:c.args.p_args};
  calls.push(c);const key=c.owner+':'+c.args.p_idempotency_key, request={action:c.name,...c.args};let r=receipts.get(key)
  if(r)assert.deepEqual(r.attempt_request,request)
  else{if(c.mode!=='reject')writes++;r={review_contract:'customer-invoice-review-v1',success:c.mode!=='reject',invoice_id:I,transaction_id:crypto.randomUUID(),ver_nr:writes,attempt_user:c.owner,attempt_key:c.args.p_idempotency_key,attempt_request:request,...(c.mode==='reject'?{outcome:'rejected',attempt_closed:true,message:'Syntetiskt bekräftat avslag'}:{})};receipts.set(key,r)}
  if(c.mode==='hold')await new Promise(resolve=>held.push(resolve))
  if(c.mode==='lost')throw Error('Synthetic response lost after commit')
  return{data:{...r,idempotent_replay:calls.filter(x=>x.owner===c.owner&&x.args.p_idempotency_key===c.args.p_idempotency_key).length>1},error:null}
 })
 await context.route('**/*',route=>{if(new URL(route.request().url()).origin!=='https://invoice-durable.test'){external.push(route.request().url());return route.abort()}return route.fulfill({contentType:'text/html',body:'<html lang="sv"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div></html>'})})
 return context
}
async function install(page){await page.evaluate(()=>{window.fx={owner:'00000000-0153-4000-8000-000000000001',mode:'normal'}});await page.addScriptTag({content:js})}
async function newPage(context){const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://invoice-durable.test/');await install(page);return page}
const resume=p=>p.getByRole('button',{name:'Återuppta samma fakturaförsök',exact:true})
async function fillPayment(page,date='10/03/2026'){
 const field=page.getByRole('textbox',{name:'Betalningsdatum',exact:true});if(!await field.isVisible())await page.getByRole('button',{name:/SYN-153/}).click();await field.fill(date)
}
const pay=p=>({click:async()=>{await p.getByRole('button',{name:'Granska betalning',exact:true}).click();await p.getByRole('button',{name:'Bekräfta och bokför',exact:true}).click()},evaluate:async fn=>{await p.getByRole('button',{name:'Granska betalning',exact:true}).click();await p.getByRole('button',{name:'Bekräfta och bokför',exact:true}).evaluate(fn)}})
let context=await open(),page=await newPage(context)
try{
 await fillPayment(page)
 await page.evaluate(()=>{window.originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('sololedger.invoiceAttempt.v1.'))throw Error('Synthetic quota');return window.originalSetItem.call(this,k,v)}})
 await pay(page).click();await expect(page.getByText('Fakturaförsöket kunde inte sparas säkert. Ingen åtgärd skickades.',{exact:true})).toBeVisible();assert.equal(calls.length,0)
 await page.evaluate(()=>{Storage.prototype.setItem=window.originalSetItem;window.fx.mode='lost'})
 await pay(page).evaluate(button=>{button.click();button.click()});await expect(page.locator('[data-economic-state="unknown"]')).toBeVisible();assert.equal(calls.length,1)
 const saved=await page.evaluate(owner=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+owner),A);assert(saved)
 await page.reload();await install(page);await expect(resume(page)).toBeEnabled()
 await context.close();context=await open();page=await newPage(context);await expect(resume(page)).toBeEnabled()
 assert.equal(await page.evaluate(owner=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+owner),A),saved)
 await page.getByRole('button',{name:'Användare B',exact:true}).click();await expect(page.locator('[data-owner]')).toHaveText(B);await expect(resume(page)).toHaveCount(0);await expect(page.getByText('Syntetisk privat A-kund',{exact:false})).toHaveCount(0)
 await page.getByRole('button',{name:'Användare A',exact:true}).click();await expect(resume(page)).toBeEnabled()
 await page.evaluate(()=>{window.fx.mode='hold'});const second=await newPage(context);await expect(resume(second)).toBeEnabled()
 await resume(page).click();await expect.poll(()=>calls.length).toBe(2)
 await resume(second).click();await expect(second.getByText('Ett fakturaförsök hanteras i en annan flik. Vänta tills det är klart.',{exact:true})).toBeVisible();assert.equal(calls.length,2)
 held.shift()();await expect(page.locator('[data-economic-state="succeeded"]')).toContainText('VER-1');await expect(resume(second)).toHaveCount(0);assert.equal(writes,1);assert.deepEqual(calls[0].args,calls[1].args);await second.close()
 checks.push('storage-failure/lost/double-click/reload/browser-close/owner-switch/two-tabs/exact-request/same-receipt')
 await fillPayment(page,'11/03/2026');await page.evaluate(()=>{window.fx.mode='reject'});await pay(page).click();await expect(page.locator('[data-economic-state="rejected"]')).toBeVisible();await expect(page.getByText('Syntetiskt bekräftat avslag',{exact:true})).toBeVisible();await expect(resume(page)).toHaveCount(0)
 checks.push('explicit-bound-rejection/retained-reason/cleared-attempt')
 await fillPayment(page,'12/03/2026');await page.evaluate(()=>{window.fx.mode='old-server'});const before=calls.length;await pay(page).click();await expect(page.locator('[data-economic-state="unknown"]')).toBeVisible();assert.equal(calls.length,before)
 await page.evaluate(()=>{window.fx.mode='hold'});await resume(page).click();await expect.poll(()=>calls.length).toBe(before+1);assert.equal(calls.at(-1).owner,A)
 await page.getByRole('button',{name:'Användare B',exact:true}).click();held.shift()();await expect(page.locator('[data-owner]')).toHaveText(B);await expect(page.locator('[data-economic-state="succeeded"]')).toHaveCount(0)
 assert(await page.evaluate(owner=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+owner),A))
 checks.push('old-server/no-unprotected-write/pinned-A-token/late-A-result-hidden-under-B')
 await page.getByRole('button',{name:'Användare A',exact:true}).click();await page.evaluate(()=>{window.fx.mode='normal'});await resume(page).click();await expect(resume(page)).toHaveCount(0)
 await page.getByRole('button',{name:'Betald syntetisk faktura',exact:true}).click()
 await page.getByRole('button',{name:/SYN-153/}).click()
 await page.getByRole('button',{name:'Granska återföring',exact:true}).click()
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible()
 await page.evaluate(()=>{window.fx.mode='hold'});const undoBefore=calls.length
 await dialog.getByRole('button',{name:'Bekräfta och ångra betalning',exact:true}).click();await expect.poll(()=>calls.length).toBe(undoBefore+1)
 await expect(dialog.getByRole('button',{name:'Tillbaka',exact:true})).toBeDisabled()
 held.shift()();await expect(dialog).toBeHidden()
 // Reviewed uncertain writes close the review; persistent outcome/recovery live outside it (5N/7B).
 await page.getByRole('button',{name:'Granska återföring',exact:true}).click();await page.evaluate(()=>{window.fx.mode='lost'})
 const lostBefore=calls.length,writesBefore=writes
 await dialog.getByRole('button',{name:'Bekräfta och ångra betalning',exact:true}).evaluate(button=>{button.click();button.click()})
 await expect(dialog).toBeHidden();await expect(page.locator('[data-economic-state="unknown"]')).toBeVisible()
 await expect(page.locator('[data-economic-state="unknown"]')).toContainText('kunde inte bekräfta')
 await expect(resume(page)).toBeEnabled();assert.equal(calls.length,lostBefore+1);assert.equal(writes,writesBefore+1)
 const savedUndo=await page.evaluate(owner=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+owner),A);assert(savedUndo)
 const newUndo=page.getByRole('button',{name:'Granska återföring',exact:true});await expect(newUndo).toBeDisabled()
 await newUndo.dispatchEvent('click');await expect(dialog).toBeHidden();assert.equal(calls.length,lostBefore+1,'No fresh undo after an uncertain result')
 assert.equal(await page.evaluate(owner=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+owner),A),savedUndo,'Exact saved request retained')
 await page.evaluate(()=>{window.fx.mode='normal'});await resume(page).click();await expect(resume(page)).toHaveCount(0)
 await expect(page.locator('[data-economic-state="succeeded"]')).toBeVisible();assert.equal(writes,writesBefore+1,'Replay creates no second correction')
 assert.deepEqual(calls.at(-1).args,calls[lostBefore].args,'Replay uses the same key and full reviewed request')
 assert.equal(await page.evaluate(owner=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+owner),A),null)
 checks.push('undo-dialog/wait/close-after-lost-response/no-fresh-undo/recovery-available')
 await page.screenshot({path:dir+'/user-isolation.png',fullPage:true});assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 await writeFile(dir+'/result.json',JSON.stringify({checks,calls,writes,errors,external,syntheticOnly:true},null,2));console.log('PASS '+checks.length+' invoice durable browser chains; '+dir)
}finally{await context.close()}
