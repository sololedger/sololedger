import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
const preview = process.argv[2]
assert(preview?.startsWith('coverage/kan153-7D/preview-'))
const dir = 'coverage/kan153-7D/live-preview-' + randomUUID()
await mkdir(dir, { recursive: true })
const manifest = JSON.parse(await readFile(preview + '/manifest.json', 'utf8'))
const hash = data => createHash('sha256').update(data).digest('hex')
for (const [file, digest] of Object.entries(manifest.bindings)) assert.equal(hash(await readFile(file)), digest, file)
const response = await fetch('http://127.0.0.1:3198/')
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
    await page.route('**/*', route => { if (route.request().url() !== 'http://127.0.0.1:3198/') { external.push(route.request().url()); return route.abort() } return route.continue() })
    await page.goto('http://127.0.0.1:3198/')
    const cards = page.locator('#actual-overview button[aria-haspopup="dialog"]')
    for (let index = 0; index < 4; index++) {
      await cards.nth(index).click()
      const dialog = page.getByRole('dialog'), close = dialog.getByRole('button', { name: 'Stäng', exact: true })
      await expect(dialog).toBeVisible(); await expect(close).toBeFocused()
      await page.screenshot({ path: `${dir}/${width}-${index}.png`, fullPage: false })
      await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(cards.nth(index)).toBeFocused()
      checks.push(width + ':detail-' + index)
    }
    await expect(page.locator('[data-invoice-summary]').getByText('Kvar att bokföra', { exact: true })).toBeVisible()
    await page.screenshot({ path: `${dir}/${width}-invoice-copy.png`, fullPage: false })
    checks.push(width + ':invoice-copy')
    if (width === 390) {
      await page.setViewportSize({ width, height: 480 })
      await page.getByLabel('Provfall', { exact: true }).selectOption('long')
      await cards.nth(0).click()
      await page.getByRole('region', { name: 'Bokförda bankrader', exact: true }).focus()
      await page.keyboard.press('PageDown')
      await page.screenshot({ path: dir + '/390x480-bank-scroll.png', fullPage: false })
      await page.keyboard.press('Escape')
      checks.push('390x480:bank-scroll')
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  await writeFile(dir + '/result.json', JSON.stringify({ status: 'PASS', exactServedHtml: true, sourceBindings: manifest.bindings, preview, htmlSha256: manifest.htmlSha256, http: 200, checks, errors, external }, null, 2))
  console.log(`PASS ${checks.length} live view groups, exact sources/HTML; ${dir}`)
} finally { await browser.close() }
