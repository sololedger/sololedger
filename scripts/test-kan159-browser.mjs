// Actual changed report JSX and actual review body. Synthetic values; no app/Auth/DB.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {resolve} from 'node:path'
import {chromium,expect} from '@playwright/test'
const source=fs.readFileSync('src/components/Momsrapport.tsx','utf8')
const fmt=source.match(/function fmt\(n: number\) \{[^\n]*\n[^\n]*\n\}/)?.[0]
const begin=source.indexOf('          <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-7">',source.indexOf('Beloppen nedan visar aktuell'))
const end=source.indexOf('\n        </div>)}{hasCurrentReportError',begin)
assert(begin>0&&end>begin&&fmt)
const jsx=source.slice(begin,end)
const entry=`import React,{useState}from'react';import{createRoot}from'react-dom/client';
import{calculateVatReportFromLoadedRows}from'./src/lib/vatReportService';
import{buildVatReportPresentation}from'./src/lib/vatReportPresentation';
import{VatActionReviewDialogBody}from'./src/components/VatActionReviewDialog';
import Cards from'./src/components/OverviewCards';import{calculateDashboard}from'./src/lib/calculations';
${fmt}
const vouchers={credit:{6110:-1000,2641:-250,1930:1250},sale:{1930:-1250,3010:1000,2611:250},round:{1930:125,3010:-100,2611:-25},input:{6110:19.60,2641:4.90,1930:-24.50}};
function value(mode){const entries=mode==='round'?[vouchers.round,vouchers.input]:[vouchers[mode]];
const transactions=entries.map((_,i)=>({id:''+i,user_id:'synthetic',source:'manual',date:'2026-12-29'}));
const journalRows=entries.flatMap((rows,i)=>Object.entries(rows).map(([account_number,n])=>({user_id:'synthetic',transaction_id:''+i,date:'2026-12-29',account_number,debit:Math.max(n,0),credit:Math.max(-n,0)})));
const result=calculateVatReportFromLoadedRows({userId:'synthetic',startDate:'2026-01-01',endDate:'2026-12-31',rows:{transactions,journalRows,vatV2Snapshots:[]}});if(result.status!=='ready')throw Error('report');return buildVatReportPresentation(result.report)}
const review={action:'close',date:'2026-12-31',amount:21,total_debit:25.9,total_credit:25.9,transaction_created:true,period:{id:'synthetic',start:'2026-01-01',end:'2026-12-31',closing_amount:null},information:{total:20.10,registered:21,remaining:.9},journal_rows:[{account_number:'2611',debit:25,credit:0},{account_number:'2641',debit:0,credit:4.9},{account_number:'3740',debit:.9,credit:0},{account_number:'2650',debit:0,credit:21}]};
function App(){const[mode,setMode]=useState('credit');const[modal,setModal]=useState(null);const currentVatReport=value(mode),skaBetalas=currentVatReport.netVat>0;
return <main className="mx-auto max-w-3xl space-y-4 p-4"><nav>{['credit','sale','round'].map(m=><button key={m} onClick={()=>setMode(m)}>{m}</button>)}</nav><section id="report" className="space-y-4">${jsx}</section><section id="review"><VatActionReviewDialogBody draft={{server:review}}/></section><section id="zero"><VatActionReviewDialogBody draft={{server:{...review,amount:0,transaction_created:false,information:{total:0,registered:0,remaining:0},journal_rows:[]}}}/></section><section id="overview"><Cards data={calculateDashboard({},30,{utgaendeMoms:25,ingaendeMoms:4.9,momsNetto:21,momsAvrundning:.9})} taxRate={30} selectedYear={2026} transactions={[]} journalMap={{}} activeModal={modal} setActiveModal={setModal}/></section></main>}
createRoot(document.getElementById('root')).render(<App/>);`
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',plugins:[{name:'no-session',setup(b){b.onResolve({filter:/useProfileContextReady$/},()=>({path:'profile',namespace:'synthetic'}));b.onLoad({filter:/.*/,namespace:'synthetic'},()=>({contents:'export const useProfileContextReady=()=>true'}))}}]})
const css=await postcss([tailwind()]).process(fs.readFileSync('src/app/globals.css','utf8'),{from:resolve('src/app/globals.css')})
const browser=await chromium.launch({channel:'chrome',headless:true})
const dir='coverage/kan159-160';fs.mkdirSync(dir,{recursive:true})
try{
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{assert.equal(new URL(route.request().url()).hostname,'127.0.0.1');return route.fulfill({body:'<div id="root"></div>',contentType:'text/html'})})
  await page.goto('http://127.0.0.1:31959')
  await page.addStyleTag({content:css.css});await page.addScriptTag({content:bundle.outputFiles[0].text})
  await expect(page.locator('#report')).toContainText('Minskat avdrag')
  await expect(page.locator('#report')).toContainText('−250,00')
  await expect(page.locator('#report')).toContainText('0,00 − (−250,00) = 250,00')
  await page.getByRole('button',{name:'sale',exact:true}).click()
  await expect(page.locator('#report')).toContainText('−1 000,00')
  await page.getByRole('button',{name:'round',exact:true}).click()
  await expect(page.getByRole('region',{name:'Deklarationsunderlag i hela kronor'})).toContainText('21 kr')
  await expect(page.locator('#review')).toContainText('Öres- och kronutjämning')
  await expect(page.locator('#review')).toContainText('0,90 kr')
  await expect(page.locator('#zero')).toContainText('parvis')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await page.locator('#overview').getByRole('button').filter({hasText:'Moms att betala'}).click()
  await expect(page.getByRole('dialog')).toContainText('Bokförd öresavrundning från momsavslut: 0,90 kr')
  await expect(page.getByRole('dialog')).toContainText('21 kr')
  await page.getByRole('button',{name:'Stäng',exact:true}).click()
  assert.deepEqual(errors,[])
  await page.screenshot({path:dir+'/report-final-'+width+'.png',fullPage:true})
  await page.close()
 }
 console.log('PASS actual VAT report JSX + review body: signed credit/reversal, whole-krona declaration, rounding/NE notice and paired zero; desktop/mobile')
}finally{await browser.close()}
