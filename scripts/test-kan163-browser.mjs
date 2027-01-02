import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium,expect} from '@playwright/test'
import {buildProfileSiePresentation} from './profile-sie-presentation-harness.mjs'
import {profileSieMocks} from '../tests/fixtures/profileSiePresentation.mjs'
const marker=" if(state.scenario==='duplicate')"
assert(profileSieMocks.includes(marker))
const mocks=profileSieMocks.replace(marker,` if(state.scenario==='overlap')throw new SieImportError('Filen överlappar tidigare importerade verifikationer. Hela importen har stoppats.','ALREADY_IMPORTED')
 if(state.scenario==='conflict')throw new SieImportError('Verifikationsidentiteten har annat innehåll än tidigare import. Hela importen har stoppats.','VALIDATION_FAILED')
${marker}`)
const {html}=await buildProfileSiePresentation({mocks}),browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[],external=[]
const source=fs.readFileSync('docs/reviews/KAN-153-5V/syntetisk-sie-2026.se','utf8')
try{
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>r.request().url()==='http://127.0.0.1:3163/'?r.fulfill({contentType:'text/html',body:html}):(external.push(r.request().url()),r.abort()))
 async function open(width){await p.setViewportSize({width,height:900});await p.goto('http://127.0.0.1:3163/');await p.getByRole('button',{name:'SIE-dialog',exact:true}).click();await p.getByRole('button',{name:'Öppna SIE-dialog',exact:true}).click();return p.getByRole('dialog',{name:'Importera bokföring'})}
 async function choose(d,text){const chosen=p.waitForEvent('filechooser');await d.getByRole('button',{name:'Välj SIE-fil',exact:true}).click();await(await chosen).setFiles({name:'synthetic.se',mimeType:'text/plain',buffer:Buffer.from(text)});await expect(d.getByRole('button',{name:/Importera \d+ verifikation(?:er)?$/})).toBeVisible()}
 for(const width of [1280,390]){
  for(const [name,text,expected] of [['fractional TRANS',source.replace('{} 100','{} 100.005'),'högst två decimaler'],['fractional IB',source.replace('#IB 0 1930 1200','#IB 0 1930 1200.005'),'högst två decimaler'],['foreign currency',source+'\n#VALUTA EUR\n','endast SIE-filer i SEK']]){
   const d=await open(width);await choose(d,text);await expect(d.getByRole('button',{name:/Importera \d+ verifikation(?:er)?$/})).toBeDisabled();await expect(d).toContainText(expected);assert.equal(await p.evaluate(()=>window.preview.state.calls.filter(c=>c.kind==='import').length),0);assert(await d.evaluate(e=>e.scrollWidth<=e.clientWidth));checks.push(width+' '+name+' visible denial before sending');await p.keyboard.press('Escape')
  }
  for(const name of ['overlap','conflict']){
   const d=await open(width);await choose(d,source);await p.evaluate(name=>{window.preview.state.scenario=name;window.preview.setDelay(5)},name)
   const button=d.getByRole('button',{name:/Importera \d+ verifikation(?:er)?$/});await button.click();await expect(d).toContainText('Hela importen har stoppats.');await expect(button).toBeEnabled();await expect(d.locator('[data-sie-import-receipt]')).toHaveCount(0)
   assert.equal(await p.evaluate(()=>window.preview.state.calls.filter(c=>c.kind==='import').length),1)
   await d.getByRole('button',{name:'Välj annan fil'}).click();await choose(d,source);await p.evaluate(()=>window.preview.state.scenario='normal');await button.click();await expect(d.locator('[data-sie-import-receipt]')).toBeVisible();checks.push(width+' '+name+' denial, reselect/retry and success without false receipt')
  }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 fs.writeFileSync('docs/reviews/KAN-163/browser.json',JSON.stringify({status:'PASS',checks,errors,external,actualModalAndParser:true,syntheticTransport:true,scope:'Real current modal/parser, no hosted Auth or database calls; actual error mapping separately tested by test-sie-import.mjs'},null,2)+'\n')
 console.log('PASS '+checks.length+' browser groups (1280/390 px)')
}finally{await browser.close()}
