import {planFor} from '../tests/fixtures/correctionReview.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import ts from 'typescript'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { correctionYearApp, correctionYearClient } from '../tests/fixtures/correctionYear.mjs'
const source = await readFile('src/app/page.tsx', 'utf8')
const tree = ts.createSourceFile('page.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const handlers = []
function visit(n) { if (ts.isFunctionDeclaration(n) && ['getCorrectionAvailability', 'getEditAvailability', 'handleDelete', 'handleLockYear', 'runCorrectionYear'].includes(n.name?.text)) handlers.push(n.getText(tree)); ts.forEachChild(n, visit) }
visit(tree); assert.equal(handlers.length, 5)
const app = correctionYearApp.replace('__HANDLERS__', handlers.join('\n') + "\nwindow.callCorrection=()=>handleDelete({id:TX,description:'Syntetisk bokning'});window.callYear=()=>handleLockYear();")
const bundle = await build({ stdin: { contents: app, loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'synthetic-only', setup(b) {
  b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: 'client', namespace: 'synthetic' }))
  b.onLoad({ filter: /.*/, namespace: 'synthetic' }, () => ({ contents: correctionYearClient, loader: 'js' }))
} }] })
const js = bundle.outputFiles[0].text
assert(!js.includes('supabase.co')); assert(!js.includes('SUPABASE_SERVICE_ROLE'))
const A = '00000000-0153-4000-8000-000000000001', B = '00000000-0153-4000-8000-000000000002', TX = '00000000-0153-4000-8000-000000000003'
const dir = 'coverage/kan153-3F1/browser-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
const states = new Map(), writes = [], reads = [], effects = [], holds = [], checks = [], errors = [], external = []
async function open(profile, scenario) {
  const context = await chromium.launchPersistentContext(path.resolve(dir, profile), { channel: 'chrome', headless: true, viewport: { width: 390, height: 900 } })
  const stateFor = owner => { const key = scenario + ':' + owner; if (!states.has(key)) states.set(key, {}); return states.get(key) }
  await context.exposeBinding('synthetic3fRead', async (_source, q) => {
    throw Error('Unbound status read forbidden: ' + q.table)
  })
  await context.exposeBinding('synthetic3fRpc', async ({ page }, call) => {
    if (call.name === 'get_correction_year_protocol_kan153') return { data: 'kan153-correction-year-v2', error: null }
    const mode = await page.evaluate(() => window.fx.mode)
    const reviewed = ['confirm_correction_review','resolve_correction_review'].includes(call.name)
    const state = stateFor(call.owner), a = { ...call.args, ...(reviewed ? {p_action:'correction'} : {}) }, legacy = a.p_legacy === true
    state.receipts ??= new Map()
    const bound = extra => ({ attempt_protocol: 'kan153-correction-year-v2', attempt_user: call.owner,
      attempt_key: a.p_key, attempt_action: a.p_action, attempt_target: a.p_target,
      attempt_closed: true, attempt_legacy: legacy, ...(reviewed ? {review_contract:'correction-review-v1',attempt_request:{action:'correction',target:a.p_target,legacy:false,review_version:1,expected_review:a.p_expected_review},...(extra.success?{package:[{transaction_id:TX,ver_nr:42,corrects_ver_nr:a.p_target.verNr,date:a.p_expected_review.bookings[0].date}]}:{})} : {}), ...extra })
    if (['resolve_correction_year_attempt_kan153','resolve_correction_review'].includes(call.name)) {
      reads.push({ scenario, ...call })
      const saved = state.receipts.get(a.p_key)
      if (saved) return { data: { ...saved, idempotent_replay: true }, error: null }
      const found = a.p_action === 'correction' ? state.correction : state.year
      const data = legacy ? bound({ success: false, outcome: 'legacy_closed', legacy_state: state.review ? 'review_required' : found ? 'effect_present' : 'effect_absent',
        message: found ? 'Det äldre försöket är avslutat. En rättelse eller ett lås finns. Det går inte att avgöra om det skapades av just detta försök.' : state.review ? 'Det äldre försöket är avslutat. Originalunderlaget behöver granskas separat.' : 'Det äldre försöket är avslutat. Ingen åtgärd finns. Sena äldre anrop är spärrade.' })
        : bound({ success: false, outcome: 'rejected', message: 'Det sparade försöket är avslutat. Ingen åtgärd genomfördes med denna försöksnyckel.' })
      state.receipts.set(a.p_key, data)
      return { data, error: null }
    }
    assert(['perform_correction_year_attempt_kan153','confirm_correction_review'].includes(call.name))
    writes.push({ scenario, ...call })
    const saved = state.receipts.get(a.p_key)
    if (saved) return { data: saved, error: null }
    if (mode === 'hold') await new Promise(resolve => holds.push(resolve))
    const found = a.p_action === 'correction' ? state.correction : state.year
    let data
    if (mode === 'reject' || found) data = bound({ success: false, outcome: 'rejected', message: found ? 'Målet är redan rättat eller låst.' : 'Syntetisk moms- eller årslåsspärr. Inget har bokförts.', details: mode === 'reject' ? 'KAN124_TARGET_REVIEW' : '' })
    else {
      if (a.p_action === 'correction') state.correction = true
      else state.year = true
      effects.push({ scenario, ...call })
      data = bound(a.p_action === 'correction'
        ? { success: true, outcome: 'succeeded', transaction_id: TX, ver_nr: 42, corrects_ver_nr: a.p_target.verNr }
        : { success: true, outcome: 'succeeded', year: a.p_target.year, closed_at: '2026-01-02T00:00:00Z' })
    }
    state.receipts.set(a.p_key, data)
    if (mode === 'lost') throw Error('Syntetiskt förlorat svar efter commit')
    return { data, error: null, status: 200 }
  })
  async function prepare(page) {
    page.on('pageerror', e => errors.push(e.message))
    page.on('dialog', d => d.type() === 'confirm' ? d.accept() : d.dismiss())
    await page.route('**/*', route => {
      if (route.request().url() === 'http://127.0.0.1:3167/') return route.fulfill({ contentType: 'text/html', body: '<html lang="sv"><meta charset="utf-8"><div id="root"></div></html>' })
      external.push(route.request().url()); return route.abort()
    })
    // The inline app must run after the root has been parsed.
    await page.route('http://127.0.0.1:3167/', route => route.fulfill({ contentType: 'text/html', body: '<html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script>window.fx={mode:"success",refreshes:0};</script><script>' + js.replaceAll('</script', '<\\/script') + '</script></html>' }))
    await page.goto('http://127.0.0.1:3167/')
    await expect(page.locator('[data-owner]')).toHaveText(A)
    return page
  }
  return { context, stateFor, page: async () => prepare(await context.newPage()) }
}
const button = (p, kind) => p.getByRole('button', { name: kind === 'correction' ? 'Rätta VER-3' : 'Lås år', exact: true })
const invoke = (p, kind) => p.evaluate(kind => kind === 'correction' ? window.callCorrection() : window.callYear(), kind)
const notice = p => p.locator('[data-economic-state]')
async function confirmYear(p,kind){if(kind==='yearLock'){const d=p.getByRole('dialog',{name:/Lås bokföringsår/});await expect(d).toBeVisible();await d.getByRole('button',{name:/^Lås bokföringsår/}).click()}}
async function clickAction(p,kind){await button(p,kind).click();await confirmYear(p,kind)}
for (const kind of (process.argv.includes('--guards-only') ? [] : ['correction', 'yearLock'])) {
  {
    const scenario = kind + '-result-save-failed', browser = await open(scenario, scenario), page = await browser.page()
    try {
      await page.evaluate(() => {
        const set = Storage.prototype.setItem; let saves = 0
        Storage.prototype.setItem = function(k, v) {
          if (k.startsWith('sololedger.correctionYear.') && ++saves > 1) throw Error('Synthetic receipt storage denied')
          return set.call(this, k, v)
        }
      })
      await clickAction(page, kind)
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      await expect(notice(page)).toContainText('kunde inte sparas')
      await expect(button(page, kind)).toBeDisabled()
      await page.reload(); await expect(notice(page)).toHaveAttribute('data-economic-state', 'unknown')
      await expect(button(page, kind)).toBeDisabled()
      await page.getByRole('button', { name: 'Kontrollera och avsluta sparat försök' }).click()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      await expect(button(page, kind)).toBeEnabled()
      assert.equal(writes.filter(w => w.scenario === scenario).length, 1)
      checks.push(kind + ':receipt-save-failure-preserves-visible-success-and-durable-block')
    } finally { await browser.context.close() }
  }
  {
    const scenario = kind + '-normal', browser = await open(scenario, scenario), page = await browser.page()
    try {
      await page.evaluate(() => { window.fx.mode = 'hold'; window.fx.failRefresh = true })
      await expect(button(page, kind)).toBeEnabled()
      await page.evaluate(kind => { const send = kind === 'correction' ? window.callCorrection : window.callYear; void send(); void send() }, kind);await confirmYear(page,kind)
      await expect.poll(() => writes.filter(w => w.scenario === scenario).length).toBe(1)
      const peer = await browser.page()
      await expect(button(peer, kind)).toBeDisabled()
      await invoke(peer, kind)
      await invoke(page, kind); assert.equal(writes.filter(w => w.scenario === scenario).length, 1)
      if (kind === 'yearLock') await page.getByRole('button', { name: 'Byt till 2024' }).click()
      holds.shift()()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      if (kind === 'yearLock') { await expect(page.locator('[data-year]')).toHaveText('2024'); await expect(page.locator('[data-locked]')).toHaveText('false'); await expect(notice(page)).toContainText('2025') }
      await expect.poll(() => page.evaluate(() => window.fx.refreshes)).toBe(1)
      await page.reload(); await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      await clickAction(page, kind); await expect(notice(page)).toHaveAttribute('data-economic-state', 'rejected')
      assert.equal(effects.filter(w => w.scenario === scenario).length, 1)
      checks.push(kind + ':direct-success-display-failure-reload-no-repeat-original-year')
    } finally { await browser.context.close() }
  }
  {
    const scenario = kind + '-lost'; let browser = await open(scenario, scenario), page = await browser.page()
    try {
      await page.evaluate(() => { window.fx.mode = 'lost' })
      await clickAction(page, kind); await expect(notice(page)).toHaveAttribute('data-economic-state', 'unknown')
      await page.getByRole('button', { name: 'Byt till 2024' }).click()
      await expect(button(page, kind)).toBeDisabled()
      const peer = await browser.page(); await expect(button(peer, kind)).toBeDisabled()
      await peer.getByRole('button', { name: 'Användare B' }).click()
      await expect(notice(peer)).toHaveCount(0); await expect(button(peer, kind)).toBeEnabled()
      await peer.getByRole('button', { name: 'Användare A' }).click(); await expect(button(peer, kind)).toBeDisabled()
      await page.screenshot({ path: path.resolve(dir, scenario + '.png'), fullPage: true })
      await browser.context.close(); browser = await open(scenario, scenario); page = await browser.page()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'unknown')
      await page.getByRole('button', { name: 'Byt till 2024' }).click()
      await page.getByRole('button', { name: 'Kontrollera och avsluta sparat försök' }).click()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      await expect(button(page, kind)).toBeEnabled()
      const ownReads = reads.filter(r => r.scenario === scenario)
      assert(ownReads.every(r => ['resolve_correction_year_attempt_kan153','resolve_correction_review'].includes(r.name) && (kind === 'yearLock' ? r.args.p_target.year === 2025 : r.args.p_target.transactionId === TX && r.args.p_target.verNr === 3)))
      assert.equal(writes.filter(w => w.scenario === scenario).length, 1)
      checks.push(kind + ':lost-response-status-reload-browser-restart-tabs-owner-isolation')
    } finally { await browser.context.close() }
  }
  {
    const scenario = kind + '-absent', browser = await open(scenario, scenario), page = await browser.page()
    try {
      // Persist an interruption-before-dispatch marker via a storage failure at
      // the service boundary (Auth cannot validate the session).
      await page.evaluate(() => { window.fx.sessionOwner = '00000000-0153-4000-8000-000000000002' })
      await clickAction(page, kind); await expect(notice(page)).toHaveAttribute('data-economic-state', 'unknown')
      await page.evaluate(() => { window.fx.sessionOwner = window.fx.owner })
      await page.getByRole('button', { name: 'Kontrollera och avsluta sparat försök' }).click()
      await expect(notice(page)).toContainText('Ingen åtgärd genomfördes med denna försöksnyckel'); await expect(button(page, kind)).toBeEnabled()
      assert.equal(writes.filter(w => w.scenario === scenario).length, 0)
      await clickAction(page, kind); await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      assert.equal(effects.filter(w => w.scenario === scenario).length, 1)
      checks.push(kind + ':closed-key-without-effect-allows-fresh-confirmed-attempt')
    } finally { await browser.context.close() }
  }
  {
    const scenario = kind + '-rejected', browser = await open(scenario, scenario), page = await browser.page()
    try {
      await page.evaluate(() => { window.fx.mode = 'reject' })
      await clickAction(page, kind); await expect(notice(page)).toHaveAttribute('data-economic-state', 'rejected')
      await expect(notice(page)).toContainText('Syntetisk moms- eller årslåsspärr')
      if (kind === 'correction') {
        const dialog = page.getByRole('dialog'); await expect(dialog).toContainText('VER-3 · Syntetisk bokning')
        await dialog.getByRole('button', { name: 'Stäng', exact: true }).click()
      }
      await expect(button(page, kind)).toBeEnabled()
      checks.push(kind + ':confirmed-rejection-preserves-reason-and-existing-dialog')
    } finally { await browser.context.close() }
  }
  {
    const scenario = kind + '-late', browser = await open(scenario, scenario), page = await browser.page()
    try {
      await page.evaluate(() => { window.fx.mode = 'hold' })
      await clickAction(page, kind); await expect.poll(() => writes.filter(w => w.scenario === scenario).length).toBe(1)
      await page.getByRole('button', { name: 'Användare B' }).click(); holds.shift()()
      await expect(notice(page)).toHaveCount(0); await expect(button(page, kind)).toBeEnabled()
      await page.getByRole('button', { name: 'Användare A' }).click()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'unknown')
      await page.getByRole('button', { name: 'Kontrollera och avsluta sparat försök' }).click()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'succeeded')
      assert(writes.filter(w => w.scenario === scenario).every(w => w.owner === A))
      checks.push(kind + ':late-A-response-hidden-under-B-A-remains-blocked')
    } finally { await browser.context.close() }
  }
  for (const legacyState of ['effect_present', 'effect_absent', 'review_required']) {
    const scenario = kind + '-legacy-' + legacyState, browser = await open(scenario, scenario), page = await browser.page()
    try {
      const state = browser.stateFor(A)
      if (legacyState === 'effect_present') state[kind === 'correction' ? 'correction' : 'year'] = true
      if (legacyState === 'review_required') state.review = true
      await page.evaluate(({ owner, kind, tx }) => {
        const target = kind === 'correction' ? { kind, transactionId: tx, verNr: 3 } : { kind, year: 2025 }
        localStorage.setItem('sololedger.correctionYear.v1.' + owner, JSON.stringify({ version: 1, userId: owner, id: crypto.randomUUID(), target, outcome: { kind: 'unknown', message: 'Äldre oklart försök.' } }))
        window.dispatchEvent(new Event('storage'))
      }, { owner: A, kind, tx: TX })
      await expect(button(page, kind)).toBeDisabled()
      await page.getByRole('button', { name: 'Kontrollera och avsluta sparat försök' }).click()
      await expect(notice(page)).toHaveAttribute('data-economic-state', 'rejected')
      await expect(notice(page)).toContainText('Det äldre försöket är avslutat')
      await expect(button(page, kind)).toBeEnabled()
      assert.equal(writes.filter(w => w.scenario === scenario).length, 0)
      assert(reads.filter(r => r.scenario === scenario).every(r => r.args.p_legacy === true))
      await page.reload(); await expect(notice(page)).toContainText('Det äldre försöket är avslutat')
      if (legacyState === 'effect_present') await expect(notice(page)).toContainText('Det går inte att avgöra')
      checks.push(kind + ':legacy-close:' + legacyState + ':no-resend-no-false-success')
    } finally { await browser.context.close() }
  }
}
{
  const scenario = 'guards', browser = await open(scenario, scenario), page = await browser.page()
  try {
    for (const flag of ['locked', 'system']) {
      await page.evaluate(flag => { window.fx[flag] = true; window.forceSyntheticRender() }, flag)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
      await invoke(page, 'correction')
      await page.evaluate(flag => { window.fx[flag] = false; window.forceSyntheticRender() }, flag)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
    }
    await page.evaluate(() => { window.fx.dateBlocked = true }); await invoke(page, 'yearLock')
    assert.equal(writes.filter(w => w.scenario === scenario).length, 0)
    await page.evaluate(() => { localStorage.setItem('sololedger.correctionYear.v1.' + window.fx.owner, '{'); window.dispatchEvent(new Event('storage')) })
    await expect(button(page, 'correction')).toBeDisabled(); await expect(button(page, 'yearLock')).toBeDisabled()
    checks.push('existing-client-guards-and-corrupt-storage-zero-writes')
  } finally { await browser.context.close() }
}
assert.deepEqual(errors, []); assert.deepEqual(external, [])
await writeFile(dir + '/result.json', JSON.stringify({ checks, count: checks.length, writes, reads, effects, errors, external, syntheticOnly: true }, null, 2))
console.log(`PASS ${checks.length} real-handler/hook/service browser chains; ${dir}`)
