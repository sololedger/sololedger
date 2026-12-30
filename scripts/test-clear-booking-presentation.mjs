import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium, expect } from '@playwright/test'
import { buildActionAvailabilityPreview } from './action-availability-harness.mjs'

const dir = 'coverage/kan153-4B3/presentation-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
const { html } = await buildActionAvailabilityPreview()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const checks = [], errors = [], external = []
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, timezoneId: 'Europe/Stockholm' })
    const page = await context.newPage()
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'))
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().url() === 'http://127.0.0.1:3168/') return route.fulfill({ contentType: 'text/html', body: html })
      external.push(route.request().url()); return route.abort()
    })
    await page.goto('http://127.0.0.1:3168/')
    for (const mode of ['Vanlig bokföring', 'Utlandsköp']) {
      await page.getByRole('button', { name: mode, exact: true }).click()
      const clear = page.getByRole('button', { name: 'Rensa formulär', exact: true }).filter({ visible: true })
      const primary = page.locator('form[data-action-id="transaction"] button[type="submit"]:visible')
      const description = page.locator('input[id$="-description"]')
      if (mode === 'Utlandsköp') await expect(clear).toBeEnabled()
      else await expect(clear).toBeDisabled()
      await expect(page.getByText('Formuläret är redan rensat.', { exact: true })).toHaveCount(0)
      await expect(clear).not.toHaveAttribute('aria-describedby')
      assert.equal(await clear.getAttribute('type'), 'button')
      await expect(clear.locator('svg')).toHaveAttribute('aria-hidden', 'true')
      if (mode === 'Utlandsköp') { await page.getByRole('button', { name: 'Pågår', exact: true }).click(); await expect(clear).toBeDisabled() }
      const appearance = await clear.evaluate(button => {
        const style = getComputedStyle(button)
        const reference = document.createElement('span'); reference.style.color = 'var(--color-slate-600)'; button.append(reference)
        const disabledReference = getComputedStyle(reference).color; reference.remove()
        return { disabledReference, color: style.color, background: style.backgroundColor, border: style.borderTopWidth, size: style.fontSize, decoration: style.textDecorationLine }
      })
      assert.equal(appearance.color, appearance.disabledReference)
      assert.equal(appearance.background, 'rgba(0, 0, 0, 0)')
      assert.equal(appearance.border, '0px'); assert.equal(appearance.size, '12px'); assert.equal(appearance.decoration, 'underline')
      const clearBox = await clear.boundingBox(), primaryBox = await primary.boundingBox()
      assert(clearBox.y >= primaryBox.y + primaryBox.height, 'text action below submit')
      if (mode === 'Utlandsköp') await page.getByRole('button', { name: mode, exact: true }).click()
      await page.getByRole('button', { name: 'Grundläge', exact: true }).click()
      await description.fill('Syntetiskt utkast')
      await expect(clear).toBeEnabled()
      const enabledColor = await clear.evaluate(button => getComputedStyle(button).color)
      assert.notEqual(enabledColor, appearance.color)
      await page.screenshot({ path: dir + '/' + width + '-' + (mode === 'Utlandsköp' ? 'foreign' : 'ordinary') + '-active.png', fullPage: true })
      // Real Tab focus and native Enter activation, without submitting the form.
      await primary.locator('xpath=..').evaluate(element => { element.tabIndex = -1; element.focus() })
      for (let i = 0; i < 30 && !(await clear.evaluate(button => document.activeElement === button)); i++) await page.keyboard.press('Tab')
      await expect(clear).toBeFocused(); await page.keyboard.press('Enter')
      await expect(description).toHaveValue(''); await expect(clear).toBeDisabled()
      await expect(page.getByRole('button', { name: 'Vanlig bokföring', exact: true })).toHaveAttribute('aria-pressed', 'true')
      if (mode === 'Utlandsköp') await page.getByRole('button', { name: mode, exact: true }).click()
      for (const scenario of ['Pågår', 'Oklart försök']) {
        await page.getByRole('button', { name: scenario, exact: true }).click()
        await expect(clear).toBeDisabled()
        const reasonId = await clear.getAttribute('aria-describedby')
        assert(reasonId)
        await expect(page.locator('[id="' + reasonId + '"]')).toContainText(scenario === 'Pågår' ? 'pågår' : 'sparade bokningsförsök')
        await clear.evaluate(button => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
      }
      await page.screenshot({ path: dir + '/' + width + '-' + (mode === 'Utlandsköp' ? 'foreign' : 'ordinary') + '-blocked.png', fullPage: true })
      await page.getByRole('button', { name: 'Grundläge', exact: true }).click()
      assert.equal(await page.evaluate(() => window.fx.calls.length), 0)
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      checks.push(width + ':' + mode + ':below-submit-underlined-grey-empty-no-redundant-reason-tab-enter-guards')
    }
    await context.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, [])
  await writeFile(dir + '/result.json', JSON.stringify({ checks, count: checks.length, errors, external, syntheticOnly: true }, null, 2))
  console.log('PASS ' + checks.length + ' focused presentation chains · ' + dir)
} finally { await browser.close() }
