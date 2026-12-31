import { build } from 'esbuild'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import http from 'node:http'

export async function buildPreview() {
  const bundle = await build({ entryPoints: ['tests/fixtures/cursorsMoreMenu.tsx'], bundle: true, write: false, metafile: true, platform: 'browser', format: 'iife', jsx: 'automatic' })
  const css = await postcss([tailwind()]).process(await readFile('src/app/globals.css', 'utf8'), { from: path.resolve('src/app/globals.css') })
  const bindings = {}
  for (const file of [...Object.keys(bundle.metafile.inputs), 'src/app/globals.css', 'scripts/kan155-preview.mjs', 'scripts/test-cursors-more-menu.mjs']) bindings[file] = createHash('sha256').update(await readFile(file)).digest('hex')
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'"
  const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>SoloLedger · KAN-155 · lokal provvy</title><style>${css.css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`
  return { html, bindings }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const preview = await buildPreview()
  await mkdir('coverage/kan155', { recursive: true })
  await writeFile('coverage/kan155/preview.html', preview.html)
  http.createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(preview.html)
  }).listen(3205, '127.0.0.1', () => console.log('Skrivfri KAN-155-provvy: http://127.0.0.1:3205'))
}
