// Focused presentation verification. Not a candidate approval or full regression.
import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import ts from 'typescript'
import { buildPreview } from './kan155-preview.mjs'

const output = 'coverage/kan155'
await mkdir(output, { recursive: true })
const layout = await readFile('src/components/Layout.tsx', 'utf8')
const before = execFileSync('git', ['show', '0889e82f54b1b40eba50aa50941a51e909cbe31b:src/components/Layout.tsx']).toString()
const behavior = text => text.slice(text.indexOf('  const otherItems ='), text.indexOf('  const renderMoreItem =')).replaceAll('\r\n', '\n')
assert.equal(behavior(layout), behavior(before), 'Role filtering, menu state, focus and keyboard handlers must remain unchanged')
function callbacks(text) {
  const tree = ts.createSourceFile('Layout.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const handlers = []
  function visit(n) {
    if (ts.isJsxAttribute(n) && /^on[A-Z]/.test(n.name.getText(tree))) handlers.push(n.getText(tree).replaceAll('\r\n', '\n'))
    ts.forEachChild(n, visit)
  }
  visit(tree)
  return handlers
}
assert.deepEqual(callbacks(layout), callbacks(before), 'Navigation/logout callbacks must remain unchanged')

// Every current native JSX click target is a native control or has explicit
// interactive semantics/cursor; do not make a blanket [onclick]/div rule.
const inventory = [], uncovered = []
for (const file of execFileSync('git', ['ls-files', 'src', '-z']).toString().split('\0').filter(p => /\.tsx$/.test(p))) {
  const text = await readFile(file, 'utf8'), tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  function visit(n) {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const tag = n.tagName.getText(tree), attrs = n.attributes.properties
      if (/^[a-z]/.test(tag) && attrs.some(a => a.name?.getText(tree) === 'onClick')) {
        const row = { file, tag, line: tree.getLineAndCharacterOfPosition(n.getStart(tree)).line + 1 }
        inventory.push(row)
        if (!['button', 'a', 'input', 'select', 'summary', 'textarea', 'dialog', 'form'].includes(tag) && !attrs.some(a => a.name?.getText(tree) === 'role' || a.getText(tree).includes('cursor-pointer'))) uncovered.push(row)
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(tree)
}
assert(inventory.length > 100, 'Inventory must inspect actual product controls')
assert.deepEqual(uncovered, [])
await writeFile(output + '/click-inventory.json', JSON.stringify(inventory, null, 2))

const preview = await buildPreview()
await writeFile(output + '/preview.html', preview.html)
await writeFile(output + '/bindings.json', JSON.stringify(preview.bindings, null, 2))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = [], requests = [], checks = []
const yearEnd = ['Årsavslut', 'Bokslutsskulder', 'NE-bilaga'], other = ['Hjälp & FAQ', 'Profil']
const tabs = ['arsavslut', 'leverantorsskulder', 'ne', 'faq', 'profil', 'admin']
try {
  for (const width of [1440, 1024, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } })
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      if (route.request().url() === 'http://127.0.0.1:3205/') return route.fulfill({ contentType: 'text/html', body: preview.html })
      requests.push(route.request().url()); return route.abort()
    })
    await page.goto('http://127.0.0.1:3205/')
    const desktop = width >= 1024
    const open = async () => {
      if (desktop) await page.getByRole('button', { name: 'Mer', exact: true }).click()
      else await page.getByRole('button', { name: 'Öppna meny', exact: true }).click()
    }
    const menu = desktop ? page.getByRole('menu', { name: 'Fler sidor' }) : page.locator('#mobile-main-menu')
    const item = name => menu.getByRole(desktop ? 'menuitem' : 'button', { name, exact: true })
    await open()
    await expect(menu.getByRole('group', { name: 'Bokslut och deklaration', exact: true })).toBeVisible()
    await expect(menu.getByRole('group', { name: 'Övrigt', exact: true })).toBeVisible()
    await expect(item('Admin')).toHaveCount(0)
    if (desktop) {
      await expect(item('Årsavslut')).toBeFocused()
      for (const name of [...yearEnd.slice(1), ...other, yearEnd[0]]) {
        await page.keyboard.press('ArrowDown'); await expect(item(name)).toBeFocused()
      }
      await page.keyboard.press('ArrowUp'); await expect(item('Profil')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Mer', exact: true })).toBeFocused()
      await page.keyboard.press('Enter'); await expect(item('Årsavslut')).toBeFocused()
      await page.keyboard.press('Tab'); await expect(menu).toHaveCount(0)
      await open(); await page.getByRole('heading', { name: /Vald sida/ }).click(); await expect(menu).toHaveCount(0)
      await open()
    }
    const label = menu.locator(desktop ? '#desktop-year-end-label' : '#mobile-year-end-label')
    await expect(label).toHaveCSS('text-transform', 'uppercase')
    await expect(label).toHaveCSS('background-color', /^(?:rgb\(236, 253, 245\)|oklch\(0\.979 0\.021 166\.113\))$/)
    const original = await label.evaluate(e => ({ cursor: getComputedStyle(e).cursor, background: getComputedStyle(e).backgroundColor }))
    assert.notEqual(original.cursor, 'pointer')
    await label.hover()
    assert.deepEqual(await label.evaluate(e => ({ cursor: getComputedStyle(e).cursor, background: getComputedStyle(e).backgroundColor })), original)
    assert.equal(await label.getAttribute('tabindex'), null)
    assert(await menu.locator('button span').evaluateAll(nodes => nodes.every(e => e.scrollWidth <= e.clientWidth)), 'Menu labels must fit at narrow widths')
    await expect(item('Årsavslut')).toHaveAttribute('aria-current', 'page')
    await expect(item('Årsavslut').locator('svg')).toHaveAttribute('aria-hidden', 'true')
    if (desktop) {
      await item('Profil').hover()
      await expect(item('Profil')).toHaveCSS('background-color', /^(?:rgb\(236, 253, 245\)|oklch\(0\.979 0\.021 166\.113\))$/)
      await item('Profil').focus()
      await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown')
      await expect(item('Profil')).toHaveCSS('outline-style', 'solid')
      await expect(item('Profil')).toHaveCSS('outline-width', '2px')
    }
    await page.screenshot({ path: `${output}/menu-${width}.png` })
    // Both Enter and Space keep original page callbacks and close the menu.
    for (const [index, name] of [...yearEnd, ...other].entries()) {
      await item(name).focus(); await page.keyboard.press(index % 2 ? 'Space' : 'Enter')
      await expect(page.locator('[data-selected-tab]')).toHaveText(tabs[index])
      await expect(menu).toHaveCount(0)
      await open(); await expect(item(name)).toHaveAttribute('aria-current', 'page')
    }
    // The test role only controls Layout's existing isAdmin prop.
    if (desktop) await page.keyboard.press('Escape')
    else await page.getByRole('button', { name: 'Stäng meny', exact: true }).click()
    await page.getByLabel('Visa syntetisk Admin-roll').check()
    await open(); await expect(item('Admin')).toBeVisible(); await item('Admin').click()
    await expect(page.locator('[data-selected-tab]')).toHaveText('admin')
    await open(); await expect(item('Admin')).toHaveAttribute('aria-current', 'page')
    await page.screenshot({ path: `${output}/menu-admin-${width}.png` })
    if (width === 1440) await menu.screenshot({ path: `${output}/menu-detail.png` })
    if (desktop) await page.keyboard.press('Escape')
    else await page.getByRole('button', { name: 'Stäng meny', exact: true }).click()
    await page.getByLabel('Visa syntetisk Admin-roll').uncheck()
    await open(); await expect(item('Admin')).toHaveCount(0)
    if (desktop) await page.keyboard.press('Escape')
    else await page.getByRole('button', { name: 'Stäng meny', exact: true }).click()
    const primary = ['Bokföring', 'Bokföringskategorier', 'Fakturor', 'Moms', 'Inventarier']
    for (const [index, name] of primary.entries()) {
      if (!desktop) await open()
      await page.getByRole('navigation', { name: 'Huvudmeny', exact: true }).getByRole('button', { name, exact: true }).click()
      await expect(page.locator('[data-selected-tab]')).toHaveText(['dashboard', 'kontoplan', 'fakturor', 'moms', 'inventarier'][index])
    }
    if (!desktop) await open()
    await page.getByRole('button', { name: 'Logga ut', exact: true }).click()
    await expect(page.locator('[data-logout]')).toHaveText('Utloggningsanrop: 1')
    if (!desktop) await page.keyboard.press('Escape')
    for (const kind of ['button', 'link', 'icon', 'card', 'row', 'tab', 'select', 'checkbox', 'summary', 'file']) await expect(page.locator(`[data-cursor="${kind}"]`)).toHaveCSS('cursor', 'pointer')
    for (const kind of ['disabled', 'aria-disabled', 'fieldset', 'disabled-text', 'disabled-label']) await expect(page.locator(`[data-cursor="${kind}"]`)).toHaveCSS('cursor', 'not-allowed')
    for (const kind of ['text', 'email', 'number', 'textarea']) await expect(page.locator(`[data-cursor="${kind}"]`)).toHaveCSS('cursor', 'text')
    for (const kind of ['heading', 'plain', 'plain-row', 'no-link', 'inert']) assert.notEqual(await page.locator(`[data-cursor="${kind}"]`).evaluate(e => getComputedStyle(e).cursor), 'pointer')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow')
    checks.push({ width, status: 'PASS', navigation: true, roles: true, keyboard: true, cursors: true, grouping: true })
    await page.close()
  }
  assert.deepEqual(errors, []); assert.deepEqual(requests, [])
  await writeFile(output + '/result.json', JSON.stringify({ status: 'PASS', checks, clickTargets: inventory.length, errors, requests, limitation: 'Presentation-only synthetic preview. No auth, data, hosted parity or integrity approval.' }, null, 2))
  console.log(`PASS KAN-155: ${checks.length} widths; ${inventory.length} click targets inventoried; pointers, menu, role visibility, keyboard and navigation. ${output}`)
} finally { await browser.close() }
