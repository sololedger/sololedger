import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { transform } from 'esbuild'
const code = await transform(await readFile('src/lib/economicAction.ts', 'utf8'), { loader: 'ts', format: 'esm' })
const { createEconomicAction, economicActionMessages } = await import('data:text/javascript;base64,' + Buffer.from(code.code).toString('base64'))
const checks = []
for (const [name, wording] of Object.entries(economicActionMessages)) {
  const action = createEconomicAction(() => {})
  action.begin(wording)
  assert.equal(action.current.kind, 'pending')
  assert.match(action.current.message, /Vänta tills/)
  action.sent(); action.fail()
  assert.equal(action.current.kind, 'unknown')
  assert.match(action.current.message, /^Vi kunde inte bekräfta om /)
  assert.match(action.current.message, /Kontrollera/)
  assert.notEqual(action.current.message, wording.rejected)
  action.end(); action.begin(wording); action.sent(); action.fail(true)
  assert.equal(action.current.kind, 'rejected')
  assert(!action.current.message.includes('kunde inte bekräfta'))
  action.end(); action.begin(wording); action.sent()
  action.confirm(wording.done + ' VER-42.')
  await action.refresh(async () => { throw Error('Synthetic read failure') })
  assert.equal(action.current.kind, 'refresh_failed')
  assert(action.current.message.startsWith(wording.done))
  assert.match(action.current.message, /VER-42/)
  assert.match(action.current.message, /Ladda om uppgifterna/)
  assert.match(action.current.message, /inte .* igen/)
  checks.push(name + ':pending/unknown/rejected/confirmed-receipt/read-failure')
}
assert.match(economicActionMessages.booking.unknown, /Återuppta samma sparade försök/)
for (const name of ['supplierBook', 'supplierPay', 'supplierUndoPayment', 'supplierCancelDebt']) {
  assert.match(economicActionMessages[name].unknown, /Återuppta samma sparade försök/)
}
assert.match(economicActionMessages.sieImport.unknown, /importhistoriken/)
assert.match(economicActionMessages.invoicePayment.unknown, /fakturan och dina transaktioner/)
assert.match(economicActionMessages.assetRetire.done, /Bokföringen är oförändrad/)
assert.match(economicActionMessages.vatDeclare.done, /Ingen deklaration har skickats från SoloLedger/)
const dir = 'coverage/kan153-3B1/wording-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
await writeFile(dir + '/result.json', JSON.stringify({ checks, count: checks.length, syntheticOnly: true }, null, 2))
console.log(`PASS ${checks.length} action-specific wording groups; ${dir}`)
