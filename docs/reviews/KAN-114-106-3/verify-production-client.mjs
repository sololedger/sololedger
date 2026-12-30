// Public GET-only inspection of delivered client configuration. No JS execution or DB calls.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const phase = process.argv[2]
assert(['before', 'after'].includes(phase))
const origin = 'https://sololedger.vercel.app'
async function read(path) {
  assert(path === '/' || /^\/_next\/static\/[\w./~-]+\.js$/.test(path))
  const response = await fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(20000) })
  assert.equal(response.status, 200, 'Public Production read failed: ' + path)
  return response.text()
}
const html = await read('/')
assert(/<title>[^<]*SoloLedger/.test(html), 'Unexpected Production page')
const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[\w./~-]+\.js)"/g)].map(m => m[1]))].sort()
assert(assets.length > 0)
const files = await Promise.all(assets.map(read))
const urls = files.flatMap(file => [...file.matchAll(/https?:\/\/[a-z0-9.:%@-]+/gi)].map(m => m[0]).filter(url => /\.supabase\.co\b/i.test(url)))
assert(urls.length > 0)
assert(urls.every(url => url === 'https://wbaxmuvudpnkvuliicuy.supabase.co'))
assert(files.every(file => !file.includes('fzxqiqenqjzhlyxxpvhg.supabase.co')))
const result = { status: 'PASS', phase, origin, assets: assets.length, supabaseRef: 'wbaxmuvudpnkvuliicuy', stagingRefAbsent: true, serverSecretsInspected: false, publicClientDigest: createHash('sha256').update(files.join('\n')).digest('hex') }
fs.writeFileSync('docs/reviews/KAN-114-106-3/client-' + phase + '.json', JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify(result))
