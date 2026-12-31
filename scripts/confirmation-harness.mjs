import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import ts from 'typescript'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { confirmationApp } from '../tests/fixtures/confirmations.mjs'

export const confirmationHandlers = [
  ['src/app/page.tsx', 'startOrdinaryReview'], ['src/app/page.tsx', 'handleLockYear'],
  ['src/components/Kontoplan.tsx', 'handleDelete'], ['src/components/ProfileSettings.tsx', 'handleClearPaymentRole'],
  ['src/components/Momsrapport.tsx', 'handleDeclarePeriod'], ['src/components/CustomerInvoicesPanel.tsx', 'handleEditInvoice'],
  ['src/components/CustomerInvoicesPanel.tsx', 'verifyInvoiceOwner'],
]
export async function extractConfirmationFunction(file, name) {
  const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let node
  function visit(n) { if (ts.isFunctionDeclaration(n) && n.name?.text === name) node = n; ts.forEachChild(n, visit) }
  visit(source)
  if (!node) throw Error('Missing function ' + file + ':' + name)
  return node.getText(source).replace(/^export /, '')
}
export async function buildConfirmationPreview() {
  const handlers = await Promise.all(confirmationHandlers.map(([file, name]) => extractConfirmationFunction(file, name)))
  const payload = await extractConfirmationFunction('src/lib/accountingService.ts', 'buildCustomerInvoicePayload')
  const contents = confirmationApp.replace('/* __HANDLERS__ */', handlers.join('\n')).replace('/* __PAYLOAD__ */', payload)
  const bundle = await build({ stdin: { contents, loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, metafile: true, platform: 'browser', format: 'iife', jsx: 'automatic' })
  const js = bundle.outputFiles[0].text
  if (js.includes('supabase.co') || js.includes('SUPABASE_SERVICE_ROLE')) throw Error('Unexpected service transport')
  const css = await postcss([tailwind()]).process(await readFile('src/app/globals.css', 'utf8'), { from: path.resolve('src/app/globals.css') })
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  const hash = data => createHash('sha256').update(data).digest('hex')
  const files = [...new Set([...Object.keys(bundle.metafile.inputs).filter(p => /^(src|tests)\//.test(p.replaceAll('\\', '/'))), ...confirmationHandlers.map(([file]) => file), 'src/lib/accountingService.ts', 'scripts/confirmation-harness.mjs', 'tests/fixtures/confirmations.mjs', 'src/app/globals.css'])]
  const bindings = Object.fromEntries(await Promise.all(files.map(async file => [file, hash(await readFile(file))])))
  const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · 7C · bekräftelser</title><style>${css.css}\n.demo-button{min-height:44px;border:1px solid #cbd5e1;border-radius:.6rem;padding:.65rem .9rem;background:white;font-size:.875rem;font-weight:600;color:#334155}.demo-button:hover{background:#ecfdf5}.demo-button:focus-visible{outline:2px solid #047857;outline-offset:3px}.demo-button:disabled{background:#e2e8f0;color:#475569}body{background:#f8fafc;color:#0f172a}</style></head><body><div id="root"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`
  return { html, csp, bindings, htmlSha256: hash(html) }
}
