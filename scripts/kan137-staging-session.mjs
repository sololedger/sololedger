import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFile, lstat, mkdir, readFile } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { backend, createCleanup, matchDeletionPreview, ownedTables, parseRunConfig,
  staging, verifyBrowserBackend, verifyDeployment, verifyIdentity, verifySnapshot } from './kan137-staging-safety.mjs'

const exec = promisify(execFile)
const roles = ['admin', 'A', 'B']
const fonts = new Set(['https://fonts.googleapis.com', 'https://fonts.gstatic.com'])
const profileFields = new Set(['company_name', 'vat_status', 'vat_period_type', 'vat_management_from',
  'domestic_sales_vat_treatment', 'foreign_purchase_reporting', 'default_deduction_entitlement'])
const writeRpc = new Set([
  'book_transaction_atomic', 'book_periodized_transaction_atomic', 'create_customer_invoice_atomic',
  'book_customer_invoice_year_end_receivable_atomic', 'settle_customer_invoice_receivable_atomic',
  'manage_supplier_year_end_invoice', 'ensure_vat_periods', 'close_vat_period_atomic', 'close_year_atomic',
  'create_correction_transaction_atomic',
])
// These read-only RPCs are called with POST by PostgREST.
const readRpc = new Set([
  'get_cumulative_account_balances', 'get_period_account_balances', 'get_ne_sales_summary',
  'get_sie_vat_history_review', 'get_ne_source_snapshot',
])
const edgePath = '/functions/v1/delete-user'

function jwtClaims(token) {
  try {
    const match = /^[\w-]+\.([\w-]+)\.[\w-]+$/.exec(token ?? '')
    return match && JSON.parse(Buffer.from(match[1], 'base64url'))
  } catch {
    return null
  }
}

function matchesProfilePatch(url, body, id) {
  return url.searchParams.size === 1 && url.searchParams.get('id') === 'eq.' + id &&
    body && Object.keys(body).length > 0 && Object.keys(body).every(key => profileFields.has(key))
}

export function allowsRequest({ config, app, phase, role, method, url, subject, body, edgePermit }) {
  const target = new URL(url)
  const path = target.pathname
  const safeMethod = ['GET', 'HEAD', 'OPTIONS'].includes(method)
  if (!Object.hasOwn(config.ids, role)) return false
  if (fonts.has(target.origin)) return method === 'GET'
  if (target.origin === app) {
    if (path.startsWith('/api/')) {
      if (path !== '/api/declaration-archive' || role === 'admin' || subject !== config.ids[role]) return false
      return method === 'GET' || (method === 'POST' && phase === 'test')
    }
    return safeMethod
  }
  if (target.origin !== backend) return false
  if (method === 'OPTIONS') return true
  if (path === '/auth/v1/token') {
    return method === 'POST' && target.searchParams.size === 1 &&
      (target.searchParams.get('grant_type') === 'refresh_token' ||
        (phase === 'login' && target.searchParams.get('grant_type') === 'password'))
  }
  if (path === '/auth/v1/logout') return method === 'POST' && target.searchParams.get('scope') === 'local' && subject === config.ids[role]
  if (path === '/auth/v1/user') return method === 'GET' && subject === config.ids[role]
  if (subject !== config.ids[role]) return false
  // Admin needs only its own profile and the one currently armed Edge request.
  if (path === edgePath) {
    return role === 'admin' && method === 'POST' && edgePermit &&
      body?.action === edgePermit.action && body.userId === edgePermit.id && body.userId !== config.ids.admin &&
      (body.action === 'dry-run' || (body.action === 'delete' && phase === 'evidence')) &&
      [config.ids.A, config.ids.B].includes(body.userId) && Object.keys(body).length === 2
  }
  if (path === '/rest/v1/profiles' && method === 'GET' && target.searchParams.get('id') === 'eq.' + config.ids[role]) return true
  if (role === 'admin') return false
  if (safeMethod) return path.startsWith('/rest/v1/') || path.startsWith('/storage/v1/object/authenticated/attachments/')
  const rpc = /^\/rest\/v1\/rpc\/([a-z0-9_]+)$/.exec(path)?.[1]
  if (method === 'POST' && readRpc.has(rpc)) return true
  if (phase !== 'test') return false
  const id = config.ids[role]
  if (path === '/rest/v1/profiles' && method === 'PATCH') return matchesProfilePatch(target, body, id)
  if (path === '/rest/v1/accounts' && method === 'POST') return Array.isArray(body) && body.length > 0 && body.length <= 100 && body.every(row => row?.user_id === id)
  if (path === '/rest/v1/company_payment_account_roles' && method === 'POST') {
    return body?.role === 'business_payment_account' && body.account_number === '1930' && Object.keys(body).length === 2
  }
  if (method === 'POST' && role === 'A' && ['customer', 'supplier'].some(kind =>
    path === '/storage/v1/object/attachments/' + id + '/' + config.run + '-' + kind + '.pdf')) return true
  return method === 'POST' && writeRpc.has(rpc) && (role === 'A' || rpc === 'book_transaction_atomic')
}

const shellEnv = {
  SystemRoot: process.env.SystemRoot,
  windir: process.env.windir,
  PATH: process.env.PATH,
  TEMP: process.env.TEMP,
  TMP: process.env.TMP,
}
const pooler = 'aws-1-eu-central-1.pooler.supabase.com'
export function residualQuery(id) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) throw new Error('Ogiltigt kontroll-ID')
  const owned = 'user_id = target.id'
  const files = "bucket_id = 'attachments' AND (split_part(name, '/', 1) = target.id::text OR owner_id::text = target.id::text)"
  const counts = [
    "'profiles', (SELECT count(*) FROM public.profiles WHERE id = target.id)",
    "'auth_users', (SELECT count(*) FROM auth.users WHERE id = target.id)",
    "'auth_identities', (SELECT count(*) FROM auth.identities WHERE " + owned + ")",
    "'auth_sessions', (SELECT count(*) FROM auth.sessions WHERE " + owned + ")",
    "'attachments', (SELECT count(*) FROM storage.objects WHERE " + files + ")",
    ...ownedTables.map(table => "'" + table + "', (SELECT count(*) FROM public." + table + ' WHERE ' + owned + ')'),
  ].join(',\n')
  return "BEGIN READ ONLY;\n" +
    "WITH target AS (SELECT '" + id + "'::uuid AS id)\n" +
    "SELECT jsonb_build_object('id', target.id, 'database', current_database(), 'readOnly', current_setting('transaction_read_only'),\n" +
    "'role', p.role, 'email', u.email, 'hasStripe', (p.stripe_subscription_id IS NOT NULL OR p.stripe_customer_id IS NOT NULL),\n" +
    "'counts', jsonb_build_object(" + counts + "),\n" +
    "'files', coalesce((SELECT jsonb_agg(name ORDER BY name) FROM storage.objects WHERE " + files + "), '[]'::jsonb))\n" +
    "FROM target LEFT JOIN public.profiles p ON p.id = target.id LEFT JOIN auth.users u ON u.id = target.id;\nCOMMIT;"
}

async function verifiedLocalSource(revision, root) {
  const opts = { cwd: root, timeout: 10000, windowsHide: true }
  const { stdout: commit } = await exec('git', ['rev-parse', '--verify', revision + '^{commit}'], opts)
  assert.equal(commit.trim(), revision, 'Godkänd commit finns inte lokalt')
  await exec('git', ['diff', '--quiet', revision, '--', 'src'], opts)
  const { stdout: status } = await exec('git', ['status', '--porcelain', '--untracked-files=all', '--', 'src'], opts)
  if (status.trim()) throw new Error('Lokala produktfiler avviker från godkänd commit')
}

async function verifiedWebBuild(app, credential) {
  async function get(path) {
    const url = new URL(path, app)
    if (url.origin !== app) throw new Error('Oväntad byggresurs')
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'x-vercel-trusted-oidc-idp-token': credential } })
    if (!response.ok) throw new Error('Bygget gick inte att läsa')
    return response.text()
  }
  const html = await get('/')
  const scripts = [...new Set([...html.matchAll(/src="(\/_next\/static\/[a-zA-Z0-9_./-]+\.js)"/g)].map(match => match[1]))]
  if (!scripts.length || scripts.length > 40 || scripts.some(path => path.includes('..'))) throw new Error('Byggets JavaScript kunde inte identifieras')
  verifyBrowserBackend(await Promise.all(scripts.map(get)))
}

async function main() {
  const [configPath] = process.argv.slice(2)
  if (!configPath || process.argv.length !== 3) throw new Error('Ange en lokal körningskonfiguration')
  if (['DEBUG', 'DEBUG_FILE', 'NODE_DEBUG', 'PWDEBUG', 'NODE_OPTIONS', 'SSLKEYLOGFILE'].some(key => process.env[key])) {
    throw new Error('Diagnostik och inspelning måste vara avstängt')
  }
  const config = parseRunConfig(JSON.parse(await readFile(configPath, 'utf8')))
  const root = fileURLToPath(new URL('../', import.meta.url))
  const cli = process.env.KAN137_VERCEL_CLI
  const psql = process.env.KAN137_PSQL
  const pgpass = process.env.KAN137_STAGING_PGPASSFILE
  const ca = process.env.KAN137_PGSSLROOTCERT ?? 'system'
  const previewCredential = process.env.VERCEL_OIDC_TOKEN
  const publicKey = process.env.KAN137_STAGING_PUBLISHABLE_KEY
  if (![cli, psql, pgpass].every(p => p && isAbsolute(p)) || (ca !== 'system' && !isAbsolute(ca)) ||
      !previewCredential || !publicKey) {
    throw new Error('Körningsmiljö eller publik Staging-nyckel saknas')
  }
  if (!/^sb_publishable_[\w-]+$/.test(publicKey)) {
    const claims = jwtClaims(publicKey)
    if (claims?.role !== 'anon' || claims.ref !== staging.ref) throw new Error('Ange Stagings publika klientnyckel')
  }
  if (!(await lstat(pgpass)).isFile()) throw new Error('Den godkända Staging-konfigurationen för psql saknas')

  const verifyTarget = async () => {
    const route = '/v13/deployments/' + staging.alias + '?teamId=' + staging.team + '&withGitRepoInfo=true'
    const { stdout } = await exec(process.execPath, [cli, 'api', route, '--method', 'GET'],
      { cwd: root, timeout: 25000, windowsHide: true })
    return verifyDeployment(config, JSON.parse(stdout))
  }
  await verifiedLocalSource(config.revision, root)
  const app = await verifyTarget()
  await verifiedWebBuild(app, previewCredential)
  const checkTarget = async () => {
    if (await verifyTarget() !== app) throw new Error('Staging-deployment ändrades')
  }
  const parent = new URL('../test-results/', import.meta.url)
  await mkdir(parent, { recursive: true })
  if (!(await lstat(parent)).isDirectory()) throw new Error('Testresultat måste ligga i en lokal katalog')
  const directory = new URL(config.run + '/', parent)
  await mkdir(directory) // A run ID is single use, including after a crash.

  const sessions = new Map()
  const owners = new Map()
  let phase = 'login'
  let edgePermit = null
  let browser
  const input = createInterface({ input: process.stdin, terminal: false })
  async function request(role, path, { method = 'GET', body, bytes } = {}) {
    const page = sessions.get(role)
    if (new URL(page.url()).origin !== app) throw new Error('Oväntat webbläsarmål')
    const target = new URL(path, backend)
    if (![app, backend].includes(target.origin)) throw new Error('Oväntat API-mål')
    return page.evaluate(async ({ url, method, body, bytes, ref, publicKey }) => {
      const session = JSON.parse(localStorage.getItem('sb-' + ref + '-auth-token') ?? 'null')
      if (!session?.access_token) return { status: 0, data: null }
      const response = await fetch(url, { method, redirect: 'error', signal: AbortSignal.timeout(25000),
        headers: {
          ...(new URL(url).origin === location.origin ? {} : { apikey: publicKey }),
          Authorization: 'Bearer ' + session.access_token,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(bytes === undefined ? {} : { 'Content-Type': 'application/pdf' }),
        },
        body: bytes !== undefined ? Uint8Array.from(atob(bytes), byte => byte.charCodeAt(0))
          : body === undefined ? undefined : JSON.stringify(body),
      })
      const type = response.headers.get('content-type') ?? ''
      if (type.startsWith('application/pdf')) {
        const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer())
        return { status: response.status, data: Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('') }
      }
      return { status: response.status, data: type.startsWith('application/json') ? await response.json() : await response.text() }
    }, { url: target.href, method, body, bytes, ref: staging.ref, publicKey })
  }
  async function identity(role) {
    const user = await request(role, '/auth/v1/user')
    const profile = await request(role, '/rest/v1/profiles?select=id,role&id=eq.' + config.ids[role])
    if (user.status !== 200 || profile.status !== 200 || !Array.isArray(profile.data) || profile.data.length !== 1) {
      throw new Error(role + ': inloggningen är inte verifierad')
    }
    return verifyIdentity(config, role, user.data, profile.data[0])
  }
  async function inspect(role) {
    if (!['A', 'B'].includes(role)) throw new Error('Oväntat kontrollkonto')
    const { stdout } = await exec(psql, [
      '-X', '-w', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-h', pooler, '-p', '5432', '-d', 'postgres',
      '-U', 'postgres.' + staging.ref, '-c', residualQuery(config.ids[role]),
    ], { timeout: 20000, windowsHide: true, env: { ...shellEnv, PGPASSFILE: pgpass,
      PGSSLMODE: 'verify-full', PGSSLROOTCERT: ca, PGCONNECT_TIMEOUT: '8' } })
    const snapshot = JSON.parse(stdout)
    if (snapshot.database !== 'postgres' || snapshot.readOnly !== 'on') throw new Error('Den oberoende kontrollens databasläge avviker')
    return snapshot
  }
  async function edge(role, action) {
    const id = config.ids[role]
    edgePermit = { id, action }
    try {
      const result = await request('admin', edgePath, { method: 'POST', body: { action, userId: id } })
      if (result.status !== 200 || result.data?.action !== action ||
          result.data?.success !== true || result.data?.userId !== id) throw new Error(role + ': Edge-radering eller förhandsvisning avviker')
      return result.data
    } finally {
      edgePermit = null
    }
  }
  const preview = role => edge(role, 'dry-run')
  const cleanup = createCleanup(config, {
    inspect, preview, remove: role => edge(role, 'delete'),
    verifyTarget: async role => {
      await checkTarget()
      await identity('admin')
      await identity(role)
      if (phase !== 'evidence') throw new Error('Körningen har inget granskningsbart slutläge')
    },
    verifyEvidence: async (role, files) => {
      const receipt = JSON.parse(await readFile(new URL('receipt.json', directory), 'utf8'))
      if (!['PASS', 'FAIL'].includes(receipt.status) || receipt.ownerIds?.[role] !== config.ids[role] ||
          receipt.run !== config.run || receipt.deployment !== config.deployment || receipt.revision !== config.revision) {
        throw new Error('Körningens kvitto saknas eller avviker')
      }
      for (const path of files) {
        const name = path.split('/').at(-1)
        const kind = name === config.run + '-customer.pdf' ? 'customer' : 'supplier'
        const original = await readFile(new URL(name, directory))
        const digest = createHash('sha256').update(original).digest('hex')
        const stored = await request(role, '/storage/v1/object/authenticated/attachments/' + path)
        if (receipt[kind + 'Attachment']?.path !== path || receipt[kind + 'Attachment']?.sha256 !== digest ||
            stored.status !== 200 || stored.data !== digest) throw new Error('Bilageoriginalet matchar inte Storage')
      }
    },
    save: event => appendFile(new URL('cleanup.ndjson', directory), JSON.stringify(event) + '\n'),
  })

  try {
    const { chromium } = await import('playwright')
    browser = await chromium.launch({ headless: false, channel: 'chrome', timeout: 15000 })
    for (const role of roles) {
      const context = await browser.newContext({ serviceWorkers: 'block' })
      await context.route('**/*', async route => {
        try {
          const req = route.request()
          const origin = new URL(req.url()).origin
          const parseBody = origin === backend && /\/(?:profiles|accounts|company_payment_account_roles|delete-user)$/.test(new URL(req.url()).pathname)
            && ['POST', 'PATCH'].includes(req.method())
          const auth = await req.headerValue('authorization')
          const subject = auth?.startsWith('Bearer ') ? jwtClaims(auth.slice(7))?.sub : null
          if (!allowsRequest({ config, app, phase, role, method: req.method(), url: req.url(),
            subject, body: parseBody ? req.postDataJSON() : null, edgePermit })) return await route.abort()
          if (origin === backend && new URL(req.url()).pathname === edgePath && req.method() === 'POST') edgePermit = null
          const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, ...(origin === app ?
            { headers: { ...await req.allHeaders(), 'x-vercel-trusted-oidc-idp-token': previewCredential } } : {}) })
          if (response.status() >= 300 && response.status() < 400) return await route.abort()
          await route.fulfill({ response })
        } catch {
          await route.abort().catch(() => {})
        }
      })
      await context.addInitScript(({ app, role }) => {
        if (location.origin !== app) return
        const label = '[KAN-137 ' + role + '] '
        const mark = () => {
          if (!document.title.startsWith(label)) document.title = label + document.title
        }
        addEventListener('DOMContentLoaded', () => {
          mark()
          new MutationObserver(mark).observe(document.head, { childList: true, subtree: true, characterData: true })
        }, { once: true })
      }, { app, role })
      const page = await context.newPage()
      sessions.set(role, page)
      await page.goto(app, { waitUntil: 'domcontentloaded', timeout: 25000 })
      assert.equal(new URL(page.url()).origin, app)
    }
    console.log('WINDOWS_READY')
    for await (const line of input) {
      const command = line.trim()
      if (command === 'close') break
      try {
        if (command === 'verify' && phase === 'login') {
          await checkTarget()
          for (const role of roles) owners.set(role, await identity(role))
          for (const role of ['A', 'B']) {
            const snapshot = verifySnapshot(config, role, await inspect(role), { fresh: true })
            matchDeletionPreview(config, role, await preview(role), snapshot)
          }
          phase = 'verified'
          console.log('PREFLIGHT_PASS')
        } else if (command === 'test' && phase === 'verified') {
          await checkTarget()
          for (const role of roles) await identity(role)
          for (const role of ['A', 'B']) verifySnapshot(config, role, await inspect(role), { fresh: true })
          const { runRollover } = await import('./kan137-staging-rollover.mjs')
          phase = 'test'
          try {
            const status = await runRollover({ request, owners, run: config.run, app, deployment: config.deployment,
              revision: config.revision, directory, reload: role => sessions.get(role).reload({ waitUntil: 'domcontentloaded' }) })
            phase = status === 'STOP' ? 'stopped' : 'evidence'
          } finally {
            if (phase === 'test') phase = 'stopped'
          }
        } else if (['preview A', 'preview B'].includes(command) && phase === 'evidence') {
          const role = command.at(-1)
          console.log(JSON.stringify({ role, cleanupPreview: await cleanup.prepare(role) }))
        } else if (['cleanup A', 'cleanup B'].includes(command) && phase === 'evidence') {
          const role = command.at(-1)
          await cleanup.delete(role)
          console.log(JSON.stringify({ role, residuals: 'verified-zero' }))
        } else console.log('COMMAND_UNAVAILABLE')
      } catch {
        // Child-process errors and HTTP data can contain authentication details.
        console.log('COMMAND_BLOCKED')
      }
    }
  } finally {
    input.close()
    for (const role of roles) {
      if (!sessions.has(role)) continue
      try {
        const { status } = await request(role, '/auth/v1/logout?scope=local', { method: 'POST' })
        console.log(JSON.stringify({ role, logout: status === 204 ? 'confirmed' : status === 0 ? 'no session' : 'unverified' }))
      } catch {
        console.log(JSON.stringify({ role, logout: 'unverified' }))
      }
    }
    await browser?.close()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(() => {
    console.error('KAN-137 stoppades. Kontrollera körningskonfiguration, godkänd deployment och lokala förutsättningar.')
    process.exitCode = 1
  })
}
