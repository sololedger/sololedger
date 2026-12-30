// Visual checks only. Reuses preserved synthetic cohorts; never confirms a purchase.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from '@playwright/test'
const origin='http://127.0.0.1:3176',dir='coverage/kan153-5L1/visual-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],dates=[],errors=[],external=[]
const watch=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url())})}
const form=p=>p.locator('details.asset-acquisition form'),submit=p=>form(p).getByRole('button',{name:'Granska inventarieköp',exact:true})
const proof=p=>p.evaluate(()=>fetch('/api/proof?owner='+window.fx.owner).then(r=>r.json()))
const reference=fs.readFileSync('src/components/OrdinaryBookingReview.tsx','utf8')
const titleClass=reference.match(/<h2[^\n]*className="([^"]+)"/)?.[1],buttonClass=reference.match(/<button[^\n]*onClick=\{\(\) => void confirm\(\)\} className="([^"]+)"/)?.[1];assert(titleClass&&buttonClass)
try{
 for(const locale of ['en-US','sv-SE']){
  const context=await browser.newContext({locale,viewport:{width:1000,height:900}}),p=await context.newPage();watch(p);await p.goto(origin);await p.locator('details.asset-acquisition summary').click();const field=form(p).locator('input[type=date]');await field.fill('2026-09-15');const cdp=await context.newCDPSession(p)
  for(const lang of ['en','sv']){
   await p.evaluate(lang=>document.documentElement.lang=lang,lang);await expect(field).toHaveValue('2026-09-15')
   const root=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});let input;function walk(n){if(n.nodeName==='INPUT'&&(n.attributes??[]).some((x,i,a)=>x==='type'&&a[i+1]==='date'))input=n;for(const child of [...(n.children??[]),...(n.shadowRoots??[])])walk(child)}walk(root.root)
   const nodes=[];function shadow(n){if(n.nodeType===3)nodes.push(n.nodeValue);for(const child of n.children??[])shadow(child)}for(const r of input.shadowRoots??[])shadow(r)
   const record={browserLocale:locale,pageLanguage:lang,inputValue:await field.inputValue(),nativeVisibleText:nodes.join(''),browser:await p.evaluate(()=>({language:navigator.language,languages:navigator.languages}))};dates.push(record);await field.screenshot({path:dir+'/date-'+locale+'-'+lang+'.png'})
  }await context.close()
 }
 assert(dates.every(d=>d.inputValue==='2026-09-15'))
 assert.equal(dates.find(d=>d.browserLocale==='sv-SE'&&d.pageLanguage==='sv').nativeVisibleText,'2026-09-15')
 for(const width of [1440,390]){
  const context=await browser.newContext({locale:'sv-SE',viewport:{width,height:900}}),p=await context.newPage();watch(p);await p.goto(origin)
  for(const scenario of ['expense','capitalized','group']){
   await p.evaluate(async scenario=>{await window.fx.newCompany(scenario);window.fx.calls=[]},scenario);await p.locator('details.asset-acquisition summary').click();const f=form(p)
   await f.getByLabel('Datum',{exact:true}).fill('2026-09-15');await f.getByLabel('Beskrivning',{exact:true}).fill('Syntetisk utrustning');await f.getByLabel('Belopp inkl. moms',{exact:true}).fill(scenario==='capitalized'?'50000':scenario==='group'?'25000':'1250');await f.getByRole('radio',{name:scenario==='group'?'Del av paket, delleverans eller ihopkopplat köp':'Fristående köp',exact:true}).check()
   if(scenario==='group'){await f.getByPlaceholder('Kamerapaket').fill('Syntetiskt paket');await f.getByRole('checkbox',{name:/Tidigare del/}).check()}
   if(scenario!=='expense')await f.getByLabel('Beräknad ekonomisk livslängd',{exact:true}).selectOption('more_than_three_years_or_unknown')
   const before=await proof(p),values=await f.locator('input,select').evaluateAll(a=>a.map(e=>({value:e.value,checked:e.checked})))
   await expect(submit(p)).toBeEnabled();await submit(p).click();const dialog=p.getByRole('dialog');await expect(dialog).toBeVisible();await expect(dialog).not.toContainText('Regelversion');await expect(dialog).not.toContainText('k1-fixed-assets')
   assert(await p.evaluate(()=>window.fx.calls.find(c=>c.name==='preview_fixed_asset_acquisition')))
   const plan=await p.evaluate(()=>window.fx.calls.find(c=>c.name==='preview_fixed_asset_acquisition').args.p_payload);assert.equal('idempotency_key'in plan,false)
   // Compare computed type and button styling against the actual approved 5F.1 classes.
   const style=await dialog.evaluate((dialog,{titleClass,buttonClass})=>{
    function measure(node){const c=getComputedStyle(node);return Object.fromEntries(['fontSize','fontWeight','lineHeight','fontFamily','borderRadius','paddingTop','paddingRight','paddingBottom','paddingLeft','backgroundColor','color'].map(k=>[k,c[k]]))}
    const h=document.createElement('h2'),b=document.createElement('button');h.className=titleClass;b.className=buttonClass;const reference=document.createElement('dialog');reference.className=dialog.className;reference.style.visibility='hidden';reference.append(h,b);document.body.append(reference);reference.show();const actualTitle=measure(dialog.querySelector('h2')),expectedTitle=measure(h),actualButton=measure(dialog.querySelector('footer button:last-child')),expectedButton=measure(b);reference.remove();return{actualTitle,expectedTitle,actualButton,expectedButton,insidePanel:!!dialog.closest('.sl-assets')}
   },{titleClass,buttonClass})
   assert.equal(style.insidePanel,false);assert.deepEqual(style.actualTitle,style.expectedTitle);assert.deepEqual(style.actualButton,style.expectedButton)
   assert.equal(style.actualTitle.fontWeight,'700');assert.equal(style.actualTitle.fontSize,width===1440?'24px':'20px')
   await p.screenshot({path:dir+'/'+scenario+'-'+width+'.png'})
   if(scenario==='group'){
    const yellow=dialog.getByRole('region',{name:'Omklassning av tidigare inköp',exact:true});await yellow.scrollIntoViewIfNeeded();await expect(yellow).toContainText('Det innebär ingen ny betalning och ingen ny moms.');assert.equal(await yellow.evaluate(e=>{const sample=document.createElement('div');sample.className='bg-amber-50';document.body.append(sample);const same=getComputedStyle(e).backgroundColor===getComputedStyle(sample).backgroundColor;sample.remove();return same}),true);await p.screenshot({path:dir+'/reclassification-'+width+'.png'})
   }
   await dialog.evaluate(e=>e.scrollTop=e.scrollHeight);await p.screenshot({path:dir+'/'+scenario+'-journals-'+width+'.png'});assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
   const back=dialog.getByRole('button',{name:'Tillbaka',exact:true}),confirm=dialog.getByRole('button',{name:'Bekräfta och bokför',exact:true}),bb=await back.boundingBox(),cb=await confirm.boundingBox();if(width===1440){assert(Math.abs(bb.y-cb.y)<2);assert(bb.x<cb.x)}else{assert(cb.y<bb.y);assert(Math.abs(bb.width-cb.width)<2)}
   await back.click();await expect(submit(p)).toBeFocused();assert.deepEqual(await f.locator('input,select').evaluateAll(a=>a.map(e=>({value:e.value,checked:e.checked}))),values);assert.deepEqual(await proof(p),before);assert.equal(await p.evaluate(()=>localStorage.getItem('sololedger.purchaseBooking.v1.'+window.fx.owner)),null);assert.equal((await p.evaluate(()=>window.fx.calls)).filter(c=>c.name==='book_fixed_asset_acquisition_atomic').length,0)
   checks.push({scenario,width,status:'PASS',style,noEconomicWrite:true});console.log('PASS '+scenario+' '+width)
  }await context.close()
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,dates,errors,external,manualFinalBookingTested:false},null,2));console.log(JSON.stringify({status:'PASS',result:dir+'/result.json'}))
}catch(e){fs.writeFileSync(dir+'/failure.json',JSON.stringify({message:e.message,stack:e.stack,checks,dates,errors,external},null,2));throw e}finally{await browser.close()}
