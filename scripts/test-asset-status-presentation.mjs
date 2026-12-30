import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import ts from 'typescript'
import {chromium,expect as baseExpect} from '@playwright/test'
const expect=baseExpect.configure({timeout:10000}),origin='http://127.0.0.1:3201/',artifactDir=process.argv[2]
assert(artifactDir)
const artifact=JSON.parse(fs.readFileSync(artifactDir+'/artifact.json')),dir='coverage/kan153-8C1/presentation-'+randomUUID(),checks=[],errors=[],external=[]
fs.mkdirSync(dir,{recursive:true})
const hash=v=>createHash('sha256').update(v).digest('hex')
assert.equal(hash(await(await fetch(origin)).text()),artifact.htmlSha256)
for(const[p,h]of Object.entries(artifact.bindings))assert.equal(hash(fs.readFileSync(p)),h)
const before=fs.readFileSync('coverage/kan153-8C1/start-d1deff5c-35fe-4e6a-9a7b-78ea07c9e70b/FixedAssetStatusPanel.tsx.txt','utf8'),after=fs.readFileSync('src/components/FixedAssetStatusPanel.tsx','utf8')
function stripped(text){const source=ts.createSourceFile('panel.tsx',text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),functions={};const printer=ts.createPrinter({removeComments:true});function visit(n){if(ts.isFunctionDeclaration(n)&&n.name){const transformed=ts.transform(n.body,[ctx=>{const walk=node=>ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)||ts.isJsxFragment(node)?ts.factory.createIdentifier('__PRESENTATION__'):ts.visitEachChild(node,walk,ctx);return node=>ts.visitNode(node,walk)}]);functions[n.name.text]=printer.printNode(ts.EmitHint.Unspecified,transformed.transformed[0],source);transformed.dispose()}ts.forEachChild(n,visit)}visit(source);return functions}
assert.deepEqual(stripped(after),stripped(before),'All component/handler logic identical after removing presentation JSX')
checks.push('Exact served artifact/source bindings and unchanged handlers after JSX-only normalization')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const[width,timezoneId]of [[1440,'Europe/Stockholm'],[390,'Europe/Stockholm'],[320,'UTC'],[390,'America/New_York']]){
  const context=await browser.newContext({viewport:{width,height:900},timezoneId}),p=await context.newPage()
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url()!==origin)external.push(r.url())})
  await p.goto(origin);await expect(p.getByLabel('Orsak (obligatorisk)')).toBeVisible()
  const section=p.getByRole('region',{name:'Inventariens status och historik'}),fixture=artifact.fixture
  for(const id of fixture.retired.basis.events.map(e=>e.id))assert(!(await section.innerText()).includes(id),'IDs hidden initially')
  const firstDetails=section.getByText('Tekniska detaljer',{exact:true}).first();await firstDetails.focus();await firstDetails.press('Enter')
  await expect(firstDetails.locator('..')).toContainText('Händelse-ID');await expect(firstDetails.locator('..').getByText(fixture.retired.basis.events[0].id,{exact:true})).toBeVisible();await firstDetails.press('Enter')
  await section.getByLabel('Orsak (obligatorisk)').fill('Kontroll av presentation');await section.getByRole('button',{name:'Granska återaktivering',exact:true}).click()
  const dialog=p.getByRole('dialog');await expect(dialog.getByRole('button',{name:'Avbryt',exact:true})).toBeFocused();assert(!(await dialog.innerText()).includes(fixture.retired.cycle_id))
  const details=dialog.getByText('Tekniska detaljer',{exact:true});await details.focus();await details.press('Enter');await expect(dialog.getByText(fixture.retired.cycle_id,{exact:true})).toBeVisible();await expect(dialog).toContainText('Ursprunglig tidsstämpel')
  for(let i=0;i<5;i++)await p.keyboard.press('Tab');assert(await dialog.evaluate(e=>e.contains(document.activeElement)))
  const confirm=await dialog.getByRole('button',{name:'Återaktivera utrustningen',exact:true}).boundingBox();assert(confirm.y>=0&&confirm.y+confirm.height<=900);assert.equal(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth),true)
  await p.screenshot({path:dir+'/dialog-'+width+'-'+timezoneId.replace('/','_')+'.png'});await p.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await expect(section.getByLabel('Orsak (obligatorisk)')).toHaveValue('Kontroll av presentation')
  await p.getByRole('button',{name:'Visa återaktiveringskvitto',exact:true}).click();await expect(section).toContainText('Utrustningen är åter i bruk')
  assert(!(await section.innerText()).includes(fixture.attempt.receipt.event_id),'Receipt/history IDs folded')
  const receipt=section.locator('[data-result-kind="success"]');await receipt.getByText('Tekniska detaljer',{exact:true}).click();await expect(receipt.getByText(fixture.attempt.receipt.event_id,{exact:true})).toBeVisible();await receipt.getByText('Tekniska detaljer',{exact:true}).click()
  const time=section.locator('time[datetime="2026-12-28T23:30:45+00:00"]');await expect(time).toBeVisible();const label=await time.innerText();assert(!label.includes('T23:30:45'));assert(label.includes('(lokal tid)'))
  if(timezoneId==='Europe/Stockholm'){assert.match(label,/29 december 2026/);assert.match(label,/00:30:45/)}
  if(timezoneId==='UTC'){assert.match(label,/28 december 2026/);assert.match(label,/23:30:45/)}
  if(timezoneId==='America/New_York'){assert.match(label,/28 december 2026/);assert.match(label,/18:30:45/)}
  const summer=await p.evaluate(()=>window.fx.formatTime('2026-07-01T22:30:00Z'));if(timezoneId==='Europe/Stockholm'){assert.match(summer,/2 juli 2026/);assert.match(summer,/00:30:00/)}
  assert.equal(await p.evaluate(()=>window.fx.formatTime('not-a-timestamp')),'Registreringstiden kan inte visas')
  assert.equal(await p.evaluate(()=>window.fx.formatTime('2026-12-28T23:30:45')),'Registreringstiden kan inte visas')
  const initialReceipt=JSON.stringify(fixture.attempt);assert.equal(await p.evaluate(owner=>localStorage.getItem('sololedger:fixed-asset-status:v1:'+owner),fixture.owner),initialReceipt)
  assert.equal(await p.evaluate(()=>window.fx.calls.some(c=>!['get_fixed_asset_status_context','get_fixed_asset_status_receipt'].includes(c.name))),false)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await p.screenshot({path:dir+'/history-'+width+'-'+timezoneId.replace('/','_')+'.png'})
  checks.push(`${width}px/${timezoneId}: folded IDs in history/receipt/dialog, keyboard expansion/cancel/focus/scroll, Swedish local date/time, DST/midnight, unchanged stored receipt and no write calls`)
  await context.close()
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',checks,errors,external,artifact:artifactDir,databaseConnected:false},null,2));console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
}finally{await browser.close()}
