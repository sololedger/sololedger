import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allowsRequest, residualQuery } from './kan137-staging-session.mjs'
import { backend, createCleanup, matchDeletionPreview, ownedTables, parseRunConfig, staging,
  syntheticEmail, verifyBrowserBackend, verifyDeployment, verifyIdentity, verifySnapshot } from './kan137-staging-safety.mjs'

const fake = {
  supabaseRef: staging.ref,
  run: 'kan137-20000101-000000000001',
  deployment: 'dpl_Fixture0001',
  revision: 'a'.repeat(40),
  adminId: '00000000-0000-4000-8000-000000000001',
  accountAId: '00000000-0000-4000-8000-000000000002',
  accountBId: '00000000-0000-4000-8000-000000000003',
}
const config = parseRunConfig(fake)
const app = 'https://sololedger-fixture-sololedger1.vercel.app'
const metadata = {
  id: fake.deployment, projectId: staging.project, readyState: 'READY',
  oidcTokenClaims: { environment: 'preview' }, gitSource: { ref: 'staging', sha: fake.revision },
  url: new URL(app).hostname,
}
const keys = [...ownedTables, 'profiles', 'attachments']

function snapshot(role, removed = false) {
  return {
    id: config.ids[role], role: removed ? null : 'user', email: removed ? null : syntheticEmail(config, role), hasStripe: false,
    files: [], counts: { ...Object.fromEntries(keys.map(key => [key, 0])), profiles: Number(!removed),
      auth_users: Number(!removed), auth_identities: Number(!removed), auth_sessions: Number(!removed) },
  }
}
function dryRun(role, counts) {
  return { success: true, userId: config.ids[role], email: syntheticEmail(config, role), hasStripeSubscription: false,
    counts: Object.fromEntries(keys.map(key => [key, counts[key]])) }
}
function cleanupFixture() {
  const state = { A: snapshot('A'), B: snapshot('B') }
  const events = []
  const calls = []
  const overrides = {}
  const cleanup = createCleanup(config, {
    inspect: async role => structuredClone(state[role]),
    preview: async role => dryRun(role, overrides[role] ?? state[role].counts),
    remove: async role => {
      calls.push(role)
      if (overrides.remove) return overrides.remove(role)
      state[role] = snapshot(role, true)
    },
    verifyTarget: async () => { if (overrides.target) throw new Error('Target mismatch') },
    verifyEvidence: async () => { if (overrides.evidence) throw new Error('Evidence missing') },
    save: async event => { if (overrides.save) throw new Error('Disk failure'); events.push(event) },
  })
  return { state, events, calls, overrides, cleanup }
}

test('run identity rejects alternate projects, duplicate accounts and unsafe input', () => {
  for (const invalid of [{ supabaseRef: 'foreign' }, { accountBId: fake.adminId }, { accountAId: fake.accountBId },
    { run: '../escape' }, { revision: 'abc' }, { deployment: 'other' }, { password: 'fixture' }]) {
    assert.throws(() => parseRunConfig({ ...fake, ...invalid }))
  }
  assert.equal(verifyIdentity(config, 'admin', { id: fake.adminId }, { id: fake.adminId, role: 'admin' }), fake.adminId)
  const user = { id: fake.accountAId, email: syntheticEmail(config, 'A') }
  assert.equal(verifyIdentity(config, 'A', user, { id: user.id, role: 'user' }), user.id)
  assert.throws(() => verifyIdentity(config, 'B', user, { id: user.id, role: 'user' }))
  assert.throws(() => verifyIdentity(config, 'A', user, { id: user.id, role: 'admin' }))
  assert.throws(() => verifyIdentity(config, 'A', { ...user, email: 'unapproved@example.invalid' }, { id: user.id, role: 'user' }))
})

test('deployment and delivered browser assets both have to match the approved Staging target', () => {
  assert.equal(verifyDeployment(config, metadata), app)
  for (const invalid of [{ id: 'dpl_other' }, { projectId: 'prj_other' }, { readyState: 'BUILDING' },
    { oidcTokenClaims: { environment: 'production' } }, { gitSource: { ref: 'main', sha: fake.revision } },
    { gitSource: { ref: 'staging', sha: 'b'.repeat(40) } }, { url: 'sololedger.vercel.app' }]) {
    assert.throws(() => verifyDeployment(config, { ...metadata, ...invalid }))
  }
  verifyBrowserBackend([backend, 'without embedded endpoint'])
  assert.throws(() => verifyBrowserBackend(['no endpoint']))
  assert.throws(() => verifyBrowserBackend([backend, 'https://' + 'z'.repeat(20) + '.supabase.co']))
})

test('request guard denies unauthorised origins, identities, commands and account targets', () => {
  const basic = { config, app, phase: 'test', role: 'A', subject: fake.accountAId,
    url: backend + '/rest/v1/rpc/book_transaction_atomic', method: 'POST' }
  assert.ok(allowsRequest(basic))
  for (const invalid of [{ phase: 'login' }, { phase: 'verified' }, { phase: 'evidence' }, { phase: 'stopped' },
    { subject: fake.adminId }, { subject: fake.accountBId }, { subject: null }, { role: 'random' },
    { url: 'https://sololedger.vercel.app/rest/v1/rpc/book_transaction_atomic' },
    { url: backend + '/rest/v1/rpc/unapproved' }, { url: backend + '/auth/v1/signup' }]) {
    assert.equal(Boolean(allowsRequest({ ...basic, ...invalid })), false)
  }
  const profile = { ...basic, method: 'PATCH', url: backend + '/rest/v1/profiles?id=eq.' + fake.accountAId }
  assert.ok(allowsRequest({ ...profile, body: { company_name: 'Fixture' } }))
  assert.ok(!allowsRequest({ ...profile, body: { role: 'admin' } }))
  assert.ok(!allowsRequest({ ...profile, url: profile.url + '&id=eq.' + fake.accountBId, body: { company_name: 'Fixture' } }))
  const attach = { ...basic, url: backend + '/storage/v1/object/attachments/' + fake.accountAId + '/' + fake.run + '-customer.pdf' }
  assert.ok(allowsRequest(attach))
  assert.ok(!allowsRequest({ ...attach, url: attach.url.replace(fake.accountAId, fake.accountBId) }))
  const deletion = { ...basic, role: 'admin', phase: 'evidence', subject: fake.adminId, url: backend + '/functions/v1/delete-user' }
  const armed = { action: 'delete', id: fake.accountAId }
  const body = { action: 'delete', userId: fake.accountAId }
  assert.ok(allowsRequest({ ...deletion, edgePermit: armed, body }))
  assert.ok(!allowsRequest({ ...deletion, body }))
  assert.ok(!allowsRequest({ ...deletion, phase: 'test', edgePermit: armed, body }))
  assert.ok(!allowsRequest({ ...deletion, edgePermit: armed, body: { ...body, userId: fake.accountBId } }))
  assert.ok(!allowsRequest({ ...deletion, edgePermit: { action: 'delete', id: fake.adminId }, body: { ...body, userId: fake.adminId } }))
  assert.ok(!allowsRequest({ ...deletion, edgePermit: armed, method: 'GET', body }))
})

test('read-only residual check is scoped by a strict UUID and covers Auth and Storage', () => {
  const query = residualQuery(fake.accountAId)
  assert.ok(query.startsWith('BEGIN READ ONLY;'))
  for (const item of ['auth.users', 'auth.identities', 'auth.sessions', 'storage.objects', 'public.journal_entries', 'public.declaration_revisions', fake.accountAId]) assert.ok(query.includes(item))
  assert.ok(!query.includes(fake.accountBId))
  assert.throws(() => residualQuery(fake.accountAId + "'; DELETE"))
})

test('fresh account, independent counts and exact Edge response are required', () => {
  const a = snapshot('A')
  verifySnapshot(config, 'A', a, { fresh: true })
  const edge = dryRun('A', a.counts)
  matchDeletionPreview(config, 'A', edge, a)
  const wrong = { ...a, counts: { ...a.counts, transactions: 1 } }
  assert.throws(() => verifySnapshot(config, 'A', wrong, { fresh: true }))
  assert.throws(() => matchDeletionPreview(config, 'A', edge, wrong))
  assert.throws(() => matchDeletionPreview(config, 'A', { ...edge, userId: fake.adminId }, a))
  assert.throws(() => matchDeletionPreview(config, 'A', { ...edge, hasStripeSubscription: true }, a))
  assert.throws(() => matchDeletionPreview(config, 'A', { ...edge, counts: { profiles: 1 } }, a))
  assert.throws(() => verifySnapshot(config, 'A', { ...a, files: ['unexpected.pdf'] }))
})

test('previews and independently checked zero residuals enforce A before B', async () => {
  const { cleanup, calls, events } = cleanupFixture()
  await assert.rejects(cleanup.prepare('admin'))
  await assert.rejects(cleanup.prepare('B'))
  await assert.rejects(cleanup.delete('A'))
  await cleanup.prepare('A')
  await cleanup.delete('A')
  await cleanup.prepare('B')
  await cleanup.delete('B')
  await assert.rejects(cleanup.delete('B'))
  assert.deepEqual(calls, ['A', 'B'])
  assert.deepEqual(events.map(event => event.phase), ['preview', 'deletion-attempt', 'verified-zero', 'preview', 'deletion-attempt', 'verified-zero'])
})

test('changed counts or missing evidence prevent removal before any Edge mutation', async () => {
  const { cleanup, calls, state, overrides } = cleanupFixture()
  overrides.evidence = true
  await assert.rejects(cleanup.prepare('A'), /Evidence missing/)
  delete overrides.evidence
  await cleanup.prepare('A')
  state.A.counts.transactions++
  await assert.rejects(cleanup.delete('A'), /ändrades/)
  await assert.rejects(cleanup.prepare('B'))
  assert.deepEqual(calls, [])
  const disk = cleanupFixture()
  await disk.cleanup.prepare('A')
  disk.overrides.save = true
  await assert.rejects(disk.cleanup.delete('A'), /Disk failure/)
  await assert.rejects(disk.cleanup.prepare('B'))
  assert.deepEqual(disk.calls, [])
})

test('nonzero residual, ambiguous result or reappearing A blocks B', async () => {
  for (const remove of [() => {}, () => { throw new Error('uncertain Edge result') }]) {
    const { cleanup, calls, overrides } = cleanupFixture()
    overrides.remove = remove
    await cleanup.prepare('A')
    await assert.rejects(cleanup.delete('A'))
    await assert.rejects(cleanup.prepare('B'))
    await assert.rejects(cleanup.prepare('A'))
    assert.deepEqual(calls, ['A'])
  }
  const { cleanup, calls, state } = cleanupFixture()
  await cleanup.prepare('A')
  await cleanup.delete('A')
  await cleanup.prepare('B')
  state.A.counts.attachments = 1
  await assert.rejects(cleanup.delete('B'), /rester kvar/)
  assert.deepEqual(calls, ['A'])
})
