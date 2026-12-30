import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { ESLint } from 'eslint'
import { buildConfirmationPreview } from './confirmation-harness.mjs'
import { confirmationWriteContracts } from './confirmation-source-contracts.mjs'

const start = 'coverage/kan153-7C/start-858f307e-379a-460c-81e4-4fb65261bcda'
const dir = 'coverage/kan153-7C/check-' + randomUUID()
await mkdir(dir, { recursive: true })
const checks = [], errors = [], external = []
const files = ['src/app/page.tsx', ...['Kontoplan', 'ProfileSettings', 'Momsrapport', 'CustomerInvoicesPanel', 'SieImportDialogFrame'].map(n => 'src/components/' + n + '.tsx')]
const contracts = JSON.parse(await readFile('tests/fixtures/confirmationWrites.json', 'utf8'))
const eslint = new ESLint(), lint = []
for (const file of files) {
  const after = await readFile(file, 'utf8')
  assert.deepEqual(confirmationWriteContracts(after, file), contracts.writes[file], file + ': write arguments/payloads changed')
  assert(!/window\.confirm\(|(?<![\w.])confirm\(/.test(after), file + ': native confirm retained')
  const before = await readFile(start + '/' + file, 'utf8').catch(() => null)
  if (before === null) continue
  const [a] = await eslint.lintText(before, { filePath: file }), [b] = await eslint.lintText(after, { filePath: file })
  const count = r => r.messages.reduce((m, n) => { const k = n.severity + ':' + n.ruleId; m[k] = (m[k] || 0) + 1; return m }, {})
  const old = count(a), now = count(b)
  lint.push({ file, before: old, after: now, increased: Object.keys(now).filter(k => now[k] > (old[k] || 0)), messages: b.messages })
}
const fresh = await eslint.lintFiles(['src/hooks/useConfirmation.ts', 'src/components/ConfirmationDialog.tsx'])
await writeFile(dir + '/lint.json', JSON.stringify({ lint, fresh }, null, 2))
assert.deepEqual(lint.filter(r => r.increased.length), [], 'New lint findings')
assert.deepEqual(fresh.flatMap(r => r.messages), [], 'New confirmation code lint')
const protectedFiles = contracts.protected
for (const [file, hash] of Object.entries(protectedFiles)) assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'), hash, file)
checks.push('Six sources: unchanged write payloads and no native confirm; approved review/result files unchanged; no new lint')
if (process.argv.includes('--static-only')) { await writeFile(dir + '/result.json', JSON.stringify({ checks, staticOnly: true }, null, 2)); console.log('PASS static ' + dir); process.exit(0) }
const preview = await buildConfirmationPreview()
await writeFile(dir + '/index.html', preview.html)
await writeFile(dir + '/bindings.json', JSON.stringify(preview.bindings, null, 2))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const kinds = [
  ['small', 'Småföretagarundantaget', 'Bekräfta uppgifterna och granska bokföringen'], ['year', 'Årslås', 'Lås bokföringsår 2025'],
  ['account', 'Radera oanvänt konto', 'Radera kontot'], ['role', 'Rensa betalningskonto', 'Rensa betalningskontot'],
  ['vat', 'Inlämnad momsdeklaration', 'Bekräfta inlämnad momsdeklaration'], ['invoice', 'Fakturaredigering', 'Spara fakturans ändringar'],
]
async function newPage(width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => { if (route.request().url() !== 'http://127.0.0.1:3197/') { external.push(route.request().url()); return route.abort() } return route.fulfill({ contentType: 'text/html', body: preview.html }) })
  await page.goto('http://127.0.0.1:3197/')
  await page.evaluate(() => { window.confirm = () => { throw Error('Native confirm forbidden') }; localStorage.setItem('synthetic-preserved-attempt', 'unchanged') })
  return page
}
async function open(page, kind, label) {
  await page.getByRole('button', { name: label, exact: true }).click()
  if (kind === 'invoice') await page.getByRole('button', { name: 'Spara ändringar', exact: true }).click()
  await expect(page.locator('dialog')).toBeVisible()
  await expect(page.locator('dialog')).toHaveCount(1)
}
try {
  for (const width of [320, 390, 1440]) {
    const page = await newPage(width)
    for (const [kind, label, confirmLabel] of kinds) {
      const before = await page.evaluate(() => window.confirmationFixture.fx.writes.length)
      if (kind === 'invoice') {
        await page.getByRole('button', { name: label, exact: true }).click()
        await page.getByLabel('Kund', { exact: true }).fill('Syntetisk kund med ett långt namn för mobilprov')
        await page.getByLabel('Byt fakturabilaga').setInputFiles({ name: 'syntetisk-faktura.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF synthetic presentation only') })
      }
      await open(page, kind, label)
      const cancel = page.locator('dialog').getByRole('button', { name: 'Avbryt', exact: true }), confirm = page.locator('dialog').getByRole('button', { name: confirmLabel, exact: true })
      await expect(cancel).toBeFocused()
      assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), before)
      await page.keyboard.press('Shift+Tab'); await expect(confirm).toBeFocused()
      await page.keyboard.press('Tab'); await expect(cancel).toBeFocused()
      await page.keyboard.press('Enter'); await expect(page.locator('dialog')).toHaveCount(0)
      const trigger = page.getByRole('button', { name: kind === 'invoice' ? 'Spara ändringar' : label, exact: true })
      await expect(trigger).toBeFocused()
      assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), before)
      if (kind === 'invoice') { await expect(page.getByLabel('Kund', { exact: true })).toHaveValue('Syntetisk kund med ett långt namn för mobilprov'); assert.equal(await page.getByLabel('Byt fakturabilaga').evaluate(el => el.files[0].name), 'syntetisk-faktura.pdf') }
      checks.push(`${width}:${kind}:safe Enter/Tab/cancel/focus/zero writes/input retained`)

      await open(page, kind, label)
      await page.keyboard.press('Escape'); await expect(page.locator('dialog')).toHaveCount(0)
      await expect(trigger).toBeFocused()
      checks.push(`${width}:${kind}:Escape restores trigger without mutation`)

      await open(page, kind, label)
      if (kind === 'vat') { await expect(page.locator('dialog')).toContainText('Ingen'); await expect(page.locator('dialog')).toContainText('12/01/2026') }
      if (kind === 'invoice') { await expect(page.locator('dialog')).toContainText('syntetisk-faktura.pdf'); await expect(page.locator('dialog')).toContainText('Ingen bokföring') }
      await page.screenshot({ path: `${dir}/${width}-${kind}.png`, fullPage: true })
      const bounds = await confirm.boundingBox(); assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1 && bounds.y >= 0 && bounds.y + bounds.height <= 901, 'footer visible')
      await confirm.evaluate(button => { button.click(); button.click() })
      await expect(page.locator('dialog')).toHaveCount(0)
      if (kind === 'small') {
        await expect(page.getByText('Medgivandet är lämnat.', { exact: false })).toBeVisible()
        const input = await page.evaluate(() => window.confirmationFixture.fx.reads.filter(r => r.name === 'ordinary-preview').at(-1).input)
        assert.equal(input.ne_sales_basis, 'small_business_exempt'); assert.equal(input.ne_sales_basis_confirmed, true)
        assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), before)
      } else {
        await expect(page.locator('[data-count]')).toHaveText(String(before + 1))
        if (kind === 'invoice') await page.locator('form').dispatchEvent('submit')
        else await page.evaluate(value => window.confirmationFixture.run(value), kind)
        assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), before + 1)
        await expect(page.locator('dialog')).toHaveCount(0)
        await page.getByRole('button', { name: 'Slutför simulerat svar', exact: true }).click()
        await expect(page.getByRole('button', { name: label, exact: true })).toBeEnabled()
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('synthetic-preserved-attempt')), 'unchanged')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      checks.push(`${width}:${kind}:explicit single dispatch/wait/unchanged storage/responsive footer`)
    }
    // The local role guard must release after completion, unlike the pre-7C bug.
    await open(page, 'role', 'Rensa betalningskonto')
    await page.locator('dialog').getByRole('button', { name: 'Rensa betalningskontot', exact: true }).click()
    await page.getByRole('button', { name: 'Slutför simulerat svar' }).click()
    checks.push(width + ': payment-role synchronous guard releases for next deliberate action')
    await page.close()
  }
  for (const [kind, label, confirmLabel] of kinds) {
    for (const change of ['changeScope', 'changeOwner', 'expireProfile']) {
      const page = await newPage()
      await open(page, kind, label)
      await page.evaluate(name => window.confirmationFixture[name](), change)
      if (change === 'expireProfile') await page.locator('dialog').getByRole('button', { name: confirmLabel, exact: true }).click()
      await expect(page.locator('dialog')).toHaveCount(0)
      assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
      assert.equal(await page.evaluate(() => window.confirmationFixture.fx.uploads.length), 0)
      checks.push(`${kind}:${change}:old request cannot mutate`)
      await page.close()
    }
  }
  {
    const page = await newPage()
    await open(page, 'account', 'Radera oanvänt konto')
    await page.evaluate(() => { window.confirmationFixture.fx.used = 1 })
    await page.locator('dialog').getByRole('button', { name: 'Radera kontot' }).click()
    await expect(page.getByText('Kontot används eller kunde inte kontrolleras på nytt.', { exact: false })).toBeVisible()
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
    checks.push('Account usage changed while reading: recheck denies delete')
    await page.close()
  }
  {
    const page = await newPage()
    await open(page, 'account', 'Radera oanvänt konto')
    await page.evaluate(() => { window.confirmationFixture.fx.identity = 'other-owner' })
    await page.locator('dialog').getByRole('button', { name: 'Radera kontot' }).click()
    await expect(page.getByText('Inloggningen eller kontot ändrades.', { exact: false })).toBeVisible()
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
    checks.push('Account identity recheck denies changed actor')
    await page.close()
  }
  {
    const page = await newPage()
    await page.getByRole('button', { name: 'Fakturaredigering', exact: true }).click()
    await page.getByLabel('Byt fakturabilaga').setInputFiles({ name: 'syntetisk.pdf', mimeType: 'application/pdf', buffer: Buffer.from('synthetic') })
    await page.evaluate(() => { window.confirmationFixture.fx.delayUpload = true })
    await page.getByRole('button', { name: 'Spara ändringar', exact: true }).click()
    await page.locator('dialog').getByRole('button', { name: 'Spara fakturans ändringar' }).click()
    await page.evaluate(() => window.confirmationFixture.changeForm())
    await expect(page.getByLabel('Kund', { exact: true })).toHaveValue('Ändrad i bakgrunden')
    await page.evaluate(() => window.confirmationFixture.fx.uploadComplete())
    await expect(page.getByText('Fakturauppgifterna ändrades.', { exact: false })).toBeVisible()
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
    checks.push('Invoice change during upload: confirmed old payload cannot be sent')
    await page.close()
  }
  {
    const page = await newPage()
    await page.evaluate(() => { void window.confirmationFixture.run('year'); void window.confirmationFixture.run('role') })
    await expect(page.locator('dialog')).toHaveCount(1)
    await expect(page.locator('dialog')).toContainText('Lås bokföringsår 2025')
    await page.keyboard.press('Escape'); await expect(page.locator('dialog')).toHaveCount(0)
    await open(page, 'role', 'Rensa betalningskonto')
    await page.evaluate(() => window.unmountConfirmationFixture())
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
    checks.push('Single shared reservation/no queue; unmount denies pending action')
    await page.close()
  }
  for (const [kind, label] of kinds) {
    const page = await newPage()
    await page.evaluate(() => window.confirmationFixture.setBlocked(true))
    await page.getByRole('button', { name: label, exact: true }).click()
    if (kind === 'invoice') await page.getByRole('button', { name: 'Spara ändringar', exact: true }).click()
    await expect(page.locator('dialog')).toHaveCount(0)
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
    checks.push(kind + ': original availability/lock guard denies before confirmation')
    await page.close()
  }
  {
    const page = await newPage()
    await page.setViewportSize({ width: 390, height: 480 })
    await open(page, 'invoice', 'Fakturaredigering')
    const body = page.locator('dialog .overflow-y-auto')
    assert(await body.evaluate(el => el.scrollHeight > el.clientHeight))
    await body.evaluate(el => { el.scrollTop = el.scrollHeight })
    const footer = await page.locator('dialog').getByRole('button', { name: 'Avbryt', exact: true }).boundingBox()
    assert(footer && footer.y >= 0 && footer.y + footer.height <= 480)
    await page.screenshot({ path: dir + '/390x480-invoice-scroll.png', fullPage: true })
    await page.keyboard.press('Escape')
    checks.push('390x480: long content scrolls independently; footer/cancel remain visible')
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  console.log(`PASS ${checks.length} groups; ${dir}`)
} finally {
  await writeFile(dir + '/result.json', JSON.stringify({ checks, errors, external, syntheticOnly: true }, null, 2))
  await browser.close()
}
