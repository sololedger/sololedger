import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
const bundle = await build({ stdin: { contents: "export * from './src/lib/purchaseBookingAttempt'", resolveDir: process.cwd() }, bundle: true, write: false, platform: 'node', format: 'esm' })
const lib = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const owner = '00000000-0153-4000-8000-000000000001', other = '00000000-0153-4000-8000-000000000002'
const key = '00000000-0153-4000-8000-000000000003', tx = '00000000-0153-4000-8000-000000000004'
const checks = []
function storage() {
  const map = new Map()
  return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) }
}
function locks() {
  const held = new Set()
  return { request: async (name, _options, callback) => {
    if (held.has(name)) return callback(null)
    held.add(name)
    try { return await callback({ name }) } finally { held.delete(name) }
  } }
}
const payload = kind => kind === 'foreign'
  ? { date: '2026-12-22', description: 'Syntetiskt utlandsköp', idempotency_key: key, treatment_code: 'EU_SERVICE_REVERSE_CHARGE', taxable_base: 100, business_facts: { supplierCountry: 'IE' }, file_url: owner + '/synthetic.pdf' }
  : { date: '2026-12-22', description: 'Syntetiskt inventarieköp', idempotency_key: key, supplier_country: 'SE', booking_contract_version: 'kan62-rule-contract-v1', gross_amount: 125, expected_prior_asset_ids: [] }
const receipt = kind => ({ success: true, transaction_id: tx, ver_nr: 42, idempotent_replay: false,
  ...(kind === 'foreign' ? { vat_audit_snapshot_id: key } : { asset_id: key, decision_type: 'immediate_expense_small_value', reclassification_amount: 0 }) })
for (const kind of ['foreign', 'asset']) {
  for (const failure of ['set', 'read-back', 'unavailable-read']) {
    const saved = storage(); let writes = 0
    if (failure === 'set') saved.setItem = () => { throw Error('QuotaExceededError') }
    if (failure === 'read-back') saved.setItem = (key, value) => saved.map.set(key, value + 'broken')
    if (failure === 'unavailable-read') saved.getItem = () => { throw Error('SecurityError') }
    await assert.rejects(lib.runPurchaseBookingAttempt({ owner, kind, recover: false, storage: saved, sessionStorage: storage(), locks: locks(), assertOwner() {},
      create: async () => lib.makePurchaseBookingAttempt(owner, kind, payload(kind)), submit: async () => { writes++; return receipt(kind) }, onSaved() {}, onDispatch() {} }))
    assert.equal(writes, 0)
    checks.push(kind + ':storage-' + failure + ':no-dispatch')
  }
  const saved = storage(), session = storage(), lockManager = locks()
  let writes = 0, journalWrites = 0, creates = 0
  let registered
  const original = payload(kind)
  const options = { owner, kind, recover: false, storage: saved, sessionStorage: session, locks: lockManager, assertOwner() {},
    create: async () => { creates++; return lib.makePurchaseBookingAttempt(owner, kind, original) },
    submit: async attempt => {
      writes++
      assert.deepEqual(attempt.payload, payload(kind))
      if (!registered) { journalWrites++; registered = receipt(kind); throw Error('Response lost after synthetic commit') }
      return { ...registered, idempotent_replay: true }
    }, onSaved() {}, onDispatch() {} }
  await assert.rejects(lib.runPurchaseBookingAttempt(options), /Återuppta samma sparade försök/)
  const frozen = JSON.stringify(lib.readPurchaseBookingAttempt(saved, owner))
  original.description = 'Ändrade formuläruppgifter'
  await assert.rejects(lib.runPurchaseBookingAttempt(options), /Återuppta samma sparade/)
  assert.equal(creates, 1); assert.equal(writes, 1)
  assert.equal(JSON.stringify(lib.readPurchaseBookingAttempt(saved, owner)), frozen)
  assert.equal(lib.readPurchaseBookingAttempt(saved, other), null)
  const result = await lib.runPurchaseBookingAttempt({ ...options, recover: true })
  assert.equal(result.receipt.verNr, 42); assert.equal(result.receipt.idempotentReplay, true)
  assert.equal(journalWrites, 1); assert.equal(writes, 2); assert.equal(creates, 1)
  assert.equal(lib.readPurchaseBookingAttempt(saved, owner), null)
  checks.push(kind + ':lost-response/immutable/exact-retry/receipt')

  for (const response of [null, { success: false, confirmed_rejection: true }, { ...receipt(kind), ver_nr: '42' }, { ...receipt(kind), idempotent_replay: 'true' }]) {
    const local = storage()
    await assert.rejects(lib.runPurchaseBookingAttempt({ ...options, storage: local,
      create: async () => lib.makePurchaseBookingAttempt(owner, kind, payload(kind)), submit: async () => response }))
    assert(lib.readPurchaseBookingAttempt(local, owner))
  }
  checks.push(kind + ':malformed-or-rejected-response-retains-attempt')
  const local = storage(); let removeFails = true
  local.removeItem = key => { if (removeFails) throw Error('blocked'); local.map.delete(key) }
  let r = await lib.runPurchaseBookingAttempt({ ...options, storage: local,
    create: async () => lib.makePurchaseBookingAttempt(owner, kind, payload(kind)), submit: async () => receipt(kind) })
  assert(r.cleanupError); assert(lib.readPurchaseBookingAttempt(local, owner))
  removeFails = false
  r = await lib.runPurchaseBookingAttempt({ ...options, storage: local, recover: true, submit: async () => ({ ...receipt(kind), idempotent_replay: true }) })
  assert(!r.cleanupError); assert.equal(lib.readPurchaseBookingAttempt(local, owner), null)
  checks.push(kind + ':confirmed-receipt/local-cleanup-failure/replay')
}
{
  const saved = storage(), sessions = storage(), manager = locks(); let release, calls = 0, creates = 0
  const wait = new Promise(resolve => { release = resolve })
  const options = { owner, kind: 'foreign', recover: false, storage: saved, sessionStorage: sessions, locks: manager, assertOwner() {},
    create: async () => { creates++; return lib.makePurchaseBookingAttempt(owner, 'foreign', payload('foreign')) },
    submit: async () => { calls++; await wait; return receipt('foreign') }, onSaved() {}, onDispatch() {} }
  const first = lib.runPurchaseBookingAttempt(options)
  for (let i = 0; i < 10 && calls === 0; i++) await Promise.resolve()
  await assert.rejects(lib.runPurchaseBookingAttempt(options), /annan flik/)
  await assert.rejects(lib.runPurchaseBookingAttempt({ ...options, kind: 'asset' }), /annan flik/)
  assert.equal(calls, 1); assert.equal(creates, 1)
  release(); await first
  checks.push('real-overlap:shared-foreign/asset-lock')
}
{
  const saved = storage(), sessions = storage(); let currentOwner = owner, writes = 0
  const options = { owner, kind: 'asset', recover: false, storage: saved, sessionStorage: sessions, locks: locks(),
    assertOwner() { if (currentOwner !== owner) throw Error('Owner changed') },
    create: async () => { currentOwner = other; return lib.makePurchaseBookingAttempt(owner, 'asset', payload('asset')) },
    submit: async () => { writes++; return receipt('asset') }, onSaved() {}, onDispatch() {} }
  await assert.rejects(lib.runPurchaseBookingAttempt(options), /Owner changed/)
  assert.equal(writes, 0); assert.equal(lib.readPurchaseBookingAttempt(saved, owner), null)
  saved.setItem(lib.purchaseStorageKey(other), JSON.stringify(lib.makePurchaseBookingAttempt(owner, 'asset', payload('asset'))))
  assert.throws(() => lib.readPurchaseBookingAttempt(saved, other))
  checks.push('owner-change-before-save/foreign-marker-denied')
}
{
  const saved = storage(), sessions = storage()
  sessions.setItem('sololedger.vatV2RuntimeBooking.idempotency.v1', '{"description":"must not display"}')
  assert.throws(() => lib.assertNoLegacyPurchase(saved, sessions), /äldre köpförsök/)
  assert(sessions.getItem('sololedger.vatV2RuntimeBooking.idempotency.v1'))
  assert.throws(() => lib.assertNoLegacyPurchase(saved, storage()), /äldre köpförsök/)
  assert(![...saved.map.values()].join('').includes('must not display'))
  checks.push('legacy-ownerless-marker:preserved/non-identifying/durable-barrier')
}
const dir = 'coverage/kan153-3D/domain-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
await writeFile(dir + '/result.json', JSON.stringify({ checks, count: checks.length, syntheticOnly: true }, null, 2))
console.log(`PASS ${checks.length} durable purchase groups; ${dir}`)
