import {standardReviewExports} from '../tests/fixtures/legacyStandardReviewAdapter.mjs'
import {currentServiceExports,actualServiceAlias,profileRpcFixture} from '../tests/fixtures/currentServiceInterface.mjs'
// Real Home + TransactionForm, local-origin browser persistence/Web Locks.
// Every request intercepted; synthetic RPC/storage boundaries only.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
const owner='00000000-0080-4000-8000-000000000001'
const profile={role:'admin',subscription_type:'paid',vat_status:'registered',domestic_sales_vat_treatment:'taxable',vat_period_type:'quarter',vat_management_from:'2026-01-01',foreign_purchase_reporting:'required',default_deduction_entitlement:'full'}
const mock={
 image:`export default function Image(){return null}`,
 supplierYearEnd:`export const supplierExpenseChoices=[];export class SupplierRejectedError extends Error{};export async function getSupplierYearEndInvoices(){return []};export async function openSupplierAttachment(){};export async function submitSupplierCommand(owner,command){localStorage.setItem('supplierReplay',JSON.stringify(command));return {success:true,invoice_id:'i',transaction_id:'t',ver_nr:10}};`,
 withdrawalService:`export class WithdrawalConflictError extends Error{};export async function loadWithdrawal(){throw Error('Syntetiskt uttagsunderlag saknas i bokningstestet')};export async function saveWithdrawal(){throw Error('Uttagsskrivning är inte tillåten i bokningstestet')};`,
 useAuth:`export const useAuth=()=>({user:{id:localStorage.getItem('testAuthOwner')||'${owner}'},profile:{...${JSON.stringify(profile)},id:localStorage.getItem('testAuthOwner')||'${owner}'},authLoading:false,verifyProfile:async()=> 'synthetic-token'});`,
 useAccountingData:`export const useAccountingData=()=>({accountingDataReady:localStorage.getItem('testAccountingError')!=='yes',accountingDataError:localStorage.getItem('testAccountingError')==='yes'?'Kunde inte hämta ekonomiska uppgifter. Inga belopp visas.':null,retryAccountingData:async()=>{localStorage.removeItem('testAccountingError');window.location.reload()},transactions:[],balances:{'1930':987654321,'3010':-123456789},balanceSheetBalances:{'1930':987654321},journalMap:{},neData:{R11:123456789,R17:123456789,bank:987654321,B9:987654321,B10_total:987654321},momsBreakdown:{utgaendeMoms:0,ingaendeMoms:0,momsNetto:0},transactionHistoryComplete:true,kontoplan:[{id:'expense',name:'Syntetisk programvara',debit_account:'5420',credit_account:'1930',default_vat_rate:25,hidden_from_new_booking:localStorage.getItem('testGate')==='closed'}],kontoplanLoaded:true,kontoplanLoading:false,isYearLocked:localStorage.getItem('testGate')==='closed',refreshData:async()=>{},refreshDataWithStatus:async()=>({ok:localStorage.getItem('testRefresh')!=='fail'})});`,
 usePaymentAccountRoleConfiguration:`export const usePaymentAccountRoleConfiguration=()=>({configuredRoles:[],loaded:true,loading:false,error:null,reload:async()=>{}});`,
 subscriptionLimits:`export const FREE_TRANSACTION_LIMIT=15; export const getFreeTransactionUsage=async()=>0;export const canCreateTransactions=()=>true;`,
 accountingService:`import {submitStandardBookingAttempt} from './src/lib/standardBookingAttempt.ts';
export const getUserId=async()=>localStorage.getItem('testAuthOwner')||'${owner}';export const getNEData=async()=>{throw Error('Unexpected extra NE read')};export const getCustomerInvoices=async()=>[];export const isYearClosed=async()=>false;
export const bookStandardBookingAttempt=async attempt=>submitStandardBookingAttempt(attempt,async(name,args)=>{
 const calls=JSON.parse(localStorage.getItem('testCalls')||'[]');calls.push(args.p_payload);localStorage.setItem('testCalls',JSON.stringify(calls));
 const key='testReceipt.'+args.p_payload.idempotency_key;const saved=localStorage.getItem(key);
 if(saved)return {data:{...JSON.parse(saved),idempotent_replay:true},error:null};
 const result={review_contract:attempt.kind==='periodized'?'periodized-review-v1':'ordinary-review-v1',success:true,transaction_id:crypto.randomUUID(),ver_nr:1,idempotent_replay:false,...(attempt.kind==='periodized'?{reversal_transaction_id:crypto.randomUUID(),reversal_ver_nr:2,periodization_group_id:crypto.randomUUID()}: {})};
 localStorage.setItem(key,JSON.stringify(result));throw Error('synthetic response lost after DB commit');
});
export const bookVatV2EuServiceReverseChargeTransaction=async()=>{};export const createCorrectionTransaction=async()=>{};
export const closeYear=async year=>{const calls=JSON.parse(localStorage.getItem('yearCloseCalls')||'[]');calls.push(year);localStorage.setItem('yearCloseCalls',JSON.stringify(calls));if(localStorage.getItem('yearCloseReject'))throw Error(localStorage.getItem('yearCloseReject'))};export const updateTransaction=async()=>{};`,
 supabaseClient:`export const supabase={from:()=>({select:()=>({eq:()=>({order:()=>Promise.resolve({data:[],error:null})})})}),storage:{from:()=>({upload:async(path,file)=>{localStorage.setItem('testUploads',String(Number(localStorage.getItem('testUploads')||0)+1));return {error:null}}})}};`,
}
mock.accountingService+=currentServiceExports(["previewForeignBooking","bookPurchaseBookingAttempt","closePurchaseBookingAttempt","buildForeignPurchasePayload"])+standardReviewExports;
mock.supplierYearEnd+=`export async function previewSupplierYearEndReview(){throw Error('Synthetic supplier review plan is not configured')};`;
mock.supabaseClient+=profileRpcFixture;
mock.useAuth=`import{requireProfileContext,beginProfileContext,acceptProfileContext}from'./src/lib/profileContext';`+mock.useAuth.replace("export const useAuth=()=>({","export const useAuth=()=>{const owner=localStorage.getItem('testAuthOwner')||'00000000-0080-4000-8000-000000000001';window.fixtureServiceOwner=owner;try{if(requireProfileContext().userId!==owner)acceptProfileContext(beginProfileContext(owner),owner)}catch{acceptProfileContext(beginProfileContext(owner),owner)}return({profileContextReady:true,profileContextKey:1,").replace("verifyProfile:async()=> 'synthetic-token'","verifyProfile:async()=>owner").replace(/\);$/,");};");
// Synthetic 3F.1 year-lock protocol: exact bound terminal receipts, no real RPC or financial computation.
mock.useAuth+=`window.fixtureServiceRpc=async(name,args)=>{if(name==='get_correction_year_protocol_kan153')return{data:'kan153-correction-year-v2',error:null};if(name!=='perform_correction_year_attempt_kan153'||args.p_action!=='yearLock'||args.p_target.kind!=='yearLock')throw Error('Unexpected RPC in year-lock fixture');const year=args.p_target.year,calls=JSON.parse(localStorage.getItem('yearCloseCalls')||'[]');calls.push(year);localStorage.setItem('yearCloseCalls',JSON.stringify(calls));const rejection=localStorage.getItem('yearCloseReject');if(!rejection)localStorage.setItem('yearServerLocked.'+year,'true');return{data:{attempt_protocol:'kan153-correction-year-v2',attempt_user:window.fixtureServiceOwner,attempt_key:args.p_key,attempt_action:'yearLock',attempt_target:args.p_target,attempt_closed:true,attempt_legacy:false,success:!rejection,outcome:rejection?'rejected':'succeeded',...(rejection?{message:rejection}:{year,closed_at:'2027-01-01T00:00:00.000Z'})},error:null}};`;
mock.useAccountingData=mock.useAccountingData.replace('useAccountingData=()=>','useAccountingData=(_owner,year)=>').replace("isYearLocked:localStorage.getItem('testGate')==='closed'","isYearLocked:localStorage.getItem('testGate')==='closed'||localStorage.getItem('yearServerLocked.'+year)==='true'").replace("refreshDataWithStatus:async()=>({ok:localStorage.getItem('testRefresh')!=='fail'})","refreshDataWithStatus:async()=>{if(localStorage.getItem('yearServerLocked.'+year)==='true')localStorage.setItem('yearCloseUiLocked','true');return{ok:localStorage.getItem('testRefresh')!=='fail'}}");
// Preserve the existing accounting fixture; add the state setter exercised by year closure.
mock.useAccountingData=mock.useAccountingData.replace('refreshData:async()=>{},',"setIsYearLocked:locked=>localStorage.setItem('yearCloseUiLocked',String(locked)),refreshData:async()=>{},")
// Optional fixture for KAN-9. Other booking tests keep their existing data.
mock.useAccountingData = mock.useAccountingData.replace(
  "kontoplan:[{id:'expense'",
  "kontoplan:JSON.parse(localStorage.getItem('testGuideCategories')) ?? [{id:'expense'",
)
mock.useAccountingData = mock.useAccountingData.replace('kontoplanLoaded:true', "kontoplanLoaded:localStorage.getItem('testGuideChartLoading')!=='yes'")
mock.useAuth = mock.useAuth.replace(
  ",id:localStorage.getItem('testAuthOwner')",
  ",vat_status:localStorage.getItem('testGuideVatStatus') ?? 'registered',id:localStorage.getItem('testAuthOwner')",
)
const bundle=await build({stdin:{contents:"import React from 'react';import{createRoot}from'react-dom/client';import Home from './src/app/page';createRoot(document.getElementById('root')).render(<Home/>);",resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',tsconfig:'tsconfig.json',plugins:[{name:'synthetic-boundaries',setup(b){
 b.onResolve({filter:/.*/},args=>{
  if(args.path===actualServiceAlias)return {path:process.cwd()+'/src/lib/accountingService.ts'}
  if(args.path==='next/image')return {path:'image',namespace:'kan80'}
  const leaf=args.path.split('/').at(-1)
  if(mock[leaf])return {path:leaf,namespace:'kan80'}
  if(args.importer.replaceAll('\\','/').endsWith('/src/app/page.tsx')&&args.path.startsWith('@/components/')&&!['TransactionForm','AccountingDataBoundary','DashboardOverview','NEBilaga','NESectionNavigation','SubscriptionGuard','SupplierYearEndPanel','FAQ','OrdinaryBookingReview','PeriodizedBookingReview','ForeignBookingReview','PurchaseBookingRecovery','ResultNotice','EconomicActionNotice','ActionReason','ConfirmationDialog','CorrectionYearRecovery'].includes(leaf))return {path:'component-'+leaf,namespace:'kan80'}
 })
 b.onLoad({filter:/.*/,namespace:'kan80'},args=>({contents:mock[args.path]||(args.path==='component-Layout'?"import React from 'react';export default function Layout(p){return <main data-active-tab={p.activeTab}><nav><button onClick={()=>p.setActiveTab('dashboard')}>Test Dashboard</button><button onClick={()=>p.setActiveTab('ne')}>Test NE</button><button onClick={()=>p.setActiveTab('leverantorsskulder')}>Test Bokslutsskulder</button></nav>{p.children}</main>}":"export default function Placeholder(){return null}"),resolveDir:process.cwd(),loader:'tsx'}))
}}]})
const css=(await postcss([tailwind({base:process.cwd()})]).process(await readFile('src/app/globals.css','utf8'),{from:'src/app/globals.css'})).css
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
const output=process.env.KAN80_OUTPUT||'test-results/kan80',closeOutput=process.env.KAN113_OUTPUT||'coverage/kan113-local/ui';await mkdir(output,{recursive:true})
await mkdir(closeOutput,{recursive:true})
try {
 for(const [label,width,periodized,accountingError] of [['desktop',1280,false,false],['mobile',390,true,false],['desktop-accounting-error',1280,false,true],['mobile-accounting-error',390,true,true]]) {
  const context=await browser.newContext({viewport:{width,height:1000}})
  let external=0
  await context.route('**/*',route=>{
   if(route.request().url()==='http://127.0.0.1:47880/kan80')return route.fulfill({contentType:'text/html',body:'<style>'+css+'</style><div id="root"></div><script>'+bundle.outputFiles[0].text+'</script>'})
   external++;return route.abort()
  })
  const page=await context.newPage(),errors=[],notices=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{notices.push(d.message());await d.accept()})
  await page.goto('http://127.0.0.1:47880/kan80')
  const category=page.getByRole('combobox',{name:'Kategori',exact:true})
  await expect(category).toBeEnabled()
  await expect(page.getByText('Översikt',{exact:true})).toBeVisible()
  await expect(page.locator('main')).toContainText(/987\s654\s321/)
  await category.selectOption('expense')
  await page.locator('form input[type="text"][required]:not([aria-label])').fill('Syntetiskt återhämtningsprov')
  await page.locator('input[type="number"][step="0.01"]').first().fill('1250')
  if(periodized)await page.getByText('Periodisera till nästa räkenskapsår',{exact:true}).click()
  await page.locator('input[type="file"]').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF synthetic offline fixture')})
  await page.getByRole('button',{name:'Granska bokföring',exact:true}).filter({visible:true}).click();await page.getByRole('button',{name:'Bekräfta och bokför',exact:true}).click()
  const resume=page.getByRole('button',{name:'Återuppta bokningsförsöket',exact:true})
  await expect(resume).toBeEnabled()
  await expect(page.locator('[data-economic-state="unknown"]')).toBeVisible();await expect(page.locator('[data-economic-state="unknown"]')).toContainText(/kunde inte bekräfta/)
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('testCalls')))
  assert.equal(before.length,1)
  await page.evaluate(()=>{localStorage.setItem('testGate','closed');localStorage.setItem('testRefresh','fail')})
  if(accountingError)await page.evaluate(()=>localStorage.setItem('testAccountingError','yes'))
  await page.reload()
  await expect(resume).toBeEnabled()
  if(accountingError){
   const error=page.getByRole('alert').filter({hasText:'Kunde inte hämta ekonomiska uppgifter'})
   await expect(error).toBeVisible()
   await expect(category).toHaveCount(0)
   await expect(page.getByText('Översikt',{exact:true})).toHaveCount(0)
   await expect(page.locator('main')).not.toContainText(/987\s654\s321|123\s456\s789/)
   const saved=await page.evaluate(owner=>localStorage.getItem('sololedger.standardBooking.v1.'+owner),owner)
   const attempt=JSON.parse(saved)
   await expect(page.getByText(attempt.payload.description+' · '+attempt.payload.date+' · '+attempt.payload.amount+' kr',{exact:true})).toBeVisible()
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('testCalls')).length),1,'no automatic replay during load failure')
   // The other identity must not see or submit the saved attempt, even with the same profile fixture.
   await page.evaluate(()=>localStorage.setItem('testAuthOwner','00000000-0080-4000-8000-000000000002'))
   await page.reload()
   await expect(error).toBeVisible()
   await expect(resume).toHaveCount(0)
   await expect(page.getByText(attempt.payload.description,{exact:false})).toHaveCount(0)
   assert.equal(await page.evaluate(owner=>localStorage.getItem('sololedger.standardBooking.v1.'+owner),owner),saved)
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('testCalls')).length),1)
   await page.evaluate(()=>localStorage.removeItem('testAuthOwner'))
   await page.reload()
   await expect(resume).toBeEnabled()
   await page.getByRole('button',{name:'Test NE',exact:true}).click()
   await expect(error).toBeVisible()
   await expect(page.locator('main')).not.toContainText(/987\s654\s321|123\s456\s789/)
   await page.getByRole('button',{name:'Test Dashboard',exact:true}).click()
   await expect(resume).toBeEnabled()
  }else{
   await expect(category).toBeDisabled()
  }
  await page.screenshot({path:output+'/'+label+'-pending.png',fullPage:true})
  // Use the browser's real Web Locks across two pages, not a test mutex.
  await page.evaluate(owner=>new Promise(resolve=>{
    navigator.locks.request('sololedger.standardBooking.'+owner,async()=>{
      const held=new Promise(release=>{window.releaseBookingLock=release})
      resolve();await held
    })
  }),owner)
  const second=await context.newPage()
  await second.goto('http://127.0.0.1:47880/kan80')
  const blocked=second.locator('[data-result-kind]').filter({hasText:'annan flik'})
  const secondClick=second.getByRole('button',{name:'Återuppta bokningsförsöket',exact:true}).click()
  await secondClick;await expect(blocked).toBeVisible();await expect(blocked).toContainText(/annan flik/)
  assert.equal(await second.evaluate(()=>JSON.parse(localStorage.getItem('testCalls')).length),1)
  await page.evaluate(()=>window.releaseBookingLock())
  await second.close()
  await resume.click()
  await expect(resume).toHaveCount(0)
  await expect(page.locator('[data-economic-state="refresh_failed"]')).toContainText('Bokföringen var redan klar.')
  await expect(page.locator('[data-economic-state="refresh_failed"]')).toContainText('Sidan kunde inte uppdateras.');await expect(page.locator('[data-economic-state="refresh_failed"]')).toContainText('Du behöver inte bokföra igen.');assert.deepEqual(notices,[],'No obsolete browser alert')
  const after=await page.evaluate(()=>({calls:JSON.parse(localStorage.getItem('testCalls')),uploads:Number(localStorage.getItem('testUploads'))}))
  assert.equal(after.calls.length,2);assert.deepEqual(after.calls[0],after.calls[1]);assert.equal(after.uploads,1)
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('testReceipt.')).length),1,'one synthetic booking receipt, never a second booking')
  if(accountingError){
   await expect(page.getByRole('alert').filter({hasText:'Kunde inte hämta ekonomiska uppgifter'})).toBeVisible()
   await expect(page.locator('main')).not.toContainText(/987\s654\s321|123\s456\s789/)
   await page.getByRole('button',{name:'Försök igen',exact:true}).click()
   await expect(page.getByText('Översikt',{exact:true})).toBeVisible()
   await expect(page.locator('main')).toContainText(/987\s654\s321/)
   await expect(resume).toHaveCount(0)
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('testCalls')).length),2,'retrying reports must not submit a booking')
  }
  assert.equal(external,0,'no external browser requests')
  assert.deepEqual(errors,[])
  await page.screenshot({path:output+'/'+label+'.png',fullPage:true})
  await context.close()
  console.log('PASS actual Home/TransactionForm '+label+': upload once, lost response, real reload, frozen attempt, recovery through changed gates, confirmed result despite refresh failure'+(accountingError?'; KAN-78 load error, owner isolation, hidden dashboard/NE amounts and retry':''))
 }
 for(const width of [1280,390]) {
  const context=await browser.newContext({viewport:{width,height:1000}})
  await context.addInitScript(({owner})=>{localStorage.setItem('testAccountingError','yes');localStorage.setItem('sololedger.supplierYearEnd.'+owner,JSON.stringify({owner,command:{action:'pay',request_key:'frozen',invoice_id:'i',paid_amount:1250,payment_date:'2027-01-15'}}))},{owner})
  await context.route('**/*',route=>route.request().url()==='http://127.0.0.1:47880/kan98'?route.fulfill({contentType:'text/html',body:'<style>'+css+'</style><div id="root"></div><script>'+bundle.outputFiles[0].text+'</script>'}):route.abort())
  const page=await context.newPage();await page.goto('http://127.0.0.1:47880/kan98')
  await page.getByRole('button',{name:'Test Bokslutsskulder'}).click()
  const resume=page.getByRole('button',{name:'Återuppta samma försök',exact:true})
  await expect(resume).toBeEnabled()
  await expect(page.getByRole('button',{name:'Granska bokslutsskuld',exact:true})).toBeDisabled()
  await resume.click();await expect(page.getByRole('status').filter({ hasText: 'VER-10' })).toBeVisible()
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('supplierReplay')).request_key),'frozen')
  await expect(page.locator('main')).not.toContainText(/987\s654\s321|123\s456\s789/)
  await context.close();console.log('PASS KAN98 actual Home '+width+': supplier retry visible despite global accounting read error; new booking blocked; exact saved request')
 }
 // KAN-113: the actual Home -> NE button -> handleLockYear flow, offline RPC boundary.
 for(const width of [1280,390])for(const time of ['2026-12-31T22:59:59.999Z','2026-12-31T23:00:00Z']){
  const context=await browser.newContext({viewport:{width,height:1000},timezoneId:'Pacific/Honolulu'})
  await context.route('**/*',r=>r.request().url()==='http://127.0.0.1:47880/kan113'?r.fulfill({contentType:'text/html',body:'<html lang="sv"><meta charset="utf-8"><style>'+css+'</style><div id="root"></div><script>'+bundle.outputFiles[0].text+'</script></html>'}):r.abort())
  const page=await context.newPage(),errors=[],notices=[]
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{notices.push(d.message());await d.accept()})
  await page.clock.setFixedTime(new Date(time))
  await page.goto('http://127.0.0.1:47880/kan113');await page.getByRole('button',{name:'Test NE',exact:true}).click()
  const select=page.getByRole('group',{name:'Ekonomikontroller'}).locator('select'),midnight=time.includes('23:00:00')
  await select.selectOption('2026')
  const button=()=>page.getByRole('button',{name:/Lås räkenskapsår/})
  const confirmLock=async()=>{const dialog=page.getByRole('dialog',{name:/Lås bokföringsår/});await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:/Lås bokföringsår/}).click()}
  if(!midnight){
   await expect(button()).toBeDisabled();await expect(page.locator('#ne-lock-reason').filter({hasText:'År 2026 är inte avslutat. Du kan låsa året tidigast den 1 januari 2027 (svensk tid).'})).toBeVisible()
   await page.screenshot({path:closeOutput+'/'+width+'-blocked.png',fullPage:true})
   await select.selectOption('2027');await expect(button()).toBeDisabled();await expect(page.locator('#ne-lock-reason').filter({hasText:/År 2027 är inte avslutat/})).toBeVisible()
   assert.equal(await page.evaluate(()=>localStorage.getItem('yearCloseCalls')),null)
   await select.selectOption('2026');await select.selectOption('2025');await expect(button()).toBeEnabled();await button().click();await confirmLock()
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('yearCloseCalls'))),[2025])
   assert.equal(await page.evaluate(()=>localStorage.getItem('yearCloseUiLocked')),'true');assert(!notices.some(msg=>msg.includes('Fel vid låsning')))
  }else{
   await expect(button()).toBeEnabled()
   // Client clock can be ahead: the real service forwards the server's readable rejection.
   const rejection='År 2026 är inte avslutat. Du kan låsa året tidigast den 1 januari 2027 (svensk tid).'
   await page.evaluate(msg=>localStorage.setItem('yearCloseReject',msg),rejection);await button().click();await confirmLock()
   await expect(page.getByRole('alert').filter({hasText:rejection})).toContainText(rejection);await expect(button()).toBeEnabled()
   await page.evaluate(()=>localStorage.removeItem('yearCloseReject'));await button().click();await confirmLock()
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('yearCloseCalls'))),[2026,2026])
   assert.equal(await page.evaluate(()=>localStorage.getItem('yearCloseUiLocked')),'true')
  }
  await page.screenshot({path:closeOutput+'/'+width+'-'+(midnight?'after':'before')+'.png',fullPage:true})
  assert.deepEqual(errors,[]);await context.close()
  console.log('PASS KAN113 actual Home/NE '+width+' Stockholm midnight '+(midnight?'after: previous year enabled, readable server rejection':'before: current/future disabled, previous year locks')+'; browser timezone Honolulu')
 }
 // KAN-9 uses the real form, but intercepted local-origin data and transport only.
 for (const width of [1280, 390]) {
  const context = await browser.newContext({ viewport: { width, height: 920 }, hasTouch: width < 500 })
  const url = 'http://127.0.0.1:47880/kan9'
  await context.route('**/*', route => route.request().url().split('?')[0] === url
   ? route.fulfill({ contentType: 'text/html', body: '<meta charset="utf-8"><style>' + css + '</style><div id="root"></div><script>' + bundle.outputFiles[0].text + '</script>' })
   : route.abort())
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const makeCategory = (id, name, account, rate) => ({
   id, name, debit_account: account, credit_account: '1930', default_vat_rate: rate, hidden_from_new_booking: false,
  })
  const courses = makeCategory('kurser', 'Kurser & fortbildning', '6991', 0)
  const rent = makeCategory('lokalhyra', 'Hyra för verksamhetslokal', '5010', 0)
  const office = makeCategory('kontorsmaterial', 'Kontorsmaterial', '6110', 25)
  const currentElectricity = makeCategory('el_verksamhetslokal', 'El för verksamhetslokal', '5020', 25)
  const expandedTopics = [
   ['Köpte annonser på Meta', makeCategory('reklam', 'Reklam & annonsering', '5910', 25), /marknadsföra den egna verksamheten/],
   ['Extern retusch i ett kunduppdrag', makeCategory('kopta_tjanster_kunduppdrag', 'Köpta tjänster för kunduppdrag', '4600', 25), /direkt del av det du levererar/],
   ['Betalat frakten', makeCategory('frakt', 'Frakt & varutransporter', '5710', 25), /skild från varans pris och från brevporto/],
   ['Porto för brev', makeCategory('porto', 'Porto', '6250', 25), /porto eller en posttjänst/],
   ['Tågbiljett till kunden', makeCategory('resor', 'Resor i verksamheten', '5800', 6), /utan att det är pendling/],
   ['Försäkring för kamerautrustning', makeCategory('foretagsforsakring', 'Företagsförsäkring', '6310', 0), /försäkringen tecknad för verksamheten/],
   ['Abonnemang för telefon', makeCategory('mobiltelefoni', 'Mobiltelefoni', '6212', 25), /själva telefonitjänsten eller mobilabonnemanget/],
   ['Abonnemang för internet', makeCategory('internet', 'Internet & datakommunikation', '6230', 25), /internetanslutning eller datakommunikation/],
   ['Bankens kontoavgift', makeCategory('bankavgift', 'Bankavgifter', '6570', 0), /banken eller en betaltjänst/],
   ['Elräkning för lokalen', makeCategory('el-lokal', 'El för verksamhetslokal', '5020', 25), /enbart el till en separat verksamhetslokal/],
   ['IT-support', makeCategory('it_tjanster', 'IT-tjänster', '6540', 25), /utan programvarulicens och utan arbete direkt i ett kunduppdrag/],
  ]
  const categories = [
   courses,
   rent,
   makeCategory('prenumerationer', 'Prenumerationer & programvaror', '5420', '25'),
   makeCategory('varor_material', 'Varor & material för försäljning', '4010', 25),
   makeCategory('eget_uttag', 'Eget uttag', '2013', 0),
   ...expandedTopics.map(([, row]) => row),
  ]
  await context.addInitScript(rows => {
   if (!localStorage.getItem('testGuideCategories')) localStorage.setItem('testGuideCategories', JSON.stringify(rows))
  }, categories)
  await page.goto(url)
  const category = page.getByRole('combobox', { name: 'Kategori', exact: true })
  const summary = page.getByRole('button', { name: 'Hjälp mig välja kategori', exact: true })
  const guide = page.getByRole('region', { name: 'Kategoriguide', exact: true })
  const query = guide.getByRole('textbox', { name: 'Vad har du köpt eller betalat?' })
  const answer = name => guide.getByRole('button', { name, exact: true })
  const heading = guide.getByRole('heading', { level: 3 })
  const back = () => answer('Tillbaka').click()
  const cancel = () => answer('Avbryt guiden').click()
  const lookUp = async description => {
   if (!(await query.isVisible())) await summary.click()
   await query.fill(description)
   await query.press('Enter')
   await expect(query).toBeHidden()
   await expect(heading).toBeFocused()
  }
  const start = async (description, use = 'Enbart i verksamheten') => {
   await lookUp(description)
   await answer('Fortsätt till frågorna').click()
   await expect(heading).toHaveText('Vad ska köpet användas till?')
   await expect(heading).toBeFocused()
   await answer(use).click()
  }
  const domestic = async description => {
   await start(description)
   await expect(heading).toHaveText(/säljaren finns i Sverige/)
   await answer('Ja, i Sverige').click()
  }
  const answerPurpose = choice => answer(choice).click()
  const answerPayment = async choice => {
   await expect(heading).toHaveText(/Drogs pengarna direkt/)
   await answer(choice).click()
  }
  const choose = name => answer('Välj ' + name)
  const confirmVat = name => answer('Bekräfta momsändring och välj ' + name)
  await expect(query).toBeHidden()

  const form = page.locator('form').filter({ has: category })
  const vatRate = form.locator('select').filter({ has: page.getByRole('option', { name: '12%', exact: true }) })
  await category.selectOption('prenumerationer')
  await vatRate.selectOption('12')
  await form.locator('input[type="text"][required]:not([aria-label])').fill('Min påbörjade bokning')
  await form.locator('input[type="number"][step="0.01"]').first().fill('864')
  // The guide now sits inside the form; its query is tested separately below.
  // Keep every booking control, including hidden date, VAT, attachment and periodization.
  const readFormFields = () => form.locator('input, select, textarea').evaluateAll(fields => fields
   .filter(field => !field.closest('section[aria-label="Kategoriguide"]'))
   .map(field => [
   field.value, field instanceof HTMLInputElement ? field.checked : null,
  ]))
  const beforeGuide = await readFormFields()
  const restart = () => answer('Börja om').click()
  await domestic('betala för utbildning')
  await expect(heading).toHaveText(/fortbildning för verksamheten du redan bedriver/)
  await answerPurpose('Ja')
  await answerPayment('Ja')
  await expect(confirmVat(courses.name)).toBeVisible()
  await restart()
  await expect(query).toHaveValue('')
  await expect(query).toBeFocused()
  await expect(answer('Tillbaka')).toHaveCount(0)
  assert.deepEqual(await readFormFields(), beforeGuide, 'Restart from a VAT confirmation preserves the booking draft')
  await query.fill('utbildning')
  await restart()
  await expect(query).toHaveValue('')
  await expect(query).toBeFocused()
  await start('betala för utbildning', 'Både privat och i verksamheten')
  await expect(guide.getByRole('status')).toContainText('privat och i verksamheten')
  await restart()
  await start('betala för utbildning')
  await answer('Nej, utomlands').click()
  await expect(answer('Öppna Utlandsinköp')).toBeVisible()
  await expect(confirmVat(courses.name)).toHaveCount(0)
  await restart()
  for (const description of ['betala för utbildning och logi', 'betala för utbildning i Danmark']) {
   await lookUp(description)
   await expect(guide.getByRole('status')).toContainText('Bara en del av beskrivningen matchar')
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await restart()
  }
  assert.deepEqual(await readFormFields(), beforeGuide, 'Every restart preserves the booking draft')
  await cancel()
  await summary.press('Enter')
  await query.fill('Minneskort till kameran')
  const [helpSearchPage] = await Promise.all([
   context.waitForEvent('page'),
   guide.getByRole('link', {name:/^Sök bokföringshjälp/}).click(),
  ])
  const helpSearch = helpSearchPage.getByRole('searchbox', {name:'Sök bokföringshjälp'})
  await helpSearch.fill('sätta in pengar')
  const ownDeposit = helpSearchPage.locator('details[data-help-id="intakt-insattning"]')
  await ownDeposit.locator('summary').click()
  await expect(ownDeposit).toHaveAttribute('open', '')
  await helpSearch.fill('moms betalning')
  await expect(helpSearchPage.locator('details[data-help-id="skattekonto"]')).toBeVisible()
  await expect(helpSearchPage.locator('details[data-help-id="privat-betalning"]')).toHaveCount(0)
  await helpSearchPage.getByRole('region', {name:'Arbetsflöden'}).getByRole('button', {name:'Öppna Moms',exact:true}).click()
  await expect(helpSearchPage.locator('main')).toHaveAttribute('data-active-tab', 'moms')
  assert.deepEqual(await readFormFields(), beforeGuide, 'Opening the VAT workflow from help preserves the original draft')
  await helpSearchPage.close()
  await expect(query).toHaveValue('Minneskort till kameran')
  await cancel()
  assert.deepEqual(await readFormFields(), beforeGuide, 'Searching help preserves the booking draft')
  const referralCases = [
   ['Betalat moms till Skatteverket', /fördes över från banken/, ['skattekonto', 'moms-redovisa-betala']],
   ['Förde över pengar till skattekontot', /Pengar till\/från skattekontot/, ['skattekonto']],
   ['Skatteverket har dragit momsen från skattekontot', /Avräkning på skattekontot/, ['skattekonto']],
   ['Betalat preliminärskatt', /skattebeslutet/, ['skatt-forsta-aret']],
   ['Eget uttag', /överföringar mellan dig och firman/, ['intakt-insattning']],
   ['Egen insättning', /överföringar mellan dig och firman/, ['intakt-insattning']],
   ['Insättning från kund', /hanteras i bokföringshjälpen/, ['kundfakturor']],
   ['Privat betalt företagsinköp', /stöder privat betalning/, ['privat-betalning']],
  ]
  for (const [description, message, articleIds] of referralCases) {
   await lookUp(description)
   await expect(heading).toHaveText('Annat bokföringsärende')
   await expect(guide.getByRole('status')).toContainText('hanteras i bokföringshjälpen')
   await expect(guide.getByRole('status')).toHaveText(message)
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await expect(guide.getByRole('link')).toHaveCount(articleIds.length)
   for (const id of articleIds) {
    const [helpPage] = await Promise.all([
     context.waitForEvent('page'),
     guide.locator(`a[href^="?help=${id}#"]`).click(),
    ])
    await expect(helpPage.getByRole('region', { name: 'Hjälp & FAQ' }).locator(`details[data-help-id="${id}"]`)).toHaveAttribute('open', '')
    if (description === 'Egen insättning' || description === 'Insättning från kund') {
     await expect(helpPage.getByRole('searchbox', { name: 'Sök bokföringshjälp' })).toHaveValue(description)
    }
    assert.equal(new URL(helpPage.url()).hash, '')
    await helpPage.close()
    assert.deepEqual(await readFormFields(), beforeGuide, 'Opening FAQ preserves the booking draft')
   }
   await back()
   await expect(query).toHaveValue(description)
   assert.deepEqual(await readFormFields(), beforeGuide)
   await cancel()
   assert.deepEqual(await readFormFields(), beforeGuide)
  }
  await lookUp('Kontorsmaterial')
  await expect(heading).toHaveText('Kontorsmaterial')
  await expect(guide.getByRole('status')).toContainText('saknas i din kontoplan')
  await expect(summary).toHaveAttribute('aria-expanded','true')
  await answer('Gå till Kontoplan').click()
  await expect(page.locator('main')).toHaveAttribute('data-active-tab', 'kontoplan')
  await page.getByRole('button', { name: 'Test Dashboard' }).click()
  assert.deepEqual(await readFormFields(), beforeGuide)
  await expect(summary).toHaveAttribute('aria-expanded','false')
  await summary.press('Enter')
  await expect(query).toBeFocused();await expect(query).toHaveValue('')
  await domestic('kurs')
  await expect(guide.getByLabel('Dina svar')).toHaveText('kurs · Verksamheten · Svensk säljare')
  await answerPurpose('Ja')
  await answerPayment('Ja')
  await expect(confirmVat(courses.name)).toBeVisible()
  await expect(guide).toContainText('Moms på fakturan ändras från 12 % till 0 %.')
  assert.deepEqual(await readFormFields(), beforeGuide, 'Preview does not apply the proposed VAT change')
  await back()
  await expect(heading).toHaveText(/Drogs pengarna direkt/)
  await expect(confirmVat(courses.name)).toHaveCount(0)
  assert.deepEqual(await readFormFields(), beforeGuide, 'Back from VAT confirmation preserves every form field')
  await answerPayment('Ja')
  await expect(confirmVat(courses.name)).toBeVisible()
  assert(await guide.evaluate(element => element.scrollWidth <= element.clientWidth))
  if (width < 500) await answer('Avbryt guiden').tap()
  else await heading.press('Escape')
  await expect(query).toBeHidden()
  await expect(summary).toBeFocused()
  assert.deepEqual(await readFormFields(), beforeGuide, 'Closing the guide preserves the booking form')

  await domestic('programvarulicens')
  await answerPurpose('Ja')
  await answerPayment('Jag vet inte')
  await expect(choose('Prenumerationer & programvaror')).toHaveCount(0)
  await back()
  await expect(heading).toBeFocused()
  await answerPayment('Nej')
  await expect(guide.getByRole('status')).toContainText('privat utlägg')
  await expect(choose('Prenumerationer & programvaror')).toHaveCount(0)
  await back()
  await answerPayment('Ja')
  await choose('Prenumerationer & programvaror').click()
  assert.deepEqual(await readFormFields(), beforeGuide, 'Confirming the current category preserves manually selected VAT')

  await form.getByLabel('Detta köp').selectOption('none')
  const manualDeductionFields = await readFormFields()
  await domestic('kurs')
  await answerPurpose('Ja')
  await answerPayment('Ja')
  await expect(guide).toContainText('Det manuella valet av momsavdrag återställs')
  assert.deepEqual(await readFormFields(), manualDeductionFields)
  await confirmVat(courses.name).click()
  await expect(category).toHaveValue('kurser')
  await expect(vatRate).toHaveValue('0')

  await category.selectOption('prenumerationer')
  await expect(vatRate).toHaveValue('25')
  const deduction = form.getByLabel('Detta köp')
  await deduction.selectOption('none')
  const beforeDeductionOnly = await readFormFields()
  await domestic('virke till ett kundjobb')
  await answerPurpose('Ja')
  await answerPayment('Ja')
  await expect(guide).toContainText('Det manuella valet av momsavdrag återställs')
  await expect(guide).not.toContainText('Moms på fakturan ändras från')
  await expect(choose('Varor & material för försäljning')).toHaveCount(0)
  const confirmDeduction = confirmVat('Varor & material för försäljning')
  await expect(confirmDeduction).toBeVisible()
  assert.deepEqual(await readFormFields(), beforeDeductionOnly)
  await confirmDeduction.click()
  await expect(category).toHaveValue('varor_material')
  await expect(vatRate).toHaveValue('25')
  await expect(deduction).toHaveValue('profile_default')

  for (const [description, id, name, account] of [
   ['Adobe Lightroom abonnemang', 'prenumerationer', 'Prenumerationer & programvaror', '5420'],
   ['virke till ett kundjobb', 'varor_material', 'Varor & material för försäljning', '4010'],
   ['hårfärg till salongen', 'varor_material', 'Varor & material för försäljning', '4010'],
   ['köpte en kurs i fotografering', 'kurser', 'Kurser & fortbildning', '6991'],
  ]) {
   await category.selectOption('eget_uttag')
   await domestic(description)
   await expect(choose(name)).toHaveCount(0)
   await answerPurpose('Ja')
   await expect(choose(name)).toHaveCount(0)
   await answerPayment('Ja')
   await expect(guide).toContainText('konto ' + account)
   await expect(category).toHaveValue('eget_uttag')
   await (account === '6991' ? choose(name) : confirmVat(name)).click()
   await expect(category).toHaveValue(id)
   await expect(category).toBeFocused()
   await expect(query).toBeHidden()
  }
  await lookUp('okänt xyz')
  await expect(heading).toHaveText('Förtydliga vad du köpte')
  await expect(guide.getByRole('status')).toContainText('Guiden hittade ingen inköpstyp')
  await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
  await cancel()
  const beforePartial = await readFormFields()
  for (const [description, message] of [
   ['Lightroom abonnemang på Photoshop', 'Bara en del av beskrivningen matchar'],
   ['Lightroom abonnemang för bredband', 'Flera typer av köp matchar'],
  ]) {
   await lookUp(description)
   await expect(guide.getByRole('status')).toContainText(message)
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
   await back()
   await expect(query).toHaveValue(description)
   assert.deepEqual(await readFormFields(), beforePartial, 'Back from ambiguous search preserves the form')
   await cancel()
   assert.deepEqual(await readFormFields(), beforePartial, 'Cancelling an ambiguous search preserves the form')
  }
  for (const description of ['Lightroom, monteringsarbete', 'Adobe Lightroom abonnemang och montering', 'Extern retusch och logi', 'Webbuppkoppling med router', 'Prenumeration på tidning', 'Abonnemang för telefon och tidning', 'Minneskort till kameran och frkat', 'Stativ och blixt och montering',
   'Hyra för hemmakontor', 'Hyrde en lokal och logi', 'Elräkning för bostaden', 'Elräkning och vattenavgift',
   'Frakter och städning', 'Kontorsmaterial och logi', 'IT-support i ett kunduppdrag', 'IT-support och monteringsarbete']) {
   await lookUp(description)
   await expect(guide.getByRole('status')).toContainText('Bara en del av beskrivningen matchar')
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
   assert.deepEqual(await readFormFields(), beforePartial, 'Partial match leaves the booking form untouched')
   await cancel()
  }
  for (const description of ['kurs och frakt till kund', 'mobilabonnemang och bredband', 'Meta Ads och extern retusch', 'Abonnemang för mobil och Lightroom', 'IT-support för Lightroom', 'Hyra av maskin']) {
   await lookUp(description)
   await expect(guide.getByRole('status')).toContainText('Flera typer av köp matchar')
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
   await cancel()
  }
  await lookUp('frakt eller porto')
  await expect(guide.getByRole('status')).toContainText('varufrakt eller brevporto')
  await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
  await cancel()

  const beforeSpelling = await readFormFields()
  for (const [misspelling, corrected, title] of [
   ['kontorsmatrial', 'kontorsmaterial', 'Kontorsmaterial'],
   ['mineskort', 'minneskort', 'Inventarier'],
  ]) {
   await lookUp(misspelling)
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await answer(`Menade du ${corrected}?`).click()
   await expect(query).toHaveValue(corrected)
   await expect(query).toBeFocused()
   assert.deepEqual(await readFormFields(), beforeSpelling)
   await query.press('Enter')
   await expect(heading).toHaveText(title)
   if (corrected === 'kontorsmaterial') await expect(guide.getByRole('status')).toContainText('saknas i din kontoplan')
   await cancel()
  }

  for (const description of ['Minneskort till kameran', 'Batteri till kameran', 'Ny bildskärm till datorn', 'Fotobakgrund']) {
   await domestic(description)
   await answerPurpose('Ja')
   await expect(heading).toHaveText('Ska föremålet användas flera gånger utan att förbrukas eller lämnas till kunden?')
   await expect(answer('Gå till Inventarier')).toHaveCount(0)
   await answer('Nej').click()
   await expect(guide.getByRole('status')).toContainText('går åt, ingår i en kundleverans')
   await expect(answer('Gå till Inventarier')).toHaveCount(0)
   await back()
   await answer('Ja').click()
   await expect(answer('Gå till Inventarier')).toBeVisible()
   await cancel()
   assert.deepEqual(await readFormFields(), beforeSpelling, 'Equipment guidance preserves the form')
  }
  await domestic('Köpte ett stativ och en blixt')
  await answerPurpose('Ja')
  await expect(heading).toHaveText('Köptes delarna tillsammans för att användas som en utrustning?')
  await answer('Jag vet inte').click()
  await expect(guide.getByRole('status')).toContainText('beskriv ett i taget')
  await expect(answer('Gå till Inventarier')).toHaveCount(0)
  await back()
  await answer('Ja').click()
  await expect(answer('Gå till Inventarier')).toBeVisible()
  await cancel()

  await domestic('Abonnemang för mobil')
  await expect(heading).toHaveText(/själva telefonitjänsten eller mobilabonnemanget/)
  await cancel()

  for (const [description, row, purpose] of expandedTopics) {
   await category.selectOption('eget_uttag')
   const initialRate = row.id === 'reklam' ? 12 : 0
   await vatRate.selectOption(String(initialRate))
   const beforeNewTopic = await readFormFields()
   await domestic(description)
   await expect(heading).toHaveText(purpose)
   await answerPurpose('Nej')
   await expect(guide.getByRole('status')).toBeVisible()
   await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
   await back()
   await answerPurpose('Ja')
   if (row.id === 'kopta_tjanster_kunduppdrag' || row.id === 'it_tjanster') {
    await answerPayment('Nej')
    await expect(guide.getByRole('status')).toContainText('privat utlägg')
    await expect(confirmVat(row.name)).toHaveCount(0)
    await back()
   }
   await answerPayment('Ja')
   await expect(guide).toContainText('konto ' + row.debit_account)
   assert.deepEqual(await readFormFields(), beforeNewTopic)
   if (row.id === 'reklam') await expect(guide).toContainText('Moms på fakturan ändras från 12 % till 25 %.')
   await (row.default_vat_rate === initialRate ? choose(row.name) : confirmVat(row.name)).click()
   await expect(category).toHaveValue(row.id)
   await expect(vatRate).toHaveValue(String(row.default_vat_rate))
  }
  await vatRate.selectOption('12')
  const beforeRent = await readFormFields()
  await domestic('hyrde en lokal')
  await expect(heading).toHaveText(/separat verksamhetslokal utanför din bostad/)
  await answerPurpose('Nej')
  await expect(guide.getByRole('status')).toContainText('Hemmakontor, privat bostad och hyrd utrustning')
  await expect(choose(rent.name)).toHaveCount(0)
  await back()
  await answerPurpose('Ja')
  await expect(heading).toHaveText(/hyresavin eller fakturan.*utan moms/)
  for (const decision of ['Nej, moms står på underlaget', 'Jag vet inte']) {
   await answer(decision).click()
   await expect(guide.getByRole('status')).toContainText('momsavdrag')
   await expect(confirmVat(rent.name)).toHaveCount(0)
   assert.deepEqual(await readFormFields(), beforeRent)
   await back()
  }
  await answer('Ja, hyran är utan moms').click()
  await answerPayment('Ja')
  await expect(guide).toContainText('konto 5010')
  await expect(guide).toContainText('Moms på fakturan ändras från 12 % till 0 %.')
  assert.deepEqual(await readFormFields(), beforeRent)
  await confirmVat(rent.name).click()
  await expect(category).toHaveValue(rent.id)
  await expect(vatRate).toHaveValue('0')
  await start('Elräkning för lokalen', 'Både privat och i verksamheten')
  await expect(guide.getByRole('status')).toContainText('privat och i verksamheten')
  await expect(choose('El för verksamhetslokal')).toHaveCount(0)
  await cancel()
  await lookUp('kurs och virke')
  await expect(guide.getByRole('status')).toContainText('Flera typer av köp matchar')
  await expect(choose(courses.name)).toHaveCount(0)
  await answer('Ändra beskrivningen').click()
  await expect(query).toHaveValue('kurs och virke')
  await expect(query).toBeFocused()
  await start('kamera', 'Både privat och i verksamheten')
  await expect(guide.getByRole('status')).toContainText('hur köpet ska användas privat och i verksamheten')
  await back()
  await expect(heading).toHaveText('Vad ska köpet användas till?')
  await back()
  await expect(heading).toHaveText('Inventarier')
  await back()
  await expect(query).toHaveValue('kamera')
  await expect(query).toBeFocused()
  await domestic('frisörkurs')
  await expect(heading).toHaveText(/utan att du startar eller utökar/)
  await answerPurpose('Nej')
  await expect(choose(courses.name)).toHaveCount(0)
  await back()
  await answerPurpose('Jag vet inte')
  await expect(guide.getByRole('status')).toContainText('vad kursen ska användas till')
  await expect(choose(courses.name)).toHaveCount(0)
  await cancel()
  await lookUp('privat lunch')
  await answer('Det gäller ett helt privat köp').click()
  await answerPayment('Jag vet inte')
  await expect(choose('Eget uttag')).toHaveCount(0)
  await back()
  await answerPayment('Ja')
  await expect(guide).toContainText('konto 2013')
  await choose('Eget uttag').click()
  await expect(category).toHaveValue('eget_uttag')
  await vatRate.selectOption('12')
  await lookUp('privat lunch')
  await answer('Det gäller ett helt privat köp').click()
  await answerPayment('Ja')
  await expect(vatRate).toHaveValue('12')
  await confirmVat('Eget uttag').click()
  await expect(vatRate).toHaveValue('0')

  const electricityDescription = 'Elräkning för lokalen'
  for (const [description, overrides] of [
   [electricityDescription, [{ ...currentElectricity, hidden_from_new_booking: true }]],
   [electricityDescription, [{ ...currentElectricity, default_vat_rate: 12 }]],
   [electricityDescription, [currentElectricity, { ...currentElectricity, id: 'el-lokal', default_vat_rate: 12 }]],
   ['Adobe Lightroom', [{ ...makeCategory('programvaror', 'Programvaror & prenumerationer', '5420', 25), hidden_from_new_booking: true }]],
   ['Företagsförsäkring', [makeCategory('forsakring', 'Företagsförsäkring', '6310', 12)]],
  ]) {
   const rows = [...categories.filter(row => !overrides.some(override => override.id === row.id)), ...overrides]
   await page.evaluate(rows => localStorage.setItem('testGuideCategories', JSON.stringify(rows)), rows)
   await page.reload()
   await category.selectOption('eget_uttag')
   await vatRate.selectOption('25')
   const beforeConflict = await readFormFields()
   await lookUp(description)
   await expect(guide.getByRole('status')).toContainText('Både den aktuella och den äldre kategorin')
   await expect(answer('Fortsätt till frågorna')).toHaveCount(0)
   await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
   await answer('Gå till Kontoplan').click()
   await expect(page.locator('main')).toHaveAttribute('data-active-tab', 'kontoplan')
   await page.getByRole('button', { name: 'Test Dashboard' }).click()
   assert.deepEqual(await readFormFields(), beforeConflict, 'Resolving a category conflict in Kontoplan must preserve the original draft')
  }
  await page.evaluate(rows => localStorage.setItem('testGuideCategories', JSON.stringify(rows)), [...categories, currentElectricity])
  await page.reload()
  await category.selectOption('eget_uttag')
  await vatRate.selectOption('25')
  await domestic(electricityDescription)
  await answerPurpose('Ja')
  await answerPayment('Ja')
  await choose(currentElectricity.name).click()
  await expect(category).toHaveValue(currentElectricity.id)
  await page.evaluate(rows => localStorage.setItem('testGuideCategories', JSON.stringify(rows)), categories)
  await page.evaluate(() => localStorage.setItem('testGuideVatStatus', 'not_registered'))
  await page.reload()
  await expect(page.getByText(/I det vanliga bokföringsformuläret används då 0 % moms/)).toContainText('Utlandsinköp')
  await start('Adobe Creative Cloud')
  await answer('Jag vet inte').click()
  await expect(guide.getByRole('status')).toContainText('vem som faktiskt sålde')
  await expect(answer('Öppna Utlandsinköp')).toHaveCount(0)
  await back()
  await answer('Nej, utomlands').click()
  await guide.getByRole('button', { name: 'Öppna Utlandsinköp' }).click()
  const country = page.locator('select').filter({ has: page.locator('option[value="IE"]') })
  await expect(country).toBeFocused()
  await expect(country).toHaveValue('unknown')
  await expect(category).toHaveCount(0)
  await page.getByRole('button', { name: 'Vanlig bokföring', exact: true }).click()
  await start('IT-support')
  await answer('Nej, utomlands').click()
  await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
  await answer('Öppna Utlandsinköp').click()
  await expect(country).toBeFocused()
  await page.getByRole('button', { name: 'Vanlig bokföring', exact: true }).click()

  const ads = expandedTopics[0][1]
  for (const [unavailable, message] of [
   [{ ...courses, hidden_from_new_booking: true }, /dold för ny bokföring/],
   [{ ...courses, debit_account: '6992' }, /avviker från standardinställningarna/],
   [{ ...courses, name: 'Egen ändrad kategori' }, /avviker från standardinställningarna/],
   [{ ...ads, default_vat_rate: 12 }, /avviker från standardinställningarna/],
   [{ ...office, hidden_from_new_booking: true }, /dold för ny bokföring/],
   [{ ...office, default_vat_rate: 12 }, /avviker från standardinställningarna/],
   [null, /saknas i din kontoplan/],
  ]) {
   await page.evaluate(rows => localStorage.setItem('testGuideCategories', JSON.stringify(rows)), [
    ...categories.filter(row => row.id !== (unavailable?.id ?? 'reklam')), ...(unavailable ? [unavailable] : []),
   ])
   await page.reload()
   await lookUp(unavailable?.id === 'kurser' ? 'kurs' : unavailable?.id === office.id ? office.name : 'Meta-annonser')
   await expect(guide.getByRole('status')).toHaveText(message)
   await expect(answer('Gå till Kontoplan')).toBeVisible()
   await answer('Fortsätt till frågorna').click()
   await answer('Enbart i verksamheten').click()
   await answer('Ja, i Sverige').click()
   await answerPurpose('Ja')
   await expect(guide.getByRole('status')).toHaveText(message)
   await expect(guide.getByRole('button', { name: /^(Välj |Bekräfta momsändring)/ })).toHaveCount(0)
  }
  await page.evaluate(() => localStorage.setItem('testGuideChartLoading', 'yes'))
  await page.reload()
  await lookUp('Kontorsmaterial')
  await expect(guide.getByRole('status')).toContainText('Kontoplanen är inte färdigladdad')
  await expect(answer('Gå till Kontoplan')).toHaveCount(0)
  await page.evaluate(() => localStorage.removeItem('testGuideChartLoading'))
  await page.evaluate(rows => localStorage.setItem('testGuideCategories', JSON.stringify(rows)), [...categories, office])
  await page.reload()
  await domestic(office.name)
  await answerPurpose('Ja')
  await answerPayment('Ja')
  await expect(guide).toContainText('konto 6110')
  await choose(office.name).click()
  await expect(category).toHaveValue(office.id)
  await domestic('hyrde en kamera')
  await answerPurpose('Nej')
  await expect(answer('Gå till Inventarier')).toHaveCount(0)
  await cancel()
  await domestic('köpte ett kamerahus med objektiv')
  await answerPurpose('Ja')
  await expect(heading).toHaveText('Köptes delarna tillsammans för att användas som en utrustning?')
  await answer('Ja').click()
  await guide.getByRole('button', { name: 'Gå till Inventarier' }).click()
  await expect(page.locator('main')).toHaveAttribute('data-active-tab', 'inventarier')
  assert.equal(await page.evaluate(() => localStorage.getItem('testCalls')), null)
  assert.deepEqual(errors, [])
  await context.close()
  console.log('PASS KAN-9 actual booking form ' + width + ': categories, uncertainty, visibility, foreign purchase and equipment handoff')
 }
}finally{await browser.close()}
await writeFile(output+'/browser-result.json',JSON.stringify({result:'PASS',viewports:[1280,390],accountingLoadError:true,ownerIsolation:true,surface:'actual Home and TransactionForm',transport:'synthetic offline only'},null,2))
