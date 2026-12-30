import ts from 'typescript'
import path from 'node:path'
import { readdir, mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const kinds = new Set(['alert', 'confirm', 'prompt'])
const isDom = symbol => symbol?.declarations?.some(d => /[\\/]lib\.dom\.d\.ts$/i.test(d.getSourceFile().fileName))
export async function inspectNativeDialogs() {
  const files = []
  async function visit(dir) { for (const e of await readdir(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) await visit(p); else if (/\.tsx?$/.test(e.name)) files.push(path.resolve(p)) } }
  await visit('src')
  const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile)
  if (config.error) throw Error('Cannot read TypeScript configuration')
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd()).options
  const probePath = path.resolve('coverage/kan153-7D/native-dialog-probe.ts')
  const probe = `export {};
window.alert('a'); window.confirm('b'); window.prompt('c');
alert('d'); confirm('e'); prompt('f');
const ask = window.confirm; ask('g');
const { alert: notify } = window; notify('h');
window['prompt']('i');
window.confirm.call(window, 'j');
const bound = window.alert.bind(window); bound('k');
const model = { confirm(){return true}, alert(){}, prompt(){} }; model.confirm(); model.alert(); model.prompt();
function local(){function confirm(){return true};confirm()};local();`
  const host = ts.createCompilerHost(options), original = host.getSourceFile.bind(host)
  host.getSourceFile = (name, language, onError, create) => path.resolve(name) === probePath ? ts.createSourceFile(name, probe, language, true) : original(name, language, onError, create)
  const program = ts.createProgram([...files, probePath], { ...options, noEmit: true, incremental: false, skipLibCheck: true }, host)
  const checker = program.getTypeChecker()
  function property(object, name) { const symbol = checker.getTypeAtLocation(object).getProperty(name); return kinds.has(name) && isDom(symbol) ? name : null }
  function nativeKind(expression, seen = new Set()) {
    if (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression) || ts.isNonNullExpression(expression)) return nativeKind(expression.expression, seen)
    if (ts.isPropertyAccessExpression(expression)) {
      if (['call', 'apply'].includes(expression.name.text)) return nativeKind(expression.expression, seen)
      return property(expression.expression, expression.name.text)
    }
    if (ts.isElementAccessExpression(expression) && expression.argumentExpression && ts.isStringLiteralLike(expression.argumentExpression)) return property(expression.expression, expression.argumentExpression.text)
    if (ts.isCallExpression(expression) && ts.isPropertyAccessExpression(expression.expression) && expression.expression.name.text === 'bind') return nativeKind(expression.expression.expression, seen)
    if (!ts.isIdentifier(expression)) return null
    let symbol = checker.getSymbolAtLocation(expression)
    if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
    if (!symbol || seen.has(symbol)) return null
    seen.add(symbol)
    if (kinds.has(symbol.name) && isDom(symbol)) return symbol.name
    for (const d of symbol.declarations ?? []) {
      if (ts.isVariableDeclaration(d) && d.initializer) { const found = nativeKind(d.initializer, seen); if (found) return found }
      if (ts.isBindingElement(d) && ts.isObjectBindingPattern(d.parent) && ts.isVariableDeclaration(d.parent.parent) && d.parent.parent.initializer) {
        const key = d.propertyName ?? d.name
        if (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) { const found = property(d.parent.parent.initializer, key.text); if (found) return found }
      }
    }
    return null
  }
  const findings = [], probeFindings = []
  for (const file of [...files, probePath]) {
    const source = program.getSourceFile(file)
    if (!source) throw Error('Missing source ' + file)
    function walk(node) {
      if (ts.isCallExpression(node)) {
        const kind = nativeKind(node.expression)
        if (kind) {
          const item = { file: path.relative(process.cwd(), file).replaceAll('\\', '/'), line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, kind, expression: node.expression.getText(source) }
          ;(file === probePath ? probeFindings : findings).push(item)
        }
      }
      ts.forEachChild(node, walk)
    }
    walk(source)
  }
  if (probeFindings.length !== 11) throw Error('Native-dialog detector self-check failed: ' + JSON.stringify(probeFindings))
  return { files: files.length, findings, selfCheck: { nativeCallsDetected: probeFindings.length, localModelsAndFunctionsExcluded: true }, staticOnly: true }
}
if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const result = await inspectNativeDialogs(), dir = 'coverage/kan153-7D/native-' + randomUUID()
  await mkdir(dir, { recursive: true }); await writeFile(dir + '/result.json', JSON.stringify(result, null, 2))
  console.log(JSON.stringify({ status: result.findings.length ? 'FAIL' : 'PASS', files: result.files, nativeCalls: result.findings.length, selfCheck: result.selfCheck, evidence: dir }))
  if (result.findings.length) process.exitCode = 1
}
