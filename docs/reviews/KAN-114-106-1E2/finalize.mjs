import fs from 'node:fs'
import assert from 'node:assert/strict'
import { spawnSync, execFileSync } from 'node:child_process'

const directory = 'docs/reviews/KAN-114-106-1E2'
const manifest = 'docs/reviews/KAN-114-106-1E1/candidate-manifest.json'
const run = JSON.parse(fs.readFileSync(directory + '/results.json'))
assert.equal(run.status, 'LOCAL_LEAVES_FINISHED')
const plan = JSON.parse(fs.readFileSync('docs/reviews/KAN-114-106-1E1/verification-plan.json'))
const smoke = JSON.parse(fs.readFileSync(directory + '/smoke-result.json'))
const build = JSON.parse(fs.readFileSync(directory + '/build-result.json'))
const lint = JSON.parse(fs.readFileSync(directory + '/lint-summary.json'))
const results = run.results.map(result => result.status === 'PENDING_LOCAL_SERVER_PREFLIGHT'
  ? { ...result, status: smoke.status, code: smoke.code, log: 'smoke.log', reason: 'Executed separately after actual local server preflight; three public tests.' }
  : result)
const regression = plan.regressionEquivalent.map(command => {
  const result = results.find(r => r.command === command)
  assert(result, 'Missing regression command ' + command)
  return result
})
const checks = []
try {
  for (const [label, args] of [
    ['candidate', ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifest]],
    ['verification-inputs', ['scripts/kan114-check-verification-inputs.mjs']],
  ]) {
    const result = spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true })
    fs.writeFileSync(directory + '/final-' + label + '.log', result.stdout + result.stderr)
    checks.push({ label, status: result.status === 0 ? 'PASS' : 'FAIL', code: result.status })
  }
} finally {
  const registry = JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json'))
  delete registry['KAN-114']
  fs.writeFileSync('scripts/product-candidate-approvals.json', JSON.stringify(registry, null, 2) + '\n')
}
const denied = spawnSync(process.execPath, ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifest], { encoding: 'utf8', windowsHide: true })
assert.notEqual(denied.status, 0)
assert(denied.stderr.includes('Candidate has no project-owner approval'))
const strict = spawnSync(process.execPath, ['scripts/check-kan124-product-integrity.mjs'], { encoding: 'utf8', windowsHide: true })
assert.notEqual(strict.status, 0)
assert(strict.stderr.includes('Protected product file changed:'))
const failures = results.filter(r => r.status !== 'PASS')
const status = failures.length || build.status !== 'PASS' || checks.some(c => c.status !== 'PASS')
  ? 'FAIL' : lint.errors || lint.warnings ? 'PARTIAL_EXISTING_LINT_BASELINE' : 'PASS'
const report = {
  status, finishedAt: new Date().toISOString(),
  regression: { passed: regression.filter(r => r.status === 'PASS').length, total: regression.length },
  allPreparedLeafCommands: { passed: results.filter(r => r.status === 'PASS').length, total: results.length },
  failures, build, typeScript: 'PASS; typecheck.log', lint, publicSmokeTests: { passed: smoke.status === 'PASS' ? 3 : 0, total: 3 },
  finalIntegrityChecks: checks, approvalRevoked: true, registryEmpty: Object.keys(JSON.parse(fs.readFileSync('scripts/product-candidate-approvals.json'))).length === 0,
  candidateDeniedAfterRevocation: true, strictModeStillDeniesUnacceptedProductChanges: true,
  manualApprovalsThisStage: 1, additionalManualApprovals: 0,
  reusedEvidence: ['Approved visual acceptance 1B–1D and 1C.2', 'Unchanged scope/accounting integration review in 1E.1', 'Earlier live RPC limitations remain; no live DB test implied'],
  git: { branch: execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim(), head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), status: execFileSync('git', ['status', '--short'], { encoding: 'utf8' }) },
  results,
}
fs.writeFileSync(directory + '/summary.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ status, regression: report.regression, allPreparedLeafCommands: report.allPreparedLeafCommands, failures, approvalRevoked: true, registryEmpty: report.registryEmpty }))
