import {
  aggregateVatReport,
  type VatReportJournalRowInput,
  type VatReportSnapshotInput,
  type VatReportTransactionInput,
} from '../src/lib/vatReportAggregation.ts'
import type { VatReportAggregationErrorCode } from '../src/lib/vatReportAggregation.ts'
import type { VatReturnField } from '../src/lib/vatDomain.ts'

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

function assertReady(
  input: {
    transactions: VatReportTransactionInput[]
    journalRows: VatReportJournalRowInput[]
    vatV2Snapshots: VatReportSnapshotInput[]
  },
  description: string
) {
  const result = aggregateVatReport(input)
  assertEqual(result.status, 'ready', `${description} -> ready`)

  if (result.status !== 'ready') {
    throw new Error(`${description} should have produced a VAT report.`)
  }

  return result.report
}

function assertBlocked(
  input: {
    transactions: VatReportTransactionInput[]
    journalRows: VatReportJournalRowInput[]
    vatV2Snapshots: VatReportSnapshotInput[]
  },
  code: VatReportAggregationErrorCode,
  description: string
) {
  const result = aggregateVatReport(input)
  assertEqual(result.status, 'blocked', `${description} -> blocked`)
  assertEqual(result.report, null, `${description} -> no report`)

  const hasCode =
    result.status === 'blocked' &&
    result.errors.some(error => error.code === code)

  assertEqual(hasCode, true, `${description} -> ${code}`)
}

function assertField(
  fields: Record<VatReturnField, number>,
  field: VatReturnField,
  expected: number,
  description: string
) {
  assertEqual(fields[field], expected, `${description} -> field ${field}`)
}

function tx(
  id: string,
  source: string | null = 'manual',
  importBatchStatus: string | null = null
): VatReportTransactionInput {
  return { id, source, importBatchStatus }
}

function row(
  transactionId: string,
  accountNumber: string,
  debit: number,
  credit: number,
  inReportPeriod = true
): VatReportJournalRowInput {
  return { transactionId, accountNumber, debit, credit, inReportPeriod }
}

function supportedVatV2Snapshot(input: {
  taxableBase?: number
  outputVat?: number
  deductibleInputVat?: number
  deductionEntitlement?: 'full' | 'none'
  acquisitionBaseField?: string
  outputVatReportField?: string
  deductibleInputVatReportField?: string | null
  treatmentCode?: string
  schemaVersion?: string
  journalPlanVersion?: string
  balanced?: boolean
}) {
  const taxableBase = input.taxableBase ?? 228
  const outputVat = input.outputVat ?? 57
  const deductionEntitlement = input.deductionEntitlement ?? 'full'
  const deductibleInputVat =
    input.deductibleInputVat ??
    (deductionEntitlement === 'full' ? outputVat : 0)
  const acquisitionBaseField = input.acquisitionBaseField ?? '21'
  const outputVatReportField = input.outputVatReportField ?? '30'
  const deductibleInputVatReportField =
    'deductibleInputVatReportField' in input
      ? input.deductibleInputVatReportField
      : deductionEntitlement === 'full'
      ? '48'
      : null

  return {
    schemaVersion: input.schemaVersion ?? 'vat-audit-snapshot-v1',
    journalPlanVersion: input.journalPlanVersion ?? 'vat-journal-plan-v1',
    treatmentCode: input.treatmentCode ?? 'EU_SERVICE_REVERSE_CHARGE',
    ruleVersion: 'vat-v2-kan18-first-slice',
    factsVersion: 'vat-facts-v1',
    vat: {
      taxableBase,
      calculationRate: 25,
      acquisitionBaseField,
      outputVat: {
        amount: outputVat,
        reportField: outputVatReportField,
      },
      deductibleInputVat: {
        amount: deductibleInputVat,
        reportField: deductibleInputVatReportField,
        entitlement: deductionEntitlement,
      },
    },
    reconciliation: {
      balanced: input.balanced ?? true,
      totalDebit: taxableBase + outputVat,
      totalCredit: taxableBase + outputVat,
      acquisitionBase: taxableBase,
      outputVat,
      deductibleInputVat,
      paymentPayable: taxableBase,
      acquisitionBaseField,
      outputVatReportField,
      deductibleInputVatReportField,
    },
  }
}

function vatV2Rows(transactionId: string, base = 228, vat = 57) {
  return [
    row(transactionId, '4535', base, 0),
    row(transactionId, '2645', vat, 0),
    row(transactionId, '2614', 0, vat),
    row(transactionId, '1930', 0, base),
  ]
}

function vatV2NoDeductionRows(transactionId: string, base = 228, vat = 57) {
  return [
    row(transactionId, '4535', base, 0),
    row(transactionId, '4535', vat, 0),
    row(transactionId, '2614', 0, vat),
    row(transactionId, '1930', 0, base),
  ]
}

console.log('\n=== SoloLedger VAT Report Aggregation Tests ===\n')

const legacyReverseChargeShape = aggregateVatReport({
  transactions: [tx('sie-reverse-charge-like', 'sie_import', 'completed')],
  journalRows: [
    row('sie-reverse-charge-like', '4535', 228, 0),
    row('sie-reverse-charge-like', '2645', 57, 0),
    row('sie-reverse-charge-like', '2614', 0, 57),
    row('sie-reverse-charge-like', '1930', 0, 228),
  ],
  vatV2Snapshots: [],
})

assertEqual(
  legacyReverseChargeShape.status,
  'blocked',
  'KAN-32 RED legacy/SIE reverse-charge-shaped 2614/2645 must not be inferred as domestic sale'
)

if (legacyReverseChargeShape.status === 'blocked') {
  assertEqual(
    legacyReverseChargeShape.errors.some(error => (
      error.code === 'legacy_reverse_charge_ambiguous'
    )),
    true,
    'KAN-32 RED legacy/SIE reverse-charge-shaped rows -> legacy_reverse_charge_ambiguous'
  )
}

assertBlocked(
  {
    transactions: [tx('undone-sie-reverse-charge-like', 'sie_import', 'undone')],
    journalRows: [
      row('undone-sie-reverse-charge-like', '4535', 100, 0),
      row('undone-sie-reverse-charge-like', '2645', 25, 0),
      row('undone-sie-reverse-charge-like', '2614', 0, 25),
      row('undone-sie-reverse-charge-like', '1930', 0, 100),
    ],
    vatV2Snapshots: [],
  },
  'legacy_reverse_charge_ambiguous',
  'KAN-32 undo original transaction from undone SIE batch'
)


assertBlocked(
  {
    transactions: [
      tx('undone-original-full-year', 'sie_import', 'undone'),
      tx('undone-correction-full-year', 'sie_import_undo', 'undone'),
    ],
    journalRows: [
      row('undone-original-full-year', '4535', 100, 0),
      row('undone-original-full-year', '2645', 25, 0),
      row('undone-original-full-year', '2614', 0, 25),
      row('undone-original-full-year', '1930', 0, 100),
      row('undone-correction-full-year', '1930', 100, 0),
      row('undone-correction-full-year', '2614', 25, 0),
      row('undone-correction-full-year', '2645', 0, 25),
      row('undone-correction-full-year', '4535', 0, 100),
    ],
    vatV2Snapshots: [],
  },
  'legacy_reverse_charge_ambiguous',
  'KAN-32 undo full-year dashboard shape with original and SIE undo'
)


assertBlocked(
  {
    transactions: [tx('other-completed-sie-reverse-charge-like', 'sie_import', 'completed')],
    journalRows: [
      row('other-completed-sie-reverse-charge-like', '4535', 100, 0),
      row('other-completed-sie-reverse-charge-like', '2645', 25, 0),
      row('other-completed-sie-reverse-charge-like', '2614', 0, 25),
      row('other-completed-sie-reverse-charge-like', '1930', 0, 100),
    ],
    vatV2Snapshots: [],
  },
  'legacy_reverse_charge_ambiguous',
  'KAN-32 other completed SIE batch still blocks'
)

const v1Only = assertReady(
  {
    transactions: [
      tx('v1-sale-25'),
      tx('v1-sale-12'),
      tx('v1-purchase'),
      tx('sie-sale-25', 'sie_import'),
      tx('sie-opening-input', 'sie_opening_balance'),
      tx('closing', 'vat_closing'),
    ],
    journalRows: [
      row('v1-sale-25', '2611', 0, 25),
      row('v1-sale-25', '3010', 0, 100),
      row('v1-sale-25', '1930', 125, 0),
      row('v1-sale-12', '2621', 0, 12),
      row('v1-sale-12', '3010', 0, 100),
      row('v1-sale-12', '1930', 112, 0),
      row('v1-purchase', '2641', 30, 0),
      row('sie-sale-25', '2611', 0, 50),
      row('sie-sale-25', '3010', 0, 200),
      row('sie-sale-25', '1930', 250, 0),
      row('sie-opening-input', '2641', 10, 0),
      row('closing', '2611', 25, 0),
      row('closing', '2650', 0, 25),
    ],
    vatV2Snapshots: [],
  },
  'CASE A VAT V1 only'
)

assertField(v1Only.fields, '05', 400, 'CASE A')
assertField(v1Only.fields, '10', 75, 'CASE A')
assertField(v1Only.fields, '11', 12, 'CASE A')
assertField(v1Only.fields, '12', 0, 'CASE A')
assertField(v1Only.fields, '48', 30, 'CASE A excludes opening VAT from period deduction')
assertField(v1Only.fields, '49', 57, 'CASE A excludes opening VAT from period net')
assertEqual(v1Only.historicalReviewRequired, true, 'CASE A opening VAT requires historical review')
assertEqual(v1Only.legacy.domesticSalesBase25, 300, 'CASE A -> 25 percent base')
assertEqual(v1Only.legacy.domesticSalesBase12, 100, 'CASE A -> 12 percent base')

for (const accountNumber of ['2614', '2624', '2634', '2645'] as const) {
  assertBlocked(
    {
      transactions: [tx(`legacy-${accountNumber}`, 'manual')],
      journalRows: [
        row(`legacy-${accountNumber}`, accountNumber, accountNumber === '2645' ? 25 : 0, accountNumber === '2645' ? 0 : 25),
        row(`legacy-${accountNumber}`, '1930', accountNumber === '2645' ? 0 : 25, accountNumber === '2645' ? 25 : 0),
      ],
      vatV2Snapshots: [],
    },
    'legacy_reverse_charge_ambiguous',
    `KAN-32 exact ${accountNumber} legacy reverse-charge indicator`
  )
}

const unknownSourceDefaultDeny = assertReady(
  {
    transactions: [
      tx('known-manual-sale', 'manual'),
      tx('historical-null-sale', null),
      tx('known-manual-purchase', 'manual'),
      tx('historical-null-purchase', null),
      tx('unknown-future-sale', 'future_business_source_not_classified'),
    ],
    journalRows: [
      row('known-manual-sale', '2611', 0, 25),
      row('known-manual-sale', '3010', 0, 100),
      row('known-manual-sale', '1930', 125, 0),
      row('known-manual-purchase', '2641', 10, 0),
      row('historical-null-sale', '2611', 0, 75),
      row('historical-null-sale', '3010', 0, 300),
      row('historical-null-sale', '1930', 375, 0),
      row('historical-null-purchase', '2641', 30, 0),
      row('unknown-future-sale', '2611', 0, 50),
      row('unknown-future-sale', '2641', 20, 0),
    ],
    vatV2Snapshots: [],
  },
  'CASE A1 unknown future source default-deny'
)

assertField(unknownSourceDefaultDeny.fields, '05', 400, 'CASE A1')
assertField(unknownSourceDefaultDeny.fields, '10', 100, 'CASE A1')
assertField(unknownSourceDefaultDeny.fields, '48', 40, 'CASE A1')
assertField(unknownSourceDefaultDeny.fields, '49', 60, 'CASE A1')

const controlledLifecycleRows = assertReady(
  {
    transactions: [
      tx('vat-closing-zero-net', 'vat_closing'),
      tx('vat-settlement-stray-vat', 'vat_settlement'),
      tx('tax-movement-stray-vat', 'tax_account_movement'),
      tx('fixed-asset-reclass-stray-vat', 'fixed_asset_reclassification'),
    ],
    journalRows: [
      row('vat-closing-zero-net', '2614', 57, 0),
      row('vat-closing-zero-net', '2645', 0, 57),
      row('vat-settlement-stray-vat', '2611', 0, 25),
      row('tax-movement-stray-vat', '2641', 25, 0),
      row('fixed-asset-reclass-stray-vat', '2611', 0, 125),
    ],
    vatV2Snapshots: [],
  },
  'CASE A2 controlled lifecycle sources'
)

assertField(controlledLifecycleRows.fields, '05', 0, 'CASE A2')
assertField(controlledLifecycleRows.fields, '10', 0, 'CASE A2')
assertField(controlledLifecycleRows.fields, '48', 0, 'CASE A2')
assertField(controlledLifecycleRows.fields, '49', 0, 'CASE A2')

const customerInvoiceSameYear = assertReady(
  {
    transactions: [tx('customer-invoice-payment', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-payment', '1930', 1250, 0),
      row('customer-invoice-payment', '3010', 0, 1000),
      row('customer-invoice-payment', '2611', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'CASE A3 customer invoice payment_same_year'
)

assertField(customerInvoiceSameYear.fields, '05', 1000, 'CASE A3')
assertField(customerInvoiceSameYear.fields, '10', 250, 'CASE A3')
assertField(customerInvoiceSameYear.fields, '49', 250, 'CASE A3')
assertEqual(customerInvoiceSameYear.legacy.domesticSalesBase25, 1000, 'CASE A3 -> 25 percent base')

const customerInvoiceRoundedBase = assertReady(
  {
    transactions: [tx('customer-invoice-rounded-base', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-rounded-base', '1930', 416.66, 0),
      row('customer-invoice-rounded-base', '3010', 0, 333.33),
      row('customer-invoice-rounded-base', '2611', 0, 83.33),
    ],
    vatV2Snapshots: [],
  },
  'CASE A3A customer invoice uses 3010 sales base instead of reverse-derived VAT base'
)

assertField(customerInvoiceRoundedBase.fields, '05', 333.33, 'CASE A3A')
assertField(customerInvoiceRoundedBase.fields, '10', 83.33, 'CASE A3A')
assertField(customerInvoiceRoundedBase.fields, '49', 83.33, 'CASE A3A')

const customerInvoiceSameYear12 = assertReady(
  {
    transactions: [tx('customer-invoice-payment-12', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-payment-12', '1930', 1120, 0),
      row('customer-invoice-payment-12', '3010', 0, 1000),
      row('customer-invoice-payment-12', '2621', 0, 120),
    ],
    vatV2Snapshots: [],
  },
  'CASE A3B customer invoice payment_same_year 12 percent'
)

assertField(customerInvoiceSameYear12.fields, '05', 1000, 'CASE A3B')
assertField(customerInvoiceSameYear12.fields, '11', 120, 'CASE A3B')
assertField(customerInvoiceSameYear12.fields, '49', 120, 'CASE A3B')
assertEqual(customerInvoiceSameYear12.legacy.domesticSalesBase12, 1000, 'CASE A3B -> 12 percent base')

const customerInvoiceSameYear6 = assertReady(
  {
    transactions: [tx('customer-invoice-payment-6', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-payment-6', '1930', 1060, 0),
      row('customer-invoice-payment-6', '3010', 0, 1000),
      row('customer-invoice-payment-6', '2631', 0, 60),
    ],
    vatV2Snapshots: [],
  },
  'CASE A3C customer invoice payment_same_year 6 percent'
)

assertField(customerInvoiceSameYear6.fields, '05', 1000, 'CASE A3C')
assertField(customerInvoiceSameYear6.fields, '12', 60, 'CASE A3C')
assertField(customerInvoiceSameYear6.fields, '49', 60, 'CASE A3C')
assertEqual(customerInvoiceSameYear6.legacy.domesticSalesBase6, 1000, 'CASE A3C -> 6 percent base')

const customerInvoiceYearEndReceivable = assertReady(
  {
    transactions: [tx('customer-invoice-receivable', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-receivable', '1510', 1250, 0),
      row('customer-invoice-receivable', '3010', 0, 1000),
      row('customer-invoice-receivable', '2611', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'CASE A4 customer invoice year_end_receivable'
)

assertField(customerInvoiceYearEndReceivable.fields, '05', 1000, 'CASE A4')
assertField(customerInvoiceYearEndReceivable.fields, '10', 250, 'CASE A4')
assertField(customerInvoiceYearEndReceivable.fields, '49', 250, 'CASE A4')

const customerInvoiceSettlement = assertReady(
  {
    transactions: [tx('customer-invoice-settlement', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-settlement', '1930', 1250, 0),
      row('customer-invoice-settlement', '1510', 0, 1250),
    ],
    vatV2Snapshots: [],
  },
  'CASE A5 customer invoice receivable_settlement'
)

assertField(customerInvoiceSettlement.fields, '05', 0, 'CASE A5')
assertField(customerInvoiceSettlement.fields, '10', 0, 'CASE A5')
assertField(customerInvoiceSettlement.fields, '49', 0, 'CASE A5')

const customerInvoiceYearEndAndLaterSettlement = assertReady(
  {
    transactions: [
      tx('customer-invoice-year-end', 'customer_invoice'),
      tx('customer-invoice-next-year-settlement', 'customer_invoice'),
    ],
    journalRows: [
      row('customer-invoice-year-end', '1510', 1250, 0, true),
      row('customer-invoice-year-end', '3010', 0, 1000, true),
      row('customer-invoice-year-end', '2611', 0, 250, true),
      row('customer-invoice-next-year-settlement', '1930', 1250, 0, false),
      row('customer-invoice-next-year-settlement', '1510', 0, 1250, false),
    ],
    vatV2Snapshots: [],
  },
  'CASE A6 customer invoice year-end with next-year settlement outside period'
)

assertField(customerInvoiceYearEndAndLaterSettlement.fields, '05', 1000, 'CASE A6')
assertField(customerInvoiceYearEndAndLaterSettlement.fields, '10', 250, 'CASE A6')
assertField(customerInvoiceYearEndAndLaterSettlement.fields, '49', 250, 'CASE A6')

const customerInvoiceReversal = assertReady(
  {
    transactions: [tx('customer-invoice-payment-reversal', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-payment-reversal', '1930', 0, 1250),
      row('customer-invoice-payment-reversal', '3010', 1000, 0),
      row('customer-invoice-payment-reversal', '2611', 250, 0),
    ],
    vatV2Snapshots: [],
  },
  'CASE A7 customer invoice payment_same_year_reversal'
)

assertField(customerInvoiceReversal.fields, '05', -1000, 'CASE A7')
assertField(customerInvoiceReversal.fields, '10', -250, 'CASE A7')
assertField(customerInvoiceReversal.fields, '49', -250, 'CASE A7')

const customerInvoiceCrossPeriodReversal = assertReady(
  {
    transactions: [
      tx('customer-invoice-original-outside-period', 'customer_invoice'),
      tx('customer-invoice-reversal-in-period', 'customer_invoice'),
    ],
    journalRows: [
      row('customer-invoice-original-outside-period', '1930', 1250, 0, false),
      row('customer-invoice-original-outside-period', '3010', 0, 1000, false),
      row('customer-invoice-original-outside-period', '2611', 0, 250, false),
      row('customer-invoice-reversal-in-period', '1930', 0, 1250, true),
      row('customer-invoice-reversal-in-period', '3010', 1000, 0, true),
      row('customer-invoice-reversal-in-period', '2611', 250, 0, true),
    ],
    vatV2Snapshots: [],
  },
  'CASE A7B customer invoice reversal across report boundary'
)

assertField(customerInvoiceCrossPeriodReversal.fields, '05', -1000, 'CASE A7B')
assertField(customerInvoiceCrossPeriodReversal.fields, '10', -250, 'CASE A7B')
assertField(customerInvoiceCrossPeriodReversal.fields, '49', -250, 'CASE A7B')

assertBlocked(
  {
    transactions: [tx('customer-invoice-input-vat', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-input-vat', '2641', 250, 0),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_vat_unsupported',
  'CASE A8 customer invoice input VAT is not silently inferred'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-lone-vat', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-lone-vat', '2611', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_voucher_inconsistent',
  'CASE A8B customer invoice lone VAT row blocks'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-wrong-sales-base', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-wrong-sales-base', '1930', 1250, 0),
      row('customer-invoice-wrong-sales-base', '3010', 0, 900),
      row('customer-invoice-wrong-sales-base', '2611', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_voucher_inconsistent',
  'CASE A8C customer invoice mismatched sales base blocks'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-wrong-counter-account', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-wrong-counter-account', '1910', 1250, 0),
      row('customer-invoice-wrong-counter-account', '3010', 0, 1000),
      row('customer-invoice-wrong-counter-account', '2611', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_voucher_inconsistent',
  'CASE A8D customer invoice missing 1930/1510 counter account blocks'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-mixed-counter-account', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-mixed-counter-account', '1930', 625, 0),
      row('customer-invoice-mixed-counter-account', '1510', 625, 0),
      row('customer-invoice-mixed-counter-account', '3010', 0, 1000),
      row('customer-invoice-mixed-counter-account', '2611', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_voucher_inconsistent',
  'CASE A8E customer invoice split 1930/1510 counter account blocks'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-reverse-charge', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-reverse-charge', '2614', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_vat_unsupported',
  'CASE A9 customer invoice reverse-charge indicator is not silently inferred'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-2650-2641', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-2650-2641', '2650', 0, 250),
      row('customer-invoice-2650-2641', '2641', 250, 0),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_vat_unsupported',
  'CASE A10 customer invoice 265x with input VAT blocks before settlement skip'
)

assertBlocked(
  {
    transactions: [tx('customer-invoice-2650-2614', 'customer_invoice')],
    journalRows: [
      row('customer-invoice-2650-2614', '2650', 0, 250),
      row('customer-invoice-2650-2614', '2614', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'customer_invoice_vat_unsupported',
  'CASE A11 customer invoice 265x with reverse-charge output blocks before settlement skip'
)

assertBlocked(
  {
    transactions: [tx('legacy-2650-2614', 'manual')],
    journalRows: [
      row('legacy-2650-2614', '2650', 0, 250),
      row('legacy-2650-2614', '2614', 0, 250),
    ],
    vatV2Snapshots: [],
  },
  'legacy_reverse_charge_ambiguous',
  'CASE A12 legacy 265x with reverse-charge indicator blocks before settlement skip'
)

const v2Only = assertReady(
  {
    transactions: [tx('v2-1', 'vat_v2')],
    journalRows: vatV2Rows('v2-1'),
    vatV2Snapshots: [
      { transactionId: 'v2-1', snapshot: supportedVatV2Snapshot({}) },
    ],
  },
  'CASE B VAT V2 only'
)

assertField(v2Only.fields, '21', 228, 'CASE B')
assertField(v2Only.fields, '30', 57, 'CASE B')
assertField(v2Only.fields, '48', 57, 'CASE B')
assertField(v2Only.fields, '05', 0, 'CASE B')
assertField(v2Only.fields, '10', 0, 'CASE B')
assertField(v2Only.fields, '49', 0, 'CASE B')
assertEqual(v2Only.legacy.outputVat25, 0, 'CASE B -> 2614 not counted as legacy output')
assertEqual(v2Only.legacy.inputVat, 0, 'CASE B -> 2645 not counted as legacy input')

const v2NoDeduction = assertReady(
  {
    transactions: [tx('v2-none', 'vat_v2')],
    journalRows: vatV2NoDeductionRows('v2-none'),
    vatV2Snapshots: [
      {
        transactionId: 'v2-none',
        snapshot: supportedVatV2Snapshot({
          deductionEntitlement: 'none',
        }),
      },
    ],
  },
  'CASE B2 VAT V2 no deduction'
)

assertField(v2NoDeduction.fields, '21', 228, 'CASE B2')
assertField(v2NoDeduction.fields, '30', 57, 'CASE B2')
assertField(v2NoDeduction.fields, '48', 0, 'CASE B2')
assertField(v2NoDeduction.fields, '49', 57, 'CASE B2')
assertEqual(v2NoDeduction.legacy.outputVat25, 0, 'CASE B2 -> 2614 not counted as legacy output')
assertEqual(v2NoDeduction.legacy.inputVat, 0, 'CASE B2 -> no legacy input VAT')

const mixed = assertReady(
  {
    transactions: [
      tx('v1-sale-25'),
      tx('v1-purchase'),
      tx('v2-1', 'vat_v2'),
    ],
    journalRows: [
      row('v1-sale-25', '2611', 0, 50),
      row('v1-sale-25', '3010', 0, 200),
      row('v1-sale-25', '1930', 250, 0),
      row('v1-purchase', '2641', 20, 0),
      ...vatV2Rows('v2-1'),
    ],
    vatV2Snapshots: [
      { transactionId: 'v2-1', snapshot: supportedVatV2Snapshot({}) },
    ],
  },
  'CASE C mixed V1 and VAT V2'
)

assertField(mixed.fields, '05', 200, 'CASE C')
assertField(mixed.fields, '10', 50, 'CASE C')
assertField(mixed.fields, '21', 228, 'CASE C')
assertField(mixed.fields, '30', 57, 'CASE C')
assertField(mixed.fields, '48', 77, 'CASE C')
assertField(mixed.fields, '49', 30, 'CASE C')
assertEqual(mixed.legacy.inputVat, 20, 'CASE C -> legacy input VAT preserved')
assertEqual(mixed.legacy.outputVat25, 50, 'CASE C -> VAT V2 2614 does not leak to field 10')

const multipleV2 = assertReady(
  {
    transactions: [tx('v2-1', 'vat_v2'), tx('v2-2', 'vat_v2')],
    journalRows: [
      ...vatV2Rows('v2-1', 228, 57),
      ...vatV2Rows('v2-2', 100, 25),
    ],
    vatV2Snapshots: [
      { transactionId: 'v2-1', snapshot: supportedVatV2Snapshot({}) },
      {
        transactionId: 'v2-2',
        snapshot: supportedVatV2Snapshot({
          taxableBase: 100,
          outputVat: 25,
          deductibleInputVat: 25,
        }),
      },
    ],
  },
  'CASE D multiple VAT V2'
)

assertField(multipleV2.fields, '21', 328, 'CASE D')
assertField(multipleV2.fields, '30', 82, 'CASE D')
assertField(multipleV2.fields, '48', 82, 'CASE D')
assertField(multipleV2.fields, '05', 0, 'CASE D')
assertField(multipleV2.fields, '10', 0, 'CASE D')
assertField(multipleV2.fields, '49', 0, 'CASE D')

assertBlocked(
  {
    transactions: [tx('v2-malformed', 'vat_v2')],
    journalRows: vatV2Rows('v2-malformed'),
    vatV2Snapshots: [
      {
        transactionId: 'v2-malformed',
        snapshot: {
          ...supportedVatV2Snapshot({}),
          vat: undefined,
        },
      },
    ],
  },
  'vat_v2_snapshot_malformed',
  'CASE E malformed missing VAT object'
)

assertBlocked(
  {
    transactions: [tx('v2-invalid-field', 'vat_v2')],
    journalRows: vatV2Rows('v2-invalid-field'),
    vatV2Snapshots: [
      {
        transactionId: 'v2-invalid-field',
        snapshot: supportedVatV2Snapshot({ acquisitionBaseField: '05' }),
      },
    ],
  },
  'vat_v2_snapshot_unsupported',
  'CASE E invalid report field'
)

assertBlocked(
  {
    transactions: [tx('v2-unbalanced', 'vat_v2')],
    journalRows: vatV2Rows('v2-unbalanced'),
    vatV2Snapshots: [
      {
        transactionId: 'v2-unbalanced',
        snapshot: supportedVatV2Snapshot({ balanced: false }),
      },
    ],
  },
  'vat_v2_snapshot_inconsistent',
  'CASE E inconsistent reconciliation'
)

assertBlocked(
  {
    transactions: [tx('v2-unsupported', 'vat_v2')],
    journalRows: vatV2Rows('v2-unsupported'),
    vatV2Snapshots: [
      {
        transactionId: 'v2-unsupported',
        snapshot: supportedVatV2Snapshot({
          treatmentCode: 'EU_GOODS_ACQUISITION',
        }),
      },
    ],
  },
  'vat_v2_snapshot_unsupported',
  'CASE E unsupported treatment'
)

assertBlocked(
  {
    transactions: [tx('v2-no-snapshot', 'vat_v2')],
    journalRows: vatV2Rows('v2-no-snapshot'),
    vatV2Snapshots: [],
  },
  'vat_v2_snapshot_missing',
  'CASE F VAT V2 without valid snapshot'
)

const netEffect = assertReady(
  {
    transactions: [tx('v2-net', 'vat_v2')],
    journalRows: vatV2Rows('v2-net'),
    vatV2Snapshots: [
      { transactionId: 'v2-net', snapshot: supportedVatV2Snapshot({}) },
    ],
  },
  'CASE G VAT V2 net effect'
)

assertField(netEffect.fields, '30', 57, 'CASE G')
assertField(netEffect.fields, '48', 57, 'CASE G')
assertField(netEffect.fields, '49', 0, 'CASE G')

console.log('\n-----------------------------------')
console.log(`Passed tests: ${passed}`)
console.log(`Failed tests: ${failed}`)
console.log('-----------------------------------\n')

if (failed > 0) {
  process.exitCode = 1
} else {
  console.log('All VAT report aggregation tests passed.\n')
}
