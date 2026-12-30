import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {chromium,expect as baseExpect} from '@playwright/test'
const expect=baseExpect.configure({timeout:15000}),origin='http://127.0.0.1:3200',dir='coverage/kan153-8C/recovery-browser-'+randomUUID(),checks=[],errors=[]
fs.mkdirSync(dir,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin)
 const fresh=async()=>{await p.evaluate(()=>window.fx.newCompany('retired'));await expect(p.getByRole('button',{name:'Återaktivera / visa historik',exact:true})).toBeVisible()}
 const proof=()=>p.evaluate(()=>fetch('/api/proof?owner='+window.fx.owner).then(r=>r.json()))
 async function open(){await p.getByRole('button',{name:'Återaktivera / visa historik',exact:true}).click();await p.getByLabel('Orsak (obligatorisk)').fill('Åter i bruk – återhämtningsprov');await p.getByRole('button',{name:'Granska återaktivering',exact:true}).click();await expect(p.getByRole('dialog')).toBeVisible()}
 await fresh();await open();const before=await proof();await p.evaluate(()=>{delete window.fx.release;window.fx.mode='hold-write'});await p.getByRole('dialog').getByRole('button',{name:'Återaktivera utrustningen',exact:true}).evaluate(e=>{e.click();e.click()})
 await expect(p.getByRole('button',{name:'Granska återaktivering',exact:true})).toBeDisabled();await p.waitForFunction(()=>typeof window.fx.release==='function')
 assert.equal(await p.evaluate(()=>window.fx.calls.filter(c=>c.owner===window.fx.owner&&c.name==='reactivate_fixed_asset_atomic').length),1);await p.evaluate(()=>window.fx.release());await expect(p.getByRole('region',{name:'Inventariens status och historik'})).toContainText('Utrustningen är åter i bruk')
 assert.equal((await proof()).events.length,before.events.length+1);checks.push('Double confirmation produces one actual SQL command under pending guard')
 await fresh();await open();const beforeQuota=await proof();await p.evaluate(()=>{window.originalStatusSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.includes('fixed-asset-status'))throw Error('synthetic quota');return window.originalStatusSetItem.call(this,k,v)}})
 await p.getByRole('dialog').getByRole('button',{name:'Återaktivera utrustningen',exact:true}).click();await expect(p.getByRole('region',{name:'Inventariens status och historik'})).toContainText('synthetic quota');assert.deepEqual(await proof(),beforeQuota);assert.equal(await p.evaluate(()=>window.fx.calls.filter(c=>c.owner===window.fx.owner&&c.name==='reactivate_fixed_asset_atomic').length),0)
 await p.evaluate(()=>Storage.prototype.setItem=window.originalStatusSetItem);checks.push('Local storage failure blocks transport and preserves actual SQL state')
 await fresh();await open();const oldOwner=await p.evaluate(()=>window.fx.owner);await p.evaluate(()=>{delete window.fx.release;window.fx.mode='hold-write'});await p.getByRole('dialog').getByRole('button',{name:'Återaktivera utrustningen',exact:true}).click();await p.waitForFunction(()=>typeof window.fx.release==='function');await p.evaluate(()=>window.fx.newCompany('ordinary'));const newOwner=await p.evaluate(()=>window.fx.owner);assert.notEqual(newOwner,oldOwner);await p.evaluate(()=>window.fx.release())
 await expect(p.getByRole('button',{name:'Avsluta / visa historik',exact:true})).toBeVisible();await expect(p.locator('body')).not.toContainText('Utrustningen är åter i bruk');const old=await p.evaluate(owner=>fetch('/api/proof?owner='+owner).then(r=>r.json()),oldOwner);assert.equal(old.assets[0].status,'expensed');assert.equal((await proof()).assets[0].status,'expensed');checks.push('Late committed response after profile switch never leaks receipt into new owner')
 await p.goto(origin+'/?cohort='+oldOwner);await expect(p.getByRole('button',{name:'Kontrollera sparat försök'})).toBeVisible();await p.getByRole('button',{name:'Kontrollera sparat försök'}).click();await expect(p.getByRole('region',{name:'Inventariens status och historik'})).toContainText('Utrustningen är åter i bruk');checks.push('Original owner recovers exact receipt after profile switch without resend')
 assert.deepEqual(errors,[]);fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
}finally{await browser.close()}
