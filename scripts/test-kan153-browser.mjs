import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildAdminPresentation} from './admin-presentation-harness.mjs'
import {protocolApp,protocolMocks} from '../tests/fixtures/adminDeleteProtocol.mjs'
import {ADMIN_DELETE_DRY_RUN_COUNT_KEYS as keys,ADMIN_DELETE_DRY_RUN_COUNT_LABELS as labels} from '../src/lib/adminDeleteDryRun.ts'
const dir='coverage/kan153-2D/browser-'+new Date().toISOString().replaceAll(/[:.]/g,'-');await mkdir(dir,{recursive:true})
const {html}=await buildAdminPresentation({app:protocolApp,mocks:protocolMocks})
const browser=await chromium.launch(),checks=[],external=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(7000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{if(route.request().url()==='http://127.0.0.1:3164/')return route.fulfill({body:html,contentType:'text/html'});external.push(route.request().url());return route.abort()})
 const row=email=>page.locator('tbody tr').filter({hasText:email}),d=()=>page.getByRole('dialog',{name:'Radera användare?'}),confirm=()=>d().getByRole('button',{name:'Radera användare permanent',exact:true})
 const calls=()=>page.evaluate(()=>window.adminProtocol.state.calls),count=async()=> (await calls()).filter(c=>c.action==='confirm').length
 const load=async()=>{await page.goto('http://127.0.0.1:3164/');await page.evaluate(()=>window.adminProtocol.reset());await expect(row('atelje@example.invalid')).toBeVisible()}
 const open=async(email='atelje@example.invalid')=>{await row(email).getByRole('button').click();await expect(d()).toBeVisible()}
 const mark=name=>{checks.push(name);console.log('PASS '+name)}
 for(const width of [320,768,1024,1440]){
  await page.setViewportSize({width,height:1000});await load();await expect(row('admin@example.invalid').getByRole('button')).toBeDisabled()
  await open();await expect(d().getByRole('button',{name:'Avbryt',exact:true})).toBeFocused()
  await expect(d().locator('.admin-counts dt')).toHaveText(keys.map(k=>labels[k]))
  await page.keyboard.press('Shift+Tab');await expect(confirm()).toBeFocused();await page.keyboard.press('Tab');await page.keyboard.press('Enter');await expect(d()).toHaveCount(0);assert.equal(await count(),0)
  await expect(row('atelje@example.invalid').getByRole('button')).toBeFocused();await open();await page.keyboard.press('Escape');await expect(d()).toHaveCount(0)
  await open();assert(await d().evaluate(n=>n.scrollWidth<=n.clientWidth));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:dir+'/'+width+'-review.png',fullPage:true})
  await page.evaluate(()=>window.adminProtocol.state.scenario='hold')
  await confirm().evaluate(button=>{
   const props=n=>n[Object.keys(n).find(k=>k.startsWith('__reactProps'))]
   const handler=props(button).onClick,cancel=props(button.parentElement.querySelector('[data-safe-cancel]')).onClick
   handler();handler();cancel()
  })
  await expect.poll(count).toBe(1);await expect(d().getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled()
  await page.keyboard.press('Escape');await page.keyboard.press('Tab');await expect(d()).toBeFocused()
  await page.screenshot({path:dir+'/'+width+'-pending.png'})
  await page.evaluate(()=>window.adminProtocol.release());await expect(d()).toHaveCount(0)
  await expect(page.getByRole('status').filter({hasText:'atelje@example.invalid raderad'})).toBeFocused()
 }
 mark('2A layout, exact 33 labels, admin target, safe Cancel/Enter/Escape/Tab, focus return and synchronous duplicate guard at four widths')
 for(const scenario of ['changed','expired','missing']){
  await load();await page.evaluate(v=>window.adminProtocol.state.scenario=v,scenario);await open()
  if(scenario==='missing'){await expect(confirm()).toBeDisabled();await expect(d().getByText('Okänt',{exact:true})).toBeVisible();assert.equal(await count(),0)}
  else{await confirm().click();await expect(confirm()).toBeDisabled();await expect(d().getByText(scenario==='changed'?/Underlaget har ändrats/:/Granskningen har gått ut/)).toBeVisible()}
  await expect(d().getByRole('button',{name:'Uppdatera förhandsvisning'})).toBeEnabled()
 }
 mark('changed/expired review and missing counts block confirmation and expose refresh')
 await load();await page.evaluate(()=>window.adminProtocol.state.scenario='partial');await open();await confirm().click()
 await expect(confirm()).toBeDisabled();await d().getByRole('button',{name:'Avbryt',exact:true}).click()
 await page.reload();const statuses=page.getByRole('region',{name:'Beständig raderingsstatus'})
 await expect(row('atelje@example.invalid')).toHaveCount(0)
 await expect(statuses).toContainText('atelje@example.invalid');await expect(statuses).toContainText('Kräver separat kontroll')
 assert.equal((await calls()).filter(c=>c.action==='confirm').length,0)
 await statuses.getByRole('button',{name:'Läs status för operationen'}).click();await expect(statuses).toContainText('Kräver separat kontroll')
 await page.screenshot({path:dir+'/status-after-reload.png',fullPage:true})
 mark('persistent blocked status survives reload and missing target profile without a second confirm')
 await load();await page.evaluate(()=>window.adminProtocol.state.scenario='lost');await open();await confirm().click();await expect(confirm()).toBeDisabled()
 await d().getByRole('button',{name:'Avbryt',exact:true}).click();await page.reload();await expect(statuses).toContainText('Raderingen är bekräftad som slutförd')
 mark('lost success reply is resolved through durable status after reload')
 await load();await page.evaluate(()=>window.adminProtocol.state.scenario='race')
 // The approved global preview guard serializes requests within one mount.
 await row('atelje@example.invalid').getByRole('button').click()
 await expect.poll(()=>page.evaluate(()=>window.adminProtocol.state.pending.length)).toBe(1)
 await expect(row('konsult@example.invalid').getByRole('button')).toBeDisabled()
 await row('konsult@example.invalid').getByRole('button').evaluate(b=>b[Object.keys(b).find(k=>k.startsWith('__reactProps'))].onClick())
 assert.equal(await page.evaluate(()=>window.adminProtocol.state.pending.length),1,'Forced busy callback cannot dispatch a second preview')
 // A new mount may select B; a late A response from the disposed mount must not replace B.
 await page.evaluate(()=>window.adminProtocol.remount())
 await expect(row('konsult@example.invalid').getByRole('button')).toBeEnabled()
 await row('konsult@example.invalid').getByRole('button').click()
 await expect.poll(()=>page.evaluate(()=>window.adminProtocol.state.pending.length)).toBe(2)
 await page.evaluate(()=>window.adminProtocol.state.pending[1].resolve());await expect(d().locator('.admin-target')).toContainText('konsult@example.invalid')
 await page.evaluate(()=>window.adminProtocol.state.pending[0].resolve());await expect(d().locator('.admin-target')).toContainText('konsult@example.invalid')
 assert.equal(await count(),0,'Preview race never sends destructive confirmation')
 mark('late preview cannot replace latest selected target')
 await load();await open();await confirm().evaluate(button=>{window.staleConfirm=button[Object.keys(button).find(k=>k.startsWith('__reactProps'))].onClick})
 await d().getByRole('button',{name:'Avbryt',exact:true}).click();await page.evaluate(()=>window.staleConfirm());assert.equal(await count(),0)
 await page.clock.install();await open();await page.clock.fastForward(120001);await expect(confirm()).toBeDisabled();assert.equal(await count(),0);await page.clock.resume()
 mark('stale callbacks and local expiry retain 2A deny behavior')
 await load();await open();await page.evaluate(()=>window.adminProtocol.state.holdSession=true)
 await confirm().click();await expect(d().getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled()
 await page.evaluate(()=>{window.adminProtocol.state.holdSession=false;window.adminProtocol.remount()})
 await expect(d()).toHaveCount(0)
 await page.evaluate(()=>window.adminProtocol.state.sessionRelease());assert.equal(await count(),0)
 mark('unmounted confirmation waiting for session cannot dispatch a destructive request')
 await load();await page.evaluate(()=>{window.adminProtocol.state.scenario='forbidden';window.adminProtocol.remount()})
 await expect(page.getByText('Raderingsstatus kunde inte läsas.',{exact:false})).toBeVisible();await expect(row('atelje@example.invalid').getByRole('button')).toBeDisabled()
 mark('status read errors fail closed')
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external,actualProductImports:true,transport:'synthetic only'},null,2));console.log('Evidence '+dir)
}finally{await browser.close()}
