// Only the three explicitly approved reruns; all product/test sources remain immutable.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn, spawnSync, execFileSync } from 'node:child_process'

const directory = 'docs/reviews/KAN-114-106-1E4'
const manifestPath = 'docs/reviews/KAN-114-106-1E1/candidate-manifest.json'
const digest = '90a2cb9bcaf5f3f5d860ccca1cb5ffb4c415bd633b6f7880c5bce87aa73f1288'
const expiresAt = '2026-12-21T17:00:00.000Z'
const registryPath = 'scripts/product-candidate-approvals.json'
const initialRegistry = fs.readFileSync(registryPath)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const manifest = JSON.parse(fs.readFileSync(manifestPath))
assert.equal(hash(fs.readFileSync(manifestPath)), digest)
assert.deepEqual(JSON.parse(initialRegistry), {})
assert.equal(execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim(), 'codex/KAN-114-1b-bookkeeping-presentation')
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), manifest.baseRevision)
const now = new Date()
assert(Date.parse(expiresAt) > now.getTime())
assert(Date.parse(expiresAt) - now.getTime() <= 24 * 3600000)
const oldManifest = JSON.parse(fs.readFileSync('docs/reviews/KAN-114-106-1E3/previous-candidate-manifest.json'))
assert.deepEqual(manifest.files, oldManifest.files)
for (const file of manifest.files) assert.equal(hash(fs.readFileSync(file.path)), file.afterSha256, file.path)
const inputs = JSON.parse(fs.readFileSync('scripts/kan114-verification-inputs.json'))
const oldInputs = JSON.parse(fs.readFileSync('docs/reviews/KAN-114-106-1E3/previous-verification-inputs.json'))
assert.deepEqual(inputs.files.map(f => f.path), oldInputs.files.map(f => f.path))
for (const file of inputs.files) assert.equal(hash(fs.readFileSync(file.path)), file.sha256, file.path)
for (const file of manifest.supportFiles) assert.equal(hash(fs.readFileSync(file.path)), file.sha256, file.path)
const expectedChanged = ['scripts/kan114-local-preview.mjs', 'scripts/test-standard-booking-browser.mjs', 'scripts/test-transaction-attachment-ui.mjs']
assert.deepEqual(inputs.files.filter((file, i) => file.sha256 !== oldInputs.files[i].sha256).map(f => f.path).sort(), expectedChanged)
const historical = JSON.parse(fs.readFileSync('docs/reviews/KAN-114-106-1E3/preserved-pass-results.json'))
assert.equal(historical.results.length, 109)
const preview = fs.readFileSync('scripts/kan114-local-preview.mjs', 'utf8')
const reconstructed = preview.replaceAll("      await page.getByRole('button', { name: 'Hjälp mig välja kategori', exact: true }).click()", "      await page.getByText('Hjälp mig välja kategori', { exact: true }).click()")
assert.equal(hash(Buffer.from(reconstructed)), oldManifest.supportFiles.find(f => f.path === 'scripts/kan114-local-preview.mjs').sha256)
const environment = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: 'C:\\Users\\Familjedator\\AppData\\Local\\ms-playwright' }
const results = []
const receipt = { activatedAt: now.toISOString(), expiresAt, manifestSha256: digest, priorPassResults: 109, productBytesUnchanged: true, onlyApprovedThreeTestInputsDifferFrom1E2: true, manualApprovalsThisStage: 1, results }
const save = () => fs.writeFileSync(directory + '/results.json', JSON.stringify(receipt, null, 2) + '\n')
function guard(label, args) {
  const result = spawnSync(process.execPath, args, { env: environment, encoding: 'utf8', windowsHide: true })
  fs.writeFileSync(directory + '/' + label + '.log', result.stdout + result.stderr)
  assert.equal(result.status, 0, label + ': ' + result.stderr)
  return result.stdout.trim()
}
fs.writeFileSync(registryPath, JSON.stringify({ 'KAN-114': { manifestSha256: digest, expiresAt } }, null, 2) + '\n')
try {
  receipt.initialIntegrity = guard('integrity-before', ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifestPath])
  receipt.initialInputs = guard('inputs-before', ['scripts/kan114-check-verification-inputs.mjs'])
  save()
  for (const [file, args] of [
    ['scripts/test-transaction-attachment-ui.mjs', []],
    ['scripts/test-standard-booking-browser.mjs', []],
    ['scripts/kan114-local-preview.mjs', ['--check']],
  ]) {
    const name = file.split('/').at(-1)
    console.log('START ' + file + ' ' + args.join(' '))
    const log = fs.createWriteStream(directory + '/' + name + '.log')
    const started = Date.now()
    const child = spawn(process.execPath, [file, ...args], { env: environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false })
    const exit = await new Promise(resolve => {
      child.once('error', error => resolve({ code: null, error: error.message }))
      child.once('exit', (code, signal) => resolve({ code, signal }))
    })
    await new Promise(resolve => log.end(resolve))
    results.push({ file, args, status: exit.code === 0 ? 'PASS' : 'FAIL', ...exit, durationSeconds: Math.round((Date.now() - started) / 1000), log: name + '.log' })
    save()
    console.log(results.at(-1).status + ' ' + file)
    guard('integrity-after-' + results.length, ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifestPath])
  }
  receipt.finalIntegrity = guard('integrity-final', ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifestPath])
  receipt.finalInputs = guard('inputs-final', ['scripts/kan114-check-verification-inputs.mjs'])
} catch (error) {
  receipt.executionError = error.message
  process.exitCode = 1
} finally {
  fs.writeFileSync(registryPath, initialRegistry)
  receipt.registryEmpty = Object.keys(JSON.parse(fs.readFileSync(registryPath))).length === 0
  const denied = spawnSync(process.execPath, ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifestPath], { encoding: 'utf8', windowsHide: true })
  receipt.deniedAfterRevocation = denied.status !== 0 && denied.stderr.includes('Candidate has no project-owner approval')
  assert(receipt.registryEmpty && receipt.deniedAfterRevocation)
  receipt.finishedAt = new Date().toISOString()
  receipt.status = results.length === 3 && results.every(r => r.status === 'PASS') && !receipt.executionError ? 'PASS' : 'FAIL'
  save()
  console.log(JSON.stringify({ status: receipt.status, results, registryEmpty: receipt.registryEmpty, deniedAfterRevocation: receipt.deniedAfterRevocation }))
  if (receipt.status !== 'PASS') process.exitCode = 1
}
