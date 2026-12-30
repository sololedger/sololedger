import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildRemainingPreview} from './action-remaining-harness.mjs'
const {scenes}=await buildRemainingPreview({only:['invoices','assets','category']})
const dir='coverage/kan153-4E/browser-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[],external=[]
const file={name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic only')}
const snapshot=form=>form.locator('input,select,textarea').evaluateAll(nodes=>nodes.map(n=>({type:n.type,value:n.value,checked:n.checked,files:n.files?.length})))
const count=page=>page.evaluate(()=>window.fx.calls.length)
const storage=page=>page.evaluate(()=>JSON.stringify({...localStorage}))
const bypass=button=>button.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})))
async function linkStyle(button,page){
 const style=await button.evaluate(b=>{const s=getComputedStyle(b),r=b.getBoundingClientRect();return{bg:s.backgroundColor,underline:s.textDecorationLine,left:r.left,right:r.right}})
 assert.equal(style.bg,'rgba(0, 0, 0, 0)');assert(style.underline.includes('underline'));assert(style.left>=0&&style.right<=await page.evaluate(()=>innerWidth))
}
async function keyboardClear(form,page){
 const clear=form.getByRole('button',{name:'Rensa formulär',exact:true})
 await expect(clear).toBeEnabled();await linkStyle(clear,page)
 // Tab reaches the real link; Enter must not submit the form.
 await clear.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');await expect(clear).toBeFocused();await page.keyboard.press('Enter')
 await expect(clear).toBeDisabled()
}
async function pendingGuard(form,page,field){
 const clear=form.getByRole('button',{name:'Rensa formulär',exact:true}),before=await snapshot(form),stored=await storage(page),calls=await count(page)
 await expect(clear).toBeDisabled();await bypass(clear);assert.deepEqual(await snapshot(form),before);assert.equal(await storage(page),stored);assert.equal(await count(page),calls)
 await expect(clear.locator('..')).toContainText(/Vänta|Kontrollera|bekräftas/);await linkStyle(clear,page)
 const bounds=await clear.locator('..').evaluate(el=>{const b=el.querySelector('button').getBoundingClientRect(),r=el.querySelector('.sl-action-reason')?.getBoundingClientRect();return r?{bottom:b.bottom,top:r.top}:null})
 assert(bounds&&bounds.top>=bounds.bottom-1,'reason below clear link');if(field)await expect(field).not.toHaveValue('')
}
async function loseResponse(page){await page.evaluate(()=>{const original=window.fx.perform;window.fx.perform=async(...args)=>{await original(...args);throw Error('Syntetiskt förlorat svar')}})}
async function confirmReview(page,title,label,before){const dialog=page.getByRole('dialog',{name:title,exact:true});await expect(dialog).toBeVisible();assert.equal(await page.evaluate(()=>window.fx.calls.length),before,'Review never writes before confirmation');await dialog.getByRole('button',{name:label,exact:true}).click()}
let current
try{for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();current=page;page.setDefaultTimeout(6000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{const name=r.request().url().split('/').at(-1);if(scenes[name])return r.fulfill({contentType:'text/html',body:scenes[name]});external.push(r.request().url());return r.abort()})
 const open=name=>page.goto('http://127.0.0.1:3171/'+name),finish=()=>page.evaluate(()=>window.fx.release())
 await open('invoices');await page.locator('details').filter({has:page.locator('form[data-action-id="invoice-create"]')}).locator('summary').click()
 const invoice=page.locator('form[data-action-id="invoice-create"]'),ic=invoice.getByRole('button',{name:'Rensa formulär',exact:true}),originalInvoice=await snapshot(invoice)
 await expect(ic).toBeDisabled();await invoice.locator('input[type="text"]').nth(2).fill('31/02');await expect(ic).toBeEnabled();await ic.click();assert.deepEqual(await snapshot(invoice),originalInvoice)
 await invoice.locator('input').nth(0).fill('SYN-NY');await invoice.locator('input').nth(1).fill('Syntetisk kund');await invoice.locator('input').nth(2).fill('01/12/2026');await invoice.locator('input').nth(4).fill('01/12/2026');await invoice.locator('input').nth(6).fill('31/12/2026');await invoice.locator('input[type="number"]').first().fill('125');await invoice.locator('input[type="file"]').setInputFiles(file)
 await invoice.locator('select').first().selectOption('taxable');await invoice.locator('select').nth(1).selectOption('12')
 await keyboardClear(invoice,page);assert.deepEqual(await snapshot(invoice),originalInvoice);assert.equal(await count(page),0);await expect(page.locator('[data-testid="customer-invoice-card"]')).toHaveCount(1)
 await invoice.locator('input').nth(0).fill('SYN-OKLART');await invoice.locator('input').nth(1).fill('Syntetisk kund');await invoice.locator('input').nth(2).fill('01/12/2026');await invoice.locator('input').nth(4).fill('01/12/2026');await invoice.locator('input').nth(6).fill('31/12/2026');await invoice.locator('input[type="number"]').first().fill('125');await invoice.locator('input[type="file"]').setInputFiles(file)
 await loseResponse(page);await invoice.locator('button[type="submit"]').click();await confirmReview(page,'Granska faktura','Bekräfta och registrera',0);await expect.poll(()=>count(page)).toBe(1);await pendingGuard(invoice,page,invoice.locator('input').nth(0));await finish();await expect(page.locator('#invoice-action-status')).toContainText(/oklart|bekräft|kontrollera/i);await pendingGuard(invoice,page,invoice.locator('input').nth(0));await page.screenshot({path:dir+'/'+width+'-invoice-block.png',fullPage:true});checks.push(width+':invoice-defaults-invalid-native-date-file-options-tab-enter-saved-row-pending-unknown-storage-guard')
 await open('assets');await page.locator('.asset-acquisition > summary').click();const asset=page.locator('.asset-acquisition form'),ac=asset.getByRole('button',{name:'Rensa formulär',exact:true}),originalAsset=await snapshot(asset)
 await expect(ac).toBeDisabled();await asset.getByLabel('Beskrivning',{exact:true}).fill('Paketutkast');await asset.getByLabel('Belopp inkl. moms',{exact:true}).fill('50000');await asset.getByLabel('Datum',{exact:true}).fill('2026-11-20');await asset.getByLabel(/Del av paket/).check();await asset.getByPlaceholder('Kamerapaket').fill('Syntetiskt paket');await asset.locator('label').filter({hasText:/^Planerat paketbelopp/}).locator('input').fill('60000');for(const box of await asset.locator('input[type="checkbox"]').all())await box.check()
 for(const name of ['Moms på fakturan','Momsavdrag','Betalning','Beräknad ekonomisk livslängd','Leverantörsland']){const select=asset.getByRole('combobox',{name,exact:true});if(await select.count()){const last=await select.locator('option').last().getAttribute('value');await select.selectOption(last)}}
 await page.screenshot({path:dir+'/'+width+'-asset-ready.png',fullPage:true});await keyboardClear(asset,page);assert.deepEqual(await snapshot(asset),originalAsset);assert.equal(await count(page),0)
 await asset.getByLabel(/Del av paket/).check();await expect(asset.getByPlaceholder('Kamerapaket')).toHaveValue('');await expect(asset.locator('label').filter({hasText:/^Planerat paketbelopp/}).locator('input')).toHaveValue('');for(const box of await asset.locator('input[type="checkbox"]').all())await expect(box).not.toBeChecked();await ac.click()
 await page.locator('.asset-alt-annual > details > summary').click();const annual=page.locator('.asset-alt-annual input[type="checkbox"]');await annual.check();await asset.getByLabel('Beskrivning',{exact:true}).fill('Utkast');await ac.click();await expect(annual).toBeChecked()
 await asset.getByLabel('Beskrivning',{exact:true}).fill('Syntetisk utrustning');await asset.getByLabel('Belopp inkl. moms',{exact:true}).fill('10000');await asset.getByLabel(/Fristående köp/).check();await loseResponse(page);await asset.locator('button[type="submit"]').click();await confirmReview(page,'Granska inventarieköp','Bekräfta och bokför',0);await expect.poll(()=>count(page)).toBe(1);await pendingGuard(asset,page,asset.getByLabel('Beskrivning',{exact:true}));await finish();await expect(ac.locator('..')).toContainText('Kontrollera');await pendingGuard(asset,page,asset.getByLabel('Beskrivning',{exact:true}));await page.screenshot({path:dir+'/'+width+'-asset-block.png',fullPage:true});checks.push(width+':asset-defaults-connected-group-options-annual-preserved-pending-unknown-storage-guard')
 await open('category');await page.getByRole('button',{name:'Lägg till kategori',exact:true}).click();await page.getByRole('button',{name:/Lägg till egen kategori manuellt/}).click();const category=page.getByRole('form',{name:'Vald kategori och inställningar'}),cc=category.getByRole('button',{name:'Rensa formulär',exact:true}),originalCategory=await snapshot(category)
 await expect(cc).toBeDisabled();await category.locator('#kontoplan-field-1').fill('syntetisk');await category.locator('#kontoplan-field-2').fill('Syntetisk ny');await category.locator('#kontoplan-field-3').fill('Osparad kommentar');await category.locator('#kontoplan-field-7').fill('5410');await category.locator('#kontoplan-field-8').fill('2018');await category.locator('#kontoplan-field-9').selectOption('25')
 await page.screenshot({path:dir+'/'+width+'-category-ready.png',fullPage:true});await keyboardClear(category,page);assert.deepEqual(await snapshot(category),originalCategory);assert.equal(await count(page),0);await expect(page.getByText('Befintlig kategori',{exact:true})).toBeVisible()
 await category.locator('#kontoplan-field-1').fill('syntetisk');await category.locator('#kontoplan-field-2').fill('Syntetisk ny');await category.locator('#kontoplan-field-7').fill('5410');await category.locator('button[type="submit"]').click();await expect.poll(()=>count(page)).toBe(1);await pendingGuard(category,page,category.locator('#kontoplan-field-1'));await finish();await expect(category).toHaveCount(0);await expect(page.getByText('Befintlig kategori',{exact:true})).toBeVisible();await expect(page.getByText('Syntetisk ny',{exact:true})).toBeVisible();checks.push(width+':manual-category-defaults-pending-guard-existing-and-new-saved-row-preserved')
 await context.close();console.log('PASS 4E '+width+'px')
}assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external},null,2));console.log(dir)
}catch(error){if(current&&!current.isClosed()){await current.screenshot({path:dir+'/failure.png',fullPage:true});await writeFile(dir+'/failure.html',await current.content())}await writeFile(dir+'/failure.json',JSON.stringify({error:error.stack,checks,errors,external},null,2));throw error}finally{await browser.close()}
