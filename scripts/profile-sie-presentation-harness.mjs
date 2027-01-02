import {readFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import {profileSieApp,profileSieMocks,profileSieShellCss} from '../tests/fixtures/profileSiePresentation.mjs'

export async function buildProfileSiePresentation({previousProfile,previousSie,mocks=profileSieMocks}={}) {
  const root=process.cwd(),dashboard=await readFile('src/components/DashboardOverview.tsx','utf8')
  const tax="import {useEffect,useRef,useState} from 'react'\n"+dashboard.slice(dashboard.indexOf('export function TaxSettingsSection')).replace('function AnnualRateEditor','export function AnnualRateEditor')
  const bundle=await build({stdin:{contents:profileSieApp,loader:'tsx',resolveDir:root},bundle:true,write:false,platform:'browser',format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'synthetic-profile-sie',setup(b){
    b.onResolve({filter:/^profile-(before|proposal)$/},args=>args.path==='profile-before'&&previousProfile?{path:'previous-profile',namespace:'previous'}:{path:path.resolve('src/components/ProfileSettings.tsx')})
    b.onResolve({filter:/^sie-(before|proposal)$/},args=>args.path==='sie-before'&&previousSie?{path:'previous-sie',namespace:'previous'}:{path:path.resolve('src/components/SieImportModal.tsx')})
    b.onLoad({filter:/.*/,namespace:'previous'},args=>({contents:args.path==='previous-profile'?previousProfile:previousSie,loader:'tsx',resolveDir:path.resolve('src/components')}))
    b.onResolve({filter:/^tax-components$/},()=>({path:'tax',namespace:'tax'}))
    b.onLoad({filter:/.*/,namespace:'tax'},()=>({contents:tax,loader:'tsx',resolveDir:path.resolve('src/components')}))
    b.onResolve({filter:/(?:^|\/)(?:supabaseClient|sieImport|subscriptionLimits)$|^\.\/mocks$/},()=>({path:'mocks',namespace:'synthetic'}))
    b.onLoad({filter:/.*/,namespace:'synthetic'},()=>({contents:mocks,loader:'ts',resolveDir:root}))
  }}]})
  assert(!bundle.outputFiles[0].text.includes('supabase.co'),'No external database client bundled')
  const css=await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:path.resolve('src/app/globals.css')})
  const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  return {csp,html:`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · Profil och SIE · faktisk produktdesign</title><style>${css.css}\n${profileSieShellCss}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></body></html>`}
}
