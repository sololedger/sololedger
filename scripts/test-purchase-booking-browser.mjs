import assert from 'node:assert/strict'
import path from 'node:path'
import ts from 'typescript'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { purchaseApp, purchaseReads, purchaseClient } from '../tests/fixtures/purchaseBooking.mjs'

const home = await readFile('src/app/page.tsx', 'utf8')
const tree = ts.createSourceFile('page.tsx', home, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
let handler
function visit(n) { if (ts.isFunctionDeclaration(n) && n.name?.text === 'runForeignPurchase') handler = n.getText(tree); ts.forEachChild(n, visit) }
visit(tree); assert(handler)
const bundle = await build({ stdin: { contents: purchaseApp.replace('__FOREIGN_HANDLER__', handler), loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'synthetic-purchase-boundaries', setup(b) {
  b.onResolve({ filter: /^real-purchase-service$/ }, () => ({ path: path.resolve('src/lib/accountingService.ts') }))
  b.onResolve({ filter: /accountingService$/ }, () => ({ path: 'reads', namespace: 'synthetic' }))
  b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: 'client', namespace: 'synthetic' }))
  b.onLoad({ filter: /.*/, namespace: 'synthetic' }, args => ({ contents: args.path === 'reads' ? purchaseReads : purchaseClient, loader: 'ts', resolveDir: process.cwd() }))
} }] })
const js = bundle.outputFiles[0].text
assert(!js.includes('supabase.co')); assert(!js.includes('SUPABASE_SERVICE_ROLE'))
const dir = 'coverage/kan153-3E/purchase-browser-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
const A = '00000000-0153-4000-8000-000000000001', B = '00000000-0153-4000-8000-000000000002'
const marker = owner => 'sololedger.purchaseBooking.v1.' + owner
const receipts = new Map(), calls = [], held = [], errors = [], external = [], checks = []
let journalWrites = 0
async function openContext(profile, kind) {
  const context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 1000 } })
  await context.exposeBinding('syntheticPurchaseRpc', async (_source, call) => {
    calls.push(call)
    if (call.name === 'close_purchase_attempt_kan153') {
      const p = call.args.p_payload, name = call.args.p_kind === 'asset' ? 'book_fixed_asset_acquisition_atomic' : 'book_vat_v2_eu_service_reverse_charge_atomic'
      const saved = receipts.get(call.owner + ':' + name + ':' + p.idempotency_key)
      if (saved) return { data: { ...saved.data, idempotent_replay: true }, error: null }
      return { data: { success: false, outcome: 'rejected', attempt_closed: true, attempt_user: call.owner,
        attempt_key: p.idempotency_key, attempt_kind: call.args.p_kind, attempt_request: p }, error: null }
    }
    if (call.mode === 'hold') await new Promise(resolve => held.push(resolve))
    if (call.mode === 'reject') return { data: null, error: { code: '23514', message: 'Synthetic rejection' } }
    const p = call.args.p_payload, key = call.owner + ':' + call.name + ':' + p.idempotency_key
    let saved = receipts.get(key)
    if (saved) assert.deepEqual(p, saved.payload, 'exact payload on replay')
    else {
      journalWrites++
      saved = { payload: structuredClone(p), data: {review_contract:call.name.includes('fixed_asset')?'fixed-asset-review-v1':'foreign-review-v1',attempt_user:call.owner,attempt_key:p.idempotency_key,attempt_kind:call.name.includes('fixed_asset')?'asset':'foreign',attempt_request:structuredClone(p), success: true, idempotent_replay: false, ver_nr: journalWrites,
        transaction_id: crypto.randomUUID(), ...(call.name.includes('fixed_asset')
          ? { asset_id: crypto.randomUUID(), decision_type: 'immediate_expense_small_value', reclassification_amount: 0 }
          : { vat_audit_snapshot_id: crypto.randomUUID() }) } }
      receipts.set(key, saved)
    }
    if (call.mode === 'lost') throw Error('Synthetic response lost after commit')
    return { data: { ...saved.data, idempotent_replay: !!receipts.get(key) && calls.filter(c => c.owner === call.owner && c.args.p_payload.idempotency_key === p.idempotency_key).length > 1 }, error: null }
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== 'https://purchase.test' || url.pathname !== '/') { external.push(route.request().url()); return route.abort() }
    return route.fulfill({ contentType: 'text/html', body: '<html lang="sv"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div></html>' })
  })
  async function page() {
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(e.message))
    page.on('dialog', dialog => dialog.accept())
    await page.goto('https://purchase.test/?kind=' + kind)
    await page.evaluate(() => { window.fx = { mode: 'normal', owner: '00000000-0153-4000-8000-000000000001' } })
    await page.addScriptTag({ content: js })
    return page
  }
  return { context, page }
}
async function fill(page, kind, description = 'Syntetiskt A hemligt köp') {
  if (kind === 'asset') {
    if (await page.locator('.asset-acquisition').getAttribute('open') === null) await page.locator('.asset-acquisition>summary').click()
    await page.getByLabel('Datum', { exact: true }).fill('2026-12-22')
    await page.getByLabel('Beskrivning', { exact: true }).fill(description)
    await page.getByLabel('Belopp inkl. moms', { exact: true }).fill('125')
    await page.getByRole('radio', { name: 'Fristående köp', exact: true }).check()
  } else {
    await page.getByLabel('Beskrivning', { exact: true }).fill(description)
    await page.getByLabel('Belopp', { exact: true }).fill('100')
  }
}
const book = (page, kind) => page.getByRole('button', { name: kind === 'asset' ? 'Granska inventarieköp' : 'Bokför utlandsköp', exact: true })
async function submitReviewed(page,kind){const before=calls.length;await book(page,kind).click();await expect(page.getByRole('dialog')).toBeVisible();assert.equal(calls.length,before,'review does not submit');await page.getByRole('dialog').getByRole('button',{name:'Bekräfta och bokför',exact:true}).click()}
for (const kind of ['foreign', 'asset']) {
  const profile = path.resolve(dir, kind + '-isolated-browser-profile')
  let browser = await openContext(profile, kind)
  let page = await browser.page()
  try {
    await fill(page, kind)
    await expect(book(page, kind)).toBeEnabled()
    const before = calls.length
    await page.evaluate(() => {
      window.originalSetItem = Storage.prototype.setItem
      Storage.prototype.setItem = function(key, value) { if (key.startsWith('sololedger.purchaseBooking.v1.')) throw Error('Synthetic quota'); return window.originalSetItem.call(this, key, value) }
    })
    await submitReviewed(page,kind)
    await expect(page.getByText('Köpförsöket kunde inte sparas säkert. Ingen bokning skickades.', { exact: true })).toBeVisible()
    assert.equal(calls.length, before)
    await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem; window.fx.mode = 'lost' })
    await submitReviewed(page,kind)
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toBeVisible()
    await expect(page.locator('[data-observer]')).toHaveText(kind)
    const original = await page.evaluate(key => localStorage.getItem(key), marker(A))
    assert(original); const attempt = JSON.parse(original)
    assert.equal(attempt.kind, kind)
    await page.reload()
    await page.evaluate(() => { window.fx = { mode: 'normal', owner: '00000000-0153-4000-8000-000000000001' } })
    await page.addScriptTag({ content: js })
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toBeVisible()
    assert.equal(await page.evaluate(key => localStorage.getItem(key), marker(A)), original)
    await browser.context.close()
    browser = await openContext(profile, kind); page = await browser.page()
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toBeVisible()
    assert.equal(await page.evaluate(key => localStorage.getItem(key), marker(A)), original)
    await page.getByRole('button', { name: 'Användare B', exact: true }).click()
    await expect(page.locator('[data-owner]')).toHaveText(B)
    await expect(page.getByText('Syntetiskt A hemligt köp', { exact: false })).toHaveCount(0)
    assert.equal(await page.getByLabel('Beskrivning', { exact: true }).inputValue(), '', 'B form must not contain A draft')
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Användare A', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toBeVisible()
    if (kind === 'foreign') await page.getByRole('button', { name: 'Ändra syntetiskt utkast' }).click()
    else {
      await fill(page, kind, 'Ändrade formuläruppgifter')
      await expect(book(page, kind)).toBeDisabled()
    }
    const second = await browser.page()
    await expect(second.getByRole('button', { name: 'Återuppta samma köpförsök' })).toBeVisible()
    const callsBefore = calls.length, entriesBefore = journalWrites
    await page.evaluate(() => { window.fx.mode = 'hold' })
    await page.getByRole('button', { name: 'Återuppta samma köpförsök' }).click()
    await expect.poll(() => calls.length).toBe(callsBefore + 1)
    await second.getByRole('button', { name: 'Återuppta samma köpförsök' }).click()
    await expect(second.getByText('Ett köpförsök hanteras i en annan flik. Vänta tills det är klart.', { exact: true })).toBeVisible()
    assert.equal(calls.length, callsBefore + 1)
    assert.deepEqual(calls.at(-1).args.p_payload, attempt.payload)
    held.shift()()
    await expect(page.locator('[data-economic-state="succeeded"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toHaveCount(0)
    await expect(second.getByRole('button', { name: 'Återuppta samma köpförsök' })).toHaveCount(0)
    assert.equal(journalWrites, entriesBefore)
    assert.equal(await page.evaluate(key => localStorage.getItem(key), marker(A)), null)
    await expect(page.locator('[data-observer]')).toHaveText('empty')
    await page.screenshot({ path: `${dir}/${kind}-receipt.png`, fullPage: true })
    checks.push(kind + ':storage-failure/lost/reload/browser-restart/edited-form/two-tabs/owner-change/exact-key/receipt')
    // A real request pinned to A may finish after B signs in. It must neither
    // clear A's marker under B's context nor publish A's receipt in B's view.
    await fill(page, kind, 'Syntetiskt A sent svar')
    await page.evaluate(() => { window.fx.mode = 'hold' })
    const lateBefore = calls.length
    await submitReviewed(page,kind)
    await expect.poll(() => calls.length).toBe(lateBefore + 1)
    const lateMarker = await page.evaluate(key => localStorage.getItem(key), marker(A))
    assert.equal(calls.at(-1).owner, A, 'request uses the verified A bearer')
    await page.evaluate(owner=>window.syntheticPurchaseLogin(owner),B) // External Auth change while the real modal is busy.
    held.shift()()
    await expect(page.locator('[data-owner]')).toHaveText(B)
    await expect(page.getByText('Syntetiskt A sent svar', { exact: false })).toHaveCount(0)
    await expect(page.locator('[data-economic-state="succeeded"]')).toHaveCount(0)
    await expect.poll(() => page.evaluate(key => localStorage.getItem(key), marker(A))).toBe(lateMarker)
    // A second tab with an obsolete A profile must not send using B's session.
    const crossTabBefore = calls.length
    await expect(second.getByRole('button', { name: 'Återuppta samma köpförsök' })).toBeVisible()
    await second.getByRole('button', { name: 'Återuppta samma köpförsök' }).click()
    await expect(second.locator('[data-economic-state="unknown"]')).toBeVisible()
    assert.equal(calls.length, crossTabBefore)
    checks.push(kind + ':pinned-owner/late-response-hidden/cross-tab-session-change')
    await second.close()
    await page.getByRole('button', { name: 'Användare A', exact: true }).click()
    await page.getByRole('button', { name: 'Kontrollera och avsluta köpförsöket', exact: true }).click()
    await expect(page.locator('[data-economic-state="succeeded"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toHaveCount(0)
    await fill(page, kind, 'Syntetiskt avslut utan bokning')
    await page.evaluate(() => { window.fx.mode = 'reject' })
    await submitReviewed(page,kind)
    await expect(page.locator('[data-economic-state="unknown"]')).toBeVisible()
    await page.getByRole('button', { name: 'Kontrollera och avsluta köpförsöket', exact: true }).click()
    await expect(page.locator('[data-economic-state="rejected"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Återuppta samma köpförsök' })).toHaveCount(0)
    checks.push(kind + ':server-close/existing-receipt-wins/confirmed-not-booked')
  } finally { await browser.context.close() }
}
{
  const profile = path.resolve(dir, 'legacy-isolated-browser-profile')
  let browser = await openContext(profile, 'foreign'), page = await browser.page()
  const before = calls.length
  try {
    await page.evaluate(() => sessionStorage.setItem('sololedger.vatV2RuntimeBooking.idempotency.v1', '{"description":"Syntetiskt äldre privat underlag"}'))
    await page.reload()
    await page.evaluate(() => { window.fx = { mode: 'normal', owner: '00000000-0153-4000-8000-000000000001' } })
    await page.addScriptTag({ content: js })
    await expect(page.getByText(/Ett äldre köpförsök behöver granskas/)).toBeVisible()
    await expect(page.getByText('Syntetiskt äldre privat underlag', { exact: false })).toHaveCount(0)
    await expect(book(page, 'foreign')).toBeDisabled()
    await browser.context.close()
    browser = await openContext(profile, 'foreign'); page = await browser.page()
    await expect(page.getByText(/Ett äldre köpförsök behöver granskas/)).toBeVisible()
    assert.equal(calls.length, before)
    checks.push('legacy:ownerless-marker-not-adopted/barrier-survives-browser-close')
  } finally { await browser.context.close() }
}
assert.deepEqual(errors, []); assert.deepEqual(external, [])
await writeFile(dir + '/result.json', JSON.stringify({ checks, calls, journalWrites, errors, external, syntheticOnly: true }, null, 2))
console.log(`PASS ${checks.length} full durable-purchase browser chains; ${dir}`)
