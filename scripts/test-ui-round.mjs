import {invoiceReviewExports} from '../tests/fixtures/legacyInvoiceReviewAdapter.mjs'
import {currentServiceExports,profileRpcFixture} from '../tests/fixtures/currentServiceInterface.mjs'
// Real React components, synthetic inputs, mocked service boundary; no remote access.
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'esbuild'
import postcss from 'postcss'
import tailwindcss from '@tailwindcss/postcss'
import { chromium, expect } from '@playwright/test'

const fixture = `
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import TransactionForm from './src/components/TransactionForm'
import CustomerInvoicesPanel from './src/components/CustomerInvoicesPanel'
import {beginProfileContext,acceptProfileContext} from './src/lib/profileContext';const fixtureOwner='00000000-0153-4000-8000-000000000001';window.fixtureServiceOwner=fixtureOwner;acceptProfileContext(beginProfileContext(fixtureOwner),fixtureOwner);
import { profileToCompanyVatProfile } from './src/lib/vatProfileAdapter'
// The about:blank offline harness has no secure-context randomUUID API.
let testKey=0
window.crypto.randomUUID=()=> '00000000-0000-4000-8000-'+String(++testKey).padStart(12,'0')
window.fixtureCalls=[]
const accounts=[
 {id:'cost',name:'Testkostnad',debit_account:'5420',credit_account:'1930',default_vat_rate:25},
 {id:'egen_insattning',name:'Egen insättning',debit_account:'1930',credit_account:'2018',default_vat_rate:25},
 {id:'egen_insättning',name:'Äldre insättning',debit_account:'1930',credit_account:'2018',default_vat_rate:25},
 {id:'forsaljning',name:'Testförsäljning',debit_account:'1930',credit_account:'3010',default_vat_rate:25},
 {id:'eget_uttag',name:'Eget uttag',debit_account:'2013',credit_account:'1930',default_vat_rate:0}].map(account=>({...account,hidden_from_new_booking:false}))
const initial={date:'2026-10-01',description:'Syntetiskt test',amount:'1250',type:'cost',vatRate:25,inputVatDeduction:'profile_default',file:null}
function App(){
 const [form,setForm]=useState(initial)
 const [profile,setProfile]=useState({vat_status:'registered',domestic_sales_vat_treatment:'taxable',default_deduction_entitlement:'full'})
 const [mode,setMode]=useState('booking')
 const [locked,setLocked]=useState(false)
 const [booked,setBooked]=useState(false)
 window.configure=(p={})=>{setForm({...initial,...p.form});setProfile(p.missing?null:{vat_status:'registered',domestic_sales_vat_treatment:'taxable',default_deduction_entitlement:p.deduction??'full'});setLocked(!!p.locked);setBooked(!!p.booked);setMode('booking')}
 window.showInvoices=()=>setMode('invoices')
 window.currentForm=()=>form
 return mode==='booking'?<TransactionForm formData={form} setFormData={setForm} kontoplan={accounts} kontoplanReady={true}
 isYearLocked={locked} editingId={booked?'synthetic-booked':null} editingBooked={booked} uploading={false}
 periodisera={false} setPeriodisera={()=>{}} periodMonth="2027-01" setPeriodMonth={()=>{}}
 onSubmit={e=>{e.preventDefault();window.fixtureCalls.push(['book',{...form}])}} onVatV2Submit={async()=>{throw Error('unexpected VAT V2')}}
 onCancelEdit={()=>{}} userId="synthetic-owner" vatStatus="registered" domesticSalesVatTreatment="taxable"
 companyVatProfileResult={profileToCompanyVatProfile(profile)} lastSubmitted={null} onSaveFavorite={async()=>{}} onDismissFavorite={()=>{}}
 paymentAccountRoles={[]} paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null}
 onRefreshPaymentAccountRoles={async()=>{}} onOpenPaymentAccountSettings={()=>{}} onOpenCustomerInvoices={()=>{}} onOpenFixedAssets={()=>{}} />:
 <CustomerInvoicesPanel owner={fixtureOwner} selectedYear={2026} isYearLocked={false} vatStatus="registered" domesticSalesVatTreatment="taxable"
 verifyProfile={async()=>fixtureOwner} onUploadAttachment={async()=>{throw Error('unexpected upload')}} onBookkeepingChanged={async()=>{}}/>
}
const invoice=(id,number,extra={})=>({id:'00000000-0153-4000-8000-'+({same:'000000000011',cross:'000000000012',exempt:'000000000013',unknown:'000000000014',paid:'000000000015'}[id]),fixtureId:id,invoiceNumber:number,customerName:'Syntetisk kund',invoiceDate:'2026-10-01',serviceDate:'2026-10-01',dueDate:'2026-10-31',grossAmount:1250,netAmount:1000,vatAmount:250,vatRate:25,vatTreatment:'taxable',paymentStatus:'unpaid',paidAt:null,attachmentUrl:null,bookings:[],...extra})
window.testInvoices=[invoice('same','SAME'),invoice('cross','CROSS',{bookings:[{id:'yr',bookingKind:'year_end_receivable',fiscalYear:2026,bookingDate:'2026-12-31',verNr:10,transactionId:'receivable'}]}),invoice('exempt','EXEMPT',{grossAmount:1000,netAmount:1000,vatAmount:0,vatRate:null,vatTreatment:'exempt'}),invoice('unknown','UNKNOWN',{vatTreatment:'unknown',vatRate:null}),invoice('paid','PAID',{customerName:'Syntetisk kund med ett längre företagsnamn',grossAmount:9876543.21,netAmount:7901234.57,vatAmount:1975308.64,paymentStatus:'paid',paidAt:'2026-10-10',bookings:[{id:'paid-booking',bookingKind:'payment_same_year',bookingDate:'2026-10-10',fiscalYear:2026,verNr:21,transactionId:'paid-tx'}]})]
createRoot(document.getElementById('root')).render(<App/> )
`
const serviceMock = currentServiceExports(["buildCustomerInvoicePayload"])+invoiceReviewExports+`const fixtureInvoice=id=>window.testInvoices.find(i=>i.id===id);
export async function submitInvoiceBookingAttempt(a,assertOwner){assertOwner();const id=a.request.args.p_invoice_id,date=a.request.args.p_payment_date,action=a.request.action;if(action==='record_customer_invoice_payment_atomic')await recordCustomerInvoicePayment(id,date);else if(action==='settle_customer_invoice_receivable_atomic')await settleCustomerInvoiceReceivable(id,date);else if(action==='undo_customer_invoice_payment_atomic')await undoCustomerInvoicePayment(id);else throw Error('Unexpected synthetic submit');assertOwner();return{success:true,review_contract:'customer-invoice-review-v1',invoice_id:id,transaction_id:crypto.randomUUID(),ver_nr:20,attempt_user:a.userId,attempt_key:a.key,attempt_request:{action,...a.request.args}}}

export const getCustomerInvoices=async()=>structuredClone(window.testInvoices)
function pay(kind,id,date){
 window.fixtureCalls.push([kind,fixtureInvoice(id).fixtureId,date]);const i=window.testInvoices.find(i=>i.id===id)
 if(i.vatTreatment==='unknown')throw Error('Momsstatus är osäker.')
 i.paymentStatus='paid';i.paidAt=date;i.bookings.push({id:'payment',bookingKind:kind==='settle'?'receivable_settlement':'payment_same_year',bookingDate:date,fiscalYear:Number(date.slice(0,4)),verNr:20,transactionId:'payment-tx'})
 return {success:true}
}
export const recordCustomerInvoicePayment=async(id,date)=>pay('record',id,date)
window.fixtureRecordCustomerInvoicePayment=recordCustomerInvoicePayment
export const settleCustomerInvoiceReceivable=async(id,date)=>pay('settle',id,date)
export const undoCustomerInvoicePayment=async id=>{window.fixtureCalls.push(['undo',fixtureInvoice(id).fixtureId]);if(window.pauseUndo)await new Promise(resolve=>{window.releaseUndo=resolve});const i=window.testInvoices.find(i=>i.id===id);i.paymentStatus='unpaid';i.paidAt=null;i.bookings=i.bookings.filter(b=>b.id!=='payment');return {success:true}}
export const bookCustomerInvoiceYearEndReceivable=async()=>{throw Error('unexpected year-end write')}
export const createCustomerInvoice=async()=>{throw Error('unexpected create')}
export const updateCustomerInvoiceUnbooked=async()=>{throw Error('unexpected edit')}
`
const bundle=await build({stdin:{contents:fixture,resolveDir:process.cwd(),loader:'tsx'},tsconfig:path.resolve('tsconfig.json'),bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'offline-services',setup(b){
 b.onResolve({filter:/^fixture-current-accounting-service$/},()=>({path:path.resolve('src/lib/accountingService.ts')}))
 b.onResolve({filter:/accountingService$/},()=>({path:'service',namespace:'fixture'}))
 b.onResolve({filter:/supabaseClient$/},()=>({path:'supabase',namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path==='service'?serviceMock:`
 export const supabase={from:table=>{if(table!=='favorites')throw Error('Unexpected read');return {select:()=>({eq:()=>({order:async()=>({data:[{id:'f1',name:'Insättningsfavorit',type:'egen_insattning',amount:100,vat_rate:25},{id:'f2',name:'Äldre favorit',type:'egen_insättning',amount:100,vat_rate:12}]})})})}}}
 `+profileRpcFixture,loader:'tsx',resolveDir:process.cwd()}))
}}]})
const styles=(await readFile('src/app/globals.css','utf8')).replace('@import "tailwindcss";','@import "tailwindcss" source(none);\n@source "./src/components/TransactionForm.tsx";\n@source "./src/components/CustomerInvoicesPanel.tsx";\n@source "./src/components/SwedishDateInput.tsx";\n@source "./src/components/FavoriteChips.tsx";')
const css=await postcss([tailwindcss()]).process(styles,{from:path.resolve('ui-round.css')})
const output=process.env.KAN_UI_ROUND_OUTPUT||'test-results/ui-round';await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true})
try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:1000}})
  page.setDefaultTimeout(10000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{if(r.request().url()==='https://ui-round.test/')return r.fulfill({contentType:'text/html',body:'<html lang="sv"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div></html>'});requests.push(r.request().url());return r.abort()})
  await page.goto('https://ui-round.test/')
  await page.addStyleTag({content:css.css});await page.addScriptTag({content:bundle.outputFiles[0].text})
  const configure=async options=>{await page.evaluate(p=>window.configure(p),options);await expect(page.getByText('Kategori',{exact:true})).toBeVisible()}
  const category=page.locator('select').filter({has:page.locator('option[value="cost"]')})
  const vat=page.locator('select').filter({has:page.locator('option[value="25"]')})
  const submit=()=>page.getByRole('button',{name:'Granska bokföring',exact:true}).filter({visible:true}).click()
  // KAN-64: actual rendered profile matrix, without changing deduction product code.
  for(const deduction of ['full','none','unknown','missing'])for(const vatRate of [25,0]){
   await configure({deduction,missing:deduction==='missing',form:{vatRate}})
   if(deduction==='full'&&vatRate===25){
    await expect(page.getByText('Fullt momsavdrag används enligt Profil om du inte väljer bort det för just detta köp.')).toBeVisible()
    await expect(page.getByText(/Fakturans moms: 250,00 kr. Avdrag: 250,00 kr. Kostnad: 1/)).toBeVisible()
    const choice=page.locator('select').filter({has:page.locator('option[value="profile_default"]')})
    await choice.selectOption('none')
    await expect(page.getByText(/Fakturans moms: 250,00 kr. Avdrag: 0,00 kr. Kostnad: 1/)).toBeVisible()
    await submit();assert.equal((await page.evaluate(()=>window.fixtureCalls.at(-1)))[1].inputVatDeduction,'none')
   }else if(deduction==='full'){
    await expect(page.getByText('Avdragsgill ingående moms',{exact:true})).toHaveCount(0)
   }else{
    await expect(page.getByText(deduction==='none'?'Ingen avdragsgill moms enligt Profil. Hela fakturans belopp bokförs som kostnad.':'Avdragsrätten är inte fastställd i Profil. SoloLedger gör därför inget automatiskt momsavdrag.')).toBeVisible()
    await expect(page.getByText('Fullt momsavdrag enligt Profil',{exact:true})).toHaveCount(0)
    await expect(page.locator('option[value="full"]')).toHaveCount(0)
   }
  }
  console.log('PASS KAN-64 '+width+': full/none/unknown/missing x 25/0%, individual opt-out')
  // KAN-85: category defaults and favorites deliberately contain bad legacy VAT.
  for(const id of ['egen_insattning','egen_insättning']){
   await configure({});await category.selectOption(id)
   await expect(page.getByText('Belopp',{exact:true})).toBeVisible()
   await expect(page.getByText('Belopp inkl. moms',{exact:true})).toHaveCount(0)
   await expect(vat).toHaveCount(0)
   assert.equal(await page.evaluate(()=>window.currentForm().vatRate),0)
   await submit();assert.equal((await page.evaluate(()=>window.fixtureCalls.at(-1)))[1].vatRate,0)
   await category.selectOption('cost');await expect(vat).toHaveValue('25')
  }
  for(const favorite of ['Insättningsfavorit','Äldre favorit']){
   await configure({});await page.getByText(favorite,{exact:true}).click()
   assert.equal(await page.evaluate(()=>window.currentForm().vatRate),0)
   await expect(vat).toHaveCount(0)
   // Favorite intentionally clears description; enter a new description as in real use.
   await page.locator('label').filter({hasText:/^Beskrivning$/}).locator('..').getByRole('textbox').fill('Syntetisk insättning')
   await submit();assert.equal((await page.evaluate(()=>window.fixtureCalls.at(-1)))[1].vatRate,0)
  }
  await configure({form:{type:'egen_insattning',vatRate:25}})
  const before=await page.evaluate(()=>window.fixtureCalls.length)
  await expect(page.getByRole('button',{name:'Granska bokföring',exact:true})).toBeDisabled();await page.locator('form').dispatchEvent('submit');assert.equal(await page.evaluate(()=>window.fixtureCalls.length),before)
  await expect(page.getByRole('alert')).toContainText('0 % moms')
  for(const type of ['forsaljning','eget_uttag']){await configure({});await category.selectOption(type);await expect(vat).toHaveCount(1)}
  await configure({form:{type:'egen_insattning',vatRate:0}})
  await page.screenshot({path:output+'/'+width+'-deposit.png',fullPage:true})
  console.log('PASS KAN-85 '+width+': both IDs, favorites, category switching, hidden VAT, fail-closed stale value')
  await page.evaluate(()=>{window.fixtureCalls=[];window.showInvoices()})
  const panel=page.getByTestId('customer-invoices-panel')
  // KAN-152: guidance is deliberately collapsed, but concrete blockers stay visible.
  const guidance=panel.locator('.invoice-year-end')
  const warnings=panel.getByRole('list',{name:'Viktiga bokslutsvarningar'})
  await expect(warnings).toBeVisible()
  await expect(warnings).toContainText('Faktura UNKNOWN har oklar moms')
  await expect(guidance).not.toHaveAttribute('open','')
  await guidance.locator('summary').focus();await guidance.locator('summary').press('Enter')
  await expect(panel.getByText(/Kundfordran är pengar som kunden är skyldig/)).toBeVisible()
  await expect(panel.getByText(/En momsfri faktura bokförs utan moms även vid bokslut/)).toBeVisible()
  await guidance.locator('summary').press('Space')
  await expect(warnings).toBeVisible()
  // Native details preserves text, invalid dates and the selected local File.
  const registration=panel.locator('.invoice-registration')
  const registrationToggle=registration.locator('summary')
  await registrationToggle.focus();await registrationToggle.press('Enter')
  await registrationToggle.press('Tab')
  const registrationNumber=registration.getByLabel('Fakturanr',{exact:true})
  await expect(registrationNumber).toBeFocused()
  await registrationNumber.fill('SYNTHETIC-DRAFT')
  const registrationDate=registration.getByRole('textbox',{name:'Fakturadatum',exact:true})
  await registrationDate.fill('31/02/2026')
  await registration.locator('input[type="file"]').setInputFiles({name:'synthetic-draft.pdf',mimeType:'application/pdf',buffer:Buffer.from('Synthetic only')})
  await registrationToggle.press('Space');await registrationToggle.press('Enter')
  await expect(registrationNumber).toHaveValue('SYNTHETIC-DRAFT')
  await expect(registrationDate).toHaveValue('31/02/2026')
  assert.equal(await registration.locator('input[type="file"]').evaluate(el=>el.files[0].name),'synthetic-draft.pdf')
  await registrationToggle.press('Space')
  const card=number=>page.getByTestId('customer-invoice-card').filter({hasText:number})
  const draftCard=card('SAME')
  await draftCard.locator(':scope > button').click()
  await draftCard.getByRole('button',{name:'Redigera faktura',exact:true}).click()
  const edit=draftCard.locator('form:not([aria-label])')
  await edit.getByLabel('Kund',{exact:true}).fill('Syntetiskt osparat namn')
  await edit.getByRole('textbox',{name:'Fakturadatum',exact:true}).fill('31/02/2026')
  const paymentDraft=draftCard.getByRole('textbox',{name:'Betalningsdatum',exact:true})
  await paymentDraft.fill('10/10/2026');await paymentDraft.fill('31/02/2027')
  await draftCard.locator(':scope > button').click()
  await draftCard.locator(':scope > button').click()
  await expect(edit.getByLabel('Kund',{exact:true})).toHaveValue('Syntetiskt osparat namn')
  await expect(edit.getByRole('textbox',{name:'Fakturadatum',exact:true})).toHaveValue('31/02/2026')
  await expect(paymentDraft).toHaveValue('31/02/2027')
  await expect(draftCard.getByRole('button',{name:'Granska betalning',exact:true})).toBeDisabled()
  await paymentDraft.press('Enter')
  assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0,'collapsing never revives a last valid payment date')
  await edit.getByRole('button',{name:'Avbryt',exact:true}).click()
  await paymentDraft.fill('')
  await draftCard.locator(':scope > button').click()
  console.log('PASS KAN-152 '+width+': keyboard disclosures, visible warnings, registration/file/edit/invalid payment drafts preserved without calls')
  // KAN-67: one prominent total next to invoice identity, across payment states.
  for(const [number,amount,status] of [['SAME','1 250 kr','Obetald'],['CROSS','1 250 kr','Obetald'],['PAID','9 876 543,21 kr','Betald'],['EXEMPT','1 000 kr','Obetald']]){
   const c=card(number);await c.getByRole('button').first().click()
   const header=c.getByTestId('customer-invoice-details-header')
   await expect(header.getByText('Fakturabelopp',{exact:true})).toBeVisible()
   await expect(header.getByText(amount,{exact:true})).toBeVisible()
   await expect(header).toContainText(number+' · Syntetisk kund')
   await expect(header).toContainText(status+' · ')
   if(number==='CROSS')await expect(header).toContainText('Kundfordran vid bokslut 2026')
   const layout=await header.evaluate(el=>{
    const title=el.querySelector('p'),total=el.lastElementChild.lastElementChild
    const h=el.getBoundingClientRect(),t=title.getBoundingClientRect(),a=total.getBoundingClientRect()
    return {contained:a.left>=h.left&&a.right<=h.right&&a.bottom<=h.bottom,
     prominent:parseFloat(getComputedStyle(total).fontSize)>parseFloat(getComputedStyle(title).fontSize),
     sideBySide:a.left>t.right,stacked:a.top>t.bottom}
   })
   assert.ok(layout.contained&&layout.prominent)
   assert.ok(width===1440?layout.sideBySide:layout.stacked)
   assert.equal(await c.getByText(amount,{exact:true}).evaluateAll(es=>es.filter(el=>parseFloat(getComputedStyle(el).fontSize)>=18).length),1)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await c.screenshot({path:output+'/'+width+'-invoice-'+number.toLowerCase()+'.png'})
   await c.getByRole('button').first().click()
  }
  assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0)
  console.log('PASS KAN-67 amount header '+width+': unpaid/paid/receivable/exempt, large decimal amount, one prominent total, status preserved, zero calls')
  for(const number of ['SAME','CROSS']){
   const c=card(number);await c.getByRole('button').first().click()
   const payment=c.getByRole('form',{name:'Registrera betalning för faktura '+number})
   const date=payment.getByRole('textbox',{name:'Betalningsdatum',exact:true})
   const pay=payment.getByRole('button',{name:'Granska betalning',exact:true})
   await expect(date).toHaveValue('');await expect(payment).toContainText('1 250 kr')
   await expect(pay).toBeDisabled()
   await expect(pay).toHaveCSS('background-color','rgb(226, 232, 240)')
   await expect(payment.getByRole('status')).toHaveText(/^(Datum krävs\.|Fyll i betalningsdatum\.)$/)
   if(number==='CROSS')await expect(payment).toContainText('Ingen ny försäljning eller moms')
   for(const text of ['', '31/02/2027', 'abc']){await date.fill(text);await expect(pay).toBeDisabled();await date.press('Enter');assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0)}
   await date.fill(number==='SAME'?'10/10/2026':'15/01/2027')
   await date.fill('31/02/2027');await expect(pay).toBeDisabled();await date.press('Enter')
   assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0,'valid -> invalid must never use last valid ISO date')
   await date.fill('');await expect(pay).toBeDisabled();await date.press('Enter');assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0)
   await date.fill(number==='SAME'?'15/01/2027':'31/12/2026')
   await expect(pay).toBeDisabled()
   await expect(payment).toContainText(number==='SAME'?'kräver årsskiftesbokning':'måste ligga efter bokslutsbokningen')
   await date.press('Enter');assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0)
   await date.fill(number==='SAME'?'10/10/2026':'15/01/2027')
   await expect(pay).toBeEnabled()
   await page.mouse.move(0,0)
   await pay.focus();await expect(pay).toHaveCSS('color','rgb(255, 255, 255)')
   await expect(pay).toHaveCSS('background-color','rgb(4, 120, 87)')
   await pay.click();assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0,'review does not submit');await page.getByRole('button',{name:'Bekräfta och bokför',exact:true}).click();await expect(c).toContainText('Betald')
   assert.deepEqual(await page.evaluate(()=>window.fixtureCalls[0]),[number==='SAME'?'record':'settle',number.toLowerCase(),number==='SAME'?'2026-10-10':'2027-01-15'])
   const undo=c.getByRole('button',{name:'Granska återföring'})
   await undo.focus();await undo.press('Enter')
   const undoDialog=page.getByRole('dialog')
   await expect(undoDialog.getByRole('heading',{name:'Granska återföring',exact:true})).toBeFocused()
   await page.keyboard.press('Tab');await expect(undoDialog.getByRole('button',{name:'Tillbaka',exact:true})).toBeFocused()
   await page.keyboard.press('Tab')
   await expect(undoDialog.getByRole('button',{name:'Bekräfta och ångra betalning',exact:true})).toBeFocused()
   await page.keyboard.press('Tab')
   await expect(undoDialog.getByRole('button',{name:'Tillbaka',exact:true})).toBeFocused()
   await page.keyboard.press('Shift+Tab')
   await expect(undoDialog.getByRole('button',{name:'Bekräfta och ångra betalning',exact:true})).toBeFocused()
   const beforeEscape=await page.evaluate(()=>window.fixtureCalls.length)
   await page.keyboard.press('Escape')
   await expect(undoDialog).toHaveCount(0)
   await expect(undo).toBeFocused()
   assert.equal(await page.evaluate(()=>window.fixtureCalls.length),beforeEscape,'Escape cancels presentation only, never reverses payment')
   await undo.press('Enter')
   await page.evaluate(()=>{window.pauseUndo=true})
   await page.getByRole('dialog').getByRole('button',{name:'Bekräfta och ångra betalning',exact:true}).click()
   await expect(undoDialog.getByRole('button',{name:'Åtgärden pågår…',exact:true})).toBeDisabled()
   await expect(undoDialog.getByRole('button',{name:'Tillbaka',exact:true})).toBeDisabled()
   await page.keyboard.press('Escape');await expect(undoDialog).toBeVisible()
   await page.keyboard.press('Enter')
   assert.equal(await page.evaluate(()=>window.fixtureCalls.filter(call=>call[0]==='undo').length),1,'busy correction cannot send a second reversal')
   await page.evaluate(()=>{window.pauseUndo=false;window.releaseUndo()})
   await expect(date).toHaveValue('')
   assert.deepEqual(await page.evaluate(()=>window.fixtureCalls.at(-1)),['undo',number.toLowerCase()])
   await page.evaluate(()=>{window.fixtureCalls=[]})
  }
  await card('EXEMPT').getByRole('button').first().click()
  await expect(card('EXEMPT')).toContainText('Hela fakturabeloppet bokförs vid betalning: 1 000 kr.')
  const unknown=card('UNKNOWN');await unknown.locator(':scope > button').click()
  const unknownPayment=unknown.getByRole('form',{name:'Registrera betalning för faktura UNKNOWN'})
  const unknownDate=unknownPayment.getByRole('textbox',{name:'Betalningsdatum',exact:true})
  const unknownPay=unknownPayment.getByRole('button',{name:'Granska betalning',exact:true})
  await expect(unknownPay).toBeDisabled()
  await unknownDate.fill('10/10/2026');await expect(unknownPay).toBeDisabled()
  await expect(unknownPayment).toContainText('SoloLedger stoppar betalning och bokslut')
  await unknownDate.press('Enter');assert.equal(await page.evaluate(()=>window.fixtureCalls.length),0)
  // 4D: direct submit is stopped before service; preserve the independent synthetic boundary rejection too.
  await unknownPayment.dispatchEvent('submit');assert.deepEqual(await page.evaluate(()=>window.fixtureCalls),[])
  await expect(unknownPayment.getByRole('status')).toContainText('SoloLedger stoppar betalning och bokslut')
  const rejection=await page.evaluate(async()=>{try{await window.fixtureRecordCustomerInvoicePayment(window.testInvoices.find(i=>i.fixtureId==='unknown').id,'2026-10-10');return null}catch(error){return error.message}});assert.equal(rejection,'Momsstatus är osäker.')
  assert.deepEqual(await page.evaluate(()=>window.fixtureCalls),[['record','unknown','2026-10-10']])
  await page.evaluate(()=>{window.fixtureCalls=[]})
  await page.screenshot({path:output+'/'+width+'-invoices.png',fullPage:true})
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  console.log('PASS KAN-67/68 '+width+': empty/invalid/cleared/valid-to-invalid, exact date and RPC choice, amount, undo reset, help and mobile layout; zero remote calls')
  await page.close()
 }
}finally{await browser.close()}
