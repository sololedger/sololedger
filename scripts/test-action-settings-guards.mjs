import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildSettingsPreview} from './action-settings-harness.mjs'
const {html}=await buildSettingsPreview(),dir='coverage/kan153-4C/guards-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[],external=[]
const calls=p=>p.evaluate(()=>window.fx.calls.length)
const bypass=f=>f.evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
try{
for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.type()==='confirm'?d.accept():d.dismiss())
 await page.route('**/*',r=>{if(r.request().url()==='http://127.0.0.1:3169/')return r.fulfill({contentType:'text/html',body:html});external.push(r.request().url());return r.abort()})
 await page.goto('http://127.0.0.1:3169/')
 const tab=async name=>page.getByRole('button',{name,exact:true}).click(),finish=()=>tab('Slutför syntetiskt svar')
 await page.getByRole('button',{name:'Lägg till kategori',exact:true}).click();await page.locator('[data-category-suggestion]').first().click();const quick=page.locator('form[data-action-id="account"]');await expect(quick.locator('button[type="submit"]')).toBeEnabled();await page.screenshot({path:dir+'/'+width+'-account-preset.png',fullPage:true});checks.push(width+':preset-ready-uses-shared-save-state')
 await tab('Profil');const f=page.locator('form[data-action-id="profile"]'),save=f.locator('button[type="submit"]')
 await page.getByLabel('Momsregistrering',{exact:true}).selectOption('registered');await expect(save).toBeDisabled();await bypass(f);assert.equal(await calls(page),0)
 await page.getByLabel('Hur ofta redovisar företaget moms?',{exact:true}).selectOption('quarter');const date=page.getByLabel('SoloLedger hanterar momsperioder från',{exact:true})
 await date.fill('31/02/2026');await expect(save).toBeDisabled();await bypass(f);assert.equal(await calls(page),0)
 await date.fill('01/01/2026');await date.press('Tab');await expect(save).toBeEnabled()
 await page.getByLabel('Provläge').selectOption('missing');await expect(save).toBeDisabled();await bypass(f);assert.equal(await calls(page),0);await page.getByLabel('Provläge').selectOption('normal');await expect(save).toBeEnabled()
 await page.screenshot({path:dir+'/'+width+'-profile-ready.png',fullPage:true})
 const roleSelect=page.getByLabel('Välj konto för företagets betalningskonto')
 await roleSelect.selectOption('1930');const roleButton=page.getByRole('button',{name:'Spara valt konto',exact:true}).first();await expect(roleButton).toBeEnabled();await roleSelect.focus();for(let i=0;i<12&&!(await roleButton.evaluate(b=>document.activeElement===b));i++)await page.keyboard.press('Tab');await expect(roleButton).toBeFocused();await page.keyboard.press('Enter');await expect.poll(()=>calls(page)).toBe(1);await expect(roleButton).toBeDisabled();await expect(page.getByRole('button',{name:'Spara valt konto',exact:true}).last()).toBeDisabled();await finish()
 checks.push(width+':profile-vat-period-date-invalid-valid-owner-role-tab-enter-global-pending')
 await tab('Uttagskontroller');await page.getByLabel('Provläge').selectOption('uncertain');let form=page.locator('form[data-action-id="withdrawal"]'),b=form.locator('button[type="submit"]')
 await form.locator('input').fill('0');await b.click();await finish();await expect(b).toBeDisabled();await expect(form).toContainText('Det gick inte att avgöra');const n=await calls(page);await bypass(form);assert.equal(await calls(page),n);await page.screenshot({path:dir+'/'+width+'-withdrawal-uncertain.png',fullPage:true})
 checks.push(width+':withdrawal-uncertain-review-and-direct-submit-guard')
 await tab('NE');await page.locator('#ne-documentation > summary').click();await page.getByLabel('Provläge').selectOption('missing');await expect(page.getByRole('button',{name:'Spara NE-underlag',exact:true})).toBeDisabled();await expect(page.locator('#ne-capture-reason')).toContainText('inte läsas');await page.getByLabel('Provläge').selectOption('normal')
 await expect(page.getByRole('button',{name:'Spara NE-underlag',exact:true})).toBeDisabled();await page.getByLabel('Provläge').selectOption('locked');await expect(page.getByRole('button',{name:'Spara NE-underlag',exact:true})).toBeEnabled();await tab('Dokumentera egna uppgifter');form=page.locator('form[data-action-id="declaration-edit"]');b=form.locator('button[type="submit"]');await tab('Lägg till egen uppgift');await form.locator('select').nth(0).selectOption('R16');await tab('Lägg till egen uppgift');await form.locator('select').nth(2).selectOption('R16');await expect(b).toBeDisabled();await expect(form.locator('.sl-action-reason')).toContainText('Samma NE-ruta');await bypass(form);await expect(form).toBeVisible()
 await form.locator('select').nth(2).selectOption('R15');await expect(b).toBeEnabled();await page.screenshot({path:dir+'/'+width+'-ne-editor-ready.png',fullPage:true});await b.click();const version=page.locator('button[aria-describedby="ne-save-reason"]');await version.click();await expect(version).toBeDisabled();await expect(page.getByRole('button',{name:'Spara NE-underlag',exact:true})).toBeDisabled();await finish()
 checks.push(width+':ne-capture-error-duplicate-field-review-pending-save')
 await context.close();console.log('PASS 4C guards '+width+'px')
}
assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external},null,2))
}catch(error){await writeFile(dir+'/failure.json',JSON.stringify({error:error.stack,checks,errors,external},null,2));throw error}finally{await browser.close()}
