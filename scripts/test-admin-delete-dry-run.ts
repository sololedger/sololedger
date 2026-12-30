import { readFileSync } from 'node:fs'

import {
  ADMIN_DELETE_DRY_RUN_COUNT_KEYS,
  ADMIN_DELETE_DRY_RUN_COUNT_LABELS,
  normalizeAdminDeleteDryRunCounts,
  type AdminDeleteDryRunCountKey,
} from '../src/lib/adminDeleteDryRun.ts'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message)
  }
}

function assertEqual(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}\nExpected: ${expected}\nActual: ${actual}`)
  }
}

const legacyKeys: AdminDeleteDryRunCountKey[] = [
  'transactions',
  'journal_entries',
  'favorites',
  'import_batches',
  'accounts',
  'closed_years',
  'ver_nr_sequences',
  'attachments',
]

const lifecycleKeys: AdminDeleteDryRunCountKey[] = [
  'accounting_attachment_history',
  'year_end_checklist',
  'ne_sales_classifications',
  'fixed_asset_depreciation_runs',
  'fixed_asset_events',
  'fixed_asset_acquisition_idempotency',
  'fixed_assets',
  'fixed_asset_acquisition_groups',
  'customer_invoice_bookings',
  'customer_invoices',
  'tax_account_movements',
  'tax_account_events',
  'standard_booking_idempotency',
  'vat_v2_booking_idempotency',
  'vat_audit_snapshots',
  'vat_periods',
  'company_payment_account_roles',
]

for (const key of [...lifecycleKeys, ...legacyKeys]) {
  assert(
    ADMIN_DELETE_DRY_RUN_COUNT_KEYS.includes(key),
    `Dry-run count inventory includes ${key}`
  )
  assert(
    ADMIN_DELETE_DRY_RUN_COUNT_LABELS[key].length > 0,
    `AdminPanel has a Swedish label for ${key}`
  )
}

const normalizedEmpty = normalizeAdminDeleteDryRunCounts({})
for (const key of ADMIN_DELETE_DRY_RUN_COUNT_KEYS) {
  assertEqual(normalizedEmpty[key], null, `Missing dry-run count stays unknown: ${key}`)
}

const normalizedLifecycle = normalizeAdminDeleteDryRunCounts({
  ne_sales_classifications: 17,
  fixed_asset_depreciation_runs: 12,
  fixed_asset_events: 13,
  fixed_asset_acquisition_idempotency: 14,
  fixed_assets: 15,
  fixed_asset_acquisition_groups: 16,
  customer_invoice_bookings: 10,
  customer_invoices: 11,
  tax_account_movements: 1,
  tax_account_events: 2,
  vat_v2_booking_idempotency: 3,
  vat_audit_snapshots: 4,
  vat_periods: 5,
  company_payment_account_roles: 6,
  transactions: 7,
  journal_entries: 8,
  attachments: 9,
})

assertEqual(
  normalizedLifecycle.fixed_asset_depreciation_runs,
  12,
  'Fixed asset depreciation-run count is preserved'
)
assertEqual(
  normalizedLifecycle.fixed_asset_events,
  13,
  'Fixed asset event count is preserved'
)
assertEqual(
  normalizedLifecycle.fixed_assets,
  15,
  'Fixed asset count is preserved'
)
assertEqual(
  normalizedLifecycle.fixed_asset_acquisition_idempotency,
  14,
  'Fixed asset acquisition idempotency count is preserved'
)
assertEqual(
  normalizedLifecycle.fixed_asset_acquisition_groups,
  16,
  'Fixed asset acquisition group count is preserved'
)
assertEqual(normalizedLifecycle.ne_sales_classifications, 17, 'NE classification count preserved')
assertEqual(normalizedLifecycle.customer_invoice_bookings, 10, 'Customer invoice booking count is preserved')
assertEqual(normalizedLifecycle.customer_invoices, 11, 'Customer invoice count is preserved')
assertEqual(normalizedLifecycle.tax_account_movements, 1, 'Movement count is preserved')
assertEqual(normalizedLifecycle.tax_account_events, 2, 'Event count is preserved')
assertEqual(
  normalizedLifecycle.vat_v2_booking_idempotency,
  3,
  'VAT V2 idempotency count is preserved'
)
assertEqual(normalizedLifecycle.vat_audit_snapshots, 4, 'Audit snapshot count is preserved')
assertEqual(normalizedLifecycle.vat_periods, 5, 'VAT period count is preserved')
assertEqual(
  normalizedLifecycle.company_payment_account_roles,
  6,
  'Payment-role count is preserved'
)
assertEqual(normalizedLifecycle.transactions, 7, 'Legacy transaction count is preserved')
assertEqual(normalizedLifecycle.journal_entries, 8, 'Legacy journal count is preserved')
assertEqual(normalizedLifecycle.attachments, 9, 'Storage attachment count is preserved')
assertEqual(normalizedLifecycle.import_batches, null, 'Unspecified legacy count remains unknown')

const migrationSource = readFileSync('supabase/migrations/20261222144535_kan153_admin_delete_protocol.sql','utf8')
for (const key of [...lifecycleKeys,...legacyKeys]) assert(migrationSource.includes("'"+key+"'"), 'Server snapshot retains category '+key)
const edgeFunctionSource=readFileSync('supabase/functions/delete-user/index.ts','utf8')
const protocolSource=readFileSync('supabase/functions/delete-user/protocol.ts','utf8')
assert(protocolSource.includes('admin-delete-v1'), 'Versioned protocol required')
assert(protocolSource.includes('ADMIN_DELETE_PROTOCOL_REQUIRED'), 'Legacy writes denied')
assert(edgeFunctionSource.includes("profile?.role === 'admin'"), 'Verified server admin role required')
assert(edgeFunctionSource.includes('userClient.auth.getUser()'), 'Server verifies caller')
assert(migrationSource.includes('p_target=p_actor'), 'Self deletion remains denied')
assert(migrationSource.includes("target_role='admin'"), 'Admin targets remain denied')
assert(migrationSource.includes('FROM PUBLIC,anon,authenticated,service_role'), 'No public execution of private core')

console.log('admin delete dry-run contract tests passed')

for (const value of [undefined, null, -1, 0.5, NaN, Infinity, -Infinity, '0', true, {}, [], Number.MAX_SAFE_INTEGER + 1]) {
  const counts = normalizeAdminDeleteDryRunCounts({ profiles: value })
  assertEqual(counts.profiles, null, 'Invalid counter stays unknown: ' + String(value))
}
assertEqual(normalizeAdminDeleteDryRunCounts({ profiles: 0 }).profiles, 0, 'Verified zero preserved')
assertEqual(normalizeAdminDeleteDryRunCounts(Object.create({ profiles: 1 })).profiles, null, 'Inherited counts are not evidence')
