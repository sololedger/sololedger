import assert from 'node:assert/strict'
import ts from 'typescript'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
const before = 'coverage/kan153-3D/before-2026-12-22T19-12-56.828Z/src/lib/accountingService.ts'
const current = 'src/lib/accountingService.ts'
const printer = ts.createPrinter()
function parse(file, text) {
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const functions = new Map()
  function visit(n) { if (ts.isFunctionDeclaration(n)) functions.set(n.name?.text, n); ts.forEachChild(n, visit) }
  visit(tree)
  return { tree, functions, print: node => printer.printNode(ts.EmitHint.Unspecified, node, tree) }
}
const old = parse(before, await readFile(before, 'utf8')), now = parse(current, await readFile(current, 'utf8'))
let oldAssetPayload
function findPayload(n) {
  if (ts.isCallExpression(n) && n.arguments[0]?.getText(old.tree) === "'book_fixed_asset_acquisition_atomic'") {
    oldAssetPayload = n.arguments[1].properties.find(p => p.name?.getText(old.tree) === 'p_payload').initializer
  }
  ts.forEachChild(n, findPayload)
}
findPayload(old.functions.get('bookFixedAssetAcquisition'))
const assetReturn = now.functions.get('buildFixedAssetAcquisitionPayload').body.statements.find(ts.isReturnStatement).expression
assert.equal(now.print(assetReturn), old.print(oldAssetPayload), 'exact asset request expression preserved')
const statements = old.functions.get('bookVatV2EuServiceReverseChargeTransaction').body.statements
const start = statements.findIndex(n => n.getText(old.tree).startsWith('const journalPlanResult'))
const end = statements.findIndex(n => n.getText(old.tree).startsWith('const payload ='))
const payload = statements[end].declarationList.declarations[0].initializer
const expected = statements.slice(start, end).map(old.print).concat('return ' + old.print(payload) + ';').join('\n')
const actual = now.functions.get('buildForeignPurchasePayload').body.statements.map(now.print).join('\n')
assert.equal(actual, expected, 'VAT journal/audit validation and request expression preserved')
const dir = 'coverage/kan153-3D/payload-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
await writeFile(dir + '/result.json', JSON.stringify({ before, current, assetPayloadUnchanged: true, foreignValidationAndPayloadUnchanged: true }, null, 2))
console.log(`PASS unchanged asset payload and foreign journal/audit validation/payload; ${dir}`)
