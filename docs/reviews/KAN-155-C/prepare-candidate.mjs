// Read-only validation or one-time preparation. Never approves, activates or
// changes integrity pins. Original A/B inputs remain unchanged and verifiable.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { loadIntegrityContext, verifyProductIntegrity, verifyCandidateIntegrity, productionRevision } from '../../../scripts/check-kan124-product-integrity.mjs'

const dir = 'docs/reviews/KAN-155-C', previousDir = 'docs/reviews/KAN-155'
const indexPath = 'scripts/kan155-step-c-context.json'
const manifestPath = dir + '/candidate-manifest.json'
const implementation = '2ef5b15bc9aeb0915a23eae248c1f89d73dc72ef'
const implementationTree = 'fda59ad500f1bd76a88e95577e13c37ec2303a25'
const previousDigest = '00c39042c9296e2d9f4f328ed76456f4388b5c341e4a556a0bd809bdb5755557'
const baseRevision = '0889e82f54b1b40eba50aa50941a51e909cbe31b'
const integrityRevision = '53e2f9afddc348dc1ea12208f42d40629529e17c'
const integrityTree = 'a4db5c7767a40e423eed6f192357953a09d0ef80'
const integrityManifestSha256 = '67b63d697c4e3ecb434d81918e3abe02a904e1f1b86c6fbfcadb17e7fe04014d'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = p => JSON.parse(fs.readFileSync(p, 'utf8'))
const git = (...args) => execFileSync('git', args, { windowsHide: true, maxBuffer: 80e6 })
const sorted = set => [...set].sort()
const writeOnce = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
const mode = process.argv[2]
assert.equal(process.argv.length, 3)
assert(['--prepare', '--verify'].includes(mode))
assert.equal(fs.realpathSync('.').toLowerCase(), 'c:\\users\\familjedator\\desktop\\sololedger-ny')
assert.equal(git('branch', '--show-current').toString().trim(), 'codex/KAN-155-cursors-more-menu')
git('merge-base', '--is-ancestor', implementation, 'HEAD')
assert.equal(git('rev-parse', implementation + '^{tree}').toString().trim(), implementationTree)
assert.equal(git('cat-file', '-t', baseRevision).toString().trim(), 'commit')
assert.equal(productionRevision, integrityRevision)
assert.equal(git('rev-parse', integrityRevision + '^{tree}').toString().trim(), integrityTree)
assert.deepEqual(json('scripts/product-candidate-approvals.json'), {})

const previousBytes = fs.readFileSync(previousDir + '/candidate-manifest.json')
assert.equal(sha(previousBytes), previousDigest)
const previous = JSON.parse(previousBytes)
const oldIndexPath = 'scripts/kan155-candidate-context.json'
const oldIndexBytes = fs.readFileSync(oldIndexPath), oldIndex = JSON.parse(oldIndexBytes)
assert.deepEqual(oldIndexBytes, git('show', implementation + ':' + oldIndexPath))
assert.equal(previous.baseRevision, baseRevision)
assert.equal(previous.integrityRevision, integrityRevision)
assert.equal(previous.version, 2)
assert.deepEqual(previous.files.map(f => f.path), ['src/app/globals.css', 'src/components/Layout.tsx'])
const c = loadIntegrityContext()
assert.equal(c.baselineFiles.size, 448)
assert.deepEqual(sorted(c.currentFiles), oldIndex.product.map(f => f.path).sort())
const baselineManifest = [...c.baselineFiles].sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b))).map(([p, b]) => p + '\0' + sha(b) + '\n').join('')
assert.equal(sha(Buffer.from(baselineManifest)), integrityManifestSha256)
const changed = new Map(previous.files.map(f => [f.path, f]))
for (const pin of oldIndex.product) {
  const actual = c.readWorkingFile(pin.path), baseline = c.baselineFiles.get(pin.path)
  assert.equal(sha(actual), pin.sha256, 'Product/config bytes changed since accepted A/B: ' + pin.path)
  assert.equal(actual.length, pin.bytes)
  const change = changed.get(pin.path)
  if (change) {
    assert.equal(change.operation, 'modify')
    assert.equal(change.beforeSha256, sha(baseline))
    assert.equal(change.beforeSha256, sha(git('show', baseRevision + ':' + pin.path)))
    assert.equal(change.afterSha256, sha(actual))
    assert.notEqual(change.beforeSha256, change.afterSha256)
  } else {
    assert(actual.equals(baseline) || (!baseline.includes(13) && actual.equals(Buffer.from(baseline.toString().replaceAll('\n', '\r\n')))), 'Unlisted protected change: ' + pin.path)
  }
}
const migrations = sorted(c.currentFiles).filter(p => p.startsWith('supabase/migrations/'))
assert.equal(migrations.length, 99)
assert.equal(new Set(migrations.map(p => p.slice(20, 34))).size, 99)
assert.equal(previous.supportFiles.length, 521)
for (const pin of previous.supportFiles) assert.equal(sha(c.readSupportFile(pin.path)), pin.sha256, 'Existing support/test changed: ' + pin.path)
const oldSupport = previous.supportFiles.map(f => f.path)
const anticipatedSupport = sorted(new Set([...c.supportPaths, indexPath]))
assert.deepEqual(anticipatedSupport, sorted([...oldSupport, indexPath]), 'Unknown/missing support file')

const changedDocs = new Set(['PROJECT_STATE.md', previousDir + '/README.md'])
for (const pin of oldIndex.reviewAndEvidence.filter(f => !changedDocs.has(f.path))) {
  const actual = c.readSupportFile(pin.path)
  assert.equal(sha(actual), pin.sha256, 'Original rules/evidence changed: ' + pin.path)
  assert.equal(actual.length, pin.bytes)
}
const bundlePins = json('coverage/kan155/bindings.json')
assert.equal(Object.keys(bundlePins).length, 15)
for (const [file, digest] of Object.entries(bundlePins)) {
  assert(/^(?:node_modules|src|tests\/fixtures|scripts)\//.test(file))
  assert.equal(sha(c.readSupportFile(file)), digest, 'Reused bundle/source dependency changed: ' + file)
}
assert.equal(json('coverage/kan155/result.json').status, 'PASS')
assert.deepEqual(json('coverage/kan155/result.json').checks.map(r => r.width), [1440, 1024, 390, 320])
assert(Object.values(json('coverage/kan155/static-checks.json')).filter(x => typeof x === 'object').every(x => x.status === 'PASS'))
const lint = json('coverage/kan155-c/lint.json')
assert.equal(lint.status, 'PASS')
assert.deepEqual(lint.messages, [])
const preserved = json('coverage/kan155/preserved-untracked.json')
assert.equal(preserved.length, 252)
for (const pin of preserved) {
  const now = fs.statSync(pin.path)
  assert.equal(now.size, pin.size, 'Old untracked material changed: ' + pin.path)
  assert.equal(now.mtimeMs, pin.mtimeMs, 'Old untracked material changed: ' + pin.path)
}
const acceptance = json(dir + '/acceptance.json')
assert.equal(acceptance.implementationRevision, implementation)
assert.equal(acceptance.productOwnerAcceptance.reportedResult, '6/6 PASS')
assert.equal(acceptance.productOwnerAcceptance.designApproved, true)
assert.equal(acceptance.candidateHashApprovalGranted, false)
assert.equal(acceptance.publicationApproved, false)
function metadata(p) {
  assert(!p.split('/').some(s => s.startsWith('.env') || /^(?:\.auth|\.temp|cli-home)$|pgpass|credential/i.test(s)), 'Secret-bearing path excluded')
  const bytes = c.readSupportFile(p), text = bytes.toString('utf8')
  const lineEndings = /\.png$/.test(p) ? null : { crlf: (text.match(/\r\n/g) ?? []).length, lf: (text.match(/(?<!\r)\n/g) ?? []).length, loneCr: (text.match(/\r(?!\n)/g) ?? []).length }
  return { path: p, sha256: sha(bytes), bytes: bytes.length, lineEndings }
}
const reviews = ['AGENTS.md', 'PROJECT_STATE.md', 'docs/PRODUCT-INTEGRITY.md', previousDir + '/README.md', dir + '/README.md', dir + '/acceptance.json', dir + '/prepare-candidate.mjs', previousDir + '/candidate-manifest.json', previousDir + '/preparation.json', 'coverage/kan155-c/lint.json', ...oldIndex.reviewAndEvidence.map(f => f.path)]
const index = {
  issue: 'KAN-155', purpose: 'Step C preparation only; final acceptance/docs bound; no approval/activation',
  baseRevision, implementationRevision: implementation, implementationTree,
  integrityRevision, integrityTree, integrityManifestSha256, previousManifestSha256: previousDigest,
  productFiles: previous.files,
  reuse: { originalContextSha256: sha(oldIndexBytes), protectedFilesUnchangedSinceAB: 448, oldSupportFilesUnchanged: 521, bundleAndSourcePinsUnchanged: 15, productTestsRerun: false, hostedParityClaimed: false },
  reviewAndEvidence: sorted(new Set(reviews)).map(metadata),
}
if (mode === '--prepare') {
  assert(!fs.existsSync(indexPath) && !fs.existsSync(manifestPath) && !fs.existsSync(dir + '/preparation.json'), 'Preparation must not overwrite an existing candidate')
  writeOnce(indexPath, index)
  const fresh = loadIntegrityContext()
  writeOnce(manifestPath, { version: 2, issue: 'KAN-155', baseRevision, integrityRevision, files: previous.files, supportFiles: sorted(fresh.supportPaths).map(path => ({ path, sha256: sha(fresh.readSupportFile(path)) })) })
}
assert.deepEqual(json(indexPath), index, 'Final documentation/evidence changed')
const fresh = loadIntegrityContext(), bytes = fs.readFileSync(manifestPath)
assert.deepEqual(JSON.parse(bytes), { version: 2, issue: 'KAN-155', baseRevision, integrityRevision, files: previous.files, supportFiles: sorted(fresh.supportPaths).map(path => ({ path, sha256: sha(fresh.readSupportFile(path)) })) })
assert.throws(() => verifyProductIntegrity(fresh), /Protected product file changed/)
assert.throws(() => verifyCandidateIntegrity(fresh, bytes), /Candidate has no project-owner approval/)
const report = { status: 'PASS_PREPARATION_ONLY', manifestSha256: sha(bytes), version: 2, implementationRevision: implementation, baseRevision, integrityRevision, protectedFiles: 448, productChanges: previous.files.length, unchangedMigrations: 99, supportFiles: fresh.supportPaths.size, reusedBundlePins: 15, preservedUntrackedFiles: 252, practicalAcceptance: '6/6 PASS reported by product owner', registry: 'EMPTY', strictGate: 'DENIED_EXPECTED_PRODUCT_CHANGES', candidateGate: 'DENIED_NO_PROJECT_OWNER_APPROVAL', approved: false, activated: false, productRegressionRerun: false, databaseConnections: 0 }
if (mode === '--prepare') writeOnce(dir + '/preparation.json', report)
else assert.deepEqual(json(dir + '/preparation.json'), report)
console.log(JSON.stringify(report, null, 2))
