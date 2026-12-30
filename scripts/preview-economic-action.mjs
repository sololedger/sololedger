import http from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { buildEconomicActionPreview } from './economic-action-harness.mjs'
const { html, csp } = await buildEconomicActionPreview()
const dir = 'coverage/kan153-3B/preview-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
await writeFile(dir + '/index.html', html)
if (!process.argv.includes('--build-only')) http.createServer((req, res) => {
  if (req.url !== '/') { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' })
  res.end(html)
}).listen(3165, '127.0.0.1', () => console.log('KAN-153 3B synthetic only http://127.0.0.1:3165/'))
