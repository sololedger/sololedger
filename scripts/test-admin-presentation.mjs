import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildAdminPresentation} from './admin-presentation-harness.mjs'
import {ADMIN_DELETE_DRY_RUN_COUNT_KEYS,ADMIN_DELETE_DRY_RUN_COUNT_LABELS} from '../src/lib/adminDeleteDryRun.ts'

const dir='coverage/kan152-admin/7B';await mkdir(dir,{recursive:true})
const {html}=await buildAdminPresentation(),browser=await chromium.launch(),results=[],requests=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{if(route.request().url()==='http://127.0.0.1:3158/')return route.fulfill({body:html,contentType:'text/html'});requests.push(route.request().url());return route.abort()})
 const load=async()=>{await page.goto('http://127.0.0.1:3158/');await expect(page.getByText('atelje@example.invalid',{exact:true})).toBeVisible()}
 const row=email=>page.locator('tbody tr').filter({hasText:email}),dialog=()=>page.getByRole('dialog',{name:'Radera användare?'}),calls=()=>page.evaluate(()=>window.adminPreview.state.calls)
 const open=async()=>{await row('atelje@example.invalid').getByRole('button').click();await expect(dialog().getByRole('button',{name:'Avbryt',exact:true})).toBeFocused()}
 for(const width of [320,768,1024,1440]){
  await page.setViewportSize({width,height:1000});await load();await expect(row('admin@example.invalid').getByRole('button')).toBeDisabled();await expect(row('admin@example.invalid')).toContainText('Administratörskonton kan inte raderas här.')
  const heights=await page.locator('.admin-overview section').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height));if(width>=640)assert(Math.max(...heights)-Math.min(...heights)<1)
  if(width===768){const rows=page.locator('tbody tr');for(let i=0;i<6;i+=2){const a=await rows.nth(i).boundingBox(),b=await rows.nth(i+1).boundingBox();assert(Math.abs(a.height-b.height)<1);const x=await rows.nth(i).getByRole('button').boundingBox(),y=await rows.nth(i+1).getByRole('button').boundingBox();assert(Math.abs(x.y-y.y)<1)}}
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`${dir}/${width}-product.png`,fullPage:true})
  await open();const d=dialog();await expect(d.locator('.admin-counts dt')).toHaveText(ADMIN_DELETE_DRY_RUN_COUNT_KEYS.map(key=>ADMIN_DELETE_DRY_RUN_COUNT_LABELS[key]));assert.equal(ADMIN_DELETE_DRY_RUN_COUNT_KEYS.length,33);await expect(d).toContainText('Bokföring');await expect(d).toContainText('Stripe');await expect(d).toContainText('kan inte ångras');assert(await d.evaluate(node=>node.scrollWidth<=node.clientWidth))
  await page.keyboard.press('Shift+Tab');await expect(d.getByRole('button',{name:'Radera användare permanent',exact:true})).toBeFocused();await page.keyboard.press('Tab');await expect(d.getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();await page.keyboard.press('Enter');await expect(d).toHaveCount(0);assert.equal((await calls()).filter(c=>c.kind==='delete').length,0);await expect(row('atelje@example.invalid').getByRole('button')).toBeFocused()
  await open();await page.keyboard.press('Escape');assert.equal((await calls()).filter(c=>c.kind==='delete').length,0)
  await open();await page.evaluate(()=>{window.adminPreview.state.scenario='hold-delete'})
  // Capture pre-render callbacks. React's disabled attribute alone is too late
  // to guard two confirmations and Cancel in this same synchronous batch.
  await d.getByRole('button',{name:'Radera användare permanent',exact:true}).evaluate(button=>{
   const props=n=>n[Object.keys(n).find(key=>key.startsWith('__reactProps'))]
   const cancel=button.parentElement.querySelector('[data-safe-cancel]'),other=[...document.querySelectorAll('.admin-review')][2]
   window.oldCancel=props(cancel).onClick;window.oldReview=props(other).onClick
   props(button).onClick();props(button).onClick();window.oldCancel();window.oldReview()
   const event=new Event('cancel',{bubbles:false,cancelable:true});button.closest('dialog').dispatchEvent(event);window.cancelPrevented=event.defaultPrevented
  })
  await expect(d).toBeVisible();await expect(d.getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled();await expect(d.getByRole('button',{name:'Raderar…',exact:true})).toBeDisabled();await expect(d.getByRole('status')).toContainText('kan inte längre avbrytas');await expect(d).toBeFocused();assert(await page.evaluate(()=>window.cancelPrevented))
  await expect.poll(async()=>(await calls()).filter(c=>c.kind==='delete').length).toBe(1);assert.equal((await calls()).filter(c=>c.kind==='dry-run').length,3);await expect(d.locator('.admin-target')).toContainText('atelje@example.invalid')
  await page.keyboard.press('Escape');await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');await expect(d).toBeVisible();await expect(d).toBeFocused();await page.screenshot({path:`${dir}/${width}-pending.png`})
  await page.evaluate(()=>window.adminPreview.finish());await expect(d).toHaveCount(0);const receipt=page.getByRole('status').filter({hasText:'atelje@example.invalid raderad'});await expect(receipt).toBeVisible();await expect(receipt).toBeFocused();await expect(page.getByText('atelje@example.invalid',{exact:true})).toHaveCount(0)
  assert.deepEqual((await calls()).filter(c=>c.kind==='delete').map(c=>c.userId),['synthetic-01'])
  results.push({width,status:'PASS',checks:['actual product layout','all 33 categories/labels','protected admin target','safe Cancel/Enter/Escape/Tab before delete','synchronous doubleclick/old Cancel/other preview blocked','pending notice visible','Escape/Tab trapped while pending','one exact target request','success/focus/list refresh']});console.log('PASS actual Admin '+width)
 }
 // A late preview already sent before the delete must not replace its target.
 await load();await page.evaluate(()=>window.adminPreview.state.scenario='race');await row('konsult@example.invalid').getByRole('button').click();await expect.poll(()=>page.evaluate(()=>window.adminPreview.state.pending.length)).toBe(1);await page.evaluate(()=>window.adminPreview.state.scenario='normal');await open();await page.evaluate(()=>window.adminPreview.state.scenario='hold-delete');await dialog().getByRole('button',{name:'Radera användare permanent',exact:true}).click();await expect(dialog().getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled();await page.evaluate(()=>window.adminPreview.resolve(window.adminPreview.state.pending[0].request));await expect(dialog().locator('.admin-target')).toContainText('atelje@example.invalid');await page.evaluate(()=>window.adminPreview.finish());await expect(dialog()).toHaveCount(0)
 // Failed delete releases only the UI operation guard; the same original error
 // is kept, and a later deliberate retry uses the unchanged endpoint contract.
 await page.getByLabel('Exempel',{exact:true}).selectOption('delete-error');await open();await dialog().getByRole('button',{name:'Radera användare permanent',exact:true}).click();await expect(dialog().getByRole('alert')).toContainText('Radering misslyckades');await expect(dialog().getByRole('button',{name:'Avbryt',exact:true})).toBeEnabled();await expect(dialog().getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();assert.equal((await calls()).filter(c=>c.kind==='delete').length,1);await page.evaluate(()=>window.adminPreview.state.scenario='normal');await dialog().getByRole('button',{name:'Radera användare permanent',exact:true}).click();await expect(dialog()).toHaveCount(0);assert.equal((await calls()).filter(c=>c.kind==='delete').length,2)
 // Prepared old callbacks after a context remount cannot dispatch a write.
 await page.getByLabel('Exempel',{exact:true}).selectOption('normal');await open();await page.evaluate(()=>window.adminPreview.state.holdSession=true);await dialog().getByRole('button',{name:'Radera användare permanent',exact:true}).evaluate(button=>{window.oldDelete=button[Object.keys(button).find(key=>key.startsWith('__reactProps'))].onClick;window.oldDelete()});await expect(dialog().getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled();await page.evaluate(()=>window.adminPreview.remount());await expect(dialog()).toHaveCount(0);await page.evaluate(async()=>{window.adminPreview.state.holdSession=false;window.adminPreview.state.sessionRelease();await window.oldDelete()});assert.equal((await calls()).filter(c=>c.kind==='delete').length,0)
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0)
 await writeFile(dir+'/presentation-result.json',JSON.stringify({status:'PASS',directProductImports:true,results,latePreviewBlockedDuringDelete:true,guardReleasedAfterError:true,preparedUnmountedDeleteDenied:true,realAdministrativeActions:0,browserErrors:errors,externalRequests:requests,scope:'Synthetic transport only; no server authorization or actual deletion asserted'},null,2));console.log('PASS Admin guards, keyboard, errors, lifecycle and exact 33-category presentation')
}finally{await browser.close()}
