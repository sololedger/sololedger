import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { ESLint } from 'eslint'
import { buildOverviewDetailPreview, overviewStart, beforeOverviewFixture } from './overview-detail-harness.mjs'

const dir = 'coverage/kan153-7D/check-' + randomUUID()
await mkdir(dir, { recursive: true })
const checks = [], errors = [], external = []
const source = await readFile('src/components/OverviewCards.tsx', 'utf8'), before = await readFile(beforeOverviewFixture, 'utf8')
const calculationBlock = text => text.slice(text.indexOf('  const bankHistory ='), text.indexOf('  return (')).replaceAll('Rättelse – visas för kontroll', 'Rättelse - visas för kontroll').replaceAll('\r\n', '\n')
assert.equal(calculationBlock(source), calculationBlock(before), 'Overview calculations/classification changed')
const oldInvoice = await readFile(overviewStart + '/src/components/CustomerInvoicesPanel.tsx', 'utf8').catch(() => null)
if (oldInvoice) assert.equal((await readFile('src/components/CustomerInvoicesPanel.tsx', 'utf8')).replace('Kvar att bokföra', 'Kundfordran kvar').replace('>Belopp att bokföra</p>', '>Summa</p>'), oldInvoice, 'Invoice change exceeds approved copy')
const eslint = new ESLint(), lint = []
for (const file of ['src/components/OverviewCards.tsx', 'src/components/CustomerInvoicesPanel.tsx', 'src/components/SieImportDialogFrame.tsx']) {
  const original = await readFile(overviewStart + '/' + file, 'utf8').catch(() => null)
  if (!original) continue
  const [a] = await eslint.lintText(original, { filePath: file }), [b] = await eslint.lintFiles([file])
  const counts = r => r.messages.reduce((m, n) => { const key = n.severity + ':' + n.ruleId; m[key] = (m[key] || 0) + 1; return m }, {})
  const old = counts(a), now = counts(b)
  lint.push({ file, before: old, after: now, increased: Object.keys(now).filter(k => now[k] > (old[k] || 0)), messages: b.messages })
}
const fresh = await eslint.lintFiles(['src/components/OverviewDetailDialog.tsx'])
await writeFile(dir + '/lint.json', JSON.stringify({ lint, fresh }, null, 2))
assert.deepEqual(lint.filter(r => r.increased.length), [])
assert.deepEqual(fresh.flatMap(r => r.messages), [])
checks.push('Source: unchanged calculation block, invoice copy only, no new lint')
const preview = await buildOverviewDetailPreview()
await writeFile(dir + '/index.html', preview.html)
await writeFile(dir + '/bindings.json', JSON.stringify(preview.bindings, null, 2))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const kinds = ['bank', 'skatt', 'moms', 'resultat']
const cases = { bank: ['normal', 'long', 'empty'], skatt: ['normal', 'tax-review', 'missing-tax', 'result-review'], moms: ['normal', 'refund', 'zero', 'vat-review'], resultat: ['normal', 'result-review'] }
const normalize = text => text.replace(/\s+/g, ' ').trim()
async function compareContent(page) {
  const expected = await page.locator('#before-overview .fixed > div').evaluate(el => {
    const clone = el.cloneNode(true); clone.querySelector('button[aria-label="Stäng"]')?.remove(); clone.querySelector('h2')?.remove()
    return clone.textContent.replaceAll('Rättelse - visas för kontroll', 'Rättelse – visas för kontroll').replaceAll('Verksamhetens Resultat', 'Bokfört resultat')
  })
  assert.equal(normalize(await page.locator('[data-overview-content]').textContent()), normalize(expected), 'Detail body differs from accepted before version')
}
try {
  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => { if (route.request().url() !== 'http://127.0.0.1:3198/') { external.push(route.request().url()); return route.abort() } return route.fulfill({ contentType: 'text/html', body: preview.html }) })
    await page.goto('http://127.0.0.1:3198/')
    await page.evaluate(() => { localStorage.setItem('synthetic-preserved-attempt', 'unchanged'); window.alert = window.confirm = window.prompt = () => { throw Error('Native dialog forbidden') } })
    const cards = page.locator('#actual-overview button[aria-haspopup="dialog"]')
    for (const [index, kind] of kinds.entries()) for (const scenario of cases[kind]) {
      await page.getByLabel('Provfall', { exact: true }).selectOption(scenario)
      const snapshot = await page.evaluate(() => window.overviewFixture.snapshot())
      const card = cards.nth(index)
      const oldClasses = await page.locator('#before-overview .sl-section-shell button').nth(index).getAttribute('class')
      assert.equal(await card.getAttribute('class'), oldClasses, 'Approved overview card design changed')
      await card.click()
      const dialog = page.getByRole('dialog'), close = dialog.getByRole('button', { name: 'Stäng', exact: true })
      await expect(dialog).toHaveCount(1); await expect(dialog).toBeVisible(); await expect(close).toBeFocused()
      await expect(card).toHaveAttribute('aria-expanded', 'true')
      await expect(dialog).toHaveAttribute('aria-labelledby', /.+/)
      await compareContent(page)
      const body = page.getByRole('region', { name: 'Detaljinnehåll', exact: true })
      await page.keyboard.press('Tab'); await expect(body).toBeFocused()
      await page.keyboard.press('Shift+Tab'); await expect(close).toBeFocused()
      if (scenario === 'normal') await page.screenshot({ path: `${dir}/${width}-${kind}.png`, fullPage: false })
      const bounds = await close.boundingBox(); assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1 && bounds.y + bounds.height <= 900)
      assert(await body.locator('p').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 14))
      await close.click(); await expect(dialog).toHaveCount(0); await expect(card).toBeFocused()
      await card.press('Enter'); await expect(dialog).toBeVisible()
      await page.mouse.click(1, 1); await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(card).toBeFocused()
      await expect(card).toHaveAttribute('aria-expanded', 'false')
      assert.equal(await page.evaluate(() => window.overviewFixture.snapshot()), snapshot, 'Read-only interaction mutated input')
      checks.push(`${width}:${kind}:${scenario}:before-content/keyboard/focus/close/escape/read-only/card-design`)
    }
    await page.getByLabel('Provfall', { exact: true }).selectOption('normal')
    await cards.nth(0).click()
    const toggle = page.getByRole('button', { name: /Visa bokföringsrättelser/ })
    await toggle.click()
    await page.locator('#before-overview .fixed button').filter({ hasText: /Visa bokföringsrättelser/ }).evaluate(el => el.click())
    await expect(page.getByRole('button', { name: 'Dölj bokföringsrättelser' })).toHaveAttribute('aria-pressed', 'true')
    await compareContent(page)
    await expect(page.locator('[data-overview-content]')).toContainText('VER-4')
    await expect(page.locator('[data-overview-content]')).toContainText('VER-5')
    await page.getByRole('button', { name: 'Stäng', exact: true }).click(); await cards.nth(0).click()
    await expect(page.getByRole('button', { name: 'Dölj bokföringsrättelser' })).toBeVisible()
    await page.keyboard.press('Escape')
    checks.push(width + ': bank correction toggle and retained state, original/reversal audit rows')

    const summary = page.locator('[data-invoice-summary]')
    await expect(summary.getByText('Kvar att bokföra', { exact: true })).toBeVisible()
    await expect(summary.getByText('Belopp att bokföra', { exact: true })).toBeVisible()
    const boxes = summary.locator('.grid > div')
    await expect(boxes.nth(0)).toContainText('2'); await expect(boxes.nth(1)).toContainText('1'); await expect(boxes.nth(2)).toContainText(/1\s*250 kr/)
    await page.getByRole('button', { name: 'Simulera att återstående kundfordran redan är bokförd' }).click()
    await expect(boxes.nth(0)).toContainText('2'); await expect(boxes.nth(1)).toContainText('0'); await expect(boxes.nth(2)).toContainText('0 kr')
    assert.equal(await summary.getByText('Kundfordran kvar', { exact: true }).count(), 0)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.equal(await page.evaluate(() => localStorage.getItem('synthetic-preserved-attempt')), 'unchanged')
    await page.screenshot({ path: `${dir}/${width}-invoice-copy.png`, fullPage: false })
    checks.push(width + ': actual invoice summary text and original candidate/count/amount rules')

    await page.setViewportSize({ width, height: 480 })
    await page.getByLabel('Provfall', { exact: true }).selectOption('long')
    await cards.nth(0).click()
    const rows = page.getByRole('region', { name: 'Bokförda bankrader', exact: true })
    assert(await rows.evaluate(el => el.scrollHeight > el.clientHeight))
    await rows.focus(); await page.keyboard.press('PageDown')
    await expect.poll(() => rows.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    const closeBox = await page.getByRole('dialog').getByRole('button', { name: 'Stäng', exact: true }).boundingBox()
    assert(closeBox && closeBox.y >= 0 && closeBox.y + closeBox.height <= 480)
    await page.screenshot({ path: `${dir}/${width}x480-bank-scroll.png`, fullPage: false })
    await page.keyboard.press('Escape')
    checks.push(width + ': short viewport, keyboard-scrolled bank history and visible footer')
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  console.log(`PASS ${checks.length} groups; ${dir}`)
} finally {
  await writeFile(dir + '/result.json', JSON.stringify({ checks, errors, external, syntheticOnly: true }, null, 2))
  await browser.close()
}
