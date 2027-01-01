import { dashboardVatBreakdownFromReportResult } from '../src/lib/dashboardVat.ts'
import { calculateDashboard } from '../src/lib/calculations.ts'
import { getCustomerInvoiceVatPolicy } from '../src/lib/customerInvoiceUi.ts'
import {
  calculateVatReportFromLoadedRows,
  type LoadedVatReportRows,
  type VatReportAuditSnapshotRow,
  type VatReportJournalEntryRow,
  type VatReportTransactionRow,
} from '../src/lib/vatReportService.ts'

const USER_ID = 'user-1'
const FULL_YEAR_START = '2026-01-01'
const FULL_YEAR_END = '2026-12-31'

let passed = 0
let failed = 0

function assertEqual(
  actual: unknown,
  expected: unknown,
  description: string
) {
  if (actual === expected) {
    console.log(`PASS ${description}`)
    passed++
    return
  }

  console.error(`FAIL ${description}`)
  console.error(`  Expected: ${expected}`)
  console.error(`  Actual:   ${actual}`)
  failed++
}

function dashboardVat(rows: LoadedVatReportRows) {
  return dashboardVatBreakdownFromReportResult(
    calculateVatReportFromLoadedRows({
      userId: USER_ID,
      startDate: FULL_YEAR_START,
      endDate: FULL_YEAR_END,
      rows,
    })
  )
}

function tx(input: {
  id: string
  date?: string
  source?: string | null
}): VatReportTransactionRow {
  return {
    id: input.id,
    user_id: USER_ID,
    date: input.date ?? '2026-08-15',
    source: input.source ?? 'manual',
    import_batch_id: null,
    import_batch_status: null,
  }
}

function row(input: {
  transactionId: string
  accountNumber: string
  debit?: number | string | null
  credit?: number | string | null
  date?: string | null
}): VatReportJournalEntryRow {
  return {
    user_id: USER_ID,
    transaction_id: input.transactionId,
    account_number: input.accountNumber,
    debit: input.debit ?? 0,
    credit: input.credit ?? 0,
    date: input.date ?? '2026-08-15',
  }
}

function vatV2Snapshot(input: {
  transactionId: string
  deductionEntitlement: 'full' | 'none'
}): VatReportAuditSnapshotRow {
  const deductibleInputVat = input.deductionEntitlement === 'full' ? 57 : 0
  const deductibleInputVatReportField =
    input.deductionEntitlement === 'full' ? '48' : null

  return {
    user_id: USER_ID,
    transaction_id: input.transactionId,
    created_at: '2026-08-16T10:00:00Z',
    snapshot: {
      schemaVersion: 'vat-audit-snapshot-v1',
      journalPlanVersion: 'vat-journal-plan-v1',
      treatmentCode: 'EU_SERVICE_REVERSE_CHARGE',
      ruleVersion: 'vat-v2-kan18-first-slice',
      factsVersion: 'vat-facts-v1',
      vat: {
        taxableBase: 228,
        calculationRate: 25,
        acquisitionBaseField: '21',
        outputVat: {
          amount: 57,
          reportField: '30',
        },
        deductibleInputVat: {
          amount: deductibleInputVat,
          reportField: deductibleInputVatReportField,
          entitlement: input.deductionEntitlement,
        },
      },
      reconciliation: {
        balanced: true,
        totalDebit: 285,
        totalCredit: 285,
        acquisitionBase: 228,
        outputVat: 57,
        deductibleInputVat,
        paymentPayable: 228,
        acquisitionBaseField: '21',
        outputVatReportField: '30',
        deductibleInputVatReportField,
      },
    },
  }
}

function vatV2Rows(transactionId: string, deductionEntitlement: 'full' | 'none') {
  return deductionEntitlement === 'full'
    ? [
        row({ transactionId, accountNumber: '4535', debit: 228 }),
        row({ transactionId, accountNumber: '2645', debit: 57 }),
        row({ transactionId, accountNumber: '2614', credit: 57 }),
        row({ transactionId, accountNumber: '1930', credit: 228 }),
      ]
    : [
        row({ transactionId, accountNumber: '4535', debit: 228 }),
        row({ transactionId, accountNumber: '4535', debit: 57 }),
        row({ transactionId, accountNumber: '2614', credit: 57 }),
        row({ transactionId, accountNumber: '1930', credit: 228 }),
      ]
}

console.log('\n=== SoloLedger Dashboard VAT Tests ===\n')

const v1Only = dashboardVat({
  transactions: [
    tx({ id: 'v1-sale', date: '2026-02-10' }),
    tx({ id: 'v1-purchase', date: '2026-03-02' }),
  ],
  journalRows: [
    row({ transactionId: 'v1-sale', accountNumber: '2611', credit: 50, date: '2026-02-10' }),
    row({ transactionId: 'v1-sale', accountNumber: '3010', credit: 200, date: '2026-02-10' }),
    row({ transactionId: 'v1-sale', accountNumber: '1930', debit: 250, date: '2026-02-10' }),
    row({ transactionId: 'v1-purchase', accountNumber: '2641', debit: 20, date: '2026-03-02' }),
  ],
  vatV2Snapshots: [],
})

assertEqual(v1Only.utgaendeMoms, 50, 'CASE A V1-only -> outgoing VAT')
assertEqual(v1Only.ingaendeMoms, 20, 'CASE A V1-only -> deductible input VAT')
assertEqual(v1Only.momsNetto, 30, 'CASE A V1-only -> net VAT')

const v2NoDeduction = dashboardVat({
  transactions: [tx({ id: 'v2-none', source: 'vat_v2' })],
  journalRows: vatV2Rows('v2-none', 'none'),
  vatV2Snapshots: [
    vatV2Snapshot({
      transactionId: 'v2-none',
      deductionEntitlement: 'none',
    }),
  ],
})

assertEqual(v2NoDeduction.utgaendeMoms, 57, 'CASE B VAT V2 no deduction -> outgoing VAT')
assertEqual(v2NoDeduction.ingaendeMoms, 0, 'CASE B VAT V2 no deduction -> deductible input VAT')
assertEqual(v2NoDeduction.momsNetto, 57, 'CASE B VAT V2 no deduction -> payable VAT')

const v2FullDeduction = dashboardVat({
  transactions: [tx({ id: 'v2-full', source: 'vat_v2' })],
  journalRows: vatV2Rows('v2-full', 'full'),
  vatV2Snapshots: [
    vatV2Snapshot({
      transactionId: 'v2-full',
      deductionEntitlement: 'full',
    }),
  ],
})

assertEqual(v2FullDeduction.utgaendeMoms, 57, 'CASE C VAT V2 full deduction -> outgoing VAT')
assertEqual(v2FullDeduction.ingaendeMoms, 57, 'CASE C VAT V2 full deduction -> deductible input VAT')
assertEqual(v2FullDeduction.momsNetto, 0, 'CASE C VAT V2 full deduction -> net VAT')

const mixedFullYear = dashboardVat({
  transactions: [
    tx({ id: 'v1-q1-sale', date: '2026-01-20' }),
    tx({ id: 'v1-q1-purchase', date: '2026-03-01' }),
    tx({ id: 'v2-q3-none', source: 'vat_v2', date: '2026-08-15' }),
  ],
  journalRows: [
    row({ transactionId: 'v1-q1-sale', accountNumber: '2611', credit: 50, date: '2026-01-20' }),
    row({ transactionId: 'v1-q1-sale', accountNumber: '3010', credit: 200, date: '2026-01-20' }),
    row({ transactionId: 'v1-q1-sale', accountNumber: '1930', debit: 250, date: '2026-01-20' }),
    row({ transactionId: 'v1-q1-purchase', accountNumber: '2641', debit: 20, date: '2026-03-01' }),
    ...vatV2Rows('v2-q3-none', 'none'),
  ],
  vatV2Snapshots: [
    vatV2Snapshot({
      transactionId: 'v2-q3-none',
      deductionEntitlement: 'none',
    }),
  ],
})

assertEqual(mixedFullYear.utgaendeMoms, 107, 'CASE D mixed full-year -> outgoing VAT')
assertEqual(mixedFullYear.ingaendeMoms, 20, 'CASE D mixed full-year -> deductible input VAT')
assertEqual(mixedFullYear.momsNetto, 87, 'CASE D mixed full-year -> payable VAT')

const customerInvoicePayment = dashboardVat({
  transactions: [
    tx({ id: 'customer-invoice-payment', source: 'customer_invoice', date: '2026-10-13' }),
  ],
  journalRows: [
    row({ transactionId: 'customer-invoice-payment', accountNumber: '1930', debit: 1250, date: '2026-10-13' }),
    row({ transactionId: 'customer-invoice-payment', accountNumber: '3010', credit: 1000, date: '2026-10-13' }),
    row({ transactionId: 'customer-invoice-payment', accountNumber: '2611', credit: 250, date: '2026-10-13' }),
  ],
  vatV2Snapshots: [],
})

assertEqual(customerInvoicePayment.utgaendeMoms, 250, 'CASE D2 customer invoice -> outgoing VAT')
assertEqual(customerInvoicePayment.ingaendeMoms, 0, 'CASE D2 customer invoice -> deductible input VAT')
assertEqual(customerInvoicePayment.momsNetto, 250, 'CASE D2 customer invoice -> payable VAT')
assertEqual(customerInvoicePayment.momspliktigForsaljning25, 1000, 'CASE D2 customer invoice -> 25 percent base')

const correctedSafeWithdrawal = calculateDashboard(
  { '1930': 1000 },
  0,
  v2NoDeduction
)

assertEqual(
  correctedSafeWithdrawal.sakertUttag,
  943,
  'CASE E corrected VAT payable reduces safe withdrawal'
)

const blockedVat = dashboardVat({
  transactions: [tx({ id: 'legacy-reverse-charge' })],
  journalRows: [
    row({ transactionId: 'legacy-reverse-charge', accountNumber: '4535', debit: 228 }),
    row({ transactionId: 'legacy-reverse-charge', accountNumber: '2645', debit: 57 }),
    row({ transactionId: 'legacy-reverse-charge', accountNumber: '2614', credit: 57 }),
    row({ transactionId: 'legacy-reverse-charge', accountNumber: '1930', credit: 228 }),
  ],
  vatV2Snapshots: [],
})

assertEqual(blockedVat.manualReviewRequired, true, 'CASE F blocked VAT -> manual review')
assertEqual(blockedVat.momsNetto, 0, 'CASE F blocked VAT -> no invented VAT balance')

const blockedSafeWithdrawal = calculateDashboard(
  { '1930': 1000 },
  0,
  blockedVat
)

assertEqual(
  blockedSafeWithdrawal.sakertUttag,
  0,
  'CASE F blocked VAT -> safe withdrawal not presented as spendable'
)

for (const code of ['query_failed', 'invalid_loaded_scope'] as const) {
  let threw = false
  try {
    dashboardVatBreakdownFromReportResult({ status: 'blocked', report: null, errors: [{ code, message: 'Injected technical failure' }] })
  } catch { threw = true }
  assertEqual(threw, true, `KAN-78 ${code} must propagate as a load failure, never zero VAT`)
}

// KAN-70: use journal balances from the same synthetic rows as the VAT report.
function invoiceDashboard(rows: LoadedVatReportRows) {
  const balances: Record<string, number> = {}
  for (const entry of rows.journalRows) {
    balances[entry.account_number] = (balances[entry.account_number] ?? 0)
      + Number(entry.debit) - Number(entry.credit)
  }
  const reportResult = calculateVatReportFromLoadedRows({
    userId: USER_ID, startDate: FULL_YEAR_START, endDate: FULL_YEAR_END, rows,
  })
  const vat = dashboardVatBreakdownFromReportResult(reportResult)
  return { reportResult, vat, dashboard: calculateDashboard(balances, 30, vat) }
}

for (const { rate, account, vatKey, baseKey } of [
  { rate: 12, account: '2621', vatKey: 'utgaendeMoms12', baseKey: 'momspliktigForsaljning12' },
  { rate: 6, account: '2631', vatKey: 'utgaendeMoms6', baseKey: 'momspliktigForsaljning6' },
] as const) {
  const transactionId = `kan70-invoice-${rate}`
  const rows: LoadedVatReportRows = {
    transactions: [tx({ id: transactionId, source: 'customer_invoice' })],
    journalRows: [
      row({ transactionId, accountNumber: '1930', debit: 1000 + rate * 10 }),
      row({ transactionId, accountNumber: '3010', credit: 1000 }),
      row({ transactionId, accountNumber: account, credit: rate * 10 }),
    ],
    vatV2Snapshots: [],
  }
  const { reportResult, vat, dashboard } = invoiceDashboard(rows)
  const description = `KAN-70 ${rate}% customer invoice dashboard`
  assertEqual(reportResult.status, 'ready', `${description} -> ready`)
  assertEqual(vat[vatKey], rate * 10, `${description} -> rate-specific VAT`)
  assertEqual(vat[baseKey], 1000, `${description} -> rate-specific base`)
  assertEqual(vat.momspliktigForsaljning, 1000, `${description} -> total base`)
  assertEqual(dashboard.utgaendeMoms, rate * 10, `${description} -> outgoing VAT`)
  assertEqual(dashboard.ingaendeMoms, 0, `${description} -> input VAT`)
  assertEqual(dashboard.momsNetto, rate * 10, `${description} -> net VAT`)
  assertEqual(dashboard.intakter, 1000, `${description} -> revenue excludes VAT`)
  assertEqual(dashboard.bokfortResultat, 1000, `${description} -> booked result`)
  assertEqual(dashboard.momsManualReviewRequired, false, `${description} -> no review`)
}

// Consumer-boundary test only: a rejected document has no transaction/journal.
// This does not reverify RPC atomicity; KAN-63's existing SQL evidence covers it.
const rejectedInvoice = {
  id: 'kan70-rejected-invoice', netAmount: 1000, vatAmount: 250,
  vatStatus: 'registered', domesticSalesVatTreatment: 'small_business_exempt',
} as const
assertEqual(getCustomerInvoiceVatPolicy(rejectedInvoice).taxableAllowed, false,
  'KAN-70 exempt profile denies taxable invoice')
const noPostedInvoice: LoadedVatReportRows = {
  transactions: [], journalRows: [], vatV2Snapshots: [],
}
const rejectedDashboard = invoiceDashboard(noPostedInvoice)
assertEqual(rejectedDashboard.reportResult.status, 'ready', 'KAN-70 rejected document without journal -> ready empty report')
assertEqual(rejectedDashboard.dashboard.utgaendeMoms, 0, 'KAN-70 rejected document -> no outgoing VAT')
assertEqual(rejectedDashboard.dashboard.momsNetto, 0, 'KAN-70 rejected document -> no net VAT')
assertEqual(rejectedDashboard.dashboard.intakter, 0, 'KAN-70 rejected document -> no revenue')
assertEqual(rejectedDashboard.dashboard.bokfortResultat, 0, 'KAN-70 rejected document -> no result')
assertEqual(rejectedDashboard.dashboard.bankSaldo, 0, 'KAN-70 rejected document -> no bank movement')

// Already booked contradictory history must block the report, retain the
// journal-derived result and clearly require review, rather than disappear.
const inconsistentId = 'kan70-booked-inconsistent-invoice'
const inconsistentDashboard = invoiceDashboard({
  transactions: [tx({ id: inconsistentId, source: 'customer_invoice' })],
  journalRows: [
    row({ transactionId: inconsistentId, accountNumber: '1930', debit: 1250 }),
    row({ transactionId: inconsistentId, accountNumber: '3010', credit: 900 }),
    row({ transactionId: inconsistentId, accountNumber: '2611', credit: 250 }),
  ],
  vatV2Snapshots: [],
})
assertEqual(inconsistentDashboard.reportResult.status, 'blocked', 'KAN-70 contradictory invoice -> blocked report')
assertEqual(inconsistentDashboard.reportResult.report, null, 'KAN-70 contradictory invoice -> no valid report')
assertEqual(inconsistentDashboard.reportResult.errors.some(error =>
  error.aggregationErrors?.some(reason => reason.code === 'customer_invoice_voucher_inconsistent')
), true, 'KAN-70 contradictory invoice -> invoice-specific reason retained')
assertEqual(inconsistentDashboard.dashboard.momsManualReviewRequired, true, 'KAN-70 contradictory invoice -> dashboard review required')
assertEqual(Boolean(inconsistentDashboard.dashboard.momsManualReviewMessage?.includes('kundfaktura')), true,
  'KAN-70 contradictory invoice -> meaningful invoice review message')
assertEqual(inconsistentDashboard.dashboard.momsNetto, 0, 'KAN-70 contradictory invoice -> no invented VAT payable')
assertEqual(inconsistentDashboard.dashboard.bokfortResultat, 900, 'KAN-70 contradictory invoice -> booked result remains visible')
assertEqual(inconsistentDashboard.dashboard.sakertUttag, 0, 'KAN-70 contradictory invoice -> no spendable withdrawal')

console.log('\n-----------------------------------')
console.log(`Passed tests: ${passed}`)
console.log(`Failed tests: ${failed}`)
console.log('-----------------------------------\n')

if (failed > 0) {
  process.exitCode = 1
} else {
  console.log('Dashboard VAT tests passed.\n')
}
