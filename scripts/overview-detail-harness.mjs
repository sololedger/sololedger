import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import ts from 'typescript'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { overviewDetailsApp } from '../tests/fixtures/overviewDetails.mjs'

export const overviewStart = 'coverage/kan153-7D/start-d4dd86ed-109b-477d-b82f-927b865a1591'
export const beforeOverviewFixture = 'tests/fixtures/overviewDetailsBefore.tsx.txt'
export async function buildOverviewDetailPreview() {
  const invoiceFile = 'src/components/CustomerInvoicesPanel.tsx'
  const source = ts.createSourceFile(invoiceFile, await readFile(invoiceFile, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const declarations = [], summaries = []
  function visit(n) {
    if (ts.isVariableStatement(n) && n.declarationList.declarations.some(d => ['unpaidInvoices', 'yearEndCandidates', 'yearEndTotal'].includes(d.name.getText(source)))) declarations.push(n.getText(source))
    if (ts.isJsxElement(n) && n.openingElement.attributes.properties.some(a => ts.isJsxAttribute(a) && a.name.getText(source) === 'className' && a.initializer && ts.isStringLiteral(a.initializer) && a.initializer.text === 'grid grid-cols-2 gap-2 sm:grid-cols-3')) summaries.push(n.getText(source))
    ts.forEachChild(n, visit)
  }
  visit(source)
  if (declarations.length !== 3 || summaries.length !== 1) throw Error('Invoice summary extraction changed')
  const contents = overviewDetailsApp.replace('/* __INVOICE_DECLARATIONS__ */', declarations.join(';\n') + ';\n').replace('/* __INVOICE_SUMMARY__ */', summaries[0])
  const before = await readFile(beforeOverviewFixture, 'utf8')
  const result = await build({ stdin: { contents, loader: 'tsx', resolveDir: process.cwd() }, bundle: true, write: false, metafile: true, platform: 'browser', format: 'iife', jsx: 'automatic', plugins: [{ name: 'before-overview', setup(b) {
    b.onResolve({ filter: /^overview-before$/ }, () => ({ path: 'before', namespace: 'baseline' }))
    b.onLoad({ filter: /.*/, namespace: 'baseline' }, () => ({ contents: before, loader: 'tsx', resolveDir: path.resolve('src/components') }))
  } }] })
  const js = result.outputFiles[0].text
  if (js.includes('supabase.co') || js.includes('SUPABASE_SERVICE_ROLE')) throw Error('Unexpected transport')
  const css = await postcss([tailwind()]).process(await readFile('src/app/globals.css', 'utf8'), { from: path.resolve('src/app/globals.css') })
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
  const hash = value => createHash('sha256').update(value).digest('hex')
  const files = [...new Set([...Object.keys(result.metafile.inputs).filter(p => /^(src|tests)\//.test(p.replaceAll('\\', '/'))), invoiceFile, beforeOverviewFixture, 'scripts/overview-detail-harness.mjs', 'tests/fixtures/overviewDetails.mjs', 'src/app/globals.css'])]
  const bindings = Object.fromEntries(await Promise.all(files.map(async file => [file, hash(await readFile(file))])))
  const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · 7D · ekonomiöversikt</title><style>${css.css}\n.demo-control{min-height:44px;border:1px solid #cbd5e1;border-radius:.6rem;padding:.6rem .8rem;background:white;color:#334155;font-size:.875rem}.demo-control:focus-visible{outline:2px solid #047857;outline-offset:3px}.demo-control:disabled{background:#e2e8f0}body{background:#f8fafc;color:#0f172a}</style></head><body><div id="root"></div><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`
  return { html, csp, bindings, htmlSha256: hash(html) }
}
