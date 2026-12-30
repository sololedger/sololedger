import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {chromium,expect as baseExpect} from '@playwright/test'
const expect=baseExpect.configure({timeout:15000}),origin='http://127.0.0.1:3200',dir='coverage/kan153-8C/browser-'+randomUUID(),checks=[],errors=[],external=[]
fs.mkdirSync(dir,{recursive:true})
const artifact=process.argv[2];assert(artifact)
const binding=JSON.parse(fs.readFileSync(artifact+'/identity.json'));assert.equal(createHash('sha256').update(await(await fetch(origin)).text()).digest('hex'),binding.htmlSha256)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1440,height:950}})
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin))external.push(r.url())})
 await p.goto(origin)
 const pass=name=>{checks.push(name);fs.writeFileSync(dir+'/progress.json',JSON.stringify({checks,errors,external},null,2));console.log('PASS '+name)}
 const proof=()=>p.evaluate(()=>fetch('/api/proof?owner='+window.fx.owner).then(r=>r.json()))
 const fresh=async(s='ordinary')=>{await p.evaluate(s=>window.fx.newCompany(s),s);await expect(p.getByRole('button',{name:s==='ordinary'?'Avsluta / visa historik':'Återaktivera / visa historik',exact:true})).toBeVisible()}
 const select=async(retired=false)=>{await p.getByRole('button',{name:retired?'Återaktivera / visa historik':'Avsluta / visa historik',exact:true}).click();await expect(p.getByRole('region',{name:'Inventariens status och historik'}).getByLabel('Orsak (obligatorisk)')).toBeVisible()}
 const section=()=>p.getByRole('region',{name:'Inventariens status och historik'})
 const open=async(reactivate=true)=>{await section().getByRole('button',{name:reactivate?'Granska återaktivering':'Granska avslut',exact:true}).click();await expect(p.getByRole('dialog')).toBeVisible()}
 const commit=async(reactivate=true)=>{await p.getByRole('dialog').getByRole('button',{name:reactivate?'Återaktivera utrustningen':'Bekräfta avslut',exact:true}).click();await expect(p.getByRole('dialog')).not.toBeVisible();await expect(section()).toContainText(reactivate?'Utrustningen är åter i bruk':'Utrustningen är markerad som inte längre i bruk')}
 for(const width of [1440,390,320]){
  await fresh();await p.setViewportSize({width,height:950});await select();await section().getByLabel('Orsak (obligatorisk)').fill('Felaktigt avslut – praktiskt prov');await open(false);await commit(false)
  await expect(p.getByRole('button',{name:'Återaktivera / visa historik',exact:true})).toBeVisible();await select(true)
  const before=await proof(),review=section().getByRole('button',{name:'Granska återaktivering',exact:true})
  await expect(review).toBeDisabled();await section().getByLabel('Orsak (obligatorisk)').fill('   ');await expect(review).toBeDisabled();await expect(section()).toContainText('Ange en orsak.');assert.deepEqual(await proof(),before)
  await section().getByLabel('Orsak (obligatorisk)').fill('Utrustningen används fortfarande');await open()
  const d=p.getByRole('dialog');await expect(d.getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();await expect(d).toContainText('förblir direkt kostnadsförd')
  await p.keyboard.press('Enter');await expect(d).not.toBeVisible();assert.deepEqual(await proof(),before);await expect(review).toBeFocused();await expect(section().getByLabel('Orsak (obligatorisk)')).toHaveValue('Utrustningen används fortfarande')
  await open();await p.keyboard.press('Escape');await expect(d).not.toBeVisible();assert.deepEqual(await proof(),before)
  await open();for(let i=0;i<5;i++)await p.keyboard.press('Tab');assert(await d.evaluate(e=>e.contains(document.activeElement)));assert.equal(await d.evaluate(e=>e.scrollWidth<=e.clientWidth),true)
  await p.screenshot({path:dir+'/dialog-'+width+'.png'});await commit();const after=await proof();assert.equal(after.transactions,before.transactions);assert.equal(after.journal,before.journal);assert.equal(after.events.length,before.events.length+1);assert.equal(after.assets[0].status,'expensed')
  await select();await expect(section()).toContainText('Felaktigt avslut – praktiskt prov');await expect(section()).toContainText('Utrustningen används fortfarande');await expect(section()).toContainText('Åter i bruk');await p.screenshot({path:dir+'/history-'+width+'.png'});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  pass(width+': actual SQL retirement/reactivation, required reason, cancel/Enter/Escape/focus/Tab, immutable history and unchanged journal')
 }
 await fresh('blocked');await select(true);await section().getByLabel('Orsak (obligatorisk)').fill('Försök i låst underlag');await expect(section().getByRole('button',{name:'Granska återaktivering'})).toBeDisabled();await expect(section()).toContainText('fastställt år');const blocked=await proof();assert.equal(blocked.assets[0].status,'retired');await p.screenshot({path:dir+'/blocked.png'});pass('Closed-year guard visible before confirmation')
 await fresh('retired');await select(true);await section().getByLabel('Orsak (obligatorisk)').fill('Återaktivera trots förlorat svar');await open();await p.evaluate(()=>window.fx.mode='lost-write');await p.getByRole('dialog').getByRole('button',{name:'Återaktivera utrustningen',exact:true}).click();await expect(section()).toContainText('Vi kunde inte bekräfta');const lost=await proof();assert.equal(lost.assets[0].status,'expensed');await p.reload();await expect(p.getByRole('button',{name:'Kontrollera sparat försök'})).toBeVisible();await p.getByRole('button',{name:'Kontrollera sparat försök'}).click();await expect(section()).toContainText('Utrustningen är åter i bruk');assert.deepEqual(await proof(),lost);assert.equal(await p.evaluate(()=>window.fx.calls.filter(c=>c.name==='reactivate_fixed_asset_atomic').length),0);pass('Lost committed reply, reload and read-only exact receipt recovery without resend')
 await fresh('retired');await select(true);await section().getByLabel('Orsak (obligatorisk)').fill('Osänt exakt försök');await open();const unsent=await proof();await p.route('**/api/rpc',r=>r.request().postDataJSON().name==='reactivate_fixed_asset_atomic'?r.abort('failed'):r.continue());await p.getByRole('dialog').getByRole('button',{name:'Återaktivera utrustningen',exact:true}).click();await expect(section()).toContainText('Vi kunde inte bekräfta');await p.unroute('**/api/rpc');await p.getByRole('button',{name:'Kontrollera sparat försök'}).click();await expect(section()).toContainText('Vi kunde inte bekräfta');assert.deepEqual(await proof(),unsent);await p.getByRole('button',{name:'Skicka exakt samma försök igen'}).click();await expect(section()).toContainText('Utrustningen är åter i bruk');assert.equal((await proof()).events.length,unsent.events.length+1);pass('Absent receipt does not release an unsent request; deliberate identical replay commits once')
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external,artifact},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
}finally{await browser.close()}
