import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildProfileSiePresentation} from './profile-sie-presentation-harness.mjs'

const dir='coverage/kan153-5V3/profile-'+crypto.randomUUID();await mkdir(dir,{recursive:true})
const {html}=await buildProfileSiePresentation(),browser=await chromium.launch({channel:'chrome'}),results=[]
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],requests=[]
  page.setDefaultTimeout(10000)
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>{
    if(route.request().url()==='http://127.0.0.1:3157/')return route.fulfill({body:html,contentType:'text/html'})
    requests.push(route.request().url());return route.abort()
  })
  const load=async()=>{await page.goto('http://127.0.0.1:3157/');await expect(page.getByText('syntetisk-bokforing-2026.se',{exact:true})).toBeVisible()}
  const calls=()=>page.evaluate(()=>window.preview.state.calls)
  const profileWrites=async()=>(await calls()).filter(call=>call.kind==='profile')
  const scenario=value=>page.getByLabel('Exempel',{exact:true}).selectOption(value)
  const saveButton=()=>page.locator('form').filter({has:page.getByLabel('Företagsnamn',{exact:true})}).locator('button[type=submit]')
  if(process.argv.includes('--review-only')){
    await load();await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();const d=page.getByRole('dialog',{name:'Granska ångring av SIE-import'});await expect(d.getByRole('button',{name:'Avbryt'})).toBeFocused();await d.getByRole('button',{name:'Avbryt'}).click();assert.equal((await calls()).filter(c=>c.kind==='undo').length,0);
    await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();await d.getByRole('button',{name:'Bekräfta och ångra import'}).click();await expect(d).not.toBeVisible();await expect(page.getByRole('status').filter({hasText:'1 rättelseverifikationer skapades'})).toBeVisible();await expect(page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true})).toHaveCount(0);assert.equal((await calls()).find(c=>c.kind==='undo').name,'confirm_sie_undo_review');
    await scenario('locked');await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();await expect(page.getByText('Året är låst. Ångring är spärrad.',{exact:true})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);assert.deepEqual(errors,[]);await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks:['actual ProfileSettings review/cancel/confirm/status','locked preview never submits'],errors}));console.log('PASS actual ProfileSettings SIE review '+dir);
  } else {
  await load()
  const date=page.getByLabel('SoloLedger hanterar momsperioder från',{exact:true})
  await date.fill('');await date.blur();assert.equal(await date.evaluate(node=>node.checkValidity()),false)
  await page.getByLabel('Företagsnamn',{exact:true}).fill('Datumregression')
  await expect(saveButton()).toBeDisabled();assert.equal((await profileWrites()).length,0)
  // Retain the stronger handler check: bypass disabled UI and native validity.
  const forceProfileSubmit=()=>page.locator('form[data-action-id="profile"]').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
  await forceProfileSubmit();await expect(saveButton()).toBeDisabled();assert.equal((await profileWrites()).length,0);await expect(page.locator('#profile-reason')).toHaveText('Datum krävs.')
  await date.fill('31/02/2026');await date.blur();assert.equal(await date.evaluate(node=>node.checkValidity()),false)
  await expect(saveButton()).toBeDisabled();await forceProfileSubmit();assert.equal((await profileWrites()).length,0)
  let alert,notice
  await date.fill('15/03/2026');await date.blur();await saveButton().click();await expect.poll(async()=>(await profileWrites()).length).toBe(1);await expect(page.getByRole('status').filter({hasText:'Profilen är sparad.'})).toBeVisible();assert.equal((await profileWrites())[0].patch.vat_management_from,'2026-03-15')
  const picker=page.locator('input[type=date]').first()
  const calendar=async value=>picker.evaluate((node,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(node,value);node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}))},value)
  await calendar('');assert.equal(await date.evaluate(node=>node.checkValidity()),false);await expect(saveButton()).toBeDisabled();await forceProfileSubmit();assert.equal((await profileWrites()).length,1)
  await calendar('2026-04-20');await expect(date).toHaveValue('20/04/2026');await expect.poll(()=>saveButton().isEnabled()).toBe(true);await saveButton().click();await expect.poll(async()=>(await profileWrites()).length).toBe(2);assert.equal((await profileWrites())[1].patch.vat_management_from,'2026-04-20')
  await expect.poll(()=>page.evaluate(()=>window.preview.profile.vat_management_from)).toBe('2026-04-20');await expect(saveButton()).toBeDisabled();assert.equal(await page.evaluate(()=>window.preview.draft?.fields?.vatManagementFrom??null),null)
  results.push('Date regression: empty/invalid/picker-clear no write; forced submit rejected; manual/picker valid dates exact')
  console.log('PASS actual Profile date regression')

  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:1000});await load()
    const cards=page.locator('.payment-role-card')
    // Keep browser confirm for payment-account clearing; only SIE undo is modernized.
    const beforeClearCalls=(await calls()).length;await cards.first().getByRole('button',{name:'Rensa',exact:true}).click();const clearReview=page.getByRole('dialog',{name:/Rensa/});await expect(clearReview).toBeVisible();assert.equal((await calls()).length,beforeClearCalls,'Review alone must not clear the payment role');await clearReview.getByRole('button',{name:'Rensa betalningskontot',exact:true}).click();await expect(cards.first().getByRole('button',{name:'Rensa',exact:true})).toBeDisabled()
    if(width>=1024){const a=await cards.nth(0).boundingBox(),b=await cards.nth(1).boundingBox();assert(Math.abs(a.height-b.height)<1);for(const selector of ['.payment-role-choice select','.payment-role-actions button:first-child','.payment-role-actions button:last-child']){const a=await cards.nth(0).locator(selector).boundingBox(),b=await cards.nth(1).locator(selector).boundingBox();assert(Math.abs(a.y-b.y)<1)}}
    await page.getByLabel('Företagsnamn',{exact:true}).fill('Bevarat produktutkast');await page.getByRole('button',{name:'SIE-dialog',exact:true}).click();await page.getByRole('button',{name:'Profil',exact:true}).click();await expect(page.getByLabel('Företagsnamn',{exact:true})).toHaveValue('Bevarat produktutkast');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:`${dir}/${width}-profile.png`,fullPage:true})
    await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();const undo=page.getByRole('dialog',{name:'Granska ångring av SIE-import'});await expect(undo.getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();await expect(undo).toContainText('Originalhistoriken bevaras');await expect(undo).toContainText('Rättelsedatum');await expect(undo).toContainText('Programvaror');assert(await undo.evaluate(node=>node.scrollWidth<=node.clientWidth));await page.screenshot({path:`${dir}/${width}-undo.png`})
    await undo.evaluate(d=>Array.from(d.querySelectorAll('button:not(:disabled), summary')).find(e=>e.getClientRects().length).focus());await page.keyboard.press('Shift+Tab');await expect(undo.getByRole('button',{name:'Bekräfta och ångra import',exact:true})).toBeFocused();await page.keyboard.press('Tab');assert(await undo.evaluate(d=>Array.from(d.querySelectorAll('button:not(:disabled), summary')).find(e=>e.getClientRects().length)===document.activeElement));await undo.getByRole('button',{name:'Avbryt',exact:true}).focus();await page.keyboard.press('Enter');assert.equal((await calls()).filter(call=>call.kind==='undo').length,0)
    await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();await page.keyboard.press('Escape');assert.equal((await calls()).filter(call=>call.kind==='undo').length,0)
    results.push({width,status:'PASS',checks:['equal aligned payment cards with mixed status','draft retained','safe undo Enter/Escape/Tab','no horizontal overflow']});console.log('PASS actual Profile '+width)
  }
  const open=async(name='clean',count=1)=>{
    await page.getByRole('button',{name:'SIE-dialog',exact:true}).click();await page.getByRole('button',{name:'Öppna SIE-dialog',exact:true}).click()
    const dialog=page.getByRole('dialog',{name:'Importera bokföring'});await expect(dialog.getByRole('button',{name:'Stäng',exact:true})).toBeFocused()
    let text=await page.evaluate(name=>window.preview.sample(name),name);if(count===2)text+='\n'+text.slice(text.indexOf('#VER')).replace('#VER A 1','#VER A 2')
    const choose=dialog.getByRole('button',{name:'Välj SIE-fil',exact:true});await choose.focus();const chooserPromise=page.waitForEvent('filechooser');await choose.press('Enter');const chooser=await chooserPromise;await chooser.setFiles({name:'syntetisk.se',mimeType:'text/plain',buffer:Buffer.from(text)})
    await expect(dialog.getByRole('button',{name:/Importera \d+ verifikation(?:er)?$/})).toBeVisible();return dialog
  }
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:1000});await load();const dialog=await open();assert(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth));await page.screenshot({path:`${dir}/${width}-sie.png`})
    await page.evaluate(()=>window.preview.setDelay(60000));const submit=dialog.getByRole('button',{name:'Importera 1 verifikation',exact:true})
    await submit.evaluate(button=>{const key=Object.keys(button).find(key=>key.startsWith('__reactProps'));button[key].onClick();button[key].onClick()});await expect(dialog.getByRole('button',{name:'Stäng',exact:true})).toBeDisabled();await expect.poll(async()=>(await calls()).filter(call=>call.kind==='import').length).toBe(1)
    await page.keyboard.press('Escape');await expect(dialog).toBeVisible();await page.evaluate(()=>window.preview.complete());await expect(dialog.locator('[data-sie-import-receipt]').filter({hasText:'1 av 1 verifikationer importerade'})).toBeVisible();await dialog.getByRole('button',{name:'Stäng',exact:true}).last().click();await expect(page.getByRole('button',{name:'Öppna SIE-dialog',exact:true})).toBeFocused()
    results.push({width,status:'PASS',checks:['actual dialog keyboard file choice','pending doubleclick one import','close/Escape blocked','receipt/focus return','no overflow']})
  }
  await load();await scenario('save-error');await page.getByLabel('Företagsnamn',{exact:true}).fill('Osparat vid fel');await saveButton().click();await expect(page.getByRole('alert').filter({hasText:'Syntetiskt sparfel'})).toBeVisible();await expect(page.getByLabel('Företagsnamn',{exact:true})).toHaveValue('Osparat vid fel')
  await scenario('normal');await page.getByLabel('Nytt lösenord',{exact:true}).fill('Synthetic-only-123');await page.getByLabel('Bekräfta nytt lösenord',{exact:true}).fill('Synthetic-only-123');await page.getByLabel('Företagsnamn',{exact:true}).fill('Profil separat');await saveButton().click();await expect(page.getByRole('status').filter({hasText:'Profilen är sparad.'})).toBeVisible();assert(!('newPassword' in (await profileWrites())[0].patch));await expect(page.getByLabel('Nytt lösenord',{exact:true})).toHaveValue('Synthetic-only-123');await page.getByRole('button',{name:'Byt lösenord',exact:true}).click();await expect(page.getByLabel('Nytt lösenord',{exact:true})).toHaveValue('')
  await page.getByLabel('Uppskattad skatt och egenavgifter för 2026').fill('40');await page.getByRole('button',{name:'Spara årsprocent för 2026'}).click();await expect(page.getByText('Sparad: 40 %',{exact:true})).toBeVisible();assert.equal((await profileWrites()).length,1)
  await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();let undo=page.getByRole('dialog',{name:'Granska ångring av SIE-import'});await page.evaluate(()=>window.preview.setDelay(1000));await undo.getByRole('button',{name:'Bekräfta och ångra import',exact:true}).evaluate(button=>{const key=Object.keys(button).find(key=>key.startsWith('__reactProps'));button[key].onClick();button[key].onClick()});await expect(undo.getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled();await page.keyboard.press('Escape');await expect(undo).toBeVisible();assert.equal((await calls()).filter(call=>call.kind==='undo').length,1)
  await expect(undo).toHaveCount(0);const receipt=page.getByRole('status').filter({hasText:'1 rättelseverifikationer skapades'});await expect(receipt).toBeVisible();await expect(page.getByText('syntetisk-bokforing-2026.se',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true})).toHaveCount(0);assert.equal((await calls()).find(call=>call.kind==='undo').name,'confirm_sie_undo_review')
  await load();await scenario('locked');await page.getByRole('button',{name:'Granska ångring av syntetisk-bokforing-2026.se',exact:true}).click();await expect(page.getByText('Året är låst. Ångring är spärrad.',{exact:true})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0)
  await scenario('normal');let dialog=await open('blocked');await expect(dialog.getByRole('button',{name:/Importera \d+/})).toBeDisabled();await page.keyboard.press('Escape');dialog=await open('ne');await expect(dialog.getByRole('alert').filter({hasText:'NE-fördelningen'})).toBeVisible();await page.keyboard.press('Escape')
  await scenario('normal');dialog=await open('clean',2);await dialog.getByRole('button',{name:'Importera 2 verifikationer',exact:true}).click();await expect(dialog.locator('[data-sie-import-receipt]').filter({hasText:'2 av 2 verifikationer importerade'})).toBeVisible();await dialog.getByRole('button',{name:'Stäng',exact:true}).last().click()
  for(const kind of ['unknown','duplicate','locked','quota']){
    await scenario(kind);dialog=await open();await dialog.getByRole('button',{name:'Importera 1 verifikation',exact:true}).click()
    if(kind==='quota')await expect(page.getByRole('status').filter({hasText:'transaktionsgränsen'})).toBeVisible()
    else {if(kind==='duplicate'){await expect(dialog.getByText(/Filen är redan importerad/)).toBeVisible();await expect(dialog.locator('[data-economic-state=rejected]')).toBeVisible()}else{await expect(dialog.locator('[data-economic-state=unknown] p.whitespace-pre-line')).toHaveText('Vi kunde inte bekräfta om filen importerades. Kontrollera importhistoriken innan du försöker igen.');await expect(dialog.getByRole('status')).toContainText('samma oförändrade originalfil')}await expect(dialog.locator('[data-sie-import-receipt]')).toHaveCount(0);assert.equal((await calls()).filter(call=>call.kind==='import').length,1);await page.keyboard.press('Escape')}
  }
  // An old callback after context remount must neither write nor refresh.
  await scenario('normal');dialog=await open();await page.evaluate(()=>{window.preview.state.usageHold=true});await dialog.getByRole('button',{name:'Importera 1 verifikation',exact:true}).evaluate(button=>{const key=Object.keys(button).find(key=>key.startsWith('__reactProps'));window.oldImport=button[key].onClick;window.oldImport()});await expect(dialog.getByRole('button',{name:'Stäng',exact:true})).toBeDisabled();await page.evaluate(()=>window.preview.remount());await expect(page.getByRole('dialog').getByRole('button',{name:'Välj SIE-fil',exact:true})).toBeVisible();await page.evaluate(async()=>{window.preview.state.usageHold=false;window.preview.state.usageRelease();await window.oldImport()});assert.equal((await calls()).filter(call=>call.kind==='import'||call.kind==='refresh').length,0);await page.keyboard.press('Escape')
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>!k.startsWith('sololedger.sieUndo.v1.')).length+sessionStorage.length),0)
  await writeFile(dir+'/presentation-result.json',JSON.stringify({status:'PASS',directProductImports:true,results,browserErrors:errors,externalRequests:requests,scope:'Synthetic services only; no server or database parity asserted'},null,2));console.log('PASS actual Profile/SIE date, drafts, dialogs, guards, statuses, context remount')
  }
} finally { await browser.close() }
