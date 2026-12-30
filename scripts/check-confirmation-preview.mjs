import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
const preview = process.argv[2]
assert(preview?.startsWith('coverage/kan153-7C/preview-'))
const dir = 'coverage/kan153-7C/live-preview-' + randomUUID()
await mkdir(dir, { recursive: true })
const manifest = JSON.parse(await readFile(preview + '/manifest.json', 'utf8'))
const hash = data => createHash('sha256').update(data).digest('hex')
for (const [file, digest] of Object.entries(manifest.bindings)) assert.equal(hash(await readFile(file)), digest, file)
const response = await fetch('http://127.0.0.1:3197/')
assert.equal(response.status, 200)
assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/)
const html = await response.text()
assert.equal(hash(html), manifest.htmlSha256)
assert.equal(html, await readFile(preview + '/index.html', 'utf8'))
const errors = [], external = [], checks = []
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => { if (route.request().url() !== 'http://127.0.0.1:3197/') { external.push(route.request().url()); return route.abort() } return route.continue() })
    await page.goto('http://127.0.0.1:3197/')
    for (const label of ['Småföretagarundantaget', 'Årslås', 'Radera oanvänt konto', 'Rensa betalningskonto', 'Inlämnad momsdeklaration', 'Fakturaredigering']) {
      await page.getByRole('button', { name: label, exact: true }).click()
      if (label === 'Fakturaredigering') await page.getByRole('button', { name: 'Spara ändringar', exact: true }).click()
      await expect(page.locator('dialog')).toBeVisible()
      await expect(page.locator('dialog').getByRole('button', { name: 'Avbryt', exact: true })).toBeFocused()
      await page.screenshot({ path: `${dir}/${width}-${label}.png`, fullPage: false })
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toHaveCount(0)
      checks.push(width + ':' + label)
    }
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.writes.length), 0)
    assert.equal(await page.evaluate(() => window.confirmationFixture.fx.uploads.length), 0)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (width === 390) {
      await page.setViewportSize({ width, height: 480 })
      await page.getByRole('button', { name: 'Spara ändringar', exact: true }).click()
      await page.locator('dialog .overflow-y-auto').evaluate(el => { el.scrollTop = el.scrollHeight })
      await page.screenshot({ path: dir + '/390x480-invoice-viewport.png', fullPage: false })
      await page.keyboard.press('Escape')
    }
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  await writeFile(dir + '/result.json', JSON.stringify({ status: 'PASS', exactServedHtml: true, sourceBindings: manifest.bindings, preview, htmlSha256: manifest.htmlSha256, http: 200, checks, errors, external }, null, 2))
  console.log(`PASS ${checks.length} live view groups, exact sources/HTML; ${dir}`)
} finally { await browser.close() }
