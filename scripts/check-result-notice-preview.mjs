import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
const preview = process.argv[2]
assert(preview?.startsWith('coverage/kan153-7B/preview-'))
const dir = 'coverage/kan153-7B/live-preview-' + randomUUID()
await mkdir(dir, { recursive: true })
const manifest = JSON.parse(await readFile(preview + '/manifest.json', 'utf8'))
const digest = value => createHash('sha256').update(value).digest('hex')
for (const [file, hash] of Object.entries(manifest.bindings)) assert.equal(digest(await readFile(file)), hash, file)
const response = await fetch('http://127.0.0.1:3196/')
assert.equal(response.status, 200)
assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/)
const html = await response.text()
assert.equal(digest(html), manifest.htmlSha256)
assert.equal(html, await readFile(preview + '/index.html', 'utf8'))
const errors = [], external = []
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().url() !== 'http://127.0.0.1:3196/') { external.push(route.request().url()); return route.abort() }
      return route.continue()
    })
    await page.goto('http://127.0.0.1:3196/')
    await page.getByRole('button', { name: 'Bokfört men visningen misslyckades', exact: true }).click()
    await expect(page.locator('[data-result-kind="warning"]')).toContainText('VER-42')
    await page.getByLabel('Panelstil').selectOption('sl-invoices')
    await expect(page.locator('#invoice-action-status')).toContainText('Skicka inte bokningen igen')
    await page.screenshot({ path: `${dir}/${width}-actual-invoice-warning.png`, fullPage: true })
    await page.getByRole('button', { name: 'Profil sparad', exact: true }).click()
    await expect(page.locator('[data-result-toast]')).toBeVisible()
    await page.screenshot({ path: `${dir}/${width}-actual-success.png`, fullPage: true })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  await writeFile(dir + '/result.json', JSON.stringify({ status: 'PASS', http: response.status, exactServedHtml: true, sourceBindings: manifest.bindings, preview, htmlSha256: manifest.htmlSha256, widths: [390, 1440], errors, external }, null, 2))
  console.log(`PASS exact live preview, source binding and mobile/desktop; ${dir}`)
} finally { await browser.close() }
