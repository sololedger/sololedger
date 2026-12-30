import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import {customerInvoiceReviewService} from '../tests/fixtures/customerInvoiceReviewService.mjs'

const entry = `import React from 'react';import{createRoot}from'react-dom/client';import Panel from './src/components/CustomerInvoicesPanel';
import{beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';
const owner='00000000-0153-4000-8000-000000000001';acceptProfileContext(beginProfileContext(owner),owner);
createRoot(document.getElementById('root')).render(<Panel owner={owner} verifyProfile={async()=>owner} selectedYear={2026} isYearLocked={false} vatStatus="registered" domesticSalesVatTreatment="taxable" onUploadAttachment={async()=>owner+'/synthetic.pdf'} onBookkeepingChanged={async()=>{if(window.fx.mode==='central_fail')throw Error('synthetic read failure')}}/>);`
const mock = `const invoice={id:'00000000-0153-4000-8000-000000000003',invoiceNumber:'SYN-153',customerName:'Syntetisk kund',invoiceDate:'2026-12-01',serviceDate:'2026-12-01',dueDate:'2026-12-31',grossAmount:125,netAmount:100,vatAmount:25,vatRate:25,vatTreatment:'taxable',paymentStatus:'unpaid',paidAt:null,attachmentUrl:null,bookings:[]};
export const buildCustomerInvoicePayload=input=>input;
export async function submitInvoiceBookingAttempt(a){window.fx.writes++;await new Promise(r=>window.finishInvoice=r);if(window.fx.mode==='lost')throw Error('synthetic response lost');return {success:true,review_contract:'customer-invoice-review-v1',ver_nr:42,invoice_id:invoice.id,transaction_id:crypto.randomUUID(),attempt_user:a.userId,attempt_key:a.key,attempt_request:{action:a.request.action,...a.request.args}}}
export async function getCustomerInvoices(){window.fx.reads++;if(window.fx.mode==='list_fail'&&window.fx.writes)throw Error('synthetic list failure');return [invoice]}
export async function recordCustomerInvoicePayment(){window.fx.writes++;await new Promise(r=>window.finishInvoice=r);if(window.fx.mode==='lost')throw Error('synthetic response lost');return {success:true,ver_nr:42}}
export const settleCustomerInvoiceReceivable=recordCustomerInvoicePayment;
export const createCustomerInvoice=recordCustomerInvoicePayment;export const bookCustomerInvoiceYearEndReceivable=recordCustomerInvoicePayment;export const undoCustomerInvoicePayment=recordCustomerInvoicePayment;export const updateCustomerInvoiceUnbooked=recordCustomerInvoicePayment;`+customerInvoiceReviewService
const bundle = await build({ stdin: { contents: entry, loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'synthetic-invoice-boundary', setup(b) {
  b.onResolve({ filter: /accountingService$/ }, () => ({ path: 'service', namespace: 'synthetic' }))
  b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: 'supabase', namespace: 'synthetic' }))
  b.onLoad({ filter: /.*/, namespace: 'synthetic' }, args => ({ contents: args.path === 'service' ? mock : `export const supabase={from(){throw Error('Unexpected read in fixture')},storage:{from(){throw Error('Unexpected storage in fixture')}}}`, loader: 'ts' }))
} }] })
assert(!bundle.outputFiles[0].text.includes('supabase.co'))
const dir = 'coverage/kan153-3B/invoice-browser-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel:'chrome', headless: true })
const checks = [], errors = [], external = []
try {
  for (const mode of ['success', 'list_fail', 'central_fail', 'lost']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().url() !== 'https://invoice-action.test/') { external.push(route.request().url()); return route.abort() }
      return route.fulfill({ contentType: 'text/html', body: '<html lang="sv"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div></html>' })
    })
    await page.goto('https://invoice-action.test/')
    await page.evaluate(mode => { window.fx = { mode, writes: 0, reads: 0 } }, mode)
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    await page.getByRole('button', { name: /SYN-153/ }).click()
    await page.getByRole('textbox', { name: 'Betalningsdatum', exact: true }).fill('22/12/2026')
    const pay = page.getByRole('button', { name: 'Granska betalning', exact: true })
    await expect(pay).toBeEnabled()
    await pay.evaluate(button => { button.click(); button.click() })
    await expect(page.getByRole('dialog',{name:'Granska betalning'})).toBeVisible()
    assert.equal(await page.evaluate(()=>window.fx.writes),0,'review does not submit')
    await page.getByRole('button',{name:'Bekräfta och bokför',exact:true}).evaluate(button=>{button.click();button.click()})
    await expect(page.locator('[data-economic-state="pending"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Åtgärden pågår…', exact: true })).toBeDisabled()
    assert.equal(await page.evaluate(() => window.fx.writes), 1)
    await page.evaluate(() => window.finishInvoice())
    const kind = mode === 'success' ? 'succeeded' : mode === 'lost' ? 'unknown' : 'refresh_failed'
    await expect(page.locator(`[data-economic-state="${kind}"]`)).toBeVisible()
    if (mode === 'list_fail') {
      await expect(page.getByText('Kunde inte hämta fakturor för 2026. Inga belopp visas. Försök igen.', { exact: true })).toBeVisible()
      await expect(page.locator('[data-economic-state]')).toContainText('Betalningen är registrerad som direkt betald försäljning.')
    }
    checks.push(mode + ':actual-invoice-component/receipt/wait/duplicate')
    await page.screenshot({ path: `${dir}/${mode}.png`, fullPage: true })
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  await writeFile(dir + '/result.json', JSON.stringify({ checks, errors, external, syntheticOnly: true }, null, 2))
  console.log(`PASS ${checks.length} actual invoice browser groups; ${dir}`)
} finally { await browser.close() }
