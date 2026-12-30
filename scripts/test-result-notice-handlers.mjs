import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import ts from 'typescript'
import { transform } from 'esbuild'

const dir = 'coverage/kan153-7B/handlers-' + randomUUID()
await mkdir(dir, { recursive: true })
const checks = []
const compiled = await transform(await readFile('src/lib/economicAction.ts', 'utf8'), { loader: 'ts', format: 'esm' })
const { createEconomicAction, economicActionMessages } = await import('data:text/javascript;base64,' + Buffer.from(compiled.code).toString('base64'))
async function extract(file, name, scope) {
  const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let node
  function visit(n) { if (ts.isFunctionDeclaration(n) && n.name?.text === name) node = n; ts.forEachChild(n, visit) }
  visit(source); assert(node, name)
  const { code } = await transform(node.getText(source), { loader: 'ts', target: 'es2022' })
  return new Function(...Object.keys(scope), code + '\nreturn ' + name)(...Object.values(scope))
}
const noop = () => {}
for (const cleanupFails of [false, true]) for (const refreshFails of [false, true]) {
  const action = createEconomicAction(noop)
  action.begin(economicActionMessages.booking); action.sent()
  let clears = 0, reads = 0
  const finish = await extract('src/app/page.tsx', 'finishStandardBooking', {
    economicAction: action, window: { localStorage: {} },
    clearStandardBookingAttempt() { clears++; if (cleanupFails) throw Error('Synthetic local storage failure') },
    setPendingBooking: noop, setLastSubmitted: noop, setFormData: noop, setPeriodisera: noop, setRetainedBookingAttachment: noop,
    uploadedOrdinaryFile: { current: 'preserved' }, refreshDataWithStatus: async () => { reads++; return { ok: !refreshFails } }, refreshFreeUsageCount: async () => {},
  })
  await finish({ payload: { type: 'sample', amount: 125, vat_rate: 25 } }, { idempotent_replay: false, ver_nr: 42, reversal_ver_nr: 43 })
  action.end()
  assert.equal(action.current.kind, refreshFails ? 'refresh_failed' : 'succeeded')
  assert.match(action.current.message, /VER-42 och VER-43/)
  if (cleanupFails) assert.match(action.current.message, /sparade försöket kunde inte avslutas/)
  if (refreshFails) assert.match(action.current.message, /Sidan kunde inte uppdateras/)
  assert.equal(clears, 1); assert.equal(reads, 1)
  checks.push(`actual booking completion: cleanup=${cleanupFails}/refresh=${refreshFails}, full receipt and warning retained`)
}
for (const mode of ['session', 'server', 'network', 'duplicate']) {
  const pending = { current: false }, messages = []
  let authCalls = 0, writes = 0, release
  const gate = mode === 'duplicate' ? new Promise(resolve => { release = resolve }) : Promise.resolve()
  const subscribe = await extract('src/components/SubscribeButton.tsx', 'handleSubscribe', {
    pending, setLoading: noop, setError: value => { if (value) messages.push(value) }, console: { error: noop }, window: { location: {} },
    supabase: { auth: { getSession: async () => { authCalls++; await gate; return { data: { session: mode === 'session' ? null : { access_token: 'synthetic-only' } } } } } },
    fetch: async () => { writes++; if (mode === 'network') throw Error('synthetic transport'); return { json: async () => ({ error: 'Syntetiskt avvisad betalningsstart' }) } },
  })
  const first = subscribe()
  if (mode === 'duplicate') { await subscribe(); assert.equal(authCalls, 1); release() }
  await first
  assert.equal(pending.current, false); assert.equal(writes, mode === 'session' ? 0 : 1)
  assert.equal(messages.length, 1)
  checks.push('actual subscription: ' + mode + ', one durable error, existing auth/duplicate guard')
}
for (const mode of ['missing', 'throws', 'success']) {
  const errors = [], opened = []
  const open = await extract('src/components/TransactionTable.tsx', 'handleOpenAttachment', {
    setAttachmentError: v => { if (v) errors.push(v) }, window: { open: (...args) => opened.push(args) },
    supabase: { storage: { from: name => { assert.equal(name, 'attachments'); return { createSignedUrl: async (url, ttl) => { assert.equal(url, 'synthetic/attachment.pdf'); assert.equal(ttl, 60); if (mode === 'throws') throw Error('synthetic transport'); return { data: mode === 'success' ? { signedUrl: 'https://synthetic.invalid/attachment' } : null } } } } } },
  })
  await open('synthetic/attachment.pdf')
  assert.equal(errors.length, mode === 'success' ? 0 : 1); assert.equal(opened.length, mode === 'success' ? 1 : 0)
  checks.push('actual attachment result: ' + mode + ', signing contract and durable error')
}
await writeFile(dir + '/result.json', JSON.stringify({ checks, syntheticOnly: true, transport: 'in-memory functions only' }, null, 2))
console.log(`PASS ${checks.length} actual-handler groups; ${dir}`)
