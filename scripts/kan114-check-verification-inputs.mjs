// Supplemental read-only input check; this neither approves nor replaces KAN-124.
// Run the existing candidate guard first, then this check, before verification.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'

const inventory = JSON.parse(fs.readFileSync('scripts/kan114-verification-inputs.json', 'utf8'))
assert.equal(inventory.version, 1)
assert.equal(inventory.issue, 'KAN-114')
const seen = new Set()
for (const file of inventory.files) {
  assert(/^(?:scripts\/[A-Za-z0-9_-]+\.(?:mjs|ts|tsx)|tests\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:mjs|ts|tsx|json))$/.test(file.path))
  assert(!seen.has(file.path), 'Duplicate verification input')
  seen.add(file.path)
  const actual = createHash('sha256').update(fs.readFileSync(file.path)).digest('hex')
  assert.equal(actual, file.sha256, 'Verification input changed: ' + file.path)
}
assert(seen.has('scripts/kan114-check-verification-inputs.mjs'))
assert(seen.has('scripts/test-transaction-form-ui.ts'))
assert(seen.has('tests/fixtures/annualTaxHarness.tsx'))
console.log(`PASS ${seen.size} pinned verification inputs; no approval granted`)
