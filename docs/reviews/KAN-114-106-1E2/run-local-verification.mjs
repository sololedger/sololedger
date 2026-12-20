// Executes the approved, already prepared local leaf commands without changing tests.
import fs from 'node:fs'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'

const directory = path.resolve('docs/reviews/KAN-114-106-1E2')
const plan = JSON.parse(fs.readFileSync('docs/reviews/KAN-114-106-1E1/verification-plan.json'))
const manifest = plan.manifest
const results = []
const environment = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: 'C:\\Users\\Familjedator\\AppData\\Local\\ms-playwright' }
const commands = [
  `node scripts/check-kan124-product-integrity.mjs --candidate ${manifest}`,
  'node scripts/kan114-check-verification-inputs.mjs',
  ...plan.regressionEquivalent,
  ...plan.additional.filter(command => command !== 'npm run build'),
  'node scripts/kan114-local-preview.mjs --category-check',
]
function save() {
  fs.writeFileSync(path.join(directory, 'results.json'), JSON.stringify({ status: 'RUNNING', results }, null, 2) + '\n')
}
for (const [index, command] of commands.entries()) {
  if (command.includes('run-playwright-e2e.mjs')) {
    results.push({ command, status: 'PENDING_LOCAL_SERVER_PREFLIGHT', reason: 'Public smoke and build are run separately after environment verification.' })
    save()
    continue
  }
  const guard = spawnSync(process.execPath, ['scripts/check-kan124-product-integrity.mjs', '--candidate', manifest], { env: environment, encoding: 'utf8', windowsHide: true })
  if (guard.status !== 0) {
    fs.writeFileSync(path.join(directory, 'integrity-failure.log'), guard.stdout + guard.stderr)
    throw Error('Candidate integrity failed; stopping before next command')
  }
  let [binary, ...args] = command.split(' ')
  if (binary === 'node') binary = process.execPath
  else if (binary === 'tsx') { binary = process.execPath; args = ['node_modules/tsx/dist/cli.mjs', ...args] }
  else throw Error('Unexpected command ' + command)
  const log = String(index + 1).padStart(3, '0') + '-' + path.basename(args.find(a => a.startsWith('scripts/')) ?? 'node') + '.log'
  const output = fs.createWriteStream(path.join(directory, log))
  const started = Date.now()
  console.log('START ' + (index + 1) + '/' + commands.length + ' ' + command)
  const child = spawn(binary, args, { env: environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.pipe(output, { end: false }); child.stderr.pipe(output, { end: false })
  const timer = setTimeout(() => child.kill(), 300000)
  const exit = await new Promise(resolve => {
    child.once('error', error => resolve({ code: null, error: error.message }))
    child.once('exit', (code, signal) => resolve({ code, signal }))
  })
  clearTimeout(timer)
  await new Promise(resolve => output.end(resolve))
  const result = { command, status: exit.code === 0 ? 'PASS' : 'FAIL', ...exit, durationSeconds: Math.round((Date.now() - started) / 1000), log }
  results.push(result); save()
  console.log(result.status + ' ' + result.durationSeconds + 's ' + command)
}
fs.writeFileSync(path.join(directory, 'results.json'), JSON.stringify({ status: 'LOCAL_LEAVES_FINISHED', results }, null, 2) + '\n')
console.log('FINISHED ' + JSON.stringify(results.reduce((counts, r) => ({ ...counts, [r.status]: (counts[r.status] ?? 0) + 1 }), {})))
