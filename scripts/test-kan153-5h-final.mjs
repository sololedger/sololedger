import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {chromium,expect} from '@playwright/test'
const dir='coverage/kan153-5H/final-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:390,height:900}}),errors=[]
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept())
const form=page.locator('form[data-action-id="transaction"]'),submit=page.getByRole('button',{name:'Granska bokföring',exact:true})
const proof=()=>page.evaluate(()=>fetch('/api/proof?owner='+window.fx.owner).then(r=>r.json()))
try{
 await page.goto('http://127.0.0.1:3173/');await expect(submit).toBeVisible()
 await page.getByLabel('Kategori',{exact:true}).selectOption('programvaror');await form.locator('input[id$="-description"]').fill('Slutprov vanlig bokföring');await form.locator('input[id$="-amount"]').fill('1250')
 await submit.click();await expect(page.getByRole('dialog')).toBeVisible();await expect(page.getByRole('dialog')).toContainText('Granska bokföring');await page.getByRole('dialog').getByRole('button',{name:'Bekräfta och bokför',exact:true}).click();await expect(page.locator('[data-economic-state="succeeded"]')).toBeVisible();assert.equal((await proof()).transactions,1)
 await page.evaluate(()=>window.fx.newCompany());await expect(page.getByLabel('Kategori',{exact:true})).toHaveValue('');await page.getByLabel('Kategori',{exact:true}).selectOption('bankavgift');await form.locator('input[id$="-description"]').fill('Slutprov periodisering utan moms');await form.locator('input[id$="-amount"]').fill('1200');await page.getByText('Periodisera till nästa räkenskapsår',{exact:true}).click();await form.locator('input[type=month]').fill('2027-01');await submit.click();await expect(page.getByRole('dialog')).toContainText('01/01/2027');await page.getByRole('dialog').getByRole('button',{name:'Tillbaka',exact:true}).click();await form.locator('input[type=month]').fill('2028-04');await submit.click();await expect(page.getByRole('dialog')).toContainText('01/04/2028');await expect(page.getByRole('dialog')).toContainText('Ingen moms ingår');await page.screenshot({path:dir+'/review-mobile.png',fullPage:true});await page.getByRole('dialog').getByRole('button',{name:'Bekräfta och bokför',exact:true}).click();await expect(page.locator('[data-economic-state="succeeded"]')).toBeVisible();const final=await proof();assert.deepEqual(final,{transactions:2,journal:4,receipts:1,sequence:2,history:0,objects:0});assert.deepEqual(errors,[])
 fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',ordinaryReviewedBooking:true,periodizedNoVatChangedFutureMonth:true,proof:final,errors,preview:'http://127.0.0.1:3173/'},null,2));console.log(JSON.stringify({status:'PASS',evidence:dir+'/result.json'}))
}finally{await browser.close()}
