import {assetReviewPlanSource} from '../tests/fixtures/legacyAssetReviewAdapter.mjs'
import {currentServiceExports,noTransportSdk} from '../tests/fixtures/currentServiceInterface.mjs'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync, mkdirSync } from 'node:fs'
import postcss from 'postcss'
import tailwindcss from '@tailwindcss/postcss'
import path from 'node:path'
import { chromium, expect } from '@playwright/test'

// Render the actual panel. All service calls are intercepted in the bundle;
// all browser requests are fulfilled locally. No live bookkeeping is possible.
const annualTemplate=JSON.parse(readFileSync('tests/fixtures/annualDepreciationReview.json','utf8')).request.expected_review
const rules = { taxYear: 2026, priceBaseAmount: 59200, halfPriceBaseAmount: 29600, ruleVersion: 'synthetic',
  rules: { fixedAssetsK1: { smallValueComparison: 'lt', collectiveFullWriteoffComparison: 'lte', ordinaryDecliningBalancePercent: 30 } } }
const entry = `import React from 'react'; import {createRoot} from 'react-dom/client';
import Panel from './src/components/FixedAssetsPanel';import{beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';
const root=createRoot(document.getElementById('root'));let key=0;
window.renderAssetPanel=()=>{const owner='00000000-0153-4000-8000-'+String(++key).padStart(12,'0');window.fixtureServiceOwner=owner;acceptProfileContext(beginProfileContext(owner),owner);root.render(<Panel key={key} owner={owner} onOpenForeignPurchase={()=>{throw Error('Unexpected foreign action')}} verifyProfile={async()=>owner} selectedYear={window.assetFixture.year||2026} isYearLocked={false}
companyVatProfileResult={{profile:{defaultDeductionEntitlement:window.assetFixture.deduction || 'none'}}} paymentAccountRoles={[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}]}
paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null}
onRefreshPaymentAccountRoles={()=>{}} onOpenPaymentAccountSettings={()=>{}} onBookkeepingChanged={()=>{}}/>)};
window.renderAssetPanel();`
const service = currentServiceExports(["previewFixedAssetAcquisition","bookPurchaseBookingAttempt","closePurchaseBookingAttempt","buildFixedAssetAcquisitionPayload"])+`export async function getFixedAssets(){return window.assetFixture.assets}
export async function getFixedAssetDepreciationRuns(){return window.assetFixture.runs || []}
export async function getFixedAssetDepreciationPreview(){return window.assetFixture.preview || {status:'empty',book_value:0}}
export async function getTaxRuleParametersForYear(){if(window.assetFixture.ruleError)throw Error(window.assetFixture.ruleError);return window.assetFixture.rules}
export async function bookFixedAssetAcquisition(input){window.assetFixture.sent.push(input);throw Error('Synthetic transport stopped before booking')}
export async function bookFixedAssetDepreciation(...args){window.assetFixture.annual=args;throw Error('Synthetic annual transport stopped')}
export async function retireFixedAsset(...args){window.assetFixture.retireCalls=(window.assetFixture.retireCalls||0)+1;window.assetFixture.retired=args;await new Promise(r=>setTimeout(r,150));return {success:true}}`
const bundle = await build({ stdin: { contents: entry, loader: 'tsx', resolveDir: process.cwd() }, bundle: true,
  write: false, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'synthetic-asset-service', setup(b) {
    b.onResolve({filter:/^fixture-current-accounting-service$/},()=>({path:path.resolve('src/lib/accountingService.ts')}))
    b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'synthetic'}))
    b.onResolve({ filter: /(?:^|\/)accountingService$/ }, () => ({ path: 'asset-service', namespace: 'synthetic' }))
    b.onLoad({ filter: /.*/, namespace: 'synthetic' }, args => ({ contents:args.path==='sdk'?noTransportSdk+assetReviewPlanSource+`window.fixtureServiceRpc=async(name,args)=>{if(name==='preview_fixed_asset_acquisition')return{data:fixtureAssetReview(args.p_payload,window.fixtureServiceOwner,window.assetFixture),error:null};if(name==='book_fixed_asset_acquisition_atomic'){window.assetFixture.sent.push(legacyAssetInput(args.p_payload));return{data:{success:false,outcome:'rejected',attempt_closed:true,attempt_user:window.fixtureServiceOwner,attempt_key:args.p_payload.idempotency_key,attempt_kind:'asset',attempt_request:args.p_payload},error:null}}if(name==='get_fixed_asset_depreciation_preview'){const f=window.assetFixture,v=f.preview,p=${JSON.stringify(annualTemplate)};p.user_id=window.fixtureServiceOwner;p.signature=v.signature;p.basis_amount=v.basis_amount;p.depreciation_amount=v.depreciation_amount;p.remaining_book_value=v.basis_amount-v.depreciation_amount;p.method=v.method;p.assets=f.assets.map((a,i)=>({id:'00000000-0153-4000-8000-'+String(100+i).padStart(12,'0'),description:a.description,acquisition_date:a.acquisitionDate,capitalized_amount:a.capitalizedAmount,status:a.assetStatus}));p.journal.debit=v.depreciation_amount;p.journal.credit=v.depreciation_amount;p.journal.rows=p.journal.rows.map((r,i)=>({...r,debit:i===0?v.depreciation_amount:0,credit:i===1?v.depreciation_amount:0}));return{data:{status:'ready',review:p},error:null}}if(name==='book_fixed_asset_depreciation_checked'){window.assetFixture.annual=[args.p_payload.fiscal_year,structuredClone(window.assetFixture.preview),true];throw Error('Synthetic annual transport stopped')}throw Error('Synthetic RPC plan not configured: '+name)};`:service,loader:'ts',resolveDir:process.cwd() }))
  } }] })
const css = await postcss([tailwindcss()]).process(readFileSync('src/app/globals.css','utf8').replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "./src/components/FixedAssetsPanel.tsx";\n@source "./src/components/SwedishDateInput.tsx";'), {from:path.resolve('inventory-ux.css')})
const screenshots='test-results/inventory-ux-'+Date.now();mkdirSync(screenshots,{recursive:true})
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } })
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => route.fulfill({ body: '<div id="root"></div>', contentType: 'text/html' }))
  await page.goto('http://127.0.0.1:31062')
  await page.evaluate(rules => { window.assetFixture = { assets: [], rules, sent: [] } }, rules)
  await page.addStyleTag({content:css.css})
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const setup = async (gross, connected = false) => {
    const disclosure=page.locator('.asset-acquisition');if(await disclosure.getAttribute('open')===null)await disclosure.locator(':scope>summary').click()
    await page.getByLabel('Datum', { exact: true }).fill('2026-03-01')
    await page.getByLabel('Beskrivning', { exact: true }).fill('Synthetic equipment')
    await page.getByLabel('Belopp inkl. moms', { exact: true }).fill(String(gross))
    await page.getByRole('radio', { name: connected ? 'Del av paket, delleverans eller ihopkopplat köp' : 'Fristående köp', exact: true }).check()
  }
  await setup(35000)
  await expect(page.getByText('Direkt kostnad: mindre värde', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Granska inventarieköp', exact: true }).click();await page.getByRole('dialog',{name:'Granska inventarieköp',exact:true}).getByRole('button',{name:'Bekräfta och bokför',exact:true}).click()
  await expect.poll(() => page.evaluate(() => window.assetFixture.sent.length)).toBe(1)
  const sent = await page.evaluate(() => window.assetFixture.sent[0])
  assert.equal(sent.thresholdBasisAmount, 28000); assert.equal(sent.grossAmount, 35000)
  assert.equal(sent.vatDeductionEntitlement, 'none'); assert.deepEqual(sent.expectedPriorAssetIds, [])
  await page.getByLabel('Belopp inkl. moms', { exact: true }).fill('37000')
  await expect(page.getByText('Direkt kostnad: mindre värde', { exact: true })).toHaveCount(0)
  await page.getByLabel(/Beräknad ekonomisk livslängd/).selectOption('max_three_years')
  await expect(page.getByText('Direkt kostnad: kort livslängd', { exact: true })).toBeVisible()
  // Real group-expansion preview, selecting only B must still include A.
  const member = { fiscalYear: 2026, acquisitionDate: '2026-01-01', acquisitionGroupId: 'G', assetStatus: 'expensed',
    decisionType: 'immediate_expense_small_value', taxableBaseAmount: 10000, expensedAmount: 12500, capitalizedAmount: 0,
    paymentAccountRole: 'business_payment_account', ruleYear: 2026 }
  await page.evaluate(member => {
    window.assetFixture.assets = [{ ...member, id: 'A', description: 'Part A' }, { ...member, id: 'B', description: 'Part B' }]
    window.renderAssetPanel()
  }, member)
  await setup(12500, true)
  await page.getByLabel(/Part B/).check()
  await page.getByLabel(/Beräknad ekonomisk livslängd/).selectOption('more_than_three_years_or_unknown')
  await expect(page.getByText(/Bedömningsvärde exklusive fakturamoms: 30/)).toBeVisible()
  await expect(page.getByText(/Tidigare direktkostnadsförda delar:/)).toContainText(/25\s*000/)
  await page.getByRole('button', { name: 'Granska inventarieköp', exact: true }).click();await page.getByRole('dialog',{name:'Granska inventarieköp',exact:true}).getByRole('button',{name:'Bekräfta och bokför',exact:true}).click()
  await expect.poll(() => page.evaluate(() => window.assetFixture.sent.length)).toBe(2)
  const grouped = await page.evaluate(() => window.assetFixture.sent[1])
  assert.deepEqual(grouped.expectedPriorAssetIds, ['A', 'B']); assert.equal(grouped.thresholdBasisAmount, 30000)
  assert.equal(grouped.expectedReclassificationAmount, 25000)
  await page.getByLabel('Datum', { exact: true }).fill('2025-03-01')
  await expect(page.locator('.asset-acquisition').getByRole('alert')).toContainText('valt bokföringsår')
  await page.evaluate(() => {
    window.assetFixture.assets = [{id:'CAP',fiscalYear:2025,acquisitionDate:'2025-01-01',assetStatus:'active',
      decisionType:'capitalized',capitalizedAmount:40000,expensedAmount:0,description:'Capital asset',paymentAccountRole:'business_payment_account',ruleYear:2025}]
    window.assetFixture.runs = [{id:'prior',fiscalYear:2025,depreciationAmount:12000,depreciationDate:'2025-12-31',depreciationBasis:40000,ruleYear:2025,method:'k1_main_rule_30_percent'}]
    window.assetFixture.preview = {status:'ready',basis_amount:28000,depreciation_amount:28000,book_value:28000,
      signature:'reviewed-snapshot',method:'k1_half_pbb_full_writeoff'}
    window.renderAssetPanel()
  })
  await page.locator('.asset-alt-annual-toggle>summary').click()
  const annualButton=page.getByRole('button',{name:'Granska årsavskrivning',exact:true})
  await expect(annualButton).toBeDisabled()
  await expect(page.locator('.asset-annual').getByText(/Preliminär avskrivning 28\s*000,00/)).toBeVisible()
  await page.getByRole('checkbox',{name:/Jag bekräftar att räkenskapsåret/}).check()
  await annualButton.click();await page.getByRole('dialog',{name:'Granska årsavskrivning',exact:true}).getByRole('button',{name:'Bekräfta och bokför årsavskrivning',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>window.assetFixture.annual?.[1]?.signature)).toBe('reviewed-snapshot')
  assert.equal(await page.evaluate(()=>window.assetFixture.annual[2]),true)
  await page.evaluate(()=>{window.assetFixture.preview={status:'empty',book_value:0};window.renderAssetPanel()})
  await expect(annualButton).toHaveCount(0)
  await expect(page.getByText('Bokfört värde kollektivt').locator('..')).toContainText('0,00 kr')
  await page.evaluate(()=>{window.assetFixture.preview={status:'blocked',reason:'Okänd årslängd kräver kontroll'};window.renderAssetPanel()})
  await expect(page.locator('.asset-alt-warning')).toContainText('Okänd årslängd')
  await setup(35000)
  await expect(page.getByRole('button',{name:'Granska inventarieköp',exact:true})).toBeEnabled()
  await page.evaluate(()=>{Object.assign(window.assetFixture,{assets:[],runs:[],preview:{status:'empty',book_value:0},deduction:'full'});window.renderAssetPanel()})
  await setup(10000)
  const effects=page.getByRole('list',{name:'Det händer när du bokför'})
  await expect(effects).toContainText(/1930 minskar med 10\s*000,00/)
  await expect(effects).toContainText(/Avdragsgill moms: 2\s*000,00/)
  await expect(effects).toContainText(/Kostnad direkt: 8\s*000,00/)
  await page.getByLabel('Belopp inkl. moms',{exact:true}).fill('50000')
  await page.getByLabel('Beräknad ekonomisk livslängd',{exact:true}).selectOption('more_than_three_years_or_unknown')
  await expect(effects).toContainText(/Inventarievärdet ökar med 40\s*000,00/)
  await expect(effects).toContainText('ingen kostnad i resultatet direkt')
  await page.getByLabel('Betalning',{exact:true}).selectOption('owner_private')
  await expect(effects).toContainText('företagets bankkonto påverkas inte')
  await expect(effects).toContainText('2018')
  await page.screenshot({path:screenshots+'/private-capital-desktop.png',fullPage:true})
  await page.getByLabel('Leverantörsland',{exact:true}).selectOption('foreign')
  await expect(effects).toHaveCount(0)
  await expect(page.getByText(/Ingen bokföring kan göras ännu/)).toContainText('Endast svenska')
  await page.evaluate(()=>{Object.assign(window.assetFixture,{deduction:'partial'});window.renderAssetPanel()})
  await setup(35000)
  await expect(page.getByText(/Delvis momsavdrag stöds inte här/)).toBeVisible()
  await expect(effects).toContainText('Momsavdrag: 0 kr')
  await expect(effects).toContainText(/Kostnad direkt: 35\s*000,00/)
  await page.getByRole('radio',{name:'Osäkert',exact:true}).check()
  await expect(effects).toHaveCount(0)
  await expect(page.getByText(/Ingen bokföring kan göras ännu/)).toContainText('Sambandet')
  await page.setViewportSize({width:375,height:900})
  await expect(page.getByRole('button',{name:'Granska inventarieköp',exact:true})).toBeDisabled()
  const help=page.getByRole('button',{name:'Visa förklaring'}).first()
  await help.click()
  const note=page.getByRole('note');await expect(note).toBeVisible()
  const rect=await note.boundingBox();assert(rect.x>=0 && rect.x+rect.width<=375)
  await page.screenshot({path:screenshots+'/help-mobile.png',fullPage:true})
  await help.press('Escape');await expect(note).toHaveCount(0)
  console.log('PASS purchase effects full/none/partial/private/blocked and mobile keyboard/touch help; screenshots '+screenshots)
  const sentCount=await page.evaluate(()=>window.assetFixture.sent.length)
  await page.evaluate(member=>{Object.assign(window.assetFixture,{deduction:'none',assets:[{...member,id:'E',description:'Unused equipment'}]});window.renderAssetPanel()},member)
  const retire=page.getByRole('button',{name:'Inte längre i bruk',exact:true});await retire.click()
  const dialog=page.getByRole('dialog',{name:'Markera som inte längre i bruk?',exact:true}),cancel=dialog.getByRole('button',{name:'Avbryt',exact:true}),confirm=dialog.getByRole('button',{name:'Bekräfta',exact:true})
  await expect(dialog).toContainText('Unused equipment');await expect(dialog).toContainText('31/12/2026');await expect(dialog).toContainText('Befintlig bokföring, moms och bokförda avskrivningar ändras inte');await expect(dialog).toContainText('framtida paketköp');await expect(dialog).toContainText('kan inte ångras i appen idag');await expect(cancel).toBeFocused();assert.equal(await page.evaluate(()=>window.assetFixture.retireCalls||0),0)
  await cancel.press('Enter');await expect(dialog).not.toBeVisible();await expect(retire).toBeFocused();assert.equal(await page.evaluate(()=>window.assetFixture.retireCalls||0),0)
  await retire.click();await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await expect(retire).toBeFocused();assert.equal(await page.evaluate(()=>window.assetFixture.retireCalls||0),0)
  await retire.click();await cancel.click();await expect(dialog).not.toBeVisible();assert.equal(await page.evaluate(()=>window.assetFixture.retireCalls||0),0)
  await retire.click();await confirm.evaluate(button=>{button.click();button.click()});await expect(dialog.getByRole('button',{name:'Bekräftar…',exact:true})).toBeDisabled();await expect(cancel).toBeDisabled()
  await expect(page.getByText('Utrustningen är markerad som inte längre i bruk. Bokföringen är oförändrad.')).toBeVisible()
  assert.equal(await page.evaluate(()=>window.assetFixture.retired[0]),'E')
  assert.equal(await page.evaluate(()=>window.assetFixture.retired[1]),'2026-12-31');assert.equal(await page.evaluate(()=>window.assetFixture.retireCalls),1)
  assert.equal(await page.evaluate(()=>window.assetFixture.sent.length),sentCount)
  console.log('PASS register-only retirement label/help and unchanged acquisition write path')
  // KAN-158: actual panel catch/render/retry, with no network or writes.
  await page.evaluate(()=>{Object.assign(window.assetFixture,{year:2027,ruleError:'Skatteregeln för året saknas eller kunde inte hämtas: SoloLedger saknar verifierade skatteregler för år 2027. Bokningen stoppades.'});window.renderAssetPanel()})
  await expect(page.getByRole('alert')).toContainText('saknar verifierade inventarieregler för 2027')
  await expect(page.getByRole('alert')).toContainText('Inköp och avskrivning är spärrade tills årsregeln har lagts till')
  await expect(page.getByRole('alert')).toContainText('Kontakta support')
  await expect(page.getByRole('button',{name:'Granska inventarieköp',exact:true})).toHaveCount(0)
  await page.screenshot({path:screenshots+'/missing-rule-2027-mobile.png',fullPage:true})
  await page.evaluate(()=>{window.assetFixture.ruleError='Synthetic network failure';window.renderAssetPanel()})
  await expect(page.getByRole('alert')).toContainText('Kunde inte hämta inventarieuppgifter för 2027')
  await expect(page.getByRole('alert')).toContainText('Försök igen')
  await expect(page.getByRole('alert')).not.toContainText('saknar verifierade inventarieregler')
  await page.evaluate(()=>{Object.assign(window.assetFixture,{ruleError:null,assets:[],runs:[],preview:{status:'empty',book_value:0},rules:{...window.assetFixture.rules,taxYear:2027,priceBaseAmount:59600,halfPriceBaseAmount:29800}})})
  await page.getByRole('button',{name:'Försök igen',exact:true}).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.asset-acquisition')).toBeVisible()
  assert.equal(await page.evaluate(()=>window.assetFixture.sent.length),sentCount)
  console.log('PASS KAN-158: 2027 missing-rule notice, fail-closed panel, network error and successful retry without booking')
  assert.deepEqual(errors, [])
  console.log('KAN-62 actual panel: gross/net preview, exact boundary, short life, complete group and year guard PASS (synthetic transport)')
} finally { await browser.close() }
