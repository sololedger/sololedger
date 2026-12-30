import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { resultNoticesApp } from '../tests/fixtures/resultNotices.mjs'

export async function buildResultNoticesPreview() {
  const result = await build({ stdin: { contents: resultNoticesApp, loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, metafile: true, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'no-transport', setup(b) {
    b.onResolve({ filter: /supabaseClient$/ }, () => ({ path: 'sdk', namespace: 'synthetic' }))
    b.onLoad({ filter: /.*/, namespace: 'synthetic' }, () => ({ contents: 'export const supabase={}', loader: 'js' }))
  } }] })
  const js = result.outputFiles[0].text
  if (js.includes('supabase.co') || js.includes('SUPABASE_SERVICE_ROLE')) throw Error('Unexpected transport')
  const css = await postcss([tailwind()]).process(await readFile('src/app/globals.css', 'utf8'), { from: path.resolve('src/app/globals.css') })
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  const hash = data => createHash('sha256').update(data).digest('hex')
  const sources = [...new Set([...Object.keys(result.metafile.inputs).filter(p => /^(src|tests)\//.test(p.replaceAll('\\', '/'))), 'scripts/result-notice-harness.mjs', 'tests/fixtures/resultNotices.mjs', 'src/app/globals.css'])]
  const bindings = Object.fromEntries(await Promise.all(sources.map(async file => [file, hash(await readFile(file))])))
  const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · 7B · resultatbesked</title><style>${css.css}\n.demo-button{min-height:44px;border:1px solid #cbd5e1;border-radius:.6rem;padding:.6rem .8rem;font-size:.875rem;font-weight:600;background:white;color:#334155}.demo-button:hover,.demo-button[aria-pressed=true]{background:#ecfdf5;border-color:#047857}.demo-button:focus-visible{outline:2px solid #047857;outline-offset:3px}.demo-button:disabled{background:#e2e8f0;color:#475569}body{background:#f8fafc;color:#0f172a}</style></head><body><div id="root"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`
  return { html, csp, bindings, htmlSha256: hash(html) }
}
