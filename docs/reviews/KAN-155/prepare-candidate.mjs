// Preparation only. Never creates approvals, activates candidates or updates pins.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { loadIntegrityContext, verifyProductIntegrity, verifyCandidateIntegrity, productionRevision } from '../../../scripts/check-kan124-product-integrity.mjs'

const dir = 'docs/reviews/KAN-155', manifestPath = dir + '/candidate-manifest.json'
const indexPath = 'scripts/kan155-candidate-context.json'
const baseRevision = '0889e82f54b1b40eba50aa50941a51e909cbe31b'
const changed = ['src/app/globals.css', 'src/components/Layout.tsx']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = p => JSON.parse(fs.readFileSync(p, 'utf8'))
const git = (...args) => execFileSync('git', args, { windowsHide: true, maxBuffer: 80e6 })
const sorted = set => [...set].sort()
const write = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
const mode = process.argv[2]
assert(['--prepare', '--verify'].includes(mode))
assert.equal(fs.realpathSync('.').toLowerCase(), 'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(git('branch', '--show-current').toString().trim(), 'codex/KAN-155-cursors-more-menu')
assert.equal(git('cat-file', '-t', baseRevision).toString().trim(), 'commit')
git('merge-base', '--is-ancestor', baseRevision, 'HEAD')
assert.deepEqual(json('scripts/product-candidate-approvals.json'), {})
const tests = json('coverage/kan155/result.json')
assert.equal(tests.status, 'PASS')
assert.deepEqual(tests.checks.map(r => r.width), [1440, 1024, 390, 320])
const c = loadIntegrityContext()
assert.equal(c.baselineFiles.size, 448)
assert.deepEqual(sorted(c.currentFiles), sorted(c.baselineFiles.keys()))
for (const p of sorted(c.currentFiles)) {
  const actual = c.readWorkingFile(p), baseline = c.baselineFiles.get(p)
  if (changed.includes(p)) {
    assert.equal(sha(git('show', baseRevision + ':' + p)), sha(baseline), 'Base/reference mismatch: ' + p)
    assert.notEqual(sha(actual), sha(baseline))
  } else {
    assert(actual.equals(baseline) || (!baseline.includes(13) && actual.equals(Buffer.from(baseline.toString().replaceAll('\n', '\r\n')))), 'Unlisted protected change: ' + p)
  }
}
const preserved = json('coverage/kan155/preserved-untracked.json')
assert.equal(preserved.length, 252)
for (const old of preserved) {
  const now = fs.statSync(old.path)
  assert.equal(now.size, old.size, 'Old untracked material changed: ' + old.path)
  assert.equal(now.mtimeMs, old.mtimeMs, 'Old untracked material changed: ' + old.path)
}
function metadata(p) {
  assert(!p.split('/').some(s => s.startsWith('.env') || /^(?:\.auth|\.temp|cli-home)$|pgpass|credential/i.test(s)), 'Secret-bearing path excluded')
  const bytes = c.readSupportFile(p), text = bytes.toString('utf8')
  return { path: p, sha256: sha(bytes), bytes: bytes.length, lineEndings: { crlf: (text.match(/\r\n/g) ?? []).length, lf: (text.match(/(?<!\r)\n/g) ?? []).length, loneCr: (text.match(/\r(?!\n)/g) ?? []).length } }
}
const boundReviews = [
  'AGENTS.md', 'PROJECT_STATE.md', 'docs/PRODUCT-INTEGRITY.md',
  dir + '/README.md', dir + '/prepare-candidate.mjs',
  'coverage/kan155/result.json', 'coverage/kan155/bindings.json',
  'coverage/kan155/static-checks.json',
  'coverage/kan155/click-inventory.json', 'coverage/kan155/preserved-untracked.json',
  'coverage/kan155/menu-detail.png', 'coverage/kan155/menu-320.png',
]
const index = {
  issue: 'KAN-155', purpose: 'Local presentation candidate; prepared only; no approval or activation',
  baseRevision, integrityRevision: productionRevision,
  product: sorted(c.currentFiles).map(metadata),
  support: sorted(c.supportPaths).filter(p => p !== indexPath).map(metadata),
  reviewAndEvidence: boundReviews.map(metadata),
}
if (mode === '--prepare') {
  write(indexPath, index)
  const fresh = loadIntegrityContext()
  write(manifestPath, {
    version: 2, issue: 'KAN-155', baseRevision, integrityRevision: productionRevision,
    files: changed.map(path => ({ operation: 'modify', path, beforeSha256: sha(c.baselineFiles.get(path)), afterSha256: sha(c.readWorkingFile(path)) })),
    supportFiles: sorted(fresh.supportPaths).map(path => ({ path, sha256: sha(fresh.readSupportFile(path)) })),
  })
}
assert.deepEqual(json(indexPath), index, 'Bound review/evidence bytes changed')
const fresh = loadIntegrityContext(), bytes = fs.readFileSync(manifestPath), manifest = JSON.parse(bytes)
assert.deepEqual(manifest, {
  version: 2, issue: 'KAN-155', baseRevision, integrityRevision: productionRevision,
  files: changed.map(path => ({ operation: 'modify', path, beforeSha256: sha(c.baselineFiles.get(path)), afterSha256: sha(c.readWorkingFile(path)) })),
  supportFiles: sorted(fresh.supportPaths).map(path => ({ path, sha256: sha(fresh.readSupportFile(path)) })),
})
assert.throws(() => verifyProductIntegrity(fresh), /Protected product file changed/)
assert.throws(() => verifyCandidateIntegrity(fresh, bytes), /Candidate has no project-owner approval/)
const report = { status: 'PASS_PREPARATION_ONLY', manifestSha256: sha(bytes), version: 2, changedFiles: changed, protectedFiles: c.currentFiles.size, supportFiles: manifest.supportFiles.length, preservedUntrackedFiles: preserved.length, registry: 'EMPTY', strictGate: 'DENIED_EXPECTED_PRODUCT_CHANGES', candidateGate: 'DENIED_NO_PROJECT_OWNER_APPROVAL', approved: false, activated: false }
if (mode === '--prepare') write(dir + '/preparation.json', report)
else assert.deepEqual(json(dir + '/preparation.json'), report)
console.log(JSON.stringify(report, null, 2))
