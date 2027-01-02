import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'
import { resolve } from 'node:path'

const modules = {
  subscriptionLimits: 'export const FREE_TRANSACTION_LIMIT=15; export const getFreeTransactionUsage=async()=>0;export const canCreateTransactions=()=>true;',
  usePaymentAccountRoleConfiguration: 'export const usePaymentAccountRoleConfiguration=()=>({configuredRoles:[],loaded:true,loading:false,error:null,reload:async()=>{}});',
  accountingService: `export {getUserId,getAccountBalances,getBalanceSheetBalances,getNEData,isYearClosed} from './tests/fixtures/accountingLoadMocks';export const getCustomerInvoices=async()=>[];export const bookStandardBookingAttempt=async()=>{throw Error('No writes')};export const bookVatV2EuServiceReverseChargeTransaction=bookStandardBookingAttempt;export const createCorrectionTransaction=bookStandardBookingAttempt;export const closeYear=bookStandardBookingAttempt;export const updateTransaction=bookStandardBookingAttempt,previewForeignBooking=bookStandardBookingAttempt,previewPeriodizedBooking=bookStandardBookingAttempt,previewOrdinaryBooking=bookStandardBookingAttempt,bookPurchaseBookingAttempt=bookStandardBookingAttempt,closePurchaseBookingAttempt=bookStandardBookingAttempt,buildForeignPurchasePayload=bookStandardBookingAttempt;`,
}
const bundle = await build({ entryPoints: ['tests/fixtures/authFocusHarness.tsx'], bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', tsconfig: 'tsconfig.json', plugins: [{ name: 'offline-auth-focus', setup(b) {
  b.onResolve({ filter: /.*/ }, args => {
    const leaf = args.path.split('/').at(-1)
    if (leaf === 'supabaseClient') return { path: resolve('tests/fixtures/authFocusMocks.ts') }
    if (leaf === 'withdrawalService') return { path: resolve('tests/fixtures/withdrawalMocks.ts') }
    if (['setupDefaultAccounts', 'dashboardVat', 'transactionHistoryLoader'].includes(leaf)) return { path: resolve('tests/fixtures/accountingLoadMocks.ts') }
    if (modules[leaf]) return { path: leaf, namespace: 'focus' }
    if (args.importer.replaceAll('\\', '/').endsWith('/src/app/page.tsx') && args.path.startsWith('@/components/') && !['AccountingDataBoundary', 'DashboardOverview', 'SubscriptionGuard', 'ResultNotice'].includes(leaf)) return { path: 'panel-' + leaf, namespace: 'focus' }
  })
  b.onLoad({ filter: /.*/, namespace: 'focus' }, args => ({ contents: modules[args.path] ?? (args.path === 'panel-Layout' ? 'export default function Layout(p){return <main><button onClick={p.onLogout}>Logga ut</button>{p.children}</main>}' : 'export default function Panel(){return null}'), loader: 'tsx', resolveDir: process.cwd() }))
} }] })
const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext()
  const origin = 'http://kan164-165.invalid/'
  let navigations = 0
  await context.route('**/*', route => {
    assert.equal(route.request().url(), origin, 'no external requests')
    navigations++
    return route.fulfill({ contentType:'text/html', body:'<html lang="sv"><meta charset="utf-8"><div id="root"></div></html>' })
  })
  const page = await context.newPage()
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  async function mount(p = page) { await p.goto(origin); await p.addScriptTag({content:bundle.outputFiles[0].text}); await p.waitForFunction(()=>window.focusTest) }
  await mount()
  const call = (name,...args)=>page.evaluate(([n,a])=>window.focusTest[n](...a),[name,args])
  async function finishLogin() {
    await expect.poll(()=>call('pendingProfiles').then(p=>p.length)).toBe(1)
    await call('finishProfile',0)
    await page.waitForFunction(()=>window.focusTest.accountingPending().length>=6)
    const groups = await page.evaluate(()=>[...new Set(window.focusTest.accountingPending().map(p=>p.group))])
    for (const group of groups) await call('finishAccounting',group,1250)
    await expect(page.getByRole('heading',{name:/Översikt|Ditt uttagsutrymme/}).first()).toBeVisible()
  }
  await call('event',null)
  const email = page.getByLabel('E-postadress',{exact:true}), password = page.getByLabel('Lösenord',{exact:true})
  const submit = page.getByRole('button',{name:'Logga in',exact:true})
  await expect(submit).toBeDisabled()
  // Password-manager equivalent: native values change without input/change events.
  await page.evaluate(()=>{
    document.querySelector('input[name=email]').value='A@example.invalid'
    document.querySelector('input[name=password]').value='synthetic-only-password'
  })
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page.getByText('Fel e-postadress eller lösenord.',{exact:true})).toBeVisible()
  assert.deepEqual((await call('loginCalls'))[0],{email:'A@example.invalid',password:'synthetic-only-password'})
  await email.fill('invalid'); await expect(submit).toBeDisabled()
  assert.equal((await call('loginCalls')).length,1)
  await email.fill('A@example.invalid'); await password.fill(''); await expect(submit).toBeDisabled()
  await password.fill('manual-only-password'); await expect(submit).toBeEnabled()
  await call('loginFailure',false); await submit.click(); await finishLogin()
  assert.deepEqual((await call('loginCalls'))[1],{email:'A@example.invalid',password:'manual-only-password'})
  console.log('PASS silent DOM autofill, manual input, invalid fields, server rejection and normal login')
  const second = await context.newPage(); await mount(second)
  await second.evaluate(()=>window.focusTest.event('A'))
  await second.evaluate(()=>window.focusTest.finishProfile(0))
  const before = navigations
  await call('event','A'); assert.equal((await call('pendingProfiles')).length,1)
  await call('logoutMode','error')
  await page.getByRole('button',{name:'Logga ut',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Åtkomsten är spärrad'})).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Utloggningen kunde inte bekräftas')
  assert.equal(await call('canWrite'),false)
  assert.equal(navigations,before)
  await expect(second.getByRole('heading',{name:'Åtkomsten är spärrad'})).toBeVisible()
  assert.equal(await second.evaluate(()=>window.focusTest.canWrite()),false)
  await call('finishProfile',0)
  await expect(page.getByRole('heading',{name:'Åtkomsten är spärrad'})).toBeVisible()
  // Late restoration must not re-open the view or launch a profile read.
  await call('event','B'); assert.equal((await call('pendingProfiles')).length,0)
  await mount(); await call('event','A')
  await expect(page.getByRole('heading',{name:'Åtkomsten är spärrad'})).toBeVisible()
  assert.equal(await call('canWrite'),false)
  for (const mode of ['throw','retained','session-error','changed-during-check']) {
    await call('logoutMode',mode)
    await page.getByRole('button',{name:'Försök logga ut igen'}).click()
    await expect(page.getByRole('alert')).toContainText('Utloggningen kunde inte bekräftas')
    assert.equal(await call('canWrite'),false)
  }
  console.log('PASS returned/thrown logout errors, retained session and verification error stay closed; reload, late owner change and second tab blocked')
  await call('logoutMode','ok')
  const reloaded = page.waitForEvent('load')
  await page.getByRole('button',{name:'Försök logga ut igen'}).click(); await reloaded
  assert.equal(await page.evaluate(()=>localStorage.getItem('sololedger.logout-pending')),null)
  await page.addScriptTag({content:bundle.outputFiles[0].text}); await page.waitForFunction(()=>window.focusTest)
  await call('event',null); await expect(page.getByRole('heading',{name:'Logga in',exact:true})).toBeVisible()
  await call('event','B'); await finishLogin()
  await call('logoutMode','ok')
  const normalReload=page.waitForEvent('load')
  await page.getByRole('button',{name:'Logga ut',exact:true}).click(); await normalReload
  assert.equal(await page.evaluate(()=>localStorage.getItem('sololedger.logout-pending')),null)
  assert.deepEqual(errors,[])
  console.log('PASS verified retry and normal logout reload only after session removal; fresh sign-in restores access')
} finally { await browser.close() }
