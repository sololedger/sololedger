import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'

// Real useAuth, ProfileSettings and booking boundary; synthetic transport only.
const source = readFileSync('src/app/page.tsx', 'utf8')
assert(source.includes('key={auth.user?.id ?? "signed-out"}'))
assert(source.includes('draft={profileDraft} onDraftChange={setProfileDraft}'))
assert(source.includes('profileToCompanyVatProfile(profile)'))
const bundle = await build({ entryPoints: ['tests/fixtures/profileDraftHarness.tsx'], bundle: true, write: false,
  platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'profile-transport', setup(b) {
    if (process.argv.includes('--before')) b.onLoad({filter:/ProfileSettings\.tsx$/},()=>({contents:execFileSync('git',['show','dabae2fc0f0c122175d9b08ea982f7c678096849:src/components/ProfileSettings.tsx'],{encoding:'utf8'}),loader:'tsx',resolveDir:resolve('src/components')}))
    b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: resolve('tests/fixtures/profileContextMocks.ts') }))
  } }] })
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept())
  await page.route('**/*', r => r.fulfill({ body: '<div id="root"></div>', contentType: 'text/html' }))
  await page.goto('http://127.0.0.1:31043'); await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.waitForFunction(() => window.test)
  const call = (name, ...args) => page.evaluate(([n, a]) => window.test[n](...a), [name, args])
  const pending = n => expect.poll(() => call('pending').then(p => p.length)).toBe(n)
  await call('event', 'A'); await pending(1); await call('finish', 0)

  await page.getByLabel('Företagsnamn').fill('New name')
  // Second session saves a newer deduction policy after this view was loaded.
  await page.evaluate(() => { window.test.profiles.A.default_deduction_entitlement = 'none' })
  await page.getByRole('button', {name:'Spara ändringar',exact:true}).click()
  await pending(1); await call('finish',0)
  const row = await page.evaluate(() => window.test.profiles.A)
  assert.equal(row.company_name, 'New name')
  assert.equal(row.default_deduction_entitlement, process.argv.includes('--before') ? 'full' : 'none')
  console.log(process.argv.includes('--before') ? 'REPRODUCED: stale name save restores full deduction' : 'PASS: name save preserves newer deduction')

  if (!process.argv.includes('--before')) {
    const context = await browser.newContext()
    const saved = {...row, company_name:'Initial name', default_deduction_entitlement:'full'}
    const requests=[]
    await context.exposeBinding('profileServer',(_source,request)=>{
      if(request.token!==request.id) return {data:null,error:{message:'Wrong owner'}}
      if(request.patch) {
        requests.push(request)
        if(request.filters.some(([k,v])=>saved[k]!==v)) return {data:null,error:null}
        Object.assign(saved,request.patch)
        return {data:{id:saved.id},error:null}
      }
      return {data:{...saved},error:null}
    })
    const views=[]
    for(let i=0;i<2;i++) {
      const p=await context.newPage(); views.push(p)
      await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<div id="root"></div>'}))
      await p.goto('http://kan165.invalid/')
      await p.addScriptTag({content:bundle.outputFiles[0].text})
      await p.waitForFunction(()=>window.test)
      await p.evaluate(()=>{window.test.server(window.profileServer);window.test.event('A')})
      await expect(p.getByLabel('Företagsnamn')).toHaveValue('Initial name')
    }
    const [older,newer]=views
    await older.getByLabel('Företagsnamn').fill('Name from older view')
    await newer.getByLabel('Normal avdragsrätt för ingående moms').selectOption('none')
    await newer.getByRole('button',{name:'Spara ändringar',exact:true}).click()
    await expect(newer.getByText('Profilen är sparad.',{exact:true})).toBeVisible()
    await older.getByRole('button',{name:'Spara ändringar',exact:true}).click()
    await expect(older.getByText('Profilen är sparad.',{exact:true})).toBeVisible()
    assert.equal(saved.company_name,'Name from older view');assert.equal(saved.default_deduction_entitlement,'none')
    assert.deepEqual(requests.at(-1).patch,{company_name:'Name from older view'})
    // Both views now have none. One saves full; the stale view must not replace it.
    await older.getByLabel('Normal avdragsrätt för ingående moms').selectOption('unknown')
    await newer.getByLabel('Normal avdragsrätt för ingående moms').selectOption('full')
    await newer.getByRole('button',{name:'Spara ändringar',exact:true}).click()
    await expect(newer.getByText('Profilen är sparad.',{exact:true})).toBeVisible()
    await older.getByRole('button',{name:'Spara ändringar',exact:true}).click()
    await expect(older.getByText(/Profiluppgifterna har ändrats i en annan vy/)).toBeVisible()
    assert.equal(saved.default_deduction_entitlement,'full')
    await expect(older.getByLabel('Normal avdragsrätt för ingående moms')).toHaveValue('unknown')
    console.log('PASS two independent views: intended-only name save, VAT compare-and-set conflict, draft retained on rejection')
    await older.evaluate(()=>window.test.retry())
    await expect.poll(()=>older.locator('#saved').textContent()).toContain('"default_deduction_entitlement":"full"')
    await older.evaluate(()=>{window.test.navigate(false);window.test.navigate(true)})
    await older.getByRole('button',{name:'Spara ändringar',exact:true}).click()
    await expect(older.getByText(/Profiluppgifterna har ändrats i en annan vy/)).toBeVisible()
    assert.equal(saved.default_deduction_entitlement,'full')
    // Discard drafts by reloading both independent clients, then race one column.
    for (const p of views) {
      await p.reload(); await p.addScriptTag({content:bundle.outputFiles[0].text})
      await p.waitForFunction(()=>window.test)
      await p.evaluate(()=>{window.test.server(window.profileServer);window.test.event('A')})
      await expect(p.getByLabel('Företagsnamn')).toHaveValue('Name from older view')
    }
    await older.getByLabel('Företagsnamn').fill('Concurrent one')
    await newer.getByLabel('Företagsnamn').fill('Concurrent two')
    await Promise.all(views.map(p=>p.getByRole('button',{name:'Spara ändringar',exact:true}).click()))
    await expect.poll(async()=> (await Promise.all(views.map(p=>p.getByText('Profilen är sparad.',{exact:true}).count()))).reduce((a,b)=>a+b,0)).toBe(1)
    await expect.poll(async()=> (await Promise.all(views.map(p=>p.getByText(/Profiluppgifterna har ändrats i en annan vy/).count()))).reduce((a,b)=>a+b,0)).toBe(1)
    assert(['Concurrent one','Concurrent two'].includes(saved.company_name))
    assert.equal(saved.default_deduction_entitlement,'full')
    console.log('PASS original facts survive refresh/remount; concurrent edits to one field have exactly one winner')
    await context.close()
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
