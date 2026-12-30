import {readFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {adminApp,adminMocks,adminShellCss} from '../tests/fixtures/adminPresentation.mjs'

export async function buildAdminPresentation({previousAdmin,app=adminApp,mocks=adminMocks}={}) {
  const root=process.cwd()
  const bundle=await build({stdin:{contents:app,loader:'tsx',resolveDir:root},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_SUPABASE_URL':'"SYNTHETIC_TRANSPORT_ONLY"'},plugins:[{name:'synthetic-admin',setup(b){
    b.onResolve({filter:/^admin-(before|proposal)$/},args=>args.path==='admin-before'&&previousAdmin?{path:'previous',namespace:'previous'}:{path:path.resolve('src/components/AdminPanel.tsx')})
    b.onLoad({filter:/.*/,namespace:'previous'},()=>({contents:previousAdmin,loader:'tsx',resolveDir:path.resolve('src/components')}))
    b.onResolve({filter:/(?:^|\/)supabaseClient$|^\.\/mocks$/},()=>({path:'mocks',namespace:'synthetic'}))
    b.onLoad({filter:/.*/,namespace:'synthetic'},()=>({contents:mocks,loader:'ts',resolveDir:root}))
  }}]})
  assert(!bundle.outputFiles[0].text.includes('supabase.co'),'No external database client bundled')
  const css=await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})
  const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  return{csp,html:`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · faktisk Admin-design · syntetiska uppgifter</title><style>${css.css}\n${adminShellCss}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></body></html>`}
}
