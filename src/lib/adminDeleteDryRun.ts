export const ADMIN_DELETE_DRY_RUN_COUNT_KEYS = [
  'accounting_attachment_history',
  'year_end_checklist',
  'declaration_revisions',
  'declaration_source_snapshots',
  'supplier_year_end_events',
  'supplier_year_end_invoices',
  'profiles',
  'withdrawal_assessment_facts',
  'withdrawal_assessment_revisions',
  'fixed_asset_depreciation_runs',
  'fixed_asset_events',
  'fixed_asset_acquisition_idempotency',
  'fixed_assets',
  'fixed_asset_acquisition_groups',
  'ne_sales_classifications',
  'customer_invoice_bookings',
  'customer_invoices',
  'tax_account_movements',
  'tax_account_events',
  'standard_booking_idempotency',
  'vat_v2_booking_idempotency',
  'vat_audit_snapshots',
  'vat_periods',
  'company_payment_account_roles',
  'transactions',
  'journal_entries',
  'favorites',
  'import_batches',
  'sie_import_inputs',
  'accounts',
  'closed_years',
  'ver_nr_sequences',
  'attachments',
] as const

export type AdminDeleteDryRunCountKey =
  (typeof ADMIN_DELETE_DRY_RUN_COUNT_KEYS)[number]

export type AdminDeleteDryRunCounts = Record<AdminDeleteDryRunCountKey, number | null>

export const ADMIN_DELETE_DRY_RUN_COUNT_LABELS: Record<
  AdminDeleteDryRunCountKey,
  string
> = {
  accounting_attachment_history: 'bilagehistorikposter',
  year_end_checklist: 'årsavslutsbekräftelser',
  declaration_revisions: 'deklarationsversioner',
  declaration_source_snapshots: 'frysta deklarationsunderlag',
  supplier_year_end_events: 'leverantörsskuldshändelser',
  supplier_year_end_invoices: 'bokslutsförda leverantörsfakturor',
  profiles: 'profil',
  withdrawal_assessment_facts: 'uttagsuppgifter',
  withdrawal_assessment_revisions: 'uttagsavstämningar',
  fixed_asset_depreciation_runs: 'inventarieavskrivningar',
  fixed_asset_events: 'inventariehändelser',
  fixed_asset_acquisition_idempotency: 'inventarie-idempotensposter',
  fixed_assets: 'inventarier',
  fixed_asset_acquisition_groups: 'inventarieanskaffningsgrupper',
  ne_sales_classifications: 'NE-klassificeringar',
  customer_invoice_bookings: 'kundfakturabokningar',
  customer_invoices: 'kundfakturor',
  tax_account_movements: 'skattekontorörelser',
  tax_account_events: 'momsavräkningshändelser',
  standard_booking_idempotency: 'bokningskvitton',
  vat_v2_booking_idempotency: 'VAT V2-idempotensposter',
  vat_audit_snapshots: 'moms-auditsnapshots',
  vat_periods: 'momsperioder',
  company_payment_account_roles: 'betalningskontoinställningar',
  transactions: 'transaktioner',
  journal_entries: 'journalposter',
  favorites: 'favoriter',
  import_batches: 'SIE-importer',
  sie_import_inputs: 'tillfälliga SIE-importkvitton',
  accounts: 'konton',
  closed_years: 'låsta år',
  ver_nr_sequences: 'verifikationsnummer',
  attachments: 'bilagor (storage)',
}

export function normalizeAdminDeleteDryRunCounts(
  counts: unknown
): AdminDeleteDryRunCounts {
  const record = counts && typeof counts === 'object' && !Array.isArray(counts)
    ? counts as Record<string, unknown> : null
  return Object.fromEntries(
    ADMIN_DELETE_DRY_RUN_COUNT_KEYS.map(key => {
      const value = record && Object.hasOwn(record, key) ? record[key] : null
      return [key, typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null]
    })
  ) as AdminDeleteDryRunCounts
}

export const ADMIN_DELETE_PREVIEW_MAX_AGE_MS = 2 * 60 * 1000

export interface AdminDeletePreview {
  userId: string
  email: string
  counts: AdminDeleteDryRunCounts
  hasStripeSubscription: boolean
  checkedAt: number
}

export function readAdminDeletePreview(value: unknown, target: { id: string; email: string }, checkedAt: number): AdminDeletePreview {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : null
  if (typeof target.id !== 'string' || !target.id.trim() || typeof target.email !== 'string' || !target.email.trim() ||
      !data || data.success !== true || data.action !== 'dry-run' ||
      data.userId !== target.id || data.email !== target.email ||
      typeof data.hasStripeSubscription !== 'boolean') {
    throw new Error('Förhandsvisningens konto eller svar kunde inte verifieras. Läs in användarlistan på nytt innan du fortsätter.')
  }
  return { userId: target.id, email: target.email, counts: normalizeAdminDeleteDryRunCounts(data.counts),
    hasStripeSubscription: data.hasStripeSubscription, checkedAt }
}

export function isAdminDeletePreviewCurrent(preview: AdminDeletePreview, now = Date.now()): boolean {
  return now >= preview.checkedAt && now - preview.checkedAt < ADMIN_DELETE_PREVIEW_MAX_AGE_MS &&
    ADMIN_DELETE_DRY_RUN_COUNT_KEYS.every(key => preview.counts[key] !== null)
}

export function sameAdminDeleteBasis(a: AdminDeletePreview, b: AdminDeletePreview): boolean {
  return a.userId === b.userId && a.email === b.email && a.hasStripeSubscription === b.hasStripeSubscription &&
    ADMIN_DELETE_DRY_RUN_COUNT_KEYS.every(key => a.counts[key] === b.counts[key])
}
