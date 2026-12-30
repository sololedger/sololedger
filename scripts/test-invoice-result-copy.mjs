import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
import {chromium,expect} from '@playwright/test'
import {invoiceService} from '../tests/fixtures/actionRemaining.mjs'
import {buildRemainingPreview} from './action-remaining-harness.mjs'
const source=await readFile('src/components/CustomerInvoicesPanel.tsx','utf8')
const ast=ts.createSourceFile('panel.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
const fn=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='invoiceVerificationSuffix')
const suffix=vm.runInNewContext(ts.transpile(fn.getText(ast))+';invoiceVerificationSuffix')
const actions=['create_customer_invoice_atomic','update_customer_invoice_unbooked_atomic','record_customer_invoice_payment_atomic','settle_customer_invoice_receivable_atomic','book_customer_invoice_year_end_receivable_atomic','undo_customer_invoice_payment_atomic']
for(const [i,name]of actions.entries())assert.equal(suffix(name,42),i<2?'':' VER-42.')
assert.equal((source.match(/invoiceReceipt.current = invoiceVerificationSuffix\(name, result.receipt.ver_nr\)/g)||[]).length,2,'normal and resumed responses use same presentation rule')
const submit=vm.runInNewContext(invoiceService.replace("export {buildCustomerInvoicePayload} from 'real-service';",'').replaceAll('export async function','async function')+';submitInvoiceBookingAttempt',{window:{fx:{perform:async()=>{}}},crypto:globalThis.crypto})
for(const [i,name]of actions.entries()){const receipt=await submit({userId:'synthetic',key:'synthetic',request:{action:name,args:{}}});assert.equal('ver_nr'in receipt,i>=2);assert.equal('transaction_id'in receipt,i>=2)}
const dir='coverage/kan153-9C/invoice-result-'+crypto.randomUUID(),errors=[],external=[];await mkdir(dir,{recursive:true})
const scenes=process.argv.includes('--live')?null:(await buildRemainingPreview({only:['invoices']})).scenes
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{if(r.request().url()==='http://127.0.0.1:3171/invoices')return scenes?r.fulfill({contentType:'text/html',body:scenes.invoices}):r.continue();external.push(r.request().url());return r.abort()})
 await page.goto('http://127.0.0.1:3171/invoices');const form=page.locator('form[data-action-id="invoice-create"]');await page.locator('details').filter({has:form}).locator('summary').click()
 await form.locator('input').nth(0).fill('SYN-SLUTKONTROLL');await form.locator('input').nth(1).fill('Syntetisk kund')
 for(const [index,date]of [[2,'01/12/2026'],[4,'01/12/2026'],[6,'31/12/2026']])await form.locator('input').nth(index).fill(date)
 await form.locator('input[type="number"]').fill('125');await form.locator('input[type="file"]').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic only')})
 await form.locator('button[type="submit"]').click();await expect(page.getByRole('dialog',{name:'Granska faktura'})).toBeVisible();assert.equal(await page.evaluate(()=>window.fx.calls.length),0);await page.getByRole('button',{name:'Bekräfta och registrera',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.fx.calls.length)).toBe(1);await page.getByRole('button',{name:'Slutför syntetiskt dialogsvar',exact:true}).click()
 const result=page.locator('#invoice-action-status');await expect(result.locator('p').last()).toHaveText('Fakturan är registrerad. Ingen bokföring har skapats.')
 await page.screenshot({path:dir+'/invoice-create-result.png',fullPage:true})
 await page.locator('[data-testid="customer-invoice-card"] > button').first().click();const payment=page.locator('form[data-action-id^="invoice-payment-"]');await payment.locator('input[type="text"]').fill('02/12/2026');await payment.locator('input[type="text"]').press('Tab');await payment.locator('button[type="submit"]').click();await expect(page.getByRole('dialog',{name:'Granska betalning'})).toBeVisible();assert.equal(await page.evaluate(()=>window.fx.calls.length),1);await page.getByRole('button',{name:'Bekräfta och bokför',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.fx.calls.length)).toBe(2);await page.getByRole('button',{name:'Slutför syntetiskt dialogsvar',exact:true}).click();await expect(result).toContainText('VER-42.')
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await writeFile(dir+'/result.json',JSON.stringify({status:'PASS',checks:['all-six-action-copy-rules-including-contaminated-registration-receipt','normal-and-resume-use-same-copy-rule','synthetic-create-edit-no-journal-receipt-payment-and-other-bookings-retain-receipt','real-panel-create-exact-copy','real-panel-booked-payment-retains-VER-42'],errors,external,live:!scenes},null,2));console.log('PASS focused invoice result-copy check')
}finally{await browser.close()}
