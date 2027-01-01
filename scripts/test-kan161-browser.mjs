// Actual invoice panel/create availability in the existing isolated preview.
// Auth/table transport is synthetic; this test never reaches Supabase or SQL.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from '@playwright/test'
import {buildInvoiceReviewPreview} from './invoice-review-harness.mjs'
const origin='http://127.0.0.1:31161',owner=randomUUID(),nonce=randomUUID()
const preview=await buildInvoiceReviewPreview(nonce)
const browser=await chromium.launch({channel:'chrome',headless:true})
const dir='coverage/kan161';fs.mkdirSync(dir,{recursive:true})
try{
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());assert.equal(url.origin,origin)
   if(url.pathname==='/')return route.fulfill({body:preview.html,contentType:'text/html'})
   let data
   if(url.pathname==='/api/session')data={owner}
   else if(url.pathname==='/api/table')data={data:[],error:null}
   else if(url.pathname==='/api/state')data={transactions:[]}
   else {writes.push(url.pathname);data={data:null,error:{message:'Unexpected write in blocked-flow test'}}}
   return route.fulfill({json:data})
  })
  await page.goto(origin)
  await page.locator('summary').filter({hasText:'Registrera faktura'}).click()
  const form=page.locator('form[data-action-id="invoice-create"]'),button=form.getByRole('button',{name:'Granska faktura',exact:true})
  await form.getByLabel('Fakturanr',{exact:true}).fill('KAN161-SYN')
  await form.getByLabel('Kund',{exact:true}).fill('Syntetisk kund')
  await form.getByRole('textbox',{name:'Fakturadatum',exact:true}).fill('10/12/2026')
  await form.getByRole('textbox',{name:'Tjänstedatum',exact:true}).fill('15/01/2027')
  await form.getByRole('textbox',{name:'Förfallodatum',exact:true}).fill('20/01/2027')
  await form.getByLabel('Belopp inkl moms',{exact:true}).fill('7500')
  await form.getByLabel(/Momsfakta/).selectOption('taxable')
  await form.locator('input[type=file]').setInputFiles({name:'syntetisk-faktura.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic only')})
  await expect(button).toBeDisabled()
  await expect(form.getByRole('status')).toContainText('olika år stöds inte')
  await expect(form.getByRole('status')).toContainText('ändra inte datumen')
  assert.equal(await page.evaluate(()=>window.fx.uploads),0)
  assert.equal(await page.evaluate(()=>window.fx.calls.length),0)
  assert.equal(await page.evaluate(()=>localStorage.getItem('sololedger.invoiceAttempt.v1.'+window.fx.owner)),null)
  assert.deepEqual(writes,[])
  await form.screenshot({path:dir+'/advance-'+width+'.png'})
  assert(await form.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  // A genuinely different, supported draft recovers normal availability.
  await form.getByRole('textbox',{name:'Tjänstedatum',exact:true}).fill('10/12/2026')
  await expect(button).toBeEnabled()
  assert.deepEqual(errors,[])
  await page.close()
 }
 fs.writeFileSync(dir+'/browser.json',JSON.stringify({status:'PASS',viewports:[1280,390],scope:'actual create form/availability and visible notice',blockedBeforeUploadReviewAndAttempt:true,validDraftRecovery:true,authAndTransport:'synthetic; edit/year-end preview restrictions unchanged'},null,2)+'\n')
 console.log('PASS actual create form: cross-year advance blocked before upload/RPC/attempt, visible reason and draft recovery; desktop/mobile')
}finally{await browser.close()}
