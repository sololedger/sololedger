// Node 24. Lokalt läsprov. Inga nätverksanrop, kontouppgifter eller DB-skrivningar.
// En slutförd körning betyder att observationerna reproducerades vid 440aceb.
// Kontrollerna nedan är en revisionsnotering. De är inte acceptanskrav för en rättning.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { calculateVatReportFromLoadedRows } from '../../../src/lib/vatReportService.ts'
import { buildVatReportPresentation } from '../../../src/lib/vatReportPresentation.ts'
import { deriveVatSettlementReadModel, validateVatSettlementInput } from '../../../src/lib/vatSettlementUi.ts'
import { buildSieOpeningReview } from '../../../src/lib/sieOpeningReview.ts'
import { parseSieFile } from '../../../src/lib/sieParser.ts'
import { buildVatV2TransactionPreflight } from '../../../src/lib/vatTransactionPreflight.ts'
import { buildVatV2RuntimeBookingRequest } from '../../../src/lib/vatRuntimeBooking.ts'

// Kör bara den befintliga numeriska formateraren i minnet. Ingen webbläsarrendering.
const component = readFileSync(new URL('../../../src/components/Momsrapport.tsx', import.meta.url), 'utf8')
const snippet = component.match(/function fmt\(n: number\) \{[^\n]*\n[^\n]*\n\}/)?.[0]
assert(snippet && component.includes('fmt(currentVatReport.domesticSalesBase)') &&
  component.includes('fmt(row.amount)') && component.includes('fmt(currentVatReport.deductibleInputVat)'))
const fmt = runInNewContext('(' + stripTypeScriptTypes(snippet) + ')')

// Positivt = debet, negativt = kredit. Riktig rapportadapter för redan hämtade rader.
function calculate(vouchers, source = 'manual', date = '2026-12-29') {
  const userId = 'syntetisk'
  const transactions = vouchers.map((_, i) => ({
    id: 'v' + i, user_id: userId,
    source: source === 'sie_opening_balance' && i ? 'sie_import' : source,
    date: source === 'sie_opening_balance' && i ? '2027-01-02' : date,
    ...(source.startsWith('sie_') ? { import_batch_id: 'b', import_batch_status: 'completed' } : {}),
  }))
  const journalRows = vouchers.flatMap((voucher, i) => {
    assert.equal(Object.values(voucher).reduce((s, n) => s + Math.round(100 * n), 0), 0)
    return Object.entries(voucher).map(([account_number, n]) => ({
      user_id: userId, transaction_id: transactions[i].id, account_number, date: transactions[i].date,
      debit: Math.max(n, 0), credit: Math.max(-n, 0),
    }))
  })
  return calculateVatReportFromLoadedRows({
    userId, startDate: date.slice(0, 7) + '-01', endDate: date.slice(0, 7) + '-31',
    rows: { transactions, journalRows, vatV2Snapshots: [] },
  })
}
function view(...input) {
  const result = calculate(...input)
  assert.equal(result.status, 'ready')
  return buildVatReportPresentation(result.report)
}

const buy = { 6110: 1000, 2641: 250, 1930: -1250 }
const cancelBuy = { 6110: -1000, 2641: -250, 1930: 1250 }
const cancelSale = { 1930: -1250, 3010: 1000, 2611: 250 }
const credit = view([cancelBuy])
const reversal = view([cancelSale], 'customer_invoice')
assert.deepEqual([credit.fields['48'], credit.fields['49']], [-250, 250])
assert.deepEqual([reversal.fields['05'], reversal.fields['10'], reversal.fields['49']], [-1000, -250, -250])
const shown = [fmt(credit.deductibleInputVat), fmt(reversal.domesticSalesBase), fmt(reversal.ordinaryOutputRows[0].amount)]
assert.deepEqual(shown.map(x => x.replace(/\s/g, '')), ['250,00', '1000,00', '250,00'])
console.log('Separata rättelser. Ruta 48, 05, 10. Beräknat', [-250, -1000, -250], 'visat', shown)

const sixPercent = view(Array.from({ length: 100 }, () => ({ 1930: 125, 3010: -117.92, 2631: -7.08 })))
assert.deepEqual([sixPercent.fields['05'], sixPercent.fields['12']], [11800, 708])
console.log('100 direkta köp hos säljaren à 125 kr inkl. 6 %. Journalens försäljning 11 792, ruta 05', sixPercent.fields['05'])

// Skatteförfarandeförordningen 22 kap. 1 § och Skatteverkets fält 49.
// Det antagna avslutsbeloppet följer SQL-summan av de två momskontona.
// Ingen databasfunktion exekveras. Provet kör bara klientens spärr och restmodell.
function settle(output, input, grossSale, grossPurchase) {
  const v = view([
    { 1930: grossSale, 3010: -(grossSale - output), 2611: -output },
    { 1930: -grossPurchase, 6110: grossPurchase - input, 2641: input },
  ])
  const declared = Math.trunc(output) - Math.trunc(input)
  const period = { status: 'declared', source: 'sololedger', closing_amount: v.netVat }
  const before = deriveVatSettlementReadModel(period, [])
  const validation = validateVatSettlementInput({
    eventDate: '2027-02-12', todayIso: '2027-02-12', amountText: String(declared), remainingAmount: before.remainingAmount,
  })
  const remainder = validation.ok ? deriveVatSettlementReadModel(period, [{ amount: declared }]).remainingAmount : null
  console.log('Ruta 49', { output, input, declared, journal: v.netVat, accepted: validation.ok, remainder })
  return [declared, v.netVat, validation.ok, remainder]
}
assert.deepEqual(settle(25, 4.9, 125, 24.5), [21, 20.1, false, null])
assert.deepEqual(settle(25.9, 4, 129.5, 20), [21, 21.9, true, 0.9])

const netZero = view([buy, cancelBuy])
assert(Object.values(netZero.fields).every(n => n === 0))
console.log('Full rättelse inom perioden. Två 2641-rader, alla rutor noll. SQL-spärren bedöms separat i rapporten.')

// Innehåller en riktig syntetisk verifikation eftersom importen kräver det.
const parsed = parseSieFile([
  '#FLAGGA 0', '#SIETYP 4', '#FNAMN "Syntetisk firma"', '#ORGNR "000000-0000"', '#RAR 0 20270101 20271231',
  '#KONTO 1930 "Bank"', '#KONTO 2010 "Kapital"', '#KONTO 2018 "Insattning"', '#KONTO 2611 "Utgaende moms"',
  '#IB 0 1930 1250', '#IB 0 2010 -1000', '#IB 0 2611 -250',
  '#VER A 1 20270102 "Egen insattning"', '{', '#TRANS 1930 {} 100', '#TRANS 2018 {} -100', '}',
].join('\n'), { strictImport: true })
assert.deepEqual(parsed.errors, [])
assert.deepEqual(parsed.warnings, [])
assert.equal(parsed.verifications.length, 1)
const ib = buildSieOpeningReview(parsed)
assert.equal(ib.date, '2027-01-01')
assert.equal(ib.debit, ib.credit)
const opening = view([
  Object.fromEntries(ib.rows.map(r => [r.account_number, r.debit - r.credit])),
  Object.fromEntries(parsed.verifications[0].transactions.map(r => [r.accountNumber, r.amount])),
], 'sie_opening_balance', ib.date)
assert.deepEqual([opening.fields['05'], opening.fields['10'], opening.fields['49'], opening.historicalReviewRequired], [1000, 250, 250, false])
console.log('SIE, ingående balans och egen insättning, ingen ny försäljning. Ruta 05, 10, 49', opening.fields['05'], opening.fields['10'], opening.fields['49'])
const blocked = calculate([{ 4535: 1000, 1930: -1000, 2645: 250, 2614: -250 }], 'sie_import')
assert.equal(blocked.status, 'blocked')
assert.equal(blocked.errors[0].aggregationErrors[0].code, 'legacy_reverse_charge_ambiguous')
console.log('Kontroll. Importerad 2614/2645 utan säkert underlag stoppas.')

// 25 % av underlaget, avrundat i hela ören. Samma positiva halvöresregel
// som SQL round(numeric, 2), beräknad oberoende med heltalsaritmetik.
function foreign(acquisitionBaseAmount) {
  const date = '2026-12-29'
  const description = 'Syntetisk licens'
  const preflight = buildVatV2TransactionPreflight({
    companyProfile: {
      domesticSalesVatTreatment: 'taxable', vatRegistrationStatus: 'registered',
      foreignPurchaseReporting: 'required', vatPeriodType: 'quarter',
      vatReportingFrom: '2026-01-01', defaultDeductionEntitlement: 'full',
    },
    date, description, accountingCategoryId: 'programvaror', ordinaryAmount: '',
    transaction: {
      enabled: true, supplierCountry: 'IE', supplierVatCharged: 'no',
      purchaseClassification: 'software_subscription_service', acquisitionBaseAmount,
      calculationRate: 25, deductionEntitlement: 'full',
    },
  })
  const runtime = buildVatV2RuntimeBookingRequest({
    date, description, assessmentActive: true, transactionEvent: 'purchase', preflight,
    bookingReadiness: { status: 'ready_to_book', paymentRole: 'business_payment_account', paymentAccountNumber: '1930' },
  })
  return runtime
}
for (const [ore, observed] of [[22800, 57], [12814, 32.03], [12815, 32.04]]) {
  const runtime = foreign((ore / 100).toFixed(2))
  assert.equal(runtime.status, 'ready')
  const expected = Number((BigInt(ore) + 2n) / 4n) / 100
  const sent = runtime.request.treatment.outputVat.amount
  assert.equal(sent, observed)
  assert.equal(runtime.request.treatment.deductibleInputVat.amount, sent)
  assert.equal(sent === expected, ore !== 12814)
  console.log('EU-tjänst, 25 %, fullt avdrag', { base: ore / 100, expected, client: sent })
}
