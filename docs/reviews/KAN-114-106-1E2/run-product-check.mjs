// Actual product build/public smoke with synthetic keys, never real sessions.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'

const mode = process.argv[2]
assert(['build', 'smoke'].includes(mode))
const environment = { ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: 'https://fzxqiqenqjzhlyxxpvhg.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'synthetic-local-public-key-no-auth',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-local-service-key-no-auth',
  STRIPE_SECRET_KEY: 'synthetic-local-no-stripe',
  STRIPE_WEBHOOK_SECRET: 'synthetic-local-no-webhook',
  SOLOLEDGER_LOCAL_DEV_TARGET: 'staging',
  NEXT_TELEMETRY_DISABLED: '1',
  PLAYWRIGHT_BROWSERS_PATH: 'C:\\Users\\Familjedator\\AppData\\Local\\ms-playwright',
  PLAYWRIGHT_HOST: '127.0.0.1', PLAYWRIGHT_PORT: '3115', PLAYWRIGHT_BASE_URL: 'http://127.0.0.1:3115',
}
const guard = spawnSync(process.execPath, ['scripts/check-kan124-product-integrity.mjs', '--candidate', 'docs/reviews/KAN-114-106-1E1/candidate-manifest.json'], { env: environment, encoding: 'utf8', windowsHide: true })
assert.equal(guard.status, 0, guard.stderr)
const preflight = spawnSync(process.execPath, ['scripts/dev-env-preflight.mjs'], { env: environment, encoding: 'utf8', windowsHide: true })
assert.equal(preflight.status, 0, preflight.stderr)
console.log(preflight.stdout.trim())
const log = fs.createWriteStream('docs/reviews/KAN-114-106-1E2/' + mode + '.log')
const args = mode === 'build'
  ? ['node_modules/next/dist/bin/next', 'build']
  : ['scripts/run-playwright-e2e.mjs', 'tests/e2e/public-auth.spec.ts', '--project=chromium']
const start = new Date()
const child = spawn(process.execPath, args, { env: environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false })
const result = await new Promise(resolve => {
  child.once('error', error => resolve({ code: null, error: error.message }))
  child.once('exit', (code, signal) => resolve({ code, signal }))
})
await new Promise(resolve => log.end(resolve))
fs.writeFileSync('docs/reviews/KAN-114-106-1E2/' + mode + '-result.json', JSON.stringify({ mode, startedAt: start.toISOString(), finishedAt: new Date().toISOString(), status: result.code === 0 ? 'PASS' : 'FAIL', ...result, environment: 'Loopback application, allowlisted staging URL with synthetic non-working keys; no login/DB writes', port: mode === 'smoke' ? 3115 : null }, null, 2) + '\n')
console.log(mode.toUpperCase() + ' EXIT=' + result.code)
process.exitCode = result.code ?? 1
