import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { buildActionAvailabilityPreview } from './action-availability-harness.mjs'
const {html}=await buildActionAvailabilityPreview()
const dir='coverage/kan153-4B/browser-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const checks=[],errors=[],external=[]
const file={name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic only')}
const calls=page=>page.evaluate(()=>window.fx.calls.length)
const submit=page=>page.locator('section[aria-label="Bokföringsformulär"] button[type="submit"]:visible')
// Booking reason precedes the separate clear-draft reason.
const reason=page=>page.locator('section[aria-label="Bokföringsformulär"] .sl-action-reason').first()
async function bypass(form){await form.evaluate(f=>f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))}
function contrast(rgb1,rgb2){const lum=s=>s.match(/\d+/g).slice(0,3).map(Number).map(n=>n/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const a=lum(rgb1),b=lum(rgb2);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
async function confirmSupplier(page,action,before){const dialog=page.getByRole('dialog',{name:action==='book'?'Granska bokslutsskuld':action==='pay'?'Granska betalning':'Granska makulering',exact:true});await expect(dialog).toBeVisible();assert.equal(await calls(page),before,'Review does not write');await dialog.getByRole('button',{name:action==='book'?'Bekräfta och bokför bokslutsskuld':action==='pay'?'Bekräfta och bokför betalning':'Bekräfta och makulera skuld',exact:true}).click()}
async function gray(button){await expect.poll(()=>button.evaluate(b=>getComputedStyle(b).backgroundColor)).toBe('rgb(226, 232, 240)');await expect.poll(()=>button.evaluate(b=>getComputedStyle(b).color)).toBe('rgb(71, 85, 105)');const c=await button.evaluate(b=>{const s=getComputedStyle(b);return{bg:s.backgroundColor,fg:s.color,opacity:s.opacity}});assert.equal(c.opacity,'1');assert(contrast(c.fg,c.bg)>=4.5)}
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss())
  await page.route('**/*',r=>{if(r.request().url()==='http://127.0.0.1:3168/')return r.fulfill({contentType:'text/html',body:html});external.push(r.request().url());return r.abort()})
  await page.goto('http://127.0.0.1:3168/')
  const form=page.locator('form[data-action-id="transaction"]'),primary=submit(page)
  await expect(primary).toBeDisabled();await expect(reason(page)).not.toHaveText('Kontrollerar uppgifterna…');await gray(primary)
  await expect(form.locator('[role="alert"]')).toHaveCount(0)
  await bypass(form);assert.equal(await calls(page),0)
  await page.getByLabel('Kategori',{exact:true}).selectOption('expense')
  await expect(reason(page)).toContainText('beskrivning')
  const description=page.locator('input[id$="-description"]'),amount=page.locator('input[id$="-amount"]')
  await description.fill('Syntetisk licens');await description.press('Enter');assert.equal(await calls(page),0)
  await amount.fill('0.001');await expect(primary).toBeDisabled();await bypass(form);assert.equal(await calls(page),0)
  await amount.fill('125');await expect(primary).toBeEnabled()
  const enabled=await primary.evaluate(b=>getComputedStyle(b).backgroundColor);assert.notEqual(enabled,'rgb(226, 232, 240)')
  await page.getByLabel('Datum',{exact:true}).fill('31/02/2026');await expect(primary).toBeDisabled();await expect(reason(page)).toContainText('datum');await bypass(form);assert.equal(await calls(page),0)
  await page.getByLabel('Datum',{exact:true}).fill('23/12/2026');await expect(primary).toBeEnabled()
  await amount.focus();for(let i=0;i<35&&!(await primary.evaluate(b=>document.activeElement===b));i++)await page.keyboard.press('Tab')
  await expect(primary).toBeFocused();await page.keyboard.press('Enter');await expect.poll(()=>calls(page)).toBe(1);await expect(primary).toBeDisabled();await expect(reason(page)).toContainText('pågår');await gray(primary)
  await bypass(form);assert.equal(await calls(page),1)
  await page.getByRole('button',{name:'Slutför syntetiskt svar'}).click();await expect(primary).toBeEnabled()
  for(const name of ['Låst år','Oklart försök','Profil ej klar','Pågår']){await page.getByRole('button',{name,exact:true}).click();await expect(primary).toBeDisabled();await expect(reason(page)).not.toBeEmpty();await bypass(form);assert.equal(await calls(page),1);await gray(primary)}
  await page.getByRole('button',{name:'Grundläge',exact:true}).click();await expect(primary).toBeEnabled()
  checks.push(width+':ordinary-native/domain-validity-enter-bypass-pending-lock-unknown-profile-colours-contrast')
  await page.getByRole('button',{name:'Utlandsköp',exact:true}).click();await expect(submit(page)).toBeDisabled()
  // Select existing controls by their established option contracts; labels in
  // this older form are not all programmatically bound to the select element.
  await form.locator('select').filter({has:page.locator('option[value="IE"]')}).selectOption('IE')
  await form.locator('select').filter({has:page.locator('option[value="software_subscription_service"]')}).selectOption('software_subscription_service')
  await form.locator('select').filter({has:page.locator('option[value="no"]')}).selectOption('no')
  const foreignBase=form.locator('input[type="number"]:visible')
  await foreignBase.fill('100');await expect(submit(page)).toBeEnabled()
  await foreignBase.fill('-1');await expect(submit(page)).toBeDisabled();await bypass(form);assert.equal(await calls(page),1)
  await foreignBase.fill('100');await expect(submit(page)).toBeEnabled();await page.screenshot({path:dir+'/'+width+'-foreign-ready.png',fullPage:true});await submit(page).click();await expect.poll(()=>calls(page)).toBe(2)
  await expect(submit(page)).toBeDisabled();await bypass(form);assert.equal(await calls(page),2)
  await page.screenshot({path:dir+'/'+width+'-foreign-pending.png',fullPage:true})
  await page.getByRole('button',{name:'Slutför syntetiskt svar'}).click()
  checks.push(width+':foreign-existing-preflight-valid-invalid-pending-no-duplicate')
  await page.getByRole('button',{name:'Historik och rättelser',exact:true}).click()
  const correct=page.getByRole('button',{name:'Korrigera',exact:true}).filter({visible:true}).first()
  await expect(correct).toBeEnabled()
  for(const name of ['Oklart försök','Låst år','Pågår','Profil ej klar']){await page.getByRole('button',{name,exact:true}).click();await expect(correct).toBeDisabled();await gray(correct);await expect(page.locator('section[aria-label="Historik"] .sl-action-reason:visible').first()).not.toBeEmpty()}
  await page.screenshot({path:dir+'/'+width+'-history-blocked.png',fullPage:true})
  await page.getByRole('button',{name:'Grundläge',exact:true}).click();await expect(correct).toBeEnabled();await correct.focus();await page.keyboard.press('Enter');await expect.poll(()=>calls(page)).toBe(3);await expect(correct).toBeDisabled();await page.getByRole('button',{name:'Slutför syntetiskt svar'}).click()
  // Grouped history uses the same product actions, including its disabled state.
  await page.getByRole('switch').click()
  await page.getByRole('button',{name:/Visa verifikationer/}).filter({visible:true}).click()
  await page.getByRole('button',{name:'Oklart försök',exact:true}).click()
  await expect(correct).toBeDisabled();await gray(correct)
  await page.getByRole('button',{name:'Grundläge',exact:true}).click()
  checks.push(width+':actual-history-buttons-keyboard-lock-unknown-profile-pending')
  await page.getByRole('button',{name:'Bokslutsskulder',exact:true}).click()
  const bookForm=page.locator('form[data-action-id="book"]'),book=bookForm.locator('button[type="submit"]')
  await expect(book).toBeDisabled();await gray(book);await bypass(bookForm);assert.equal(await calls(page),3)
  await page.getByLabel('Leverantörens namn',{exact:true}).fill('Syntetisk leverantör')
  await page.getByLabel(/organisations- eller personnummer/).fill('5560000000')
  await page.getByLabel('Fakturanummer',{exact:true}).fill('SYN-2')
  await page.getByLabel('Fakturadatum',{exact:true}).fill('20/12/2026')
  await page.getByLabel('Datum du fick fakturan',{exact:true}).fill('21/12/2026')
  await bookForm.locator('select[name="expense_account"]').selectOption('6110')
  await page.getByLabel('Hela fakturabeloppet inklusive moms (SEK)',{exact:true}).fill('1250')
  await bookForm.locator('select[name="vat_rate"]').selectOption('25')
  await page.getByLabel('Momsbelopp som faktiskt står på fakturan (kr)',{exact:true}).fill('250')
  await bookForm.locator('select[name="deduction"]').selectOption('full')
  await bookForm.locator('input[type=file]').setInputFiles(file)
  await expect(book).toBeDisabled();await bookForm.getByRole('checkbox').check();await expect(book).toBeEnabled()
  await page.getByLabel('Fakturadatum',{exact:true}).fill('31/02/2026');await expect(book).toBeDisabled();await bypass(bookForm);assert.equal(await calls(page),3)
  await page.getByLabel('Fakturadatum',{exact:true}).fill('20/12/2026');await expect(book).toBeEnabled()
  await page.screenshot({path:dir+'/'+width+'-supplier-ready.png',fullPage:true})
  await book.focus();await page.keyboard.press('Enter');await confirmSupplier(page,'book',3);await expect.poll(()=>calls(page)).toBe(4)
  await expect(book).toBeDisabled();await gray(book);await bypass(bookForm);assert.equal(await calls(page),4)
  await page.evaluate(()=>window.fx.release());await expect(book).toHaveAttribute('aria-busy','false')
  const payForm=page.locator('form[data-action-id$="-pay"]'),pay=payForm.getByRole('button',{name:'Granska betalning'})
  await expect(pay).toBeDisabled();await bypass(payForm);assert.equal(await calls(page),4)
  await payForm.getByLabel('Betalningsdatum',{exact:true}).fill('02/01/2027');await expect(pay).toBeEnabled()
  const reverseForm=page.locator('form[data-action-id$="-reverse"]');await reverseForm.locator('xpath=..').locator('summary').click()
  const reverse=reverseForm.getByRole('button',{name:'Granska makulering'})
  await reverseForm.getByLabel('Orsak',{exact:true}).fill('kort');await expect(reverse).toBeDisabled();await expect(reverseForm.locator('.sl-action-reason')).toContainText('minst 5 tecken');await bypass(reverseForm);assert.equal(await calls(page),4)
  await reverseForm.getByLabel('Orsak',{exact:true}).fill('Syntetiskt kontrollerad rättelse');await expect(reverse).toBeEnabled()
  await pay.focus();await page.keyboard.press('Enter');await confirmSupplier(page,'pay',4);await expect.poll(()=>calls(page)).toBe(5);await expect(pay).toBeDisabled();await bypass(payForm);assert.equal(await calls(page),5)
  await page.evaluate(()=>window.fx.release());await expect(pay).toBeEnabled()
  // Loading after a confirmed write may rebuild native form controls. Fill the
  // reason again before checking this independent reversal action.
  if(!(await reverseForm.isVisible()))await reverseForm.locator('xpath=..').locator('summary').click()
  await reverseForm.getByLabel('Orsak',{exact:true}).fill('Syntetiskt kontrollerad rättelse');await expect(reverse).toBeEnabled();await reverse.click();await confirmSupplier(page,'cancel',5);await expect.poll(()=>calls(page)).toBe(6)
  await expect(reverse).toBeDisabled();await bypass(reverseForm);assert.equal(await calls(page),6);await page.evaluate(()=>window.fx.release())
  for(const name of ['Låst år','Oklart försök','Profil ej klar','Pågår']){await page.getByRole('button',{name,exact:true}).click();await expect(book).toBeDisabled();await gray(book)}
  checks.push(width+':supplier-required-dates-file-confirmation-enter-bypass-pay-reversal-pending-lock-unknown')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'No page overflow at '+width)
  await context.close()
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 await writeFile(dir+'/result.json',JSON.stringify({checks,count:checks.length,errors,external,syntheticOnly:true},null,2))
 console.log('PASS '+checks.length+' real product UI chains across desktop/mobile/keyboard; '+dir)
}finally{await browser.close()}
