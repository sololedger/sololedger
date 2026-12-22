import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildProfileSiePresentation} from './profile-sie-presentation-harness.mjs'

const dir='coverage/kan152-profile/6B';await mkdir(dir,{recursive:true})
const {html}=await buildProfileSiePresentation(),browser=await chromium.launch(),results=[]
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
  await load()
  const date=page.getByLabel('SoloLedger hanterar momsperioder från',{exact:true})
  await date.fill('');await date.blur();assert.equal(await date.evaluate(node=>node.checkValidity()),false)
  await page.getByLabel('Företagsnamn',{exact:true}).fill('Datumregression')
  await saveButton().click();assert.equal((await profileWrites()).length,0)
  // Bypass browser submit validation: the handler must still reject a hidden old date.
  let alert=page.waitForEvent('dialog');const emptySubmit=page.locator('form').first().evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));let notice=await alert;assert.match(notice.message(),/från vilket datum/);await notice.accept();await emptySubmit;assert.equal((await profileWrites()).length,0)
  await date.fill('31/02/2026');await date.blur();assert.equal(await date.evaluate(node=>node.checkValidity()),false)
  alert=page.waitForEvent('dialog');const invalidSubmit=page.locator('form').first().evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));notice=await alert;await notice.accept();await invalidSubmit;assert.equal((await profileWrites()).length,0)
  await date.fill('15/03/2026');await date.blur();await saveButton().click();await expect.poll(async()=>(await profileWrites()).length).toBe(1);await expect(page.getByRole('button',{name:'✓ Sparat!',exact:true})).toBeVisible();assert.equal((await profileWrites())[0].patch.vat_management_from,'2026-03-15')
  const picker=page.locator('input[type=date]').first()
  const calendar=async value=>picker.evaluate((node,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(node,value);node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}))},value)
  await calendar('');assert.equal(await date.evaluate(node=>node.checkValidity()),false);assert.equal((await profileWrites()).length,1)
  await calendar('2026-04-20');await expect(date).toHaveValue('20/04/2026');await expect.poll(()=>saveButton().isEnabled()).toBe(true);await saveButton().click();await expect.poll(async()=>(await profileWrites()).length).toBe(2);assert.equal((await profileWrites())[1].patch.vat_management_from,'2026-04-20')
  await expect(page.getByRole('button',{name:'✓ Sparat!',exact:true})).toBeVisible()
  results.push('Date regression: empty/invalid/picker-clear no write; forced submit rejected; manual/picker valid dates exact')
  console.log('PASS actual Profile date regression')

  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:1000});await load()
    const cards=page.locator('.payment-role-card')
    // Keep browser confirm for payment-account clearing; only SIE undo is modernized.
    page.once('dialog',dialog=>dialog.accept());await cards.first().getByRole('button',{name:'Rensa',exact:true}).click();await expect(cards.first().getByRole('button',{name:'Rensa',exact:true})).toBeDisabled()
    if(width>=1024){const a=await cards.nth(0).boundingBox(),b=await cards.nth(1).boundingBox();assert(Math.abs(a.height-b.height)<1);for(const selector of ['.payment-role-choice select','.payment-role-actions button:first-child','.payment-role-actions button:last-child']){const a=await cards.nth(0).locator(selector).boundingBox(),b=await cards.nth(1).locator(selector).boundingBox();assert(Math.abs(a.y-b.y)<1)}}
    await page.getByLabel('Företagsnamn',{exact:true}).fill('Bevarat produktutkast');await page.getByRole('button',{name:'SIE-dialog',exact:true}).click();await page.getByRole('button',{name:'Profil',exact:true}).click();await expect(page.getByLabel('Företagsnamn',{exact:true})).toHaveValue('Bevarat produktutkast');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:`${dir}/${width}-profile.png`,fullPage:true})
    await page.getByRole('button',{name:'Ångra import',exact:true}).click();const undo=page.getByRole('dialog',{name:'Ångra SIE-import?'});await expect(undo.getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();await expect(undo.locator('li')).toHaveCount(5);await expect(undo).toContainText('KORRVER');await expect(undo).toContainText('låst');await expect(undo).toContainText('samma verifierade öppna momsperiod');assert(await undo.evaluate(node=>node.scrollWidth<=node.clientWidth));await page.screenshot({path:`${dir}/${width}-undo.png`})
    await page.keyboard.press('Shift+Tab');await expect(undo.getByRole('button',{name:'Ångra import',exact:true})).toBeFocused();await page.keyboard.press('Tab');await expect(undo.getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();await page.keyboard.press('Enter');assert.equal((await calls()).filter(call=>call.kind==='undo').length,0)
    await page.getByRole('button',{name:'Ångra import',exact:true}).click();await page.keyboard.press('Escape');assert.equal((await calls()).filter(call=>call.kind==='undo').length,0)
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
    await page.keyboard.press('Escape');await expect(dialog).toBeVisible();await page.evaluate(()=>window.preview.complete());await expect(dialog.getByText('1 av 1 verifikation importerad',{exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Stäng',exact:true}).last().click();await expect(page.getByRole('button',{name:'Öppna SIE-dialog',exact:true})).toBeFocused()
    results.push({width,status:'PASS',checks:['actual dialog keyboard file choice','pending doubleclick one import','close/Escape blocked','receipt/focus return','no overflow']})
  }
  await load();await scenario('save-error');await page.getByLabel('Företagsnamn',{exact:true}).fill('Osparat vid fel');alert=page.waitForEvent('dialog');await saveButton().click();notice=await alert;assert.match(notice.message(),/Syntetiskt sparfel/);await notice.accept();await expect(page.getByLabel('Företagsnamn',{exact:true})).toHaveValue('Osparat vid fel')
  await scenario('normal');await page.getByLabel('Nytt lösenord',{exact:true}).fill('Synthetic-only-123');await page.getByLabel('Bekräfta nytt lösenord',{exact:true}).fill('Synthetic-only-123');await page.getByLabel('Företagsnamn',{exact:true}).fill('Profil separat');await saveButton().click();await expect(page.getByRole('button',{name:'✓ Sparat!',exact:true})).toBeVisible();assert(!('newPassword' in (await profileWrites())[0].patch));await expect(page.getByLabel('Nytt lösenord',{exact:true})).toHaveValue('Synthetic-only-123');await page.getByRole('button',{name:'Byt lösenord',exact:true}).click();await expect(page.getByLabel('Nytt lösenord',{exact:true})).toHaveValue('')
  await page.getByLabel('Uppskattad skatt och egenavgifter för 2026').fill('40');await page.getByRole('button',{name:'Spara årsprocent för 2026'}).click();await expect(page.getByText('Sparad: 40 %',{exact:true})).toBeVisible();assert.equal((await profileWrites()).length,1)
  await page.getByRole('button',{name:'Ångra import',exact:true}).click();let undo=page.getByRole('dialog',{name:'Ångra SIE-import?'});await page.evaluate(()=>window.preview.setDelay(1000));await undo.getByRole('button',{name:'Ångra import',exact:true}).evaluate(button=>{const key=Object.keys(button).find(key=>key.startsWith('__reactProps'));button[key].onClick();button[key].onClick()});await expect(undo.getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled();await page.keyboard.press('Escape');await expect(undo).toBeVisible();assert.equal((await calls()).filter(call=>call.kind==='undo').length,1)
  await expect(undo).toHaveCount(0);const receipt=page.getByRole('status').filter({hasText:'1 rättelseverifikation skapades automatiskt'});await expect(receipt).toBeVisible();await expect(receipt).toBeFocused();await expect(page.getByText('syntetisk-bokforing-2026.se',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Ångra import',exact:true})).toHaveCount(0);assert.deepEqual((await calls()).find(call=>call.kind==='undo'),{kind:'undo',name:'undo_sie_import_atomic',args:{p_import_batch_id:'sample-completed'}})
  await load();await scenario('locked');await page.getByRole('button',{name:'Ångra import',exact:true}).click();undo=page.getByRole('dialog',{name:'Ångra SIE-import?'});await undo.getByRole('button',{name:'Ångra import',exact:true}).click();await expect(page.getByText('Året är låst. Ångring är spärrad.',{exact:true})).toBeVisible();await expect(page.getByText('syntetisk-bokforing-2026.se',{exact:true})).toBeVisible()
  await scenario('normal');let dialog=await open('blocked');await expect(dialog.getByRole('button',{name:/Importera \d+/})).toBeDisabled();await page.keyboard.press('Escape');dialog=await open('ne');await expect(dialog.getByRole('alert').filter({hasText:'NE-fördelningen'})).toBeVisible();await page.keyboard.press('Escape')
  await scenario('normal');dialog=await open('clean',2);await dialog.getByRole('button',{name:'Importera 2 verifikationer',exact:true}).click();await expect(dialog.getByText('2 av 2 verifikationer importerade',{exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Stäng',exact:true}).last().click()
  for(const kind of ['unknown','duplicate','locked','quota']){
    await scenario(kind);dialog=await open();await dialog.getByRole('button',{name:'Importera 1 verifikation',exact:true}).click()
    if(kind==='quota')await expect(page.getByRole('status').filter({hasText:'transaktionsgränsen'})).toBeVisible()
    else {await expect(dialog.getByText(kind==='unknown'?/Importens resultat kunde inte hämtas/:kind==='duplicate'?/Filen är redan importerad/:/Räkenskapsåret är låst/)).toBeVisible();if(kind==='unknown'){await expect(dialog.getByRole('status')).toContainText('samma oförändrade originalfil');assert.equal((await calls()).filter(call=>call.kind==='import').length,1)}await page.keyboard.press('Escape')}
  }
  // An old callback after context remount must neither write nor refresh.
  await scenario('normal');dialog=await open();await page.evaluate(()=>{window.preview.state.usageHold=true});await dialog.getByRole('button',{name:'Importera 1 verifikation',exact:true}).evaluate(button=>{const key=Object.keys(button).find(key=>key.startsWith('__reactProps'));window.oldImport=button[key].onClick;window.oldImport()});await expect(dialog.getByRole('button',{name:'Stäng',exact:true})).toBeDisabled();await page.evaluate(()=>window.preview.remount());await expect(page.getByRole('dialog').getByRole('button',{name:'Välj SIE-fil',exact:true})).toBeVisible();await page.evaluate(async()=>{window.preview.state.usageHold=false;window.preview.state.usageRelease();await window.oldImport()});assert.equal((await calls()).filter(call=>call.kind==='import'||call.kind==='refresh').length,0);await page.keyboard.press('Escape')
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
  await writeFile(dir+'/presentation-result.json',JSON.stringify({status:'PASS',directProductImports:true,results,browserErrors:errors,externalRequests:requests,scope:'Synthetic services only; no server or database parity asserted'},null,2));console.log('PASS actual Profile/SIE date, drafts, dialogs, guards, statuses, context remount')
} finally { await browser.close() }
