import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { buildEconomicActionPreview } from './economic-action-harness.mjs'
const { html } = await buildEconomicActionPreview()
const dir = 'coverage/kan153-3B/browser-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const checks = [], errors = [], external = []
try {
  for (const width of [320, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().url() !== 'http://economic-action.test/') { external.push(route.request().url()); return route.abort() }
      return route.fulfill({ contentType: 'text/html', body: html })
    })
    await page.goto('http://economic-action.test/')
    for (const [label, expected] of [['Genomförd', 'succeeded'], ['Bekräftat avvisad', 'rejected'], ['Okänt resultat', 'unknown'], ['Genomförd med omladdningsfel', 'refresh_failed']]) {
      await page.getByRole('button', { name: label, exact: true }).click()
      const before = Number(await page.locator('output').textContent())
      await page.locator('#synthetic-run').evaluate(button => { button.click(); button.click() })
      await expect(page.locator('[data-economic-state="pending"]')).toBeVisible()
      await expect(page.locator('#synthetic-run')).toBeDisabled()
      assert.equal(await page.evaluate(() => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented }), true)
      assert.equal(Number(await page.locator('output').textContent()), before + 1)
      await page.getByRole('button', { name: 'Stäng visning', exact: true }).click()
      await expect(page.getByText('Att stänga vyn avbryter inte', { exact: false })).toBeVisible()
      await page.getByRole('button', { name: 'Slutför syntetiskt svar' }).click()
      await expect(page.locator(`[data-economic-state="${expected}"]`)).toBeVisible()
      await page.getByRole('button', { name: 'Öppna visning', exact: true }).click()
      if (expected === 'refresh_failed') await expect(page.locator('[data-economic-state]')).toContainText('VER-42')
      assert.equal(await page.evaluate(() => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented }), false)
      if (expected === 'refresh_failed') await page.screenshot({ path: `${dir}/${width}-refresh-failed.png`, fullPage: true })
      checks.push(`${width}:${expected}:double-click/wait/close/receipt`)
    }
    // Actual existing SIE and asset dialogs: cancel before dispatch, Escape while pending.
    for (const kind of ['sie', 'asset']) {
      await page.getByRole('button', { name: 'Genomförd', exact: true }).click()
      await page.getByLabel('Dialogexempel').selectOption(kind)
      const trigger = page.getByRole('button', { name: kind === 'sie' ? 'Granska ångring av syntetiskt-underlag.se' : 'Inte längre i bruk', exact: true })
      await trigger.click()
      await page.getByRole('button', { name: 'Avbryt', exact: true }).click()
      await expect(page.locator('dialog')).not.toBeVisible()
      await trigger.click()
      const confirm = page.locator('dialog').getByRole('button', { name: kind === 'sie' ? 'Bekräfta och ångra import' : 'Bekräfta', exact: true })
      const before = Number(await page.locator('output').textContent())
      await confirm.evaluate(button => { button.click(); button.click() })
      await expect(page.locator('dialog').getByRole('button', { name: 'Avbryt' })).toBeDisabled()
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog')).toBeVisible()
      if(kind==='asset')await expect(page.locator('dialog')).toContainText('Stängning avbryter inte');else await expect(page.locator('dialog button[aria-busy]')).toHaveAttribute('aria-busy','true')
      assert.equal(Number(await page.locator('output').textContent()), before + 1)
      await page.evaluate(() => window.finishSyntheticAction())
      await expect(page.locator('dialog')).not.toBeVisible()
      checks.push(`${width}:${kind}:cancel/duplicate/Escape`)
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: overflow`)
    await page.screenshot({ path: `${dir}/${width}.png`, fullPage: true })
    await page.close()
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(external, [])
  await writeFile(dir + '/result.json', JSON.stringify({ checks, count: checks.length, errors, external, syntheticOnly: true }, null, 2))
  console.log(`PASS ${checks.length} browser groups; ${dir}`)
} finally { await browser.close() }
