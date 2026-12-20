// Local, synthetic component preview. No env files, Auth, DB or external transport.
// This does not grant candidate approval or replace integrity-bound regression.
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import http from 'node:http'
import { build } from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'

assert(process.argv.length === 3 && ['--check', '--category-check', '--serve'].includes(process.argv[2]), 'Use --check, --category-check or --serve')
const source = await readFile('src/app/page.tsx', 'utf8')
const start = source.indexOf('<div className="mb-5 px-4 sm:px-6 lg:px-8">')
const end = source.indexOf("{activeTab === 'dashboard' && bookingOwnerLoaded", start)
assert(start >= 0 && end > start, 'Actual Home header boundaries must exist')
const header = source.slice(start, end).trim()
const fixture = `
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import DashboardOverview, { TaxSettingsSection } from './src/components/DashboardOverview'
import TransactionTable from './src/components/TransactionTable'
import TransactionForm from './src/components/TransactionForm'
import ProfileSettings from './src/components/ProfileSettings'
import Layout from './src/components/Layout'
import { getDefaultAccountPresetsV1 } from './src/lib/accountingKnowledge'
import { profileToCompanyVatProfile } from './src/lib/vatProfileAdapter'
import { saleWithdrawal, sealWithdrawal } from './tests/fixtures/withdrawalFixtures'
const asOf = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Stockholm'}).format(new Date())
const year = Number(asOf.slice(0,4))
const seed = saleWithdrawal()
seed.as_of = asOf
for (const row of seed.journal) {row.debit=Number(row.debit)/10;row.credit=Number(row.credit)/10}
for (const row of [...seed.transactions,...seed.journal]) row.date = year+'-01-10'
seed.periods[0].period_start = year+'-01-01';seed.periods[0].period_end=year+'-12-31'
seed.revision.facts = [{key:'coverage',value:{from:year+'-01-01',noEarlierObligations:true}},{key:'rate:'+year,value:{rate:30}}]
sealWithdrawal(seed)
window.previewCalls=[]
window.previewBookingCalls=[]
window.previewTaxRevisions=[]
window.previewTransport={userId:'synthetic-a',rpc:async(name,args)=>{
 window.previewCalls.push(name)
 if(name==='get_withdrawal_context')return {data:structuredClone(seed),error:null}
 if(name==='save_withdrawal_assessment') {window.previewTaxRevisions.push(structuredClone(seed.revision));seed.revision={...seed.revision,id:'synthetic-revision-'+window.previewCalls.length,facts:args.p_facts};sealWithdrawal(seed);return {data:'synthetic-revision',error:null}}
 throw Error('Forbidden preview RPC: '+name)
}}
const transactions=[
 {id:'sale',date:year+'-12-10',description:'Fotografering · syntetiskt exempel',type:'sale',amount:12500,source:'manual',booked:true,vat_rate:25},
 {id:'software',date:year+'-12-09',description:'Digital tjänst · syntetiskt exempel',type:'programvaror',amount:480,source:'vat_v2',booked:true,vat_rate:25,file_url:'synthetic-only/shared.pdf'},
 {id:'paper',date:year+'-12-08',description:'Kontorsmaterial · gemensamt underlag',type:'cost',amount:250,source:'manual',booked:true,vat_rate:25,file_url:'synthetic-only/shared.pdf'},
 {id:'postage',date:year+'-12-08',description:'Porto · gemensamt underlag',type:'cost',amount:100,source:'manual',booked:true,vat_rate:0,file_url:'synthetic-only/shared.pdf'},
 {id:'unknown',date:year+'-12-07',description:'Importerat konto utan BAS-hjälp',type:'unknown',amount:75,source:'sie_import',booked:true,vat_rate:0},
 {id:'draft',date:year+'-12-06',description:'Utkast · syntetiskt exempel',type:'cost',amount:50,source:'manual',booked:false,vat_rate:0},
 {id:'correction',date:year+'-12-05',description:'Rättelse · syntetiskt exempel',type:'cost',amount:125,source:'manual',booked:true,vat_rate:25,is_correction:true,corrects_ver_nr:39}
]
for (const tx of transactions) tx.user_id='synthetic-only'
const journalMap=Object.fromEntries(transactions.filter(t=>t.booked).map((t,i)=>[t.id,[
 {id:t.id+'d',ver_nr:40+i,account_number:t.id==='sale'?'1930':t.id==='unknown'?'9998':'6110',debit:t.amount,credit:0},
 {id:t.id+'k',ver_nr:40+i,account_number:t.id==='sale'?'3010':'1930',debit:0,credit:t.amount}
]]))
const kontoplan=[...getDefaultAccountPresetsV1().map(account=>({...account,hidden_from_new_booking:false})),{id:'sale',name:'Försäljning',debit_account:'1930',credit_account:'3010'}, {id:'cost',name:'Kontorsmaterial',debit_account:'6110',credit_account:'1930'}]
window.previewFavorites=[{id:'synthetic-favorite',name:'Programvara',type:'programvaror',amount:480,vat_rate:25}]
const companyVatProfileResult=profileToCompanyVatProfile({vat_status:'registered',domestic_sales_vat_treatment:'taxable',foreign_purchase_reporting:'required',default_deduction_entitlement:'full',vat_period_type:'quarter',vat_management_from:year+'-01-01'})
const original=JSON.stringify([transactions,journalMap])
window.previewUnchanged=()=>original===JSON.stringify([transactions,journalMap])
function Preview(){
 const [selectedYear,setSelectedYear]=useState(year),[taxControlTarget,setTaxControlTarget]=useState(null)
 const [activeModal,setActiveModal]=useState(null),[locked,setLocked]=useState(false),[zero,setZero]=useState(false)
 const [activeTab,setActiveTab]=useState('dashboard')
 const [taxSettingsFocusRequest,setTaxSettingsFocusRequest]=useState(0)
 const [formData,setFormData]=useState({date:asOf,description:'',amount:'',type:'',vatRate:25,inputVatDeduction:'profile_default',file:null})
 const [periodisera,setPeriodisera]=useState(false),[periodMonth,setPeriodMonth]=useState((year+1)+'-01')
 const user={id:'synthetic-a',email:'syntetiskt-exempel@example.invalid'},years=[year-1,year],showFreeBanner=false,freeUsageCount=0,FREE_TRANSACTION_LIMIT=50
 const profile={id:user.id,company_name:'Syntetisk firma',subscription_type:'free',vat_status:'registered',domestic_sales_vat_treatment:'taxable',foreign_purchase_reporting:'required',default_deduction_entitlement:'full',vat_period_type:'quarter',vat_management_from:year+'-01-01'}
 const tell=message=>window.alert(message+' – endast förhandsvisning, inget skickas eller bokförs.')
 const setShowSieImport=()=>tell('SIE-import'),handleExportSIE=()=>tell('SIE-export')
 return <Layout activeTab={activeTab} setActiveTab={tab=>['dashboard','profil'].includes(tab)?setActiveTab(tab):tell('Navigering: '+tab)} onLogout={()=>tell('Logga ut')} isAdmin={false}>
  <div onClickCapture={event=>{const link=event.target.closest('a');if(link?.getAttribute('href')?.startsWith('?help')){event.preventDefault();tell('Hjälp & FAQ')}}}>
  <aside className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-950">Lokal designförhandsvisning · syntetiska uppgifter. Bokningar, bilagor, SIE och navigation till andra sidor är simulerade.</aside>
  ${header}
  <DashboardOverview owner="synthetic-a" refreshKey={selectedYear} taxControlTarget={taxControlTarget} selectedYear={selectedYear}
   taxSettingsOnly={activeTab==='profil'} taxYears={years} onOpenTaxSettings={()=>{setTaxSettingsFocusRequest(request=>request+1);setActiveTab('profil')}}
   balances={zero?{}:{'1930':12500,'3010':-10000,'2611':-2500}} bankSaldo={zero?0:12500}
   momsBreakdown={{utgaendeMoms:zero?0:2500,ingaendeMoms:0,momsNetto:zero?0:2500}}
   transactions={transactions} journalMap={journalMap} activeModal={activeModal} setActiveModal={setActiveModal}
   onOpenWithdrawal={()=>tell('Säkert uttag')} />
  {activeTab==='profil'?<ProfileSettings user={user} profile={profile} verifyProfile={async()=> 'synthetic-only-token'}
   taxSettings={<TaxSettingsSection onTarget={setTaxControlTarget} focusRequest={taxSettingsFocusRequest} onFocusComplete={()=>setTaxSettingsFocusRequest(0)} onOpenWithdrawal={()=>tell('Uttagsbedömning och historik')}/>}
   onProfileUpdate={()=>tell('Profil')} onUpdatePassword={async()=>({success:false,error:'Endast syntetisk förhandsvisning.'})}
   kontoplan={kontoplan} kontoplanLoading={false} kontoplanLoaded={true} kontoplanError={null}
   paymentAccountRoles={[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}]}
   paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null}
   onRefreshPaymentAccountRoles={async()=>{}} onSavePaymentAccountRole={async()=>{throw Error('Endast syntetisk förhandsvisning.')}}
   onClearPaymentAccountRole={async()=>{throw Error('Endast syntetisk förhandsvisning.')}}/>:<>
  <div id="transaction-form-section">
   <TransactionForm userId="synthetic-only" formData={formData} setFormData={setFormData} kontoplan={kontoplan} kontoplanReady={true}
    isYearLocked={locked} editingId={null} editingBooked={false} uploading={false}
    periodisera={periodisera} setPeriodisera={setPeriodisera} periodMonth={periodMonth} setPeriodMonth={setPeriodMonth}
    onSubmit={event=>{event.preventDefault();window.previewBookingCalls.push('ordinary');tell('Bokföring')}} onVatV2Submit={async()=>{window.previewBookingCalls.push('foreign');tell('Utlandsinköp')}} onCancelEdit={()=>{}}
    vatStatus="registered" domesticSalesVatTreatment="taxable" companyVatProfileResult={companyVatProfileResult}
    lastSubmitted={null} onSaveFavorite={async()=>{tell('Spara favorit')}} onDismissFavorite={()=>{}}
    onUploadAttachment={async()=>{tell('Bilaga');return 'synthetic-only/shared.pdf'}}
    paymentAccountRoles={[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}]}
    paymentAccountRolesLoading={false} paymentAccountRolesLoaded={true} paymentAccountRolesError={null}
    onRefreshPaymentAccountRoles={async()=>{}} onOpenPaymentAccountSettings={()=>tell('Profil')}
    onOpenCustomerInvoices={()=>tell('Fakturor')} onOpenFixedAssets={()=>tell('Inventarier')} onOpenChart={()=>tell('Bokföringskategorier')}/>
  </div>
  <TransactionTable transactions={transactions} journalMap={journalMap} kontoplan={kontoplan} isYearLocked={locked} editingId={null} selectedYear={selectedYear} onEdit={()=>tell('Redigera / hantera bilaga')} onDelete={()=>tell('Korrigera')} onFavorite={()=>tell('Favorit')} />
  <details className="mt-6 rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-700"><summary className="cursor-pointer font-semibold">Förhandsvisningens provkontroller</summary><div className="flex flex-wrap gap-4"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={zero} onChange={e=>setZero(e.target.checked)}/>Visa nollbelopp</label><label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={locked} onChange={e=>setLocked(e.target.checked)}/>Låst räkenskapsår</label></div></details>
  </>}
  </div>
 </Layout>
}
createRoot(document.getElementById('root')).render(<Preview/>)
`
const bundle = await build({ stdin: { contents: fixture, resolveDir: process.cwd(), loader: 'tsx' },
  bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', tsconfig: 'tsconfig.json',
  define: { 'process.env.NODE_ENV': '"production"' }, plugins: [{ name: 'synthetic-only', setup(b) {
    b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: 'supabase', namespace: 'preview' }))
    b.onResolve({ filter: /profileWriteGuard$/ }, () => ({ path: 'guard', namespace: 'preview' }))
    b.onResolve({ filter: /withdrawalSupplierProof$/ }, () => ({ path: 'supplier', namespace: 'preview' }))
    b.onLoad({ filter: /.*/, namespace: 'preview' }, ({ path: name }) => ({ contents: name === 'guard'
      ? 'export async function verifiedProfileRpc(){return window.previewTransport} export async function verifyProfileWrite(){throw Error("No real Auth in preview")}'
      : name === 'supplier' ? 'export async function loadWithdrawalSupplierProof(){throw Error("No suppliers in preview")}'
      : 'const query=table=>{if(!["favorites","transactions","journal_entries","accounting_attachment_history","import_batches"].includes(table))throw Error("Unknown synthetic table: "+table);const q=new Proxy({}, {get:(_,k)=>k==="then"?resolve=>resolve({data:table==="favorites"?structuredClone(window.previewFavorites):[],count:0,error:null}):()=>q});return q};export const supabase = new Proxy({from:query,storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:"/synthetic-underlag"}})})}}, {get(t,k){if(k in t)return t[k];throw Error("External data access forbidden in preview: "+String(k))}})' }))
  } }] })
const css = await postcss([tailwind()]).process(await readFile('src/app/globals.css', 'utf8'), { from: path.resolve('src/app/globals.css') })
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"
const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · lokal KAN-114-förhandsvisning</title><style>${css.css}</style></head><body style="background:#f8fafc"><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`

if (process.argv[2] === '--serve') {
  const server = http.createServer((request, response) => {
    if (request.url === '/') { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(html) }
    else if (request.url === '/synthetic-underlag') { response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); response.end('Syntetiskt underlag för lokal designgranskning. Inga verkliga uppgifter.') }
    else { response.writeHead(404); response.end() }
  })
  server.listen(3114, '127.0.0.1', () => console.log('SYNTHETIC ONLY: http://127.0.0.1:3114 — Ctrl+C stops the preview. No env/Auth/DB.'))
} else {
  const { chromium, expect } = await import('@playwright/test')
  const directory = path.resolve('coverage/kan114-local-' + Date.now())
  await mkdir(directory, { recursive: true })
  const browser = await chromium.launch({ headless: true })
  try {
    for (const width of [390, 768, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, hasTouch: width === 390 })
      const errors = [], requests = []
      page.on('pageerror', e => errors.push(e.message))
      await page.route('**/*', route => { requests.push(route.request().url()); return route.abort() })
      await page.setContent(html)
      await expect(page.getByRole('heading', { name: 'Bokföring', exact: true })).toBeVisible()
      await expect(page.getByRole('slider')).toHaveCount(0)
      if (process.argv[2] === '--category-check') {
        const category = page.getByRole('combobox', { name: 'Kategori', exact: true })
        const help = page.getByRole('button', { name: 'Hjälp mig välja kategori', exact: true })
        const guide = page.locator('section[aria-label="Kategoriguide"]')
        const query = guide.getByRole('textbox', { name: 'Vad har du köpt eller betalat?' })
        const description = page.getByRole('textbox', { name: 'Beskrivning', exact: true })
        const form = category.locator('xpath=ancestor::form')
        const amount = form.locator('input[type="number"]').first()
        await expect(help).toHaveAttribute('aria-expanded', 'false')
        await expect(guide).toBeHidden()
        await expect(page.getByText('Välj kategori efter händelsen.', { exact: false })).toHaveCount(0)
        assert(await help.evaluate(button => button.parentElement.parentElement.querySelector('select')?.getAttribute('aria-label') === 'Kategori'), 'Help lives immediately under category')
        const categoryBox = await category.boundingBox(), helpBox = await help.boundingBox()
        assert(helpBox.y >= categoryBox.y + categoryBox.height - 1, 'Help follows category visually')
        if (width >= 1024) {
          const fields = [category, description, amount, form.getByLabel('Datum', { exact: true })]
          const bottoms = await Promise.all(fields.map(async field => { const box = await field.boundingBox(); return box.y + box.height }))
          assert(Math.max(...bottoms) - Math.min(...bottoms) <= 2, 'Desktop registration fields remain aligned: ' + bottoms)
        }
        // A valid ordinary draft makes accidental submission observable.
        await category.selectOption('programvaror')
        await description.fill('Syntetiskt kategoriprov')
        await amount.fill('299')
        if (width >= 1024) {
          const linkBox = await help.boundingBox()
          const deductionTop = await page.getByText('Avdragsgill ingående moms', { exact: true }).evaluate(text => text.closest('.rounded-xl').getBoundingClientRect().top)
          assert(linkBox.y + linkBox.height <= deductionTop, 'Help never overlaps the VAT deduction card')
        }
        const positions = await Promise.all([category, description, amount].map(field => field.boundingBox()))
        const openHelp = async () => {
          if (width === 390) await help.tap()
          else if (width === 768) { await help.focus(); await help.press('Enter') }
          else await help.click()
          await expect(query).toBeFocused()
          await expect(help).toHaveAttribute('aria-expanded', 'true')
        }
        await openHelp()
        await expect(page.locator('form form')).toHaveCount(0)
        assert(await guide.evaluate(panel => {
          const form = panel.closest('form')
          const row = form.querySelector('select[aria-label="Kategori"]').closest('.grid')
          const file = form.querySelector('input[type="file"]')
          return Boolean(row.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING) && Boolean(panel.compareDocumentPosition(file) & Node.DOCUMENT_POSITION_FOLLOWING)
        }), 'Guide follows registration row and precedes attachment')
        const after = await Promise.all([category, description, amount].map(field => field.boundingBox()))
        // Opening can scroll the page; compare field positions relative to each other.
        for (let i = 0; i < after.length; i++) {
          assert.equal(after[i].x, positions[i].x)
          assert.equal(after[i].y - after[0].y, positions[i].y - positions[0].y)
        }
        await query.press('Enter')
        await expect(query).toBeFocused()
        await query.fill('Adobe Lightroom')
        await query.press('Enter')
        await expect(guide.getByRole('heading', { name: 'Programvaror & prenumerationer', exact: true })).toBeFocused()
        assert.deepEqual(await page.evaluate(() => window.previewBookingCalls), [], 'Guide Enter never submits bookkeeping')
        await guide.getByRole('button', { name: 'Tillbaka', exact: true }).click()
        await expect(query).toBeFocused()
        await expect(query).toHaveValue('Adobe Lightroom')
        await query.press('Escape')
        await expect(help).toBeFocused()
        await expect(guide).toBeHidden()
        await openHelp()
        await expect(query).toHaveValue('')
        await query.fill('Adobe Lightroom')
        await guide.getByRole('button', { name: 'Sök', exact: true }).click()
        await guide.getByRole('button', { name: 'Fortsätt till frågorna', exact: true }).click()
        await guide.getByRole('button', { name: 'Enbart i verksamheten', exact: true }).click()
        await guide.getByRole('button', { name: 'Nej, utomlands', exact: true }).click()
        await guide.getByRole('button', { name: 'Öppna Utlandsinköp', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Utlandsköp', exact: true })).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByText('Leverantörsland', { exact: true })).toBeVisible()
        await expect(help).toHaveCount(0)
        await expect(page.getByText(/Adobe, Google och Microsoft kan fakturera/)).toBeVisible()
        await page.getByRole('button', { name: 'Vanlig bokföring', exact: true }).click()
        await expect(help).toHaveAttribute('aria-expanded', 'false')
        await openHelp()
        await guide.getByRole('button', { name: 'Avbryt guiden', exact: true }).click()
        await expect(help).toBeFocused()
        await openHelp()
        await query.fill('Adobe Lightroom')
        await query.press('Enter')
        for (const name of ['Fortsätt till frågorna', 'Enbart i verksamheten', 'Ja, i Sverige', 'Ja', 'Ja']) {
          await guide.getByRole('button', { name, exact: true }).click()
        }
        await guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring och välj )/ }).click()
        await expect(category).toHaveValue('programvaror')
        await expect(category).toBeFocused()
        await expect(guide).toBeHidden()
        await expect(description).toHaveValue('Syntetiskt kategoriprov')
        await expect(amount).toHaveValue('299')
        assert.deepEqual(await page.evaluate(() => window.previewBookingCalls), [])
        assert.deepEqual(errors, [], 'No React/browser errors')
        assert.deepEqual(requests, [], 'No external requests')
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow')
        await page.screenshot({ path: path.join(directory, width + '-category-closed.png'), fullPage: true })
        await openHelp()
        await page.screenshot({ path: path.join(directory, width + '-category-open.png'), fullPage: true })
        console.log('PASS compact category help ' + width + 'px; placement, alignment, search/Enter, focus/Escape, reset, foreign handoff; no booking/external calls')
        await page.close()
        continue
      }
      const backToBooking = async () => {
        if (width < 1024) await page.getByRole('button', { name: 'Öppna meny', exact: true }).click()
        await page.getByRole('navigation', { name: 'Huvudmeny' }).filter({ visible: true }).getByRole('button', { name: 'Bokföring', exact: true }).click()
      }
      // Ordinary Profile navigation starts at account information.
      if (width < 1024) {
        await page.getByRole('button', { name: 'Öppna meny', exact: true }).click()
        await page.getByRole('navigation', { name: 'Huvudmeny' }).filter({ visible: true }).getByRole('button', { name: 'Profil', exact: true }).click()
      } else {
        await page.getByRole('button', { name: /^Mer/ }).click()
        await page.getByRole('menuitem', { name: 'Profil', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: 'Kontoinformation', exact: true })).toBeInViewport()
      const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
      assert.equal(headings[0], 'Kontoinformation', 'Account information remains the first Profile section')
      assert(headings.indexOf('Skatteinställningar') > headings.indexOf('Företagsinformation'), 'Tax settings follows company/VAT settings')
      await backToBooking()
      const openTax = async () => {
        const link = page.getByRole('button', { name: 'Skatteinställningar i Profil', exact: true })
        if (width === 390) await link.tap()
        else if (width === 768) { await link.focus(); await link.press('Enter') }
        else await link.click()
        const heading = page.getByRole('heading', { name: 'Skatteinställningar', exact: true })
        await expect(heading).toBeFocused()
        assert(await heading.evaluate(element => {
          const title = element.getBoundingClientRect()
          const section = element.closest('section').getBoundingClientRect()
          const bottomReached = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
          return title.top >= 0 && title.bottom <= window.innerHeight && (section.top <= 32 || bottomReached)
        }), 'Direct link focuses the section and scrolls to it, respecting the page bottom')
      }
      await openTax()
      const taxSettings = page.getByRole('region', { name: 'Skatteinställningar', exact: true })
      const slider = taxSettings.getByRole('slider')
      await expect(slider).toHaveValue('30')
      await expect(taxSettings.getByRole('combobox', { name: 'Inkomstår', exact: true })).toHaveValue(String(new Date().getFullYear()))
      await slider.fill('35')
      await expect(taxSettings).toContainText('Osparad ändring: 35 %. Beloppen använder fortfarande 30 %.')
      await backToBooking()
      await expect(page.getByRole('button', { name: /^Skatt · 30%/ })).toBeVisible()
      assert.equal(await page.evaluate(() => window.previewCalls.filter(name => name === 'save_withdrawal_assessment').length), 0, 'Draft and navigation never save')
      await openTax()
      await expect(slider).toHaveValue('30')
      await slider.fill('35')
      await taxSettings.getByRole('button', { name: /^Spara årsprocent/ }).click()
      await expect(taxSettings.getByText('Sparad: 35 %', { exact: true })).toBeVisible()
      assert.equal(await page.evaluate(() => window.previewTaxRevisions[0].facts.find(f => f.key.startsWith('rate:')).value.rate), 30, 'Synthetic previous revision preserved')
      await page.screenshot({ path: path.join(directory, width + '-profile-tax.png'), fullPage: true })
      await backToBooking()
      await expect(page.getByRole('button', { name: /^Skatt · 35%/ })).toContainText(/3\s*500 kr/)
      await expect(page.getByRole('region', { name: 'Uttagsutrymme' })).toContainText(/6\s*500 kr/)
      await expect(page.getByRole('slider')).toHaveCount(0)
      await openTax()
      await slider.fill('30')
      await taxSettings.getByRole('button', { name: /^Spara årsprocent/ }).click()
      await expect(taxSettings.getByText('Sparad: 30 %', { exact: true })).toBeVisible()
      const incomeYear = taxSettings.getByRole('combobox', { name: 'Inkomstår', exact: true })
      const currentIncomeYear = Number(await incomeYear.inputValue())
      await incomeYear.selectOption(String(currentIncomeYear - 1))
      await expect(taxSettings.getByText('Standardprocent: 45 % (inte sparad)', { exact: true })).toBeVisible()
      await slider.fill('40')
      await taxSettings.getByRole('button', { name: /^Spara årsprocent/ }).click()
      await expect(taxSettings.getByText('Sparad: 40 %', { exact: true })).toBeVisible()
      await backToBooking()
      await expect(page.getByRole('combobox', { name: 'Räkenskapsår', exact: true })).toHaveValue(String(currentIncomeYear))
      await expect(page.getByRole('button', { name: /^Skatt · 30%/ })).toBeVisible()
      await openTax()
      await expect(incomeYear).toHaveValue(String(currentIncomeYear - 1))
      await expect(slider).toHaveValue('40')
      await incomeYear.selectOption(String(currentIncomeYear))
      await expect(taxSettings.getByText('Sparad: 30 %', { exact: true })).toBeVisible()
      await backToBooking()
      await expect(page.getByRole('combobox', { name: 'Räkenskapsår', exact: true })).toHaveValue(String(currentIncomeYear))
      if (width < 1024) {
        await page.getByRole('button', { name: 'Öppna meny', exact: true }).click()
        await expect(page.getByRole('navigation', { name: 'Huvudmeny' }).filter({ visible: true })).toBeVisible()
        await page.getByRole('button', { name: 'Stäng meny', exact: true }).click()
      } else await expect(page.getByRole('navigation', { name: 'Huvudmeny' })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Kategori', exact: true })).toBeVisible()
      const standard = page.locator('#transaction-form-section').getByRole('button', { name: 'Vanlig bokföring', exact: true })
      const foreign = page.locator('#transaction-form-section').getByRole('button', { name: 'Utlandsköp', exact: true })
      await expect(foreign).toBeVisible()
      await expect(standard).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByRole('heading', { name: 'Registrera bokföringshändelse', exact: true })).toBeVisible()
      const ordinarySubmit = page.getByRole('button', { name: 'Bokför', exact: true }).filter({ visible: true })
      await expect(ordinarySubmit).toBeDisabled()
      assert.deepEqual(await ordinarySubmit.evaluate(button => {
        const style = getComputedStyle(button)
        return [style.opacity, style.backgroundColor, style.color]
      }), ['1', 'oklch(0.929 0.013 255.508)', 'oklch(0.446 0.043 257.281)'], 'Disabled submit remains readable (installed Tailwind slate-200/slate-600)')
      await expect(page.getByText(/^Byte till Vanlig bokföring rensar/)).toHaveCount(0)
      await page.getByRole('button', { name: 'Hjälp mig välja kategori', exact: true }).click()
      await page.getByRole('textbox', { name: 'Vad har du köpt eller betalat?' }).fill('Adobe Lightroom')
      await page.getByRole('button', { name: 'Sök', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Programvaror & prenumerationer', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Hjälp mig välja kategori', exact: true }).click()
      await page.screenshot({ path: path.join(directory, width + '-whole-page.png'), fullPage: true })
      const category = page.getByRole('combobox', { name: 'Kategori', exact: true })
      const categories = await category.locator('option').evaluateAll(options => options.map(o => [o.value, o.textContent]))
      assert((await foreign.boundingBox()).y < (await category.boundingBox()).y, 'Mode choice precedes category')
      await category.selectOption('programvaror')
      const bookingForm = page.locator('#transaction-form-section > div > form').last()
      const description = bookingForm.getByRole('textbox', { name: 'Beskrivning', exact: true })
      const amount = bookingForm.locator('input[type="number"]').first()
      await description.fill('Syntetiskt utkast')
      await amount.fill('299')
      await bookingForm.locator('input[type="file"]').setInputFiles({ name: 'syntetiskt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF synthetic-only') })
      await page.getByText('Periodisera till nästa räkenskapsår', { exact: true }).click()
      await expect(page.getByRole('checkbox', { name: /Periodisera till nästa/ })).toBeChecked()
      await expect(page.getByText('Väljer du Utlandsköp stängs periodiseringen av.', { exact: true })).toBeVisible()
      await foreign.click()
      await expect(foreign).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByText('Leverantörsland', { exact: true })).toBeVisible()
      const foreignSubmit = page.getByRole('button', { name: 'Bokför utlandsköp', exact: true })
      await expect(foreignSubmit).toHaveCount(1)
      assert(await foreignSubmit.evaluate(button => {
        const form = button.closest('form')
        return form.lastElementChild.contains(button) && [...form.querySelectorAll('input,select,textarea')].every(field => field.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING)
      }), 'Foreign submit follows every field, assessment and attachment')
      assert.equal(await foreignSubmit.evaluate(button => getComputedStyle(button).backgroundColor), 'oklch(0.488 0.243 264.376)', 'Foreign submit is blue-700')
      await foreignSubmit.click()
      await expect(page.getByText('Bokföringen stoppades. Åtgärda punkterna nedan och försök igen.', { exact: true })).toBeVisible()
      assert.deepEqual(await page.evaluate(() => window.previewBookingCalls), [], 'Unresolved foreign assessment never reaches booking callback')
      const country = bookingForm.locator('select').filter({ has: page.locator('option[value="DE"]') })
      await country.selectOption('DE')
      await expect(page.getByText(/^Byte till Vanlig bokföring rensar/)).toBeVisible()
      await foreign.focus()
      await foreign.press('Space')
      await expect(country).toHaveValue('DE')
      await page.screenshot({ path: path.join(directory, width + '-foreign-form.png'), fullPage: true })
      await page.getByText('Förhandsvisningens provkontroller', { exact: true }).click()
      await page.getByLabel('Låst räkenskapsår').check()
      await expect(foreignSubmit).toBeDisabled()
      await expect.poll(() => foreignSubmit.evaluate(button => {
        const style = getComputedStyle(button)
        return [style.opacity, style.backgroundColor, style.color]
      })).toEqual(['1', 'oklch(0.929 0.013 255.508)', 'oklch(0.446 0.043 257.281)'])
      await foreignSubmit.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(directory, width + '-foreign-disabled.png') })
      await page.getByLabel('Låst räkenskapsår').uncheck()
      await page.getByText('Förhandsvisningens provkontroller', { exact: true }).click()
      await standard.click()
      await expect(foreign).toHaveAttribute('aria-pressed', 'false')
      await expect(description).toHaveValue('Syntetiskt utkast')
      await expect(amount).toHaveValue('299')
      await expect(page.getByText('syntetiskt.pdf', { exact: false })).toBeVisible()
      await expect(page.getByRole('checkbox', { name: /Periodisera till nästa/ })).not.toBeChecked()
      assert.deepEqual(await category.locator('option').evaluateAll(options => options.map(o => [o.value, o.textContent])), categories, 'All categories preserved across mode changes')
      await foreign.click()
      await expect(country).toHaveValue('unknown')
      await standard.focus()
      await standard.press('Enter')
      await expect(standard).toHaveAttribute('aria-pressed', 'true')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow at ' + width)
      for (const text of ['Visa historik ↗', 'Visa beräkning ↗', 'Visa detaljer ↗', 'Visa resultaträkning ↗']) await expect(page.getByText(text, { exact: true })).toBeVisible()
      await page.getByText('Förhandsvisningens provkontroller', { exact: true }).click()
      await page.getByLabel('Visa nollbelopp').check()
      const tax = page.getByRole('button', { name: /^Skatt ·/ })
      await expect(tax).toContainText('0 kr')
      await expect(tax).not.toContainText('−0')
      await tax.click()
      await expect(page.getByText('Skatteexempel · ' + new Date().getFullYear(), { exact: true })).toBeVisible()
      assert(!await page.locator('#root').innerText().then(text => /[−-]0 kr/.test(text)), 'No negative zero in tax details')
      await page.getByRole('button', { name: 'Stäng', exact: true }).click()
      await page.getByLabel('Visa nollbelopp').uncheck()
      const geometry = card => card.evaluate(element => {
        const row = element.closest('tr') ?? element.closest('article') ?? element.parentElement
        const table = element.closest('table') ?? row
        const a = row.getBoundingClientRect(), b = table.getBoundingClientRect()
        return [a.x, a.y, a.width, a.height, b.x, b.y, b.width, b.height, window.scrollX, window.scrollY]
      })
      let tooltipNumber = 0
      const tooltipCheck = async (card, unknown = false) => {
        await card.scrollIntoViewIfNeeded()
        const before = await geometry(card)
        const tip = page.getByRole('tooltip')
        if (width === 390) await card.tap()
        else await card.hover()
        await expect(tip).toBeVisible()
        await expect(tip).toContainText(unknown ? 'Kontonamn saknas i BAS-hjälpen.' : 'SoloLedgers BAS-hjälp · inte verifierat importnamn')
        await expect(tip).toContainText('Debet:')
        await expect(tip).toContainText('Kredit:')
        assert.deepEqual(await geometry(card), before, 'Opening tooltip must not change row/table geometry or scroll')
        const bounds = await tip.boundingBox()
        assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= 1000, 'Tooltip fits viewport')
        await page.screenshot({ path: path.join(directory, width + '-tooltip-' + (++tooltipNumber) + '.png') })
        if (width !== 390) {
          await tip.hover()
          await expect(tip).toBeVisible()
        } else {
          await card.tap()
          await expect(tip).toHaveCount(0)
          assert.deepEqual(await geometry(card), before, 'Second mobile tap closes without moving layout')
        }
        await page.keyboard.press('Escape')
        await page.mouse.move(1, 1)
        await expect(tip).toHaveCount(0)
        await page.mouse.click(1, 1)
        await card.focus()
        await expect(tip).toBeVisible()
        assert.equal(await card.getAttribute('aria-describedby'), await tip.getAttribute('id'), 'Focus describes the floating account information')
        assert.deepEqual(await geometry(card), before, 'Keyboard focus opens tooltip without moving layout')
        await page.keyboard.press('Escape')
        await expect(tip).toHaveCount(0)
        await expect(card).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(tip).toBeVisible()
        await page.keyboard.press('Enter')
        await expect(tip).toHaveCount(0)
        await page.keyboard.press('Space')
        await expect(tip).toBeVisible()
        assert.deepEqual(await geometry(card), before, 'Keyboard activation leaves row/table and scroll unchanged')
        await page.mouse.click(1, 1)
        await expect(tip).toHaveCount(0)
      }
      const debit = page.getByRole('button', { name: 'Konto 6110, Debet, visa kontodetaljer', exact: true }).filter({ visible: true }).first()
      await tooltipCheck(debit)
      await tooltipCheck(page.getByRole('button', { name: 'Konto 9998, Debet, visa kontodetaljer', exact: true }).filter({ visible: true }), true)
      const foreignDetailsCheck = async summary => {
        const details = summary.locator('..')
        await expect(details).toHaveJSProperty('open', false)
        if (width === 390) await summary.tap()
        else await summary.click()
        await expect(details.getByText('VAT V2 · utlandsinköp', { exact: true })).toBeVisible()
        await summary.focus()
        await summary.press('Enter')
        await expect(details).toHaveJSProperty('open', false)
        await summary.press('Space')
        await expect(details.getByText('VAT V2 · utlandsinköp', { exact: true })).toBeVisible()
        if (width === 390) await summary.tap()
        else await summary.click()
        await expect(details).toHaveJSProperty('open', false)
      }
      await expect(page.getByText('Teknisk information', { exact: true })).toHaveCount(0)
      await foreignDetailsCheck(page.locator('summary').filter({ hasText: 'Utlandsköp' }).filter({ visible: true }))
      await page.screenshot({ path: path.join(directory, width + '-rows.png'), fullPage: true })
      await page.getByRole('switch', { name: 'Gruppera gemensamma underlag' }).click()
      const group = page.getByRole('region', { name: 'Gemensamt underlag' }).filter({ visible: true })
      await expect(group).toHaveCount(1)
      await group.getByRole('button', { name: 'Visa verifikationer', exact: true }).click()
      await expect(group.getByRole('article')).toHaveCount(3)
      await foreignDetailsCheck(group.locator('summary').filter({ hasText: 'Utlandsköp' }))
      await tooltipCheck(group.getByRole('button', { name: 'Konto 6110, Debet, visa kontodetaljer', exact: true }).first())
      await page.getByLabel('Låst räkenskapsår').check()
      await expect(standard).toBeDisabled()
      await expect(foreign).toBeDisabled()
      await expect(group.getByRole('button', { name: 'Korrigera', exact: true })).toHaveCount(0)
      assert(await page.evaluate(() => window.previewUnchanged()), 'Presentation must not mutate supplied transactions')
      assert.deepEqual(errors, [])
      assert.deepEqual(requests, [])
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Expanded group fits at ' + width)
      await page.screenshot({ path: path.join(directory, width + '-group.png'), fullPage: true })
      console.log('PASS synthetic local preview ' + width + 'px; actual header/cards/list, zero, details, grouping, locked actions, no external requests')
      await page.close()
    }
    console.log('Evidence: ' + directory)
  } finally { await browser.close() }
}
