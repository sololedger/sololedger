import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { economicActionApp } from '../tests/fixtures/economicAction.mjs'

export async function buildEconomicActionPreview() {
  const bundle = await build({ stdin: { contents: economicActionApp, loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'iife', jsx: 'automatic', plugins:[{name:'no-synthetic-network',setup(b){b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'synthetic'}));b.onLoad({filter:/.*/,namespace:'synthetic'},()=>({contents:'export const supabase={}',loader:'js'}))}}] })
  const js = bundle.outputFiles[0].text
  if (js.includes('supabase.co') || js.includes('SUPABASE_SERVICE_ROLE')) throw Error('Unexpected transport in preview')
  const css = await postcss([tailwind()]).process(await readFile('src/app/globals.css', 'utf8'), { from: path.resolve('src/app/globals.css') })
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  return { csp, html: `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · resultatbesked · syntetiskt</title><style>${css.css}</style></head><body style="background:#f8fafc"><div id="root"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>` }
}
