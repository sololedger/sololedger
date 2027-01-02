// Actual form, extracted Home handlers/hook/service and actual candidate SQL.
// Every SQL HTTP action rolls back. Auth, transport and surrounding shell synthetic.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from '@playwright/test'
import {buildPeriodizedReviewPreview} from './periodized-review-harness.mjs'
import {run,cohort,journal,snap} from './test-kan162-db.mjs'
import {auth,call} from './kan153-5d-db.mjs'
const a=cohort('locks'),before=snap(),origin='http://127.0.0.1:31162',nonce=randomUUID(),preview=await buildPeriodizedReviewPreview(nonce)
const config={owner:a.u,chart:[{id:a.type,name:'Enskild tjänst',debit_account:'5420',credit_account:'1930',default_vat_rate:25,hidden_from_new_booking:false}],profile:{id:a.u,subscription_type:'paid',subscription_end:'2099-12-31',vat_status:'registered',domestic_sales_vat_treatment:'taxable',default_deduction_entitlement:'full',vat_period_type:'year',vat_management_from:'2026-01-01',foreign_purchase_reporting:'not_required'}}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[]
try{for(const width of [1280,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[],requests=[];let state={transactions:[],bankBalance:0}
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());assert.equal(url.origin,origin)
  if(url.pathname==='/')return route.fulfill({body:preview.html,contentType:'text/html'})
  let data
  if(url.pathname==='/api/session')data=config
  else if(url.pathname==='/api/state')data=state
  else if(url.pathname==='/api/year')data={data:null,error:null}
  else if(url.pathname==='/api/rpc'){
   const {name,args,owner}=route.request().postDataJSON();assert.equal(owner,a.u);requests.push({name,args})
   if(name==='get_standard_booking_protocol')data={data:1,error:null}
   else {
    assert(['preview_periodized_booking','book_periodized_transaction_atomic'].includes(name),name)
    try{const [r,s]=run(auth(a.u)+call(name,args)+(name==='book_periodized_transaction_atomic'?journal:''));data={data:r,error:null};if(s){state={transactions:s.transactions,bankBalance:s.years[0].cumulative['1930']??0};assert.equal(s.transactions.length,2)}}catch(e){data={data:null,error:{message:e.message}}}
   }
  }else throw Error('Unexpected browser route: '+url.pathname)
  await route.fulfill({json:data})
 })
 await page.goto(origin)
 const form=page.locator('form[data-action-id="transaction"]'),amount=form.locator('input[id$="-amount"]'),desc=form.locator('input[id$="-description"]'),month=form.locator('input[type=month]'),button=page.getByRole('button',{name:'Granska bokföring',exact:true})
 await page.getByLabel('Kategori',{exact:true}).selectOption(a.type);await desc.fill('KAN162 enskild tjänst');await amount.fill('7500')
 await page.getByText('Förskott för en ej påbörjad leverans nästa år',{exact:true}).click()
 await expect(form).toContainText('5 000 kr');await expect(form).toContainText('leasing');await expect(month).toHaveValue('2027-01')
 // Date field's actual selector is found by its date input; change the payment year.
 const dateTextbox=form.getByRole('textbox',{name:'Datum',exact:true})
 await dateTextbox.fill('15/09/2025');await dateTextbox.blur();await expect(month).toHaveValue('2026-01')
 await dateTextbox.fill('15/09/2026');await dateTextbox.blur();await expect(month).toHaveValue('2027-01')
 await button.click();const modal=page.getByRole('dialog',{name:'Granska periodisering'})
 await expect(modal).toBeVisible();await expect(modal).toContainText('15/09/2026');await expect(modal).toContainText('01/01/2027');await expect(modal).not.toContainText('31/12/2026');await expect(modal).toContainText('6\u00a0000,00 kr')
 assert.equal(requests.filter(r=>r.name==='book_periodized_transaction_atomic').length,0)
 await modal.getByRole('button',{name:'Tillbaka',exact:true}).click();await expect(amount).toHaveValue('7500');await expect(desc).toHaveValue('KAN162 enskild tjänst')
 await button.click();await expect(modal).toBeVisible();await page.screenshot({path:'docs/reviews/KAN-162/review-'+width+'.png',fullPage:true});assert(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
 await modal.getByRole('button',{name:'Bekräfta och bokför',exact:true}).click();await expect(modal).not.toBeVisible();await expect(page.locator('#bookkeeping-economic-status')).toContainText('Bokföringen är klar')
 assert.equal(requests.filter(r=>r.name==='book_periodized_transaction_atomic').length,1);const p=requests.find(r=>r.name==='book_periodized_transaction_atomic').args.p_payload;assert.equal(p.prepayment_basis,'single_unstarted_delivery');assert.equal(p.date,'2026-09-15');assert.equal(p.expected_review.bookings[0].date,p.date)
 assert.deepEqual(errors,[]);results.push({width,correctPaymentAndFutureDates:true,nextYearFollowsPayment:true,returnPreservesDraft:true,oneConfirmation:true,realSqlRollback:true});await page.close()
}}finally{await browser.close()}
assert.deepEqual(snap(),before)
fs.writeFileSync('docs/reviews/KAN-162/browser.json',JSON.stringify({results,restored:true,scope:'actual form, Home handlers, service/parser; candidate SQL in ROLLBACK; Auth/transport and shell synthetic, no hosted Auth or persistent browser commit'},null,2)+'\n')
console.log(JSON.stringify({viewports:results.length,restored:true}))
