import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import { ESLint } from 'eslint'
import { buildResultNoticesPreview } from './result-notice-harness.mjs'
import { resultNoticeContracts, resultNoticeExpressions } from './result-notice-contracts.mjs'
import { confirmationWriteContracts } from './confirmation-source-contracts.mjs'

const start = 'coverage/kan153-7B/start-b6ec2707-e98b-4ace-9dc4-9f1462d8efc4'
const dir = 'coverage/kan153-7B/check-' + randomUUID()
await mkdir(dir, { recursive: true })
const checks = [], errors = [], external = []
const files = ['src/app/page.tsx', ...['EconomicActionNotice', 'ProfileSettings', 'SubscribeButton', 'Kontoplan', 'Momsrapport', 'TransactionTable', 'CustomerInvoicesPanel', 'FixedAssetsPanel', 'SupplierYearEndPanel', 'AnnualDepreciationFeedback', 'SieUndoReviewFeedback', 'SieImportModal', 'CorrectionYearRecovery', 'VatPeriodCreationPanel'].map(n => 'src/components/' + n + '.tsx')]

// Frozen from the pre-7B working sources, not the much older HEAD. No user data.
const expected = JSON.parse(await readFile('tests/fixtures/resultNoticeContracts.json', 'utf8'))
// Original pre-7B fixture stays immutable. Only these six exact, previously
// approved sources have a separately reviewable full-expression successor.
const approved = JSON.parse(await readFile('tests/fixtures/resultNoticeApprovedChanges.json','utf8'))
const hash = b => createHash('sha256').update(b).digest('hex')
assert.equal(hash(await readFile('tests/fixtures/resultNoticeContracts.json')),approved.originalFixtureSha256)
assert.deepEqual(Object.keys(approved.changes).sort(),['src/app/page.tsx',...['ProfileSettings','Kontoplan','Momsrapport','CustomerInvoicesPanel','FixedAssetsPanel'].map(n=>'src/components/'+n+'.tsx')].sort())
const confirmedWrites = JSON.parse(await readFile('tests/fixtures/confirmationWrites.json','utf8'))
for (const [file,change] of Object.entries(approved.changes)) {
  assert.deepEqual(change.before,expected[file],file+': original assertion preserved')
  assert.equal(hash(await readFile(change.approval)),change.approvalSha256,file+': historical approval evidence changed')
  const before = await readFile(start+'/'+file,'utf8')
  assert.deepEqual(resultNoticeExpressions(before,file),change.originalExpressions,file+': exact original expressions')
  assert.deepEqual(resultNoticeContracts(before,file),change.before,file+': frozen original contract')
  const now=await readFile(file,'utf8')
  assert.deepEqual(resultNoticeExpressions(now,file),change.approvedExpressions,file+': only explicit approved calls/guards')
  if(confirmedWrites.writes[file])assert.deepEqual(confirmationWriteContracts(now,file),confirmedWrites.writes[file],file+': 7C write payloads preserved')
  expected[file]=change.after
  assert.notDeepEqual(resultNoticeContracts(now+"\nif(false){supabase.rpc('synthetic-unapproved')}\n",file),expected[file],file+': unapproved call/guard addition must be rejected')
}
const eslint = new ESLint()
const lint = []
for (const file of files) {
  const after = await readFile(file, 'utf8')
  assert.deepEqual(resultNoticeContracts(after, file), expected[file], file + ': financial/storage/confirmation calls or guards changed')
  assert(!/\balert\s*\(/.test(after), file + ': browser alert retained')
  const before = await readFile(start + '/' + file, 'utf8').catch(() => null)
  if (before === null) continue // Comparative lint is local evidence, not a dependency of the portable browser regression.
  const [a] = await eslint.lintText(before, { filePath: file }), [b] = await eslint.lintText(after, { filePath: file })
  const counts = r => r.messages.reduce((map, m) => { const key = m.severity + ':' + m.ruleId; map[key] = (map[key] || 0) + 1; return map }, {})
  const old = counts(a), now = counts(b)
  const increased = Object.keys(now).filter(k => now[k] > (old[k] || 0))
  lint.push({ file, before: old, after: now, increased, messages: b.messages })
}
const fresh = await eslint.lintFiles(['src/components/ResultNotice.tsx'])
await writeFile(dir + '/lint.json', JSON.stringify({ lint, fresh }, null, 2))
assert.deepEqual(lint.filter(r => r.increased.length), [], 'New lint findings')
assert.deepEqual(fresh.flatMap(r => r.messages), [], 'New result component lint')
checks.push('15 product sources: financial/storage/confirmation call parity and no new lint')
if (process.argv.includes('--static-only')) {
  await writeFile(dir + '/result.json', JSON.stringify({ checks, errors, external, staticOnly: true }, null, 2))
  console.log(`PASS source preservation and focused lint; ${dir}`)
  process.exit(0)
}

const preview = await buildResultNoticesPreview()
await writeFile(dir + '/index.html', preview.html)
await writeFile(dir + '/bindings.json', JSON.stringify({ bindings: preview.bindings, htmlSha256: preview.htmlSha256 }, null, 2))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().url() !== 'http://result-notices.test/') { external.push(route.request().url()); return route.abort() }
      return route.fulfill({ contentType: 'text/html', body: preview.html })
    })
    // Keep host/CI execution time out of the 4.9s/5.1s boundary assertions.
    const clockStart = new Date('2026-12-29T12:00:00.000Z')
    await page.clock.install({time:clockStart})
    await page.clock.pauseAt(clockStart)
    await page.goto('http://result-notices.test/')
    await page.evaluate(() => localStorage.setItem('synthetic-preserved-attempt', 'unchanged'))
    const choose = async name => page.getByRole('button', { name, exact: true }).click()
    const toast = page.locator('[data-result-toast]')
    await choose('Profil sparad')
    await expect(toast).toContainText('Profilen är sparad.')
    await expect(page.getByRole('button', { name: 'Profil sparad', exact: true })).toBeFocused()
    assert.equal(await toast.evaluate(el => getComputedStyle(el).pointerEvents), 'none')
    await page.clock.fastForward(4900); await expect(toast).toHaveCount(1)
    await page.clock.fastForward(200); await expect(toast).toHaveCount(0)
    checks.push(width + ': five-second success, icon, no focus steal or pointer blocking')

    await choose('Bokföring klar')
    await expect(page.locator('#demo-action')).toHaveText('Uppdaterar visningen…')
    await expect(page.locator('#demo-action')).toBeDisabled()
    await page.clock.fastForward(6000); await expect(toast).toHaveCount(0)
    await expect(page.locator('#demo-result')).toContainText('VER-42')
    await choose('Slutför uppdatering')
    await expect(toast).toHaveCount(1)
    await page.clock.fastForward(5100); await expect(toast).toHaveCount(0)
    await expect(page.locator('#demo-result')).toContainText('VER-42')
    await expect(page.locator('#demo-action')).toBeEnabled()
    checks.push(width + ': wait completes before toast; permanent VER/receipt after timer')

    for (const [label, tone, expected] of [['Bekräftat fel', 'error', 'Ingen ny bokning'], ['Viktig varning', 'warning', 'preliminära'], ['Okänt bokföringsresultat', 'warning', 'samma sparade försök'], ['Bokfört men visningen misslyckades', 'warning', 'VER-42'], ['Bokfört men lagringen misslyckades', 'warning', 'VER-42'], ['Delvis genomförd lista', 'warning', 'VER-42']]) {
      await choose(label)
      await page.clock.fastForward(6100)
      await expect(toast).toHaveCount(0)
      const notice = page.locator('[data-result-kind="' + tone + '"]')
      await expect(notice).toBeVisible(); await expect(notice).toContainText(expected)
      await expect(notice).toHaveAttribute('role', 'alert')
      const style = await notice.evaluate(el => ({ color: getComputedStyle(el).color, background: getComputedStyle(el).backgroundColor, size: parseFloat(getComputedStyle(el).fontSize) }))
      assert.equal(style.color, tone === 'error' ? 'rgb(153, 27, 27)' : 'rgb(120, 53, 15)')
      assert(style.size >= 14)
      checks.push(width + ':' + label + ':persistent/accessibility/color')
    }
    await choose('Okänt bokföringsresultat')
    await choose('Återuppta samma sparade försök')
    await expect(page.locator('output')).toHaveText('1')
    await expect(page.locator('[data-result-kind="warning"]')).toBeVisible()
    checks.push(width + ': recovery requires deliberate click; timer does not clear uncertainty')

    for (const [label, button] of [['Årsavskrivning: återhämtning', 'Kontrollera bokförd årsavskrivning'], ['SIE: återhämtning', 'Kontrollera och avsluta sparat försök']]) {
      await choose(label); await page.clock.fastForward(6100)
      await expect(page.locator('[data-result-kind="warning"]')).toBeVisible()
      await expect(page.getByRole('button', { name: button, exact: true })).toBeEnabled()
      await choose(button)
      checks.push(width + ':' + label + ':actual feedback and recovery callback preserved')
    }
    await choose('Årsavskrivning: kvitto ej sparat'); await page.clock.fastForward(6100)
    await expect(toast).toHaveCount(0)
    await expect(page.locator('[data-result-kind="warning"]')).toContainText('Bokningen är bekräftad')
    await expect(page.locator('[data-result-kind="warning"]')).toContainText('VER-')
    checks.push(width + ': actual annual receipt-not-stored stays yellow with VER/check button')

    await choose('Två framgångar'); await expect(toast).toHaveCount(1)
    await expect(toast).toContainText('Andra inställningen')
    await choose('Profil sparad'); await page.clock.fastForward(4000)
    await choose('Profil sparad'); await page.clock.fastForward(1500); await expect(toast).toHaveCount(1)
    await choose('Byt provprofil'); await expect(toast).toHaveCount(0)
    checks.push(width + ': single toast, repeated success gets fresh timer; unmount/profile removes it')

    await choose('Besked i öppen dialog')
    await expect(page.locator('dialog [data-result-toast]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Stäng provdialog' })).toBeFocused()
    await page.clock.fastForward(5100)
    await expect(page.locator('dialog')).toContainText('VER-42')
    await choose('Stäng provdialog')
    checks.push(width + ': modal top layer, focus and persistent receipt')

    await choose('Väntar på svar'); await page.clock.fastForward(6100)
    await expect(page.locator('#demo-action')).toHaveText('Bokför…'); await expect(page.locator('#demo-action')).toBeDisabled()
    await expect(page.locator('[data-result-kind="pending"]')).toContainText('Att stänga vyn avbryter inte')
    await expect(page.locator('output')).toHaveText('3')
    assert.equal(await page.evaluate(() => localStorage.getItem('synthetic-preserved-attempt')), 'unchanged')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    for (const scope of ['sl-invoices', 'sl-vat', 'sl-assets']) {
      await page.getByLabel('Panelstil').selectOption(scope)
      await choose('Bokfört men visningen misslyckades')
      await expect(page.locator('[data-result-kind="warning"]')).toBeVisible()
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), scope + ': overflow')
      assert.equal(await page.locator('[data-result-kind="warning"] p').first().evaluate(el => getComputedStyle(el).display), 'block')
    }
    await page.getByLabel('Panelstil').selectOption('')
    await choose('Väntar på svar')
    await page.screenshot({ path: `${dir}/${width}-pending.png`, fullPage: true })
    await choose('Bokfört men visningen misslyckades')
    await page.screenshot({ path: `${dir}/${width}-refresh-warning.png`, fullPage: true })
    await choose('Profil sparad')
    await page.screenshot({ path: `${dir}/${width}-success-toast.png`, fullPage: true })
    checks.push(width + ': pending button, no timer-driven callback/storage change, invoice/VAT/asset styles and no overflow')
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  console.log(`PASS ${checks.length} groups; ${dir}`)
} finally {
  await writeFile(dir + '/result.json', JSON.stringify({ checks, errors, external, syntheticOnly: true }, null, 2))
  await browser.close()
}
