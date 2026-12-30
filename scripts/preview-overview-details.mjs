import http from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { buildOverviewDetailPreview } from './overview-detail-harness.mjs'
const preview = await buildOverviewDetailPreview()
const dir = 'coverage/kan153-7D/preview-' + randomUUID()
await mkdir(dir, { recursive: true })
await writeFile(dir + '/index.html', preview.html)
await writeFile(dir + '/manifest.json', JSON.stringify({ bindings: preview.bindings, htmlSha256: preview.htmlSha256, syntheticOnly: true }, null, 2))
if (!process.argv.includes('--build-only')) http.createServer((req, res) => {
  if (req.url !== '/') { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': preview.csp, 'Cache-Control': 'no-store' })
  res.end(preview.html)
}).listen(3198, '127.0.0.1', () => console.log(`7D synthetic-only http://127.0.0.1:3198/ ${dir}`))
