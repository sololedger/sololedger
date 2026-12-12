import { isDeepStrictEqual } from 'node:util'

export const staging = Object.freeze({
  alias: 'sololedger-git-staging-sololedger1.vercel.app',
  ref: 'fzxqiqenqjzhlyxxpvhg',
  team: 'team_0Mrj7LMvSEfpbV8y5juQ5IiL',
  project: 'prj_chkSdedE06ppK2PlsqdtOhZfAKpT',
  branch: 'staging',
})
export const backend = `https://${staging.ref}.supabase.co`
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const accountRoles = ['A', 'B']
export const ownedTables = Object.freeze([
  'accounting_attachment_history', 'year_end_checklist', 'declaration_revisions',
  'declaration_source_snapshots', 'supplier_year_end_events', 'supplier_year_end_invoices',
  'withdrawal_assessment_facts', 'withdrawal_assessment_revisions', 'fixed_asset_depreciation_runs',
  'fixed_asset_events', 'fixed_asset_acquisition_idempotency', 'fixed_assets', 'fixed_asset_acquisition_groups',
  'ne_sales_classifications', 'customer_invoice_bookings', 'customer_invoices', 'tax_account_movements',
  'tax_account_events', 'standard_booking_idempotency', 'vat_v2_booking_idempotency', 'vat_audit_snapshots',
  'vat_periods', 'company_payment_account_roles', 'journal_entries', 'transactions', 'favorites',
  'import_batches', 'sie_import_inputs', 'accounts', 'closed_years', 'ver_nr_sequences',
])
const previewKeys = [...ownedTables, 'profiles', 'attachments']
const authKeys = ['auth_users', 'auth_identities', 'auth_sessions']
const snapshotKeys = [...previewKeys, ...authKeys]

function requireMatch(value, pattern, message) {
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error(message)
}

export function parseRunConfig(raw) {
  if (!raw || raw.supabaseRef !== staging.ref) throw new Error('Endast det fasta Staging-projektet tillåts')
  const fields = ['supabaseRef', 'run', 'deployment', 'revision', 'adminId', 'accountAId', 'accountBId']
  if (Object.keys(raw).length !== fields.length || !fields.every(key => Object.hasOwn(raw, key))) throw new Error('Oväntade konfigurationsfält')
  requireMatch(raw.run, /^kan137-\d{8}-[a-f0-9]{12}$/, 'Ogiltigt körnings-ID')
  requireMatch(raw.deployment, /^dpl_[A-Za-z0-9]{10,64}$/, 'Ogiltigt deployment-ID')
  requireMatch(raw.revision, /^[0-9a-f]{40}$/, 'Ange fullständigt commit-SHA')
  const { adminId, accountAId, accountBId } = raw
  for (const id of [adminId, accountAId, accountBId]) requireMatch(id, uuid, 'Ogiltigt profil-ID')
  if (new Set([adminId, accountAId, accountBId]).size !== 3) throw new Error('Tre unika profil-ID:n krävs')
  return Object.freeze({ run: raw.run, deployment: raw.deployment, revision: raw.revision,
    ids: Object.freeze({ admin: adminId, A: accountAId, B: accountBId }) })
}

export function verifyDeployment(config, metadata) {
  if (metadata?.id !== config.deployment || metadata.projectId !== staging.project ||
      metadata.oidcTokenClaims?.environment !== 'preview' || metadata.readyState !== 'READY' ||
      metadata.gitSource?.ref !== staging.branch || metadata.gitSource.sha !== config.revision ||
      !/^sololedger-[a-z0-9]+-sololedger1\.vercel\.app$/.test(metadata.url ?? '')) {
    throw new Error('Staging-aliasets deployment, projekt eller commit avviker')
  }
  return `https://${metadata.url}`
}

export function verifyBrowserBackend(chunks) {
  const matches = new Set(chunks.flatMap(chunk => [...chunk.matchAll(/https:\/\/([a-z0-9]{20})\.supabase\.co\b/g)].map(match => match[1])))
  if (matches.size !== 1 || !matches.has(staging.ref)) throw new Error('Staging-byggets Supabase-mål avviker')
}

export function syntheticEmail(config, role) {
  if (!accountRoles.includes(role)) throw new Error('Endast A och B är syntetiska testkonton')
  return `${config.run}-${role.toLowerCase()}@example.invalid`
}

export function verifyIdentity(config, role, user, profile) {
  if (!Object.hasOwn(config.ids, role) || user?.id !== config.ids[role] || profile?.id !== user.id ||
      profile.role !== (role === 'admin' ? 'admin' : 'user') ||
      (role !== 'admin' && user.email !== syntheticEmail(config, role))) throw new Error(`${role}: identitet eller profilroll avviker`)
  return user.id
}

function completeCounts(counts, keys) {
  if (!counts || Object.keys(counts).length !== keys.length || keys.some(key =>
    !Object.hasOwn(counts, key) || !Number.isSafeInteger(counts[key]) || counts[key] < 0)) throw new Error('Ofullständiga eller avvikande räknare')
  return counts
}

export function verifySnapshot(config, role, snapshot, { fresh = false } = {}) {
  const email = syntheticEmail(config, role)
  const counts = completeCounts(snapshot?.counts, snapshotKeys)
  const id = config.ids[role]
  if (snapshot.id !== id || snapshot.email !== email || snapshot.role !== 'user' || snapshot.hasStripe !== false ||
      counts.auth_users !== 1 || counts.profiles !== 1 || counts.auth_identities !== 1 || counts.auth_sessions < 1 ||
      !Array.isArray(snapshot.files) || snapshot.files.length !== counts.attachments || new Set(snapshot.files).size !== snapshot.files.length ||
      snapshot.files.some(name => role !== 'A' || !['customer', 'supplier'].some(kind => name === `${id}/${config.run}-${kind}.pdf`))) {
    throw new Error(`${role}: oberoende ägarkontroll avviker`)
  }
  if (fresh && previewKeys.some(key => counts[key] !== Number(key === 'profiles'))) throw new Error(`${role}: testkontot är inte tomt`)
  return snapshot
}

export function matchDeletionPreview(config, role, preview, snapshot) {
  verifySnapshot(config, role, snapshot)
  if (preview?.success !== true || preview.userId !== config.ids[role] || preview.email !== syntheticEmail(config, role) ||
      preview.hasStripeSubscription !== false || preview.userId === config.ids.admin) throw new Error(`${role}: raderingsförhandsvisning avviker`)
  const counts = completeCounts(preview.counts, previewKeys)
  if (previewKeys.some(key => counts[key] !== snapshot.counts[key])) throw new Error(`${role}: raderingsförhandsvisning matchar inte oberoende kontroll`)
  return counts
}

export function verifyResidual(config, role, snapshot) {
  syntheticEmail(config, role)
  const counts = completeCounts(snapshot?.counts, snapshotKeys)
  if (snapshot.id !== config.ids[role] || snapshot.email !== null || snapshot.role !== null || snapshot.hasStripe !== false ||
      !Array.isArray(snapshot.files) || snapshot.files.length || Object.values(counts).some(count => count !== 0)) {
    throw new Error(`${role}: rester kvar efter radering`)
  }
  return counts
}

export function createCleanup(config, { inspect, preview, remove, verifyTarget, verifyEvidence, save }) {
  let next = 'A'
  let selected = null
  let stopped = false
  async function matchingState(role) {
    if (role === 'B') verifyResidual(config, 'A', await inspect('A'))
    const snapshot = await inspect(role)
    const counts = matchDeletionPreview(config, role, await preview(role), snapshot)
    await verifyEvidence(role, snapshot.files)
    return { counts, files: [...snapshot.files].sort() }
  }
  function checkRole(role) {
    if (stopped || next !== role || !accountRoles.includes(role) || config.ids[role] === config.ids.admin) throw new Error('Konto ej godkänt i detta städsteg')
  }
  return {
    async prepare(role) {
      checkRole(role)
      selected = null
      await verifyTarget(role)
      const state = await matchingState(role)
      await save({ role, phase: 'preview', ...state })
      selected = { role, state }
      return state.counts
    },
    async delete(role) {
      checkRole(role)
      if (selected?.role !== role) throw new Error('Godkänd raderingsförhandsvisning saknas')
      const expected = selected.state
      selected = null
      stopped = true
      await verifyTarget(role)
      const current = await matchingState(role)
      if (!isDeepStrictEqual(current, expected)) throw new Error(`${role}: underlaget ändrades efter förhandsvisningen`)
      await save({ role, phase: 'deletion-attempt', ...current })
      await remove(role)
      const residuals = verifyResidual(config, role, await inspect(role))
      await save({ role, phase: 'verified-zero', residuals })
      next = role === 'A' ? 'B' : null
      stopped = false
    },
  }
}
