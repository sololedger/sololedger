import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildSettingsPreview} from './action-settings-harness.mjs'
const {html}=await buildSettingsPreview(),dir='coverage/kan153-4C/browser-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[],external=[]
const count=p=>p.evaluate(()=>window.fx.calls.length)
const bypass=f=>f.evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
async function gray(button){await expect.poll(()=>button.evaluate(b=>getComputedStyle(b).backgroundColor)).toBe('rgb(226, 232, 240)');await expect.poll(()=>button.evaluate(b=>getComputedStyle(b).color)).toBe('rgb(71, 85, 105)')}
try{
for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss())
 await page.route('**/*',r=>{if(r.request().url()==='http://127.0.0.1:3169/')return r.fulfill({contentType:'text/html',body:html});external.push(r.request().url());return r.abort()})
 await page.goto('http://127.0.0.1:3169/')
 const tab=async name=>page.getByRole('button',{name,exact:true}).click(),finish=()=>tab('Slutför syntetiskt svar')
 await tab('Inloggning')
 let f=page.locator('form[data-action-id="auth"]'),b=f.locator('button[type="submit"]')
 await expect(b).toBeDisabled();await gray(b);await bypass(f);assert.equal(await count(page),0)
 await page.getByLabel('E-postadress',{exact:true}).fill('fel');await page.getByLabel('Lösenord',{exact:true}).fill('synthetic-password');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),0)
 await page.getByLabel('E-postadress',{exact:true}).fill('synthetic@example.invalid');await expect(b).toBeEnabled();await page.getByLabel('Lösenord',{exact:true}).press('Enter');await expect.poll(()=>count(page)).toBe(1);await expect(b).toBeDisabled();await gray(b);await bypass(f);assert.equal(await count(page),1);await finish();await expect(b).toBeEnabled()
 await tab('Glömt lösenord?');await expect(f.locator('input')).toHaveCount(1);await page.getByLabel('E-postadress',{exact:true}).fill('fel');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),1)
 await page.getByLabel('E-postadress',{exact:true}).fill('synthetic@example.invalid');await expect(b).toBeEnabled();await page.getByLabel('E-postadress',{exact:true}).press('Enter');await expect.poll(()=>count(page)).toBe(2);await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),2);await finish()
 await tab('Visa nytt lösenord från återställningslänk');f=page.locator('form[data-action-id="recovery"]');b=f.locator('button[type="submit"]')
 await expect(b).toBeDisabled();await page.getByLabel('Nytt lösenord (minst 6 tecken)',{exact:true}).fill('kort');await page.getByLabel('Bekräfta nytt lösenord',{exact:true}).fill('annat');await bypass(f);assert.equal(await count(page),2)
 await page.getByLabel('Nytt lösenord (minst 6 tecken)',{exact:true}).fill('syntetiskt');await page.getByLabel('Bekräfta nytt lösenord',{exact:true}).fill('syntetiskt');await expect(b).toBeEnabled();await b.focus();await page.keyboard.press('Enter');await expect.poll(()=>count(page)).toBe(3);await bypass(f);assert.equal(await count(page),3);await finish()
 checks.push(width+':login-reset-recovery-empty-invalid-valid-enter-pending-no-duplicates')
 await tab('Profil');f=page.locator('form[data-action-id="profile"]');b=f.locator('button[type="submit"]');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),3)
 const company=f.locator('input').first();await company.fill('Syntetisk ändring');await expect(b).toBeEnabled()
 const vat=f.locator('input').nth(2);await vat.fill('SEfel');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),3);await vat.fill('');await expect(b).toBeEnabled();await company.press('Enter');await expect.poll(()=>count(page)).toBe(4);await expect(b).toBeDisabled();await gray(b);await bypass(f);assert.equal(await count(page),4);await finish()
 f=page.locator('form[data-action-id="profile-password"]');b=f.locator('button[type="submit"]');await expect(b).toBeDisabled();await f.locator('input').first().fill('123');await f.locator('input').last().fill('456');await bypass(f);assert.equal(await count(page),4);await f.locator('input').first().fill('syntetiskt');await f.locator('input').last().fill('syntetiskt');await expect(b).toBeEnabled();await b.click();await expect.poll(()=>count(page)).toBe(5);await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),5);await finish()
 checks.push(width+':profile-unchanged-vat-invalid-save-password-mismatch-pending')
 await tab('Kontoplan');await page.getByRole('button',{name:/Lägg till kategori/,exact:false}).first().click()
 // Manual entry is available alongside the ordinary preset choices.
 const manual=page.getByRole('button',{name:/manuellt|egen kategori/i});if(await manual.count())await manual.first().click()
 f=page.locator('form[data-action-id="account"]');b=f.locator('button[type="submit"]');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),5)
 const inputs=f.locator('input')
 await inputs.nth(0).fill('synthetic');await inputs.nth(1).fill('Syntetisk kategori');await page.locator('#kontoplan-field-7').fill('12');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),5);await page.locator('#kontoplan-field-7').fill('5410');await expect(b).toBeEnabled();await b.focus();await page.keyboard.press('Enter');await expect.poll(()=>count(page)).toBe(6);await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),6);await finish()
 checks.push(width+':account-empty-invalid-four-digits-valid-enter-pending')
 await tab('Uttagskontroller')
 for(const kind of ['buffer','bank','coverage','other','tax','income']){
  await page.getByLabel('Kontroll',{exact:true}).selectOption(kind);f=page.locator('form[data-action-id="withdrawal"]');b=f.locator('button[type="submit"]');await expect(b).toBeDisabled();await gray(b);const before=await count(page);await bypass(f);assert.equal(await count(page),before)
  if(['buffer','bank','other'].includes(kind)){await f.locator('input').first().fill('fel');await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),before);await f.locator('input').first().fill(kind==='bank'?'-12,50':'0')}
  if(kind==='coverage')await f.locator('input[type="checkbox"]').check()
  if(kind==='tax'){await f.locator('select').first().selectOption('yes');await f.locator('select').nth(1).selectOption('surplus');await f.locator('input:not([type="checkbox"])').fill('0');await f.locator('input[type="checkbox"]').check()}
  if(kind==='income'){await f.locator('select').selectOption('estimate');await f.locator('input').nth(0).fill('0');await f.locator('input').nth(1).fill('0')}
  await expect(b).toBeEnabled();await b.focus();await page.keyboard.press('Enter');await expect.poll(()=>count(page)).toBe(before+1);await expect(b).toBeDisabled();await bypass(f);assert.equal(await count(page),before+1);await finish();await expect(b).toHaveAttribute('aria-busy','false')
 }
 await page.getByLabel('Kontroll',{exact:true}).selectOption('buffer');f=page.locator('form[data-action-id="withdrawal"]');b=f.locator('button[type="submit"]');await f.locator('input').fill('1');await tab('Simulera ändrat underlag');await expect(b).toBeDisabled();const n=await count(page);await bypass(f);assert.equal(await count(page),n);await expect(f.locator('.sl-action-reason')).toContainText('granskas');await page.getByLabel('Provläge').selectOption('missing');await expect(b).toBeDisabled()
 checks.push(width+':six-withdrawal-controls-existing-validators-zero-signed-invalid-pending-stale-missing')
 await tab('NE');b=page.getByRole('button',{name:/Lås räkenskapsår 2026/});await expect(b).toBeEnabled();await page.getByLabel('Provläge').selectOption('missing');await expect(b).toBeDisabled();await gray(b);await page.getByLabel('Provläge').selectOption('normal');await b.click();await expect(b).toBeDisabled();await expect(page.locator('#ne-lock-reason')).toContainText('pågår');await finish();await expect(b).toHaveCount(0);await expect(page.locator('[data-economic-state="succeeded"]')).toContainText('räkenskapsår 2026 är låst')
 await page.locator('#ne-documentation > summary').click();await page.getByRole('button',{name:'Dokumentera egna uppgifter',exact:true}).click();f=page.locator('form[data-action-id="declaration-edit"]');b=f.locator('button[type="submit"]');await expect(b).toBeEnabled();await page.getByRole('button',{name:'Lägg till egen uppgift',exact:true}).click();await expect(b).toBeDisabled();await bypass(f)
 await f.locator('select').first().selectOption('R16');await f.getByLabel('Bedömning',{exact:true}).selectOption('entered');await f.getByLabel('Eget belopp för R16',{exact:true}).fill('fel');await expect(b).toBeDisabled();await f.getByLabel('Eget belopp för R16',{exact:true}).fill('125');await expect(b).toBeEnabled();await b.focus();await page.keyboard.press('Enter');b=page.locator('button[aria-describedby="ne-save-reason"]');await expect(b).toBeEnabled();await b.click();await expect(b).toBeDisabled();await expect(page.locator('#ne-save-reason')).not.toBeEmpty();await finish()
 checks.push(width+':ne-year-lock-block-pending-editor-native-domain-parse-review-save')
 await page.screenshot({path:dir+'/'+width+'-ne.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
 await context.close();console.log('PASS 4C '+width+'px')
}
assert.deepEqual(errors,[]);assert.deepEqual(external,[])
await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external},null,2))
}catch(error){await writeFile(dir+'/failure.json',JSON.stringify({error:error.stack,checks,errors,external},null,2));throw error}finally{await browser.close()}

