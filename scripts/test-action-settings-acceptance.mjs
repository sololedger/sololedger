import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {chromium,expect} from '@playwright/test'
import {buildSettingsPreview} from './action-settings-harness.mjs'

const before=process.argv.includes('--before'),options=before?{profileSource:await readFile('coverage/kan153-4C1/before/ProfileSettings.tsx.txt','utf8')}:{}
const {html}=await buildSettingsPreview(options),dir='coverage/kan153-4C1/'+(before?'before-':'browser-')+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[],external=[]
const count=p=>p.evaluate(()=>window.fx.calls.length)
const bypass=f=>f.evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
async function layout(page,width,state){
 const cards=page.locator('.payment-role-card')
 await expect(cards).toHaveCount(2)
 const rects=await cards.evaluateAll(cards=>cards.map(card=>{
  const rect=el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}
  return{card:rect(card),actions:rect(card.querySelector('.payment-role-actions')),buttons:[...card.querySelectorAll('button')].map(rect),reasons:[...card.querySelectorAll('.sl-action-reason')].map(rect)}
 }))
 for(const r of rects){
  assert(r.reasons.length>0,state+': explanations visible')
  for(const reason of r.reasons){
   assert(reason.y>=Math.max(...r.buttons.map(b=>b.bottom))+4,state+': explanation below buttons')
   assert(reason.y>=r.actions.y&&reason.bottom<=r.actions.bottom+1,state+': explanation belongs to action row')
   assert(reason.x>=r.card.x&&reason.right<=r.card.right+1&&reason.bottom<=r.card.bottom,state+': text inside card')
  }
  for(let i=1;i<r.reasons.length;i++)assert(r.reasons[i].y>=r.reasons[i-1].bottom,state+': separate explanations')
 }
 if(width>=1024){
  assert(Math.abs(rects[0].card.y-rects[1].card.y)<=1,'desktop same row')
  assert(Math.abs(rects[0].card.height-rects[1].card.height)<=1,'desktop equal card heights')
  assert(Math.abs(rects[0].buttons[0].y-rects[1].buttons[0].y)<=1,'desktop aligned save buttons')
  assert(Math.abs(rects[0].actions.y-rects[1].actions.y)<=1,'desktop aligned action rows')
 }else{
  assert(rects[1].card.y>=rects[0].card.bottom,'stacked cards do not overlap')
  assert(Math.abs(rects[0].card.width-rects[1].card.width)<=1,'mobile same card widths')
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal overflow')
 return{width,state,rects}
}
try{
 for(const width of [1440,1024,768,390,320]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>{if(r.request().url()==='http://127.0.0.1:3169/')return r.fulfill({contentType:'text/html',body:html});external.push(r.request().url());return r.abort()})
  await page.goto('http://127.0.0.1:3169/')
  const tab=name=>page.getByRole('button',{name,exact:true}).click(),finish=()=>tab('Slutför syntetiskt svar')
  await tab('Profil');await expect(page.locator('.payment-role-card .sl-action-reason')).toHaveCount(4)
  checks.push(await layout(page,width,'initial'))
  if(before){await context.close();continue}
  const role=page.getByLabel('Välj konto för företagets betalningskonto'),saveRole=page.getByRole('button',{name:'Spara valt konto',exact:true}).first()
  await role.selectOption('1930');await expect(saveRole).toBeEnabled();await role.focus();for(let i=0;i<10&&!(await saveRole.evaluate(el=>el===document.activeElement));i++)await page.keyboard.press('Tab');await expect(saveRole).toBeFocused();await page.keyboard.press('Enter');await expect.poll(()=>count(page)).toBe(1)
  await expect(page.getByRole('button',{name:'Spara valt konto',exact:true}).last()).toBeDisabled();checks.push(await layout(page,width,'pending'))
  await saveRole.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await count(page),1);await finish()
  await page.getByLabel('Provläge').selectOption('missing');const form=page.locator('form[data-action-id="profile"]');await form.locator('input').first().fill('Syntetisk ändring')
  const explanation='Dina profiluppgifter kunde inte bekräftas för den här inloggningen. Läs in sidan igen innan du sparar.'
  await expect(page.locator('#profile-reason')).toHaveText(explanation);await expect(page.locator('#business_payment_account-save-reason')).toHaveText(explanation);await expect(form.locator('button[type="submit"]')).toBeDisabled();await bypass(form);assert.equal(await count(page),1)
  checks.push(await layout(page,width,'unconfirmed-profile'));await page.screenshot({path:dir+'/'+width+'-profile.png',fullPage:true})
  await tab('NE');const lock=page.getByRole('button',{name:/Lås räkenskapsår 2026/})
  await page.getByLabel('Provläge').selectOption('missing');await expect(lock).toBeDisabled();await expect(page.locator('#ne-lock-reason')).toContainText('inte läsas');await lock.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await count(page),1)
  await page.getByLabel('Provläge').selectOption('normal');await expect(lock).toBeEnabled();await lock.focus();await page.keyboard.press('Enter');await expect.poll(()=>count(page)).toBe(2);await expect(lock).toBeDisabled();await expect(page.locator('[data-economic-state="pending"]')).toContainText('Vänta');await expect(page.getByText('Räkenskapsår 2026 är låst',{exact:true})).toHaveCount(0)
  await lock.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));assert.equal(await count(page),2)
  await finish();await expect(page.locator('[data-economic-state="succeeded"] p.whitespace-pre-line')).toHaveText('Syntetiskt prov: räkenskapsår 2026 är låst. Ingen verklig bokföring har ändrats.');await expect(page.getByText('Räkenskapsår 2026 är låst',{exact:true})).toBeVisible();await expect(lock).toHaveCount(0)
  await page.locator('#ne-documentation > summary').click();await expect(page.getByRole('button',{name:'Spara NE-underlag',exact:true})).toBeEnabled();await expect(page.locator('#ne-documentation .ne-summary-meta')).toContainText('låst')
  await finish();assert.equal(await count(page),2);await expect(page.locator('[data-economic-state="succeeded"] p.whitespace-pre-line')).toBeVisible();await page.screenshot({path:dir+'/'+width+'-year-locked.png',fullPage:true})
  await tab('Börja nytt syntetiskt exempel');await expect(page.getByRole('button',{name:/Lås räkenskapsår 2026/})).toBeEnabled();await expect(page.locator('[data-economic-state]')).toHaveCount(0)
  checks.push({width,status:'PASS',checks:['Tab/Enter','role-pending-no-duplicates','profile-owner-block-and-copy','year-lock-read-error-guard','year-lock-pending-no-premature-success','year-lock-success-updates-NE-and-archive','receipt-persists-no-repeat','reset-local-example']})
  await context.close();console.log('PASS 4C.1 '+width+'px')
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external},null,2))
}catch(error){await writeFile(dir+'/failure.json',JSON.stringify({error:error.stack,checks,errors,external},null,2));throw error}finally{await browser.close()}
