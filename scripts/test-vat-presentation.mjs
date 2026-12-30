// Actual product presentation; in-memory synthetic services, no Auth or DB transport.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {chromium,expect} from '@playwright/test'
import {vatServices,vatApp} from '../tests/fixtures/vatPresentation.mjs'
const dir=process.env.KAN_VAT_PRESENTATION_OUTPUT||'coverage/kan152-vat/4B';mkdirSync(dir,{recursive:true});const results=[]
const testNow = new Date('2026-12-21T12:00:00Z')
const bundle=await build({stdin:{contents:vatApp,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'synthetic-vat',setup(b){
 b.onResolve({filter:/^vat-before$/},()=>({path:resolve('src/components/Momsrapport.tsx')}));
 b.onResolve({filter:/(accountingService|vatReportService|vatPeriodCreation)$/},()=>({path:'services',namespace:'mock'}));
 b.onResolve({filter:/supabaseClient$/},()=>({path:'supabase',namespace:'mock'}));
 b.onResolve({filter:/^services$/},()=>({path:'services',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},({path:name})=>({contents:name==='services'?vatServices:`import{available,reviewRpc}from'services';const query=table=>{if(!['journal_entries','vat_periods'].includes(table))throw Error('Unexpected synthetic table');const q=new Proxy({},{get:(_,key)=>key==='then'?resolve=>{const data=available(table);resolve({data,count:data.length,error:null})}:()=>q});return q};export const supabase={auth:{getSession:async()=>({data:{session:{access_token:'synthetic-vat'}}}),getUser:async()=>({data:{user:{id:'synthetic-vat'}}})},rpc(name,args){return{setHeader(k,v){if(k!=='Authorization'||v!=='Bearer synthetic-vat')throw Error('Token mismatch');return this},then(resolve,reject){return reviewRpc(name,args).then(resolve,reject)}}},from:query};`}));
}}]});
assert(!bundle.outputFiles[0].text.includes('supabase.co'));const css=await postcss([tailwind()]).process(readFileSync('src/app/globals.css','utf8'),{from:resolve('src/app/globals.css')});
const html='<html lang="sv"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css.css+'</style></head><body><div id="root"></div><script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body></html>';
const browser=await chromium.launch({headless:true})
async function reviewedAction(page,action){const before=await page.evaluate(()=>window.vatCalls.length);await action();await confirmReview(page,before)}
async function confirmReview(page,before){const modal=page.getByRole('dialog');await expect(modal).toBeVisible();assert.equal(await page.evaluate(()=>window.vatCalls.length),before,'Opening review must not mutate');await modal.getByRole('button',{name:/^Bekräfta/}).click();await expect(modal).not.toBeVisible()}
try{for(const width of (process.env.VAT_TEST_SECTION==='dates'?[]:[1440,768,390,320])){
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.route('**/*',r=>{if(r.request().url()==='https://vat.synthetic.invalid/')return r.fulfill({contentType:'text/html',body:html});requests.push(r.request().url());return r.abort()});await page.clock.setFixedTime(testNow);await page.goto('https://vat.synthetic.invalid/')
 const view=page.locator('.proposed-view'),close=view.getByRole('button',{name:'Granska momsavslut',exact:true}),net=view.locator('[data-vat-net]');
 const reason=button=>button.locator('..').locator('.vat-disabled-reason');
 const choose=async(id)=>{const s=view.getByRole('combobox',{name:'Period',exact:true});await expect(s).toBeEnabled();if(await s.inputValue()!==id)await s.selectOption(id)}
 await choose('synthetic-q1');await expect(close).toBeDisabled();await expect(reason(close)).toContainText('Klicka på Beräkna');await expect(close).toHaveAccessibleDescription(/Klicka på Beräkna/)
 await expect(view.locator('.sl-vat')).toHaveCSS('outline-style','none');await expect(view.locator('.sl-vat')).toHaveCSS('display','block');await expect(close).toHaveCSS('background-color','rgb(226, 232, 240)');await expect(close).toHaveCSS('color','rgb(71, 85, 105)');await expect(view.getByRole('button',{name:'Beräkna',exact:true})).toHaveCSS('background-color','rgb(4, 120, 87)');await expect(view.getByRole('button',{name:'Beräkna',exact:true})).toHaveCSS('color','rgb(255, 255, 255)')
 await page.screenshot({path:dir+'/'+width+'-4a1-uncomputed.png',fullPage:true})
 await page.evaluate(()=>window.vatDelay=700);await view.getByRole('button',{name:'Beräkna',exact:true}).click();await expect(reason(close)).toContainText('beräknas');await expect(close).toBeDisabled();await expect(close).toBeEnabled();await expect(reason(close)).toHaveCount(0);await page.evaluate(()=>window.vatDelay=140)
 await expect(net).toHaveAttribute('data-vat-net','debt');await expect(net.locator('.tabular-nums')).toHaveCSS('color','rgb(220, 38, 38)');await expect(net).toContainText('Skuld')
 await reviewedAction(page,()=>close.click());const firstDeclaration=view.getByRole('button',{name:'Bekräfta inlämnad momsdeklaration',exact:true});await expect(firstDeclaration).toBeEnabled();await reviewedAction(page,()=>firstDeclaration.click());await expect(view.locator('.vat-lifecycle')).toContainText('Inlämnad momsdeklaration bekräftad');assert.deepEqual(await page.evaluate(()=>window.vatCalls),['close','declare'])
 await choose('synthetic-q2');const declare=view.getByRole('button',{name:'Bekräfta inlämnad momsdeklaration',exact:true});await expect(declare).toBeEnabled()
 const date=view.getByRole('textbox',{name:'Inlämningsdatum',exact:true});await date.fill('21/12/2026');await date.press('Tab');await expect(declare).toBeEnabled()

 await expect(view.locator('#vat-unavailable-settlement')).toContainText('Bekräfta först');await expect(view.locator('#vat-unavailable-movement')).toHaveCount(0)
 await choose('synthetic-q3');const settlement=view.getByRole('button',{name:'Granska momshändelse',exact:true}),amount=view.getByRole('textbox',{name:'Belopp på skattekontot',exact:true});await expect(view.locator('.vat-settlement')).toContainText('Delvis avräknad');await expect(settlement).toBeDisabled();await expect(reason(settlement)).toContainText('Ange ett belopp');await expect(settlement).toHaveAccessibleDescription(/Ange ett belopp/)
 await amount.fill('2000');await expect(reason(settlement)).toContainText('större än det som är kvar');await amount.fill('500');await expect(settlement).toBeEnabled();await expect(reason(settlement)).toHaveCount(0)
 const sd=view.getByRole('textbox',{name:'Datum på skattekontot',exact:true});await sd.fill('21/12/2026');await sd.press('Tab');await expect(settlement).toBeEnabled()
 await view.getByRole('button',{name:'Från företagets konto',exact:true}).click();const movement=view.getByRole('button',{name:'Granska överföring',exact:true}),ma=view.getByRole('textbox',{name:'Överföringsbelopp',exact:true});await expect(movement).toBeDisabled();await expect(reason(movement)).toContainText('Ange ett belopp');await ma.fill('3000');await expect(reason(movement)).toContainText('större än det som är kvar');await ma.fill('500');await expect(movement).toBeEnabled();await expect(reason(movement)).toHaveCount(0)
 await page.getByText('Provkontroller och instruktioner',{exact:true}).click();const ex=page.getByRole('combobox',{name:'Exempel',exact:true});
 await ex.selectOption('declared');await choose('synthetic-q3');await expect(view.locator('.vat-settlement')).toContainText('Inget registrerat på skattekontot än');await expect(settlement).toBeDisabled();await expect(reason(settlement)).toContainText('Ange ett belopp')
 await ex.selectOption('settled');await choose('synthetic-q3');await expect(view.locator('.vat-settlement')).toContainText('Helt avräknad');await expect(view.locator('.vat-settlement .vat-complete')).toContainText('Ingen ytterligare momshändelse');await expect(settlement).toHaveCount(0);await view.getByRole('button',{name:'Från företagets konto',exact:true}).click();await ma.fill('500');await expect(movement).toBeEnabled();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');await page.screenshot({path:dir+'/'+width+'-4a1-settled.png',fullPage:true})
 await ex.selectOption('moved');await choose('synthetic-q3');await expect(view.locator('.vat-movement .vat-complete')).toContainText('Ingen ytterligare överföring');await expect(movement).toHaveCount(0);await amount.fill('500');await expect(settlement).toBeEnabled()
 await ex.selectOption('refund');await choose('synthetic-q3');await expect(net).toHaveAttribute('data-vat-net','refund');await expect(net.locator('.tabular-nums')).toHaveCSS('color','rgb(5, 150, 105)');await expect(net).toContainText('Fordran');
 await ex.selectOption('zero');await choose('synthetic-q3');await expect(net).toHaveAttribute('data-vat-net','zero');await expect(net.locator('.tabular-nums')).toHaveCSS('color','rgb(71, 85, 105)');await expect(net).toContainText('Nollsaldo');await expect(net).not.toContainText('Återbetalas');await expect(net.locator('.tabular-nums')).toHaveText('0,00 kr');await expect(view.locator('#vat-unavailable-settlement')).toContainText('noll');await expect(view.locator('#vat-unavailable-movement')).toContainText('noll')
 await ex.selectOption('review');await choose('synthetic-q1');await view.getByRole('button',{name:'Beräkna',exact:true}).click();await expect(reason(close)).toContainText('Historiskt momsunderlag');await expect(close).toBeDisabled()
 await ex.selectOption('report_error');await choose('synthetic-q1');await view.getByRole('button',{name:'Beräkna',exact:true}).click();await expect(reason(close)).toContainText('Rapporten kunde inte verifieras');await expect(close).toBeDisabled()
 await ex.selectOption('missing');await choose('synthetic-q1');const review=view.getByRole('button',{name:'Granska saknade momsperioder',exact:true});await expect(review).toBeEnabled();await page.evaluate(()=>window.vatDelay=700);await view.getByRole('button',{name:'Beräkna',exact:true}).click();await expect(review).toBeDisabled();await expect(reason(review)).toContainText('En annan momsåtgärd pågår');await expect(review).toBeEnabled();await review.focus();await review.press('Enter');const confirm=view.getByRole('button',{name:'Bekräfta och skapa',exact:true});await confirm.click();const saving=view.getByRole('button',{name:'Skapar…',exact:true});await expect(saving).toBeDisabled();await expect(reason(saving)).toContainText('Perioderna skapas');await expect(view.getByRole('dialog')).not.toBeVisible();await page.evaluate(()=>window.vatDelay=140)
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);results.push({width,status:'PASS',states:['uncomputed','open','closed','declared','partially settled','fully settled','fully moved','refund','zero','review','report error'],dynamicReasons:true,accessibleDescriptions:true,netColors:true});await page.close();console.log('PASS 4A.1 '+width+'px')
}

for(const width of [1440,768,390].filter(w=>!process.env.VAT_TEST_WIDTH||w===Number(process.env.VAT_TEST_WIDTH))){
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.route('**/*',r=>{if(r.request().url()==='https://vat.synthetic.invalid/')return r.fulfill({contentType:'text/html',body:html});requests.push(r.request().url());return r.abort()});await page.clock.setFixedTime(testNow);await page.goto('https://vat.synthetic.invalid/');
 const view=page.locator('.proposed-view');await expect(view.getByRole('combobox',{name:'Period',exact:true})).toBeEnabled();await page.getByText('Provkontroller och instruktioner',{exact:true}).click();
 const ex=page.getByRole('combobox',{name:'Exempel',exact:true});
 const writes=()=>page.evaluate(()=>window.vatWrites);
 const choose=async(id)=>{const s=view.getByRole('combobox',{name:'Period',exact:true});await expect(s).toBeEnabled();if(await s.inputValue()!==id)await s.selectOption(id)};
 const force=button=>button.evaluate(b=>{const props=b[Object.keys(b).find(k=>k.startsWith('__reactProps$'))];window.forceVatAction=props.onClick});
 async function calendar(date,label,value){
   await view.getByRole('button',{name:label,exact:true}).click();await page.keyboard.press('Escape');
   const picker=date.locator('..').locator('input[type=date]');
   await picker.evaluate((input,iso)=>{input.value=iso;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))},value);
 }
 for(const kind of ['declare','settlement','movement']){
   // Remount the in-memory fixture so every blocked test starts with zero writes.
   await ex.selectOption('declared');await ex.selectOption('normal');await choose(kind==='declare'?'synthetic-q2':'synthetic-q3');
   if(kind==='movement')await view.getByRole('button',{name:'Från företagets konto',exact:true}).click();
   const title={declare:'Inlämningsdatum',settlement:'Datum på skattekontot',movement:'Datum för överföringen'}[kind];
   const date=view.getByRole('textbox',{name:title,exact:true});
   const button=view.getByRole('button',{name:{declare:'Bekräfta inlämnad momsdeklaration',settlement:'Granska momshändelse',movement:'Granska överföring'}[kind],exact:true});
   if(kind!=='declare')await view.getByRole('textbox',{name:kind==='settlement'?'Belopp på skattekontot':'Överföringsbelopp',exact:true}).fill('100');
   await expect(button).toBeEnabled();await force(button);
   for(const text of ['', '31/02/2026','abc','32/12/2026','22/12/2026',...(kind==='declare'?['01/01/2026']:[])]){
     await date.fill(text);await expect(date).toHaveValue(text);await expect(button).toBeDisabled();await expect(button.locator('..').locator('.vat-disabled-reason')).toContainText('giltigt');
     await date.press('Enter');await page.evaluate(()=>window.forceVatAction());assert.deepEqual(await writes(),[],kind+': invalid visible text cannot submit hidden previous date');
   }
   await date.fill('15/10/2026');await date.press('Tab');await expect(button).toBeEnabled();await expect(button.locator('..').locator('.vat-disabled-reason')).toHaveCount(0);
   // Same-task stale-handler race: no animation frame or disabled rendering can help.
   await force(button);await date.evaluate(input=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'31/02/2026');input.dispatchEvent(new Event('input',{bubbles:true}));window.forceVatAction()});assert.deepEqual(await writes(),[],kind+': synchronous native/ISO check blocks forced stale handler');
   await date.fill('15/10/2026');await date.press('Tab');try{await expect(button).toBeEnabled()}catch(e){console.log(JSON.stringify({kind,width,reason:await button.locator('..').innerText(),fields:await view.locator('input').evaluateAll(nodes=>nodes.map(n=>({type:n.type,value:n.value,valid:n.validity.valid,validation:n.validationMessage})))}));throw e}
   if(kind==='declare'){
     await calendar(date,'Välj inlämningsdatum i kalender','2026-10-16');await expect(date).toHaveValue('16/10/2026');await expect(button).toBeEnabled();await button.focus();await reviewedAction(page,()=>button.press('Enter'));
     await expect.poll(writes).toEqual([{kind,periodId:'synthetic-q2',date:'2026-10-16'}]);
     // Also verify a manually entered declaration date is actually sent.
     await ex.selectOption('declared');await ex.selectOption('normal');await choose('synthetic-q2');await date.fill('17/10/2026');await date.press('Tab');await expect(button).toBeEnabled();await reviewedAction(page,()=>button.click());await expect.poll(writes).toEqual([{kind,periodId:'synthetic-q2',date:'2026-10-17'}]);
   }else{
     await button.focus();await reviewedAction(page,()=>button.press('Enter'));await expect.poll(writes).toEqual([{kind,periodId:'synthetic-q3',date:'2026-10-15',amount:100}]);
     await calendar(date,'Välj '+title.toLowerCase()+' i kalender','2026-10-16');await expect(date).toHaveValue('16/10/2026');await view.getByRole('textbox',{name:kind==='settlement'?'Belopp på skattekontot':'Överföringsbelopp',exact:true}).fill('100');await expect(button).toBeEnabled();await reviewedAction(page,()=>button.click());await expect.poll(writes).toEqual([{kind,periodId:'synthetic-q3',date:'2026-10-15',amount:100},{kind,periodId:'synthetic-q3',date:'2026-10-16',amount:100}]);
   }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);results.push({width,dateGuard:'PASS',paths:['declaration','tax settlement','money movement'],checks:['empty','invalid','impossible','future','before-period-end declaration','manual input','calendar input','Enter','forced handler','stale handler race','exact submitted dates']});await page.close();console.log('PASS actual VAT date guards '+width+'px');
}
writeFileSync(dir+'/presentation-result.json',JSON.stringify({status:'PASS',results,scope:'Actual product, synthetic services only'},null,2))
}finally{await browser.close()}
