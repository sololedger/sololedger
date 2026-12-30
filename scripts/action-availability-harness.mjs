import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { actionPreviewApp, actionPreviewClient, actionPreviewSupplier } from '../tests/fixtures/actionAvailability.mjs'
export async function buildActionAvailabilityPreview({app=actionPreviewApp}={}) {
  const source = await readFile('src/app/page.tsx','utf8'), tree = ts.createSourceFile('page.tsx',source,99,true,4), handlers = {}
  function visit(n) { if(ts.isFunctionDeclaration(n)&&['getCorrectionAvailability','getEditAvailability'].includes(n.name?.text))handlers[n.name.text]=n.getText(tree);ts.forEachChild(n,visit) }
  visit(tree)
  if(Object.keys(handlers).length!==2)throw Error('Missing actual page availability functions')
  const contents=app.replace('__CORRECTION_AVAILABILITY__',handlers.getCorrectionAvailability).replace('__EDIT_AVAILABILITY__',handlers.getEditAvailability)
  const bundle=await build({stdin:{contents,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',plugins:[{name:'synthetic-boundaries-only',setup(b){
    b.onResolve({filter:/supabaseClient$/},()=>({path:'client',namespace:'synthetic'}))
    b.onResolve({filter:/\/supplierYearEnd$/},()=>({path:'supplier',namespace:'synthetic'}))
    b.onLoad({filter:/.*/,namespace:'synthetic'},args=>({contents:args.path==='client'?actionPreviewClient:actionPreviewSupplier,loader:'ts',resolveDir:process.cwd()}))
  }}]})
  const js=bundle.outputFiles[0].text
  if(js.includes('supabase.co')||js.includes('SUPABASE_SERVICE_ROLE'))throw Error('Unexpected external transport')
  const css=await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})
  const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  return{csp,html:`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · KAN-153 4B.3 · syntetiskt</title><style>${css.css}</style></head><body style="background:#f8fafc"><div id="root"></div><script>${js.replaceAll('</script','<\\/script')}</script></body></html>`}
}
