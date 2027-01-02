import { isCustomerInvoiceReviewedRequest, parseCustomerInvoiceReview, parseCustomerInvoiceReceivablesReview, type CustomerInvoiceReviewInput } from './customerInvoiceReview'
import { parseFixedAssetBookingReview, type FixedAssetReviewInput } from './fixedAssetBookingReview'
import { parseForeignBookingReview, type ForeignReviewInput } from './foreignBookingReview'
import { parsePeriodizedBookingReview, type PeriodizedReviewInput } from './periodizedBookingReview'
import type { PurchaseBookingAttempt } from './purchaseBookingAttempt'
import { parseOrdinaryBookingReview, type OrdinaryReviewInput } from './ordinaryBookingReview'
import { requireProfileContext } from './profileContext'
import { calculateCumulativeNeResult, calculateNeReport } from './neCalculation'
import { parseResultClosingReview } from './resultClosingReview'
import { verifiedProfileRpc } from './profileWriteGuard'
import { submitStandardBookingAttempt, parseStandardBookingReceipt, StandardBookingSubmissionError, type StandardBookingAttempt } from './standardBookingAttempt'
import { parseStandardBookingAmount } from './standardBookingAmount'
import { supabase } from './supabaseClient'
import { parseNeSalesSummary, unavailableNeSalesClassification } from './neSalesClassification'
import type { PaymentAccountRole } from './paymentAccountRoles'
import type { VatTreatment } from './vatDomain'
import type { VatV2BusinessFacts } from './vatBusinessFacts'
import { buildVatAuditSnapshot } from './vatAuditSnapshot'
import { buildVatJournalPlan } from './vatJournalPlan'
import { buildDeclareVatPeriodRpcArgs } from './vatDeclarationRpc'
import {
  RECORD_VAT_SETTLEMENT_RPC_NAME,
  TAX_ACCOUNT_EVENT_PERIOD_FILTER_COLUMN,
  TAX_ACCOUNT_EVENT_SELECT_COLUMNS,
  TAX_ACCOUNT_EVENT_USER_FILTER_COLUMN,
  buildRecordVatSettlementRpcArgs,
} from './vatSettlementRpc'
import { createVatSettlementSubmissionError } from './vatSettlementErrors'
import { createVatV2RuntimeBookingSubmissionError } from './vatRuntimeBooking'
import {
  RECORD_TAX_ACCOUNT_MOVEMENT_RPC_NAME,
  TAX_ACCOUNT_MOVEMENT_PERIOD_FILTER_COLUMN,
  TAX_ACCOUNT_MOVEMENT_SELECT_COLUMNS,
  TAX_ACCOUNT_MOVEMENT_USER_FILTER_COLUMN,
  buildRecordTaxAccountMovementRpcArgs,
} from './taxAccountMovementRpc'
import { createTaxAccountMovementSubmissionError } from './taxAccountMovementErrors'
import {
  isInputVatAccount,
  isLegacyReverseChargeVatIndicator,
  isLegacyVatInferenceTransaction,
  isOutputVatAccount,
  isSettlementAccount,
  legacyVatRateForAccount,
} from './legacyVatInference.ts'
import {
  fetchAllRows,
  fetchAllRowsByChunks,
  type FetchAllRangeQuery,
} from './supabaseFetchAll'
import { readFixedAssetGroupPlan } from './fixedAssets'
import type {
  FixedAsset,
  FixedAssetAcquisitionInput,
  FixedAssetAcquisitionResult,
  FixedAssetDepreciationResult,
  FixedAssetDepreciationRun,
  FixedAssetTaxRuleParameters,
} from './fixedAssets'

// Hjälpfunktion för att hämta användarens ID på ett 100% skottsäkert och server-verifierat sätt
// Exporterad så sieImport.ts kan återanvända den istället för att duplicera logiken.
export async function getUserId() {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error("Ingen giltig eller inloggad användare hittades.")
  return user.id
}

interface BookTransactionInput {
  idempotency_key: string
  ne_sales_basis?: 'small_business_exempt'
  ne_sales_basis_confirmed?: boolean
  date: string
  description: string
  amount: number
  type: string
  vat_rate?: number | null
  input_vat_deduction_entitlement?: 'profile_default' | 'full' | 'none' | null
  file_url?: string | null
}

interface AccountBalanceRpcRow {
  account_number: string
  balance: number | string | null
}

type AccountingSupabaseFilterQuery<T> = FetchAllRangeQuery<T> & {
  eq(column: string, value: unknown): AccountingSupabaseFilterQuery<T>
  gte(column: string, value: string): AccountingSupabaseFilterQuery<T>
  lte(column: string, value: string): AccountingSupabaseFilterQuery<T>
  like(column: string, value: string): AccountingSupabaseFilterQuery<T>
  in(column: string, values: string[]): AccountingSupabaseFilterQuery<T>
}

type AccountingSupabaseQuery = {
  select(
    columns: string,
    options?: { count?: 'exact' }
  ): AccountingSupabaseFilterQuery<unknown>
}

type AccountingSupabaseClient = {
  from(table: string): AccountingSupabaseQuery
}

interface MomsBreakdownPeriodVatRow {
  account_number: string
  transaction_id: string
}

interface MomsBreakdownJournalRow {
  account_number: string
  debit: number | string | null
  credit: number | string | null
  transaction_id: string
  date: string
}

interface MomsBreakdownTransactionRow {
  id: string
  source: string | null
  import_batch_id: string | null
}

interface MomsBreakdownImportBatchRow {
  id: string
  status: string | null
}

function normalizeAccountBalanceRows(
  rows: AccountBalanceRpcRow[] | null | undefined,
  options: { balanceSheetOnly?: boolean } = {}
) {
  const balances: Record<string, number> = {}

  for (const row of rows ?? []) {
    const acc = row.account_number.toString()

    if (
      options.balanceSheetOnly === true &&
      !acc.startsWith('1') &&
      !acc.startsWith('2')
    ) {
      continue
    }

    balances[acc] = Number(row.balance ?? 0)
  }

  return balances
}

export async function previewOrdinaryBooking(input: OrdinaryReviewInput, expectedOwner: string) {
  const ticket = requireProfileContext()
  const { userId, rpc } = await verifiedProfileRpc()
  if (userId !== expectedOwner) throw new Error('Inloggningen har ändrats. Granska bokföringen igen.')
  const { data, error } = await rpc('preview_ordinary_booking', { p_payload: input })
  requireProfileContext(ticket)
  if (error) throw new Error('Granskningen kunde inte hämtas. Ingen bokning skickades. ' + (error.message ?? 'Försök igen senare.'))
  return parseOrdinaryBookingReview(data, userId, input)
}

export async function previewPeriodizedBooking(input: PeriodizedReviewInput, expectedOwner: string) {
  const ticket = requireProfileContext()
  const { userId, rpc } = await verifiedProfileRpc()
  if (userId !== expectedOwner) throw new Error('Inloggningen har ändrats. Granska bokföringen igen.')
  const { data, error } = await rpc('preview_periodized_booking', { p_payload: input })
  requireProfileContext(ticket)
  if (error) throw new Error('Granskningen kunde inte hämtas. Ingen bokning skickades. ' + (error.message ?? 'Försök igen senare.'))
  return parsePeriodizedBookingReview(data, userId, input)
}

export async function previewForeignBooking(input: ForeignReviewInput, expectedOwner: string) {
  const ticket = requireProfileContext()
  const { userId, rpc } = await verifiedProfileRpc()
  if (userId !== expectedOwner) throw new Error('Inloggningen har ändrats. Granska bokföringen igen.')
  const { data, error } = await rpc('preview_foreign_booking', { p_payload: input })
  requireProfileContext(ticket)
  if (error) throw new Error('Granskningen kunde inte hämtas. Ingen bokning skickades. ' + (error.message ?? 'Försök igen senare.'))
  return parseForeignBookingReview(data, userId, input)
}

export async function previewFixedAssetAcquisition(input: FixedAssetReviewInput, expectedOwner: string) {
  const ticket = requireProfileContext()
  const { userId, rpc } = await verifiedProfileRpc()
  if (userId !== expectedOwner) throw new Error('Inloggningen har ändrats. Granska inventarieköpet igen.')
  const { data, error } = await rpc('preview_fixed_asset_acquisition', { p_payload: input })
  requireProfileContext(ticket)
  if (error) throw new Error('Granskningen kunde inte hämtas. Ingen bokning skickades. ' + (error.message ?? 'Försök igen senare.'))
  return parseFixedAssetBookingReview(data, userId, input)
}

export async function bookStandardBookingAttempt(attempt: StandardBookingAttempt) {
  const { userId, rpc } = await verifiedProfileRpc()
  if (userId !== attempt.userId) throw new Error('Bokningsförsöket tillhör en annan användare.')
  await requireStandardBookingProtocol()
  // Submit the saved payload verbatim: no current profile/account normalization on replay.
  return submitStandardBookingAttempt(attempt, (name, args) => rpc(name, args))
}

async function requireStandardBookingProtocol() {
  const { data, error } = await supabase.rpc('get_standard_booking_protocol')
  if (error || data !== 1) {
    throw new Error('Databasens skydd för bokningsförsök kunde inte verifieras. Ingen ny bokning skickades. Behåll det sparade försöket och försök igen senare.')
  }
}

export async function bookTransaction(tx: BookTransactionInput) {
  const amount = parseStandardBookingAmount(tx.amount)
  const { rpc } = await verifiedProfileRpc()
  await requireStandardBookingProtocol()

  // Hela den vanliga bokningen sker nu atomärt i databasen:
  // transaction + ver_nr + journal_entries skapas i samma PostgreSQL-transaktion.
  // Om något steg misslyckas rullas allt tillbaka.
  const payload = {
    idempotency_key: tx.idempotency_key,
    ne_sales_basis: tx.ne_sales_basis ?? null,
    ne_sales_basis_confirmed: tx.ne_sales_basis_confirmed ?? false,
    date: tx.date,
    description: tx.description,
    amount,
    type: tx.type,
    vat_rate: tx.vat_rate ?? 0,
    input_vat_deduction_entitlement:
      tx.input_vat_deduction_entitlement ?? 'profile_default',
    file_url: tx.file_url ?? null,
  }

  const { data, error } = await rpc('book_transaction_atomic', {
    p_payload: payload,
  })

  if (error) {
    throw new StandardBookingSubmissionError(false)
  }

  parseStandardBookingReceipt(data, 'ordinary')

  return {
    success: true,
    transactionId: data.transaction_id as string,
    verNr: Number(data.ver_nr),
  }
}

export interface BookVatV2EuServiceReverseChargeInput {
  date: string
  description: string
  treatment: VatTreatment
  businessFacts: VatV2BusinessFacts
  paymentAccountNumber: string
  paymentRole: PaymentAccountRole
  idempotencyKey: string
  fileUrl?: string | null
}

export interface BookVatV2EuServiceReverseChargeResult {
  success: true
  idempotentReplay: boolean
  transactionId: string
  verNr: number
  vatAuditSnapshotId: string
}

export type CustomerInvoiceVatTreatment = 'taxable' | 'exempt' | 'unknown'

export interface CreateCustomerInvoiceInput {
  invoiceNumber: string
  customerName: string
  invoiceDate: string
  serviceDate: string
  dueDate: string
  grossAmount: number
  vatTreatment: CustomerInvoiceVatTreatment
  vatRate?: number | null
  attachmentUrl?: string | null
}

export interface UpdateCustomerInvoiceInput extends CreateCustomerInvoiceInput {
  invoiceId: string
}

export interface CustomerInvoiceRpcResult {
  success: true
  idempotentReplay?: boolean
  invoiceId: string
  bookingId?: string
  transactionId?: string
  verNr?: number
  bookingKind?: string
  paymentStatus?: string
}

export type CustomerInvoicePaymentStatus = 'unpaid' | 'paid' | 'cancelled'
export type CustomerInvoiceBookingKind =
  | 'payment_same_year'
  | 'year_end_receivable'
  | 'receivable_settlement'
  | 'payment_same_year_reversal'
  | 'receivable_settlement_reversal'
  | 'historical_payment_same_year'

export interface CustomerInvoiceBooking {
  id: string
  invoiceId: string
  transactionId: string
  bookingKind: CustomerInvoiceBookingKind
  bookingDate: string
  fiscalYear: number
  grossAmount: number
  netAmount: number
  vatAmount: number
  reversesBookingId: string | null
}

export interface CustomerInvoice {
  id: string
  invoiceNumber: string
  customerName: string
  invoiceDate: string
  serviceDate: string
  dueDate: string
  grossAmount: number
  netAmount: number | null
  vatAmount: number | null
  vatRate: number | null
  vatTreatment: CustomerInvoiceVatTreatment
  paymentStatus: CustomerInvoicePaymentStatus
  paidAt: string | null
  attachmentUrl: string | null
  bookings: CustomerInvoiceBooking[]
}

interface FixedAssetRow {
  audit_snapshot?: unknown
  id: string
  acquisition_transaction_id: string
  acquisition_date: string
  fiscal_year: number
  name: string
  supplier_country: string
  connection_assessment: 'standalone' | 'connected'
  acquisition_group_id: string | null
  payment_account_role: PaymentAccountRole
  payment_account_number: string
  vat_deduction_entitlement: 'full' | 'none'
  taxable_base_amount: number | string
  supplier_vat_amount: number | string
  deductible_vat_amount: number | string
  non_deductible_vat_amount: number | string
  threshold_basis_amount: number | string
  naturally_connected: boolean
  connected_acquisition_key: string | null
  useful_life_answer: 'max_three_years' | 'more_than_three_years_or_unknown' | null
  decision_type:
    | 'immediate_expense_small_value'
    | 'immediate_expense_short_life'
    | 'capitalized'
  status: 'expensed' | 'active' | 'retired'
  expensed_amount: number | string
  capitalized_amount: number | string
  rule_year: number
  rule_version: string
  price_base_amount: number | string
  half_price_base_amount: number | string
  retired_at: string | null
  created_at: string
}

interface FixedAssetDepreciationRunRow {
  id: string
  fiscal_year: number
  transaction_id: string
  basis_amount: number | string
  depreciation_amount: number | string
  method: 'k1_main_rule_30_percent' | 'k1_half_pbb_full_writeoff'
  full_writeoff_applied: boolean
  rule_year: number
  rule_version: string
  price_base_amount: number | string
  half_price_base_amount: number | string
  created_at: string
}

type CustomerInvoiceRpcResponse = {
  success?: unknown
  idempotent_replay?: unknown
  invoice_id?: unknown
  booking_id?: unknown
  transaction_id?: unknown
  ver_nr?: unknown
  booking_kind?: unknown
  payment_status?: unknown
}

type CustomerInvoiceRow = {
  id: string
  invoice_number: string
  customer_name: string
  invoice_date: string
  service_date: string
  due_date: string
  gross_amount: number | string
  net_amount: number | string | null
  vat_amount: number | string | null
  vat_rate: number | string | null
  vat_treatment: CustomerInvoiceVatTreatment
  payment_status: CustomerInvoicePaymentStatus
  paid_at: string | null
  attachment_url: string | null
}

type CustomerInvoiceBookingRow = {
  id: string
  invoice_id: string
  transaction_id: string
  booking_kind: CustomerInvoiceBookingKind
  booking_date: string
  fiscal_year: number | string
  gross_amount: number | string
  net_amount: number | string
  vat_amount: number | string
  reverses_booking_id: string | null
}

function mapCustomerInvoiceRpcResult(data: CustomerInvoiceRpcResponse | null): CustomerInvoiceRpcResult {
  if (!data?.success) {
    throw new Error('Kundfakturaåtgärden misslyckades av okänd anledning.')
  }

  return {
    success: true,
    idempotentReplay: data.idempotent_replay === true,
    invoiceId: String(data.invoice_id),
    bookingId: data.booking_id == null ? undefined : String(data.booking_id),
    transactionId: data.transaction_id == null ? undefined : String(data.transaction_id),
    verNr: data.ver_nr == null ? undefined : Number(data.ver_nr),
    bookingKind: data.booking_kind == null ? undefined : String(data.booking_kind),
    paymentStatus: data.payment_status == null ? undefined : String(data.payment_status),
  }
}

function mapCustomerInvoiceBooking(row: CustomerInvoiceBookingRow): CustomerInvoiceBooking {
  return {
    id: row.id,
    invoiceId: row.invoice_id,
    transactionId: row.transaction_id,
    bookingKind: row.booking_kind,
    bookingDate: row.booking_date,
    fiscalYear: Number(row.fiscal_year),
    grossAmount: Number(row.gross_amount),
    netAmount: Number(row.net_amount),
    vatAmount: Number(row.vat_amount),
    reversesBookingId: row.reverses_booking_id,
  }
}

function mapCustomerInvoice(
  row: CustomerInvoiceRow,
  bookingsByInvoiceId: Map<string, CustomerInvoiceBooking[]>
): CustomerInvoice {
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    customerName: row.customer_name,
    invoiceDate: row.invoice_date,
    serviceDate: row.service_date,
    dueDate: row.due_date,
    grossAmount: Number(row.gross_amount),
    netAmount: row.net_amount == null ? null : Number(row.net_amount),
    vatAmount: row.vat_amount == null ? null : Number(row.vat_amount),
    vatRate: row.vat_rate == null ? null : Number(row.vat_rate),
    vatTreatment: row.vat_treatment,
    paymentStatus: row.payment_status,
    paidAt: row.paid_at,
    attachmentUrl: row.attachment_url,
    bookings: bookingsByInvoiceId.get(row.id) ?? [],
  }
}

export async function createCustomerInvoice(
  input: CreateCustomerInvoiceInput
): Promise<CustomerInvoiceRpcResult> {
  const { rpc } = await verifiedProfileRpc()

  const { data, error } = await rpc('create_customer_invoice_atomic', {
    p_payload: {
      invoice_number: input.invoiceNumber,
      customer_name: input.customerName,
      customer_country: 'SE',
      currency: 'SEK',
      invoice_date: input.invoiceDate,
      service_date: input.serviceDate,
      due_date: input.dueDate,
      gross_amount: input.grossAmount,
      vat_treatment: input.vatTreatment,
      vat_rate: input.vatRate ?? null,
      attachment_url: input.attachmentUrl ?? null,
    },
  })

  if (error) {
    throw new Error('Kundfakturan kunde inte registreras: ' + error.message)
  }

  return mapCustomerInvoiceRpcResult(data)
}

export function buildCustomerInvoicePayload(input: CreateCustomerInvoiceInput) {
  return {
    invoice_number: input.invoiceNumber, customer_name: input.customerName, customer_country: 'SE', currency: 'SEK',
    invoice_date: input.invoiceDate, service_date: input.serviceDate, due_date: input.dueDate,
    gross_amount: input.grossAmount, vat_treatment: input.vatTreatment, vat_rate: input.vatRate ?? null,
    attachment_url: input.attachmentUrl ?? null,
  }
}

export async function previewCustomerInvoiceReceivables(ids:string[],year:number,expectedOwner:string) {
 const ticket=requireProfileContext(),{userId,rpc}=await verifiedProfileRpc()
 if(userId!==expectedOwner)throw new Error('Inloggningen har ändrats. Granska igen.')
 const{data,error}=await rpc('preview_customer_invoice_receivables',{p_invoice_ids:ids,p_fiscal_year:year})
 requireProfileContext(ticket)
 if(error)throw new Error('Kundfordringarna kunde inte granskas. '+error.message)
 return parseCustomerInvoiceReceivablesReview(data,userId,ids,year)
}
export async function getCustomerInvoiceReviewReceipt(args:Record<string,unknown>) {
 const ticket=requireProfileContext(),{rpc}=await verifiedProfileRpc()
 const{data,error}=await rpc('get_customer_invoice_review_receipt',{p_action:'book_customer_invoice_year_end_receivable_atomic',p_args:args})
 requireProfileContext(ticket)
 if(error)throw new Error('Kvittot kunde inte kontrolleras. Det osäkra försöket behålls.')
 return data as unknown
}

export async function previewCustomerInvoiceReview(input: CustomerInvoiceReviewInput, expectedOwner: string) {
 const ticket = requireProfileContext()
 const { userId, rpc } = await verifiedProfileRpc()
 if (userId !== expectedOwner) throw new Error('Inloggningen har ändrats. Granska igen.')
 const { data, error } = await rpc('preview_customer_invoice_review', { p_action: input.action, p_args: input.args })
 requireProfileContext(ticket)
 if (error) throw new Error('Granskningen kunde inte hämtas. Ingen åtgärd skickades. ' + error.message)
 return parseCustomerInvoiceReview(data, userId, input)
}

export async function submitInvoiceBookingAttempt(attempt: import('./invoiceBookingAttempt').InvoiceBookingAttempt, assertOwner: () => void): Promise<unknown> {
  const { userId, rpc } = await verifiedProfileRpc()
  assertOwner()
  if (userId !== attempt.userId) throw new Error('Inloggningen har ändrats. Läs in profilen igen.')
  const protocol = await rpc('get_kan153_attempt_protocol')
  assertOwner()
  if (protocol.error || protocol.data !== 'kan153-3e-v1') throw new Error('Fakturaförsöket kan inte återupptas ännu. Försöket är sparat och spärrat. Kontakta support.')
  const reviewed = isCustomerInvoiceReviewedRequest(attempt.request.action, attempt.request.args)
  const { data, error } = await (reviewed
    ? rpc('confirm_customer_invoice_review', { p_action: attempt.request.action, p_args: attempt.request.args })
    : rpc(attempt.request.action, attempt.request.args))
  if (error) throw new Error(error.message.startsWith('Ett äldre fakturaförsök')
    ? 'Ett äldre fakturaförsök behöver granskas. Försöket är spärrat. Kontakta support innan du försöker igen.'
    : 'Fakturaförsökets resultat kunde inte bekräftas. Återuppta samma sparade försök.')
  return data
}

export async function closePurchaseBookingAttempt(attempt: PurchaseBookingAttempt, assertOwner: () => void): Promise<unknown> {
  const { userId, rpc } = await verifiedProfileRpc()
  assertOwner()
  if (userId !== attempt.userId) throw new Error('Inloggningen har ändrats. Läs in profilen igen.')
  const { data, error } = await rpc('close_purchase_attempt_kan153', { p_kind: attempt.kind, p_payload: attempt.payload })
  if (error) throw new Error('Köpförsökets resultat kunde inte bekräftas. Återuppta samma sparade försök.')
  return data
}

export async function updateCustomerInvoiceUnbooked(
  input: UpdateCustomerInvoiceInput
): Promise<CustomerInvoiceRpcResult> {
  const { rpc } = await verifiedProfileRpc()

  const { data, error } = await rpc('update_customer_invoice_unbooked_atomic', {
    p_invoice_id: input.invoiceId,
    p_payload: {
      invoice_number: input.invoiceNumber,
      customer_name: input.customerName,
      customer_country: 'SE',
      currency: 'SEK',
      invoice_date: input.invoiceDate,
      service_date: input.serviceDate,
      due_date: input.dueDate,
      gross_amount: input.grossAmount,
      vat_treatment: input.vatTreatment,
      vat_rate: input.vatRate ?? null,
      attachment_url: input.attachmentUrl ?? null,
    },
  })

  if (error) {
    throw new Error('Kundfakturan kunde inte uppdateras: ' + error.message)
  }

  return mapCustomerInvoiceRpcResult(data)
}

export async function getCustomerInvoices(throughYear: number): Promise<CustomerInvoice[]> {
  const userId = await getUserId()
  const throughDate = `${throughYear}-12-31`

  const { data, error } = await supabase
    .from('customer_invoices')
    .select('id, invoice_number, customer_name, invoice_date, service_date, due_date, gross_amount, net_amount, vat_amount, vat_rate, vat_treatment, payment_status, paid_at, attachment_url')
    .eq('user_id', userId)
    .lte('invoice_date', throughDate)
    .order('invoice_date', { ascending: false })
    .order('invoice_number', { ascending: false })
    .limit(200)

  if (error) {
    throw new Error('Kunde inte hämta kundfakturor: ' + error.message)
  }

  const invoiceRows = (data ?? []) as CustomerInvoiceRow[]
  const invoiceIds = invoiceRows.map(row => row.id)
  const bookingsByInvoiceId = new Map<string, CustomerInvoiceBooking[]>()

  if (invoiceIds.length > 0) {
    const { data: bookingData, error: bookingError } = await supabase
      .from('customer_invoice_bookings')
      .select('id, invoice_id, transaction_id, booking_kind, booking_date, fiscal_year, gross_amount, net_amount, vat_amount, reverses_booking_id')
      .eq('user_id', userId)
      .in('invoice_id', invoiceIds)
      .order('booking_date', { ascending: true })

    if (bookingError) {
      throw new Error('Kunde inte hämta kundfakturornas bokningar: ' + bookingError.message)
    }

    for (const row of (bookingData ?? []) as CustomerInvoiceBookingRow[]) {
      const booking = mapCustomerInvoiceBooking(row)
      const existing = bookingsByInvoiceId.get(booking.invoiceId) ?? []
      existing.push(booking)
      bookingsByInvoiceId.set(booking.invoiceId, existing)
    }
  }

  return invoiceRows.map(row => mapCustomerInvoice(row, bookingsByInvoiceId))
}

function numberFromDb(value: number | string | null | undefined) {
  return Number(value ?? 0)
}

interface FixedAssetTaxRuleRpcResponse {
  taxYear?: unknown
  priceBaseAmount?: unknown
  halfPriceBaseAmount?: unknown
  ruleVersion?: unknown
  rules?: {
    fixedAssetsK1?: FixedAssetTaxRuleRpcRule
    k1_fixed_assets?: FixedAssetTaxRuleRpcRule
  }
}

interface FixedAssetTaxRuleRpcRule {
  smallValueComparison?: unknown
  small_value_comparison?: unknown
  collectiveFullWriteoffComparison?: unknown
  collective_full_writeoff_comparison?: unknown
  ordinaryDecliningBalancePercent?: unknown
  ordinary_declining_balance_percent?: unknown
}

function mapFixedAssetTaxRuleParameters(
  data: FixedAssetTaxRuleRpcResponse
): FixedAssetTaxRuleParameters {
  const fixedAssetsRule = data?.rules?.fixedAssetsK1 ?? data?.rules?.k1_fixed_assets
  const smallValueComparison =
    fixedAssetsRule?.smallValueComparison ??
    fixedAssetsRule?.small_value_comparison
  const collectiveFullWriteoffComparison =
    fixedAssetsRule?.collectiveFullWriteoffComparison ??
    fixedAssetsRule?.collective_full_writeoff_comparison

  return {
    taxYear: Number(data?.taxYear),
    priceBaseAmount: Number(data?.priceBaseAmount),
    halfPriceBaseAmount: Number(data?.halfPriceBaseAmount),
    ruleVersion: String(data?.ruleVersion ?? ''),
    rules: {
      fixedAssetsK1: fixedAssetsRule
        ? {
            smallValueComparison:
              smallValueComparison === 'lt' ? 'lt' : undefined,
            collectiveFullWriteoffComparison:
              collectiveFullWriteoffComparison === 'lte' ? 'lte' : undefined,
            ordinaryDecliningBalancePercent: Number(
              fixedAssetsRule.ordinaryDecliningBalancePercent ??
                fixedAssetsRule.ordinary_declining_balance_percent
            ),
          }
        : undefined,
    },
  }
}

function mapFixedAsset(row: FixedAssetRow): FixedAsset {
  return {
    ...readFixedAssetGroupPlan(row.audit_snapshot),
    id: row.id,
    transactionId: row.acquisition_transaction_id,
    acquisitionDate: row.acquisition_date,
    fiscalYear: row.fiscal_year,
    description: row.name,
    supplierCountry: row.supplier_country,
    connectionAssessment: row.connection_assessment,
    acquisitionGroupId: row.acquisition_group_id,
    paymentAccountRole: row.payment_account_role,
    paymentAccountNumber: row.payment_account_number,
    vatDeductionEntitlement: row.vat_deduction_entitlement,
    taxableBaseAmount: numberFromDb(row.taxable_base_amount),
    supplierVatAmount: numberFromDb(row.supplier_vat_amount),
    deductibleVatAmount: numberFromDb(row.deductible_vat_amount),
    nonDeductibleVatAmount: numberFromDb(row.non_deductible_vat_amount),
    thresholdBasisAmount: numberFromDb(row.threshold_basis_amount),
    naturallyConnected: row.naturally_connected,
    connectedAcquisitionKey: row.connected_acquisition_key,
    usefulLifeAnswer: row.useful_life_answer,
    decisionType: row.decision_type,
    assetStatus: row.status,
    expensedAmount: numberFromDb(row.expensed_amount),
    capitalizedAmount: numberFromDb(row.capitalized_amount),
    ruleYear: row.rule_year,
    ruleVersion: row.rule_version,
    priceBaseAmount: numberFromDb(row.price_base_amount),
    halfPriceBaseAmount: numberFromDb(row.half_price_base_amount),
    retiredAt: row.retired_at,
    createdAt: row.created_at,
  }
}

function mapFixedAssetDepreciationRun(
  row: FixedAssetDepreciationRunRow
): FixedAssetDepreciationRun {
  return {
    id: row.id,
    fiscalYear: row.fiscal_year,
    transactionId: row.transaction_id,
    depreciationDate: `${row.fiscal_year}-12-31`,
    openingCollectiveBasis: 0,
    acquisitionBasis: 0,
    disposalReductionBasis: 0,
    depreciationBasis: numberFromDb(row.basis_amount),
    depreciationAmount: numberFromDb(row.depreciation_amount),
    method: row.method,
    fullWriteoffApplied: row.full_writeoff_applied,
    ruleYear: row.rule_year,
    ruleVersion: row.rule_version,
    priceBaseAmount: numberFromDb(row.price_base_amount),
    halfPriceBaseAmount: numberFromDb(row.half_price_base_amount),
    createdAt: row.created_at,
  }
}

export async function getTaxRuleParametersForYear(
  taxYear: number
): Promise<FixedAssetTaxRuleParameters> {
  await getUserId()

  const { data, error } = await supabase.rpc('get_tax_rule_parameters_for_year', {
    p_tax_year: taxYear,
  })

  if (error) {
    throw new Error('Skatteregeln för året saknas eller kunde inte hämtas: ' + error.message)
  }

  return mapFixedAssetTaxRuleParameters(data)
}

export async function getFixedAssets(throughYear: number): Promise<FixedAsset[]> {
  const userId = await getUserId()

  const data = await fetchAllRows<FixedAssetRow & { user_id: string }>({
    context: 'inventarieregister',
    createQuery: () => (supabase.from('fixed_assets')
      .select('id, acquisition_transaction_id, acquisition_date, fiscal_year, name, supplier_country, connection_assessment, acquisition_group_id, payment_account_role, payment_account_number, vat_deduction_entitlement, taxable_base_amount, supplier_vat_amount, deductible_vat_amount, non_deductible_vat_amount, threshold_basis_amount, naturally_connected, connected_acquisition_key, useful_life_answer, decision_type, status, expensed_amount, capitalized_amount, rule_year, rule_version, price_base_amount, half_price_base_amount, retired_at, created_at, audit_snapshot, user_id', { count: 'exact' })
      .eq('user_id', userId).lte('fiscal_year', throughYear)
      .order('acquisition_date', { ascending: false }).order('created_at', { ascending: false }).order('id')) as unknown as FetchAllRangeQuery<FixedAssetRow & { user_id: string }>,
  })
  if (data.some(row => row.user_id !== userId || row.fiscal_year > throughYear) || new Set(data.map(row => row.id)).size !== data.length) {
    throw new Error('Inventarieregistret kunde inte verifieras för användaren och året.')
  }
  return data.map(mapFixedAsset)
}

export async function getFixedAssetDepreciationRuns(
  throughYear: number
): Promise<FixedAssetDepreciationRun[]> {
  const userId = await getUserId()

  const data = await fetchAllRows<FixedAssetDepreciationRunRow & { user_id: string }>({
    context: 'inventarieavskrivningar',
    createQuery: () => (supabase
    .from('fixed_asset_depreciation_runs')
    .select('id, user_id, fiscal_year, transaction_id, basis_amount, depreciation_amount, method, full_writeoff_applied, rule_year, rule_version, price_base_amount, half_price_base_amount, created_at', { count: 'exact' })
    .eq('user_id', userId)
    .lte('fiscal_year', throughYear)
    .order('fiscal_year', { ascending: false }).order('id')) as unknown as FetchAllRangeQuery<FixedAssetDepreciationRunRow & { user_id: string }>,
  })
  if (data.some(row => row.user_id !== userId || row.fiscal_year > throughYear) || new Set(data.map(row => row.id)).size !== data.length) {
    throw new Error('Avskrivningshistoriken kunde inte verifieras för användaren och året.')
  }
  return data.map(
    mapFixedAssetDepreciationRun
  )
}

export function buildFixedAssetAcquisitionPayload(input: FixedAssetAcquisitionInput) {
  return {
      date: input.date,
      description: input.description,
      supplier_country: input.supplierCountry,
      idempotency_key: input.idempotencyKey,
      payment_account_role: input.paymentAccountRole,
      vat_deduction_entitlement: input.vatDeductionEntitlement,
      booking_contract_version: 'kan62-rule-contract-v1',
      expected_threshold_basis_amount: input.thresholdBasisAmount,
      expected_prior_asset_ids: input.expectedPriorAssetIds,
      expected_reclassification_amount: input.expectedReclassificationAmount,
      gross_amount: input.grossAmount,
      vat_rate: input.vatRate,
      connection_assessment: input.connectionAssessment,
      acquisition_group_id: input.acquisitionGroupId ?? null,
      acquisition_group_name: input.acquisitionGroupName ?? null,
      connected_asset_ids: input.connectedAssetIds ?? [],
      planned_group_basis_amount: input.plannedGroupBasisAmount ?? null,
      useful_life_answer: input.usefulLifeAnswer ?? null,
    }
}

export async function bookFixedAssetAcquisition(
  input: FixedAssetAcquisitionInput
): Promise<FixedAssetAcquisitionResult> {
  const { rpc } = await verifiedProfileRpc()

  const { data, error } = await rpc('book_fixed_asset_acquisition_atomic', {
    p_payload: buildFixedAssetAcquisitionPayload(input),
  })

  if (error) {
    throw new Error('Inventariet kunde inte bokföras: ' + error.message)
  }

  if (!data?.success) {
    throw new Error('Inventariet kunde inte bokföras av okänd anledning.')
  }

  return {
    success: true,
    assetId: data.asset_id as string,
    transactionId: data.transaction_id as string,
    verNr: Number(data.ver_nr),
    idempotentReplay: Boolean(data.idempotent_replay),
    acquisitionGroupId: (data.acquisition_group_id as string | null) ?? null,
    reclassificationTransactionId:
      (data.reclassification_transaction_id as string | null) ?? null,
    reclassificationAmount: Number(data.reclassification_amount ?? 0),
    decisionType: data.decision_type as FixedAssetAcquisitionResult['decisionType'],
    assetStatus: data.status as FixedAssetAcquisitionResult['assetStatus'],
    ruleYear: Number(data.rule_year),
    ruleVersion: data.rule_version as string,
    halfPriceBaseAmount: Number(data.half_price_base_amount),
    expensedAmount: Number(data.expensed_amount),
    capitalizedAmount: Number(data.capitalized_amount),
    deductibleVatAmount: Number(data.deductible_vat_amount),
    nonDeductibleVatAmount: Number(data.non_deductible_vat_amount),
    thresholdBasisAmount: Number(data.threshold_basis_amount),
  }
}

export async function bookFixedAssetDepreciation(
  fiscalYear: number,
  preview: import('./fixedAssets').FixedAssetDepreciationPreview,
  normalCalendarYearConfirmed: boolean
): Promise<FixedAssetDepreciationResult> {
  await getUserId()

  const { data, error } = await supabase.rpc(
    'book_fixed_asset_depreciation_checked',
    { p_payload: {
      fiscal_year: fiscalYear,
      year_start: `${fiscalYear}-01-01`, year_end: `${fiscalYear}-12-31`,
      normal_calendar_year_confirmed: normalCalendarYearConfirmed,
      all_purchases_complete: normalCalendarYearConfirmed,
      expected_signature: preview.signature, expected_amount: preview.depreciation_amount,
    } }
  )

  if (error) {
    throw new Error('Årets avskrivning kunde inte bokföras: ' + error.message)
  }

  if (!data?.success) {
    throw new Error('Årets avskrivning kunde inte bokföras av okänd anledning.')
  }

  return {
    success: true,
    idempotentReplay: Boolean(data.idempotent_replay),
    runId: data.depreciation_run_id as string,
    transactionId: data.transaction_id as string,
    verNr: Number(data.ver_nr),
    fiscalYear: Number(data.fiscal_year),
    depreciationBasis: Number(data.basis_amount),
    depreciationAmount: Number(data.depreciation_amount),
    method: data.method as FixedAssetDepreciationResult['method'],
    fullWriteoffApplied: Boolean(data.full_writeoff_applied),
    ruleYear: Number(data.rule_year),
    ruleVersion: data.rule_version as string,
    halfPriceBaseAmount: Number(data.half_price_base_amount),
  }
}

export async function getFixedAssetDepreciationPreview(fiscalYear: number): Promise<import('./fixedAssets').FixedAssetDepreciationPreview> {
  await getUserId()
  const { data, error } = await supabase.rpc('get_fixed_asset_depreciation_preview', { p_fiscal_year: fiscalYear })
  if (error) throw new Error('Avskrivningsunderlaget kunde inte hämtas: ' + error.message)
  if (!data || !['ready', 'booked', 'empty', 'blocked'].includes(data.status)) throw new Error('Avskrivningsunderlaget kunde inte verifieras.')
  if (data.status !== 'blocked' && (!Number.isFinite(data.book_value) || !Number.isFinite(data.basis_amount) ||
    !Number.isFinite(data.depreciation_amount) || !data.signature)) throw new Error('Ofullständigt avskrivningsunderlag.')
  return data
}

export async function retireFixedAsset(
  assetId: string,
  retirementDate: string,
  reason?: string | null
) {
  await getUserId()

  const { data, error } = await supabase.rpc('retire_fixed_asset_atomic', {
    p_asset_id: assetId,
    p_retirement_date: retirementDate,
    p_reason: reason ?? null,
  })

  if (error) {
    throw new Error('Inventariet kunde inte avslutas: ' + error.message)
  }

  if (!data?.success) {
    throw new Error('Inventariet kunde inte avslutas av okänd anledning.')
  }

  return {
    success: true as const,
    assetId: data.asset_id as string,
    retiredAt: data.retired_at as string,
  }
}

export async function undoCustomerInvoicePayment(
  invoiceId: string,
  idempotencyKey: string
): Promise<CustomerInvoiceRpcResult> {
  await getUserId()

  const { data, error } = await supabase.rpc(
    'undo_customer_invoice_payment_atomic',
    {
      p_invoice_id: invoiceId,
      p_idempotency_key: idempotencyKey,
    }
  )

  if (error) {
    throw new Error('Kundfakturans betalning kunde inte ångras: ' + error.message)
  }

  return mapCustomerInvoiceRpcResult(data)
}

export async function recordCustomerInvoicePayment(
  invoiceId: string,
  paymentDate: string,
  idempotencyKey: string
): Promise<CustomerInvoiceRpcResult> {
  await getUserId()

  const { data, error } = await supabase.rpc(
    'record_customer_invoice_payment_atomic',
    {
      p_invoice_id: invoiceId,
      p_payment_date: paymentDate,
      p_idempotency_key: idempotencyKey,
    }
  )

  if (error) {
    throw new Error('Kundfakturans betalning kunde inte bokföras: ' + error.message)
  }

  return mapCustomerInvoiceRpcResult(data)
}

export async function bookCustomerInvoiceYearEndReceivable(
  invoiceId: string,
  fiscalYear: number,
  idempotencyKey: string
): Promise<CustomerInvoiceRpcResult> {
  await getUserId()

  const { data, error } = await supabase.rpc(
    'book_customer_invoice_year_end_receivable_atomic',
    {
      p_invoice_id: invoiceId,
      p_fiscal_year: fiscalYear,
      p_idempotency_key: idempotencyKey,
    }
  )

  if (error) {
    throw new Error('Kundfordran kunde inte bokföras vid årsskifte: ' + error.message)
  }

  return mapCustomerInvoiceRpcResult(data)
}

export async function settleCustomerInvoiceReceivable(
  invoiceId: string,
  paymentDate: string,
  idempotencyKey: string
): Promise<CustomerInvoiceRpcResult> {
  await getUserId()

  const { data, error } = await supabase.rpc(
    'settle_customer_invoice_receivable_atomic',
    {
      p_invoice_id: invoiceId,
      p_payment_date: paymentDate,
      p_idempotency_key: idempotencyKey,
    }
  )

  if (error) {
    throw new Error('Kundfordran kunde inte regleras: ' + error.message)
  }

  return mapCustomerInvoiceRpcResult(data)
}

export function buildForeignPurchasePayload(input: BookVatV2EuServiceReverseChargeInput) {
  const journalPlanResult = buildVatJournalPlan({
    treatment: input.treatment,
    paymentAccountNumber: input.paymentAccountNumber,
  })

  if (journalPlanResult.status !== 'ready') {
    throw createVatV2RuntimeBookingSubmissionError({
      code: 'VAT_V2_RUNTIME_BOOKING_INVALID_JOURNAL_PLAN',
      message:
        'Utlandsinköpet stoppades före bokföring: ' +
        journalPlanResult.validation.errors.map(error => error.message).join(' '),
    })
  }

  const auditSnapshotResult = buildVatAuditSnapshot({
    treatment: input.treatment,
    journalPlan: journalPlanResult.plan,
    businessFacts: input.businessFacts,
  })

  if (auditSnapshotResult.status !== 'ready') {
    throw createVatV2RuntimeBookingSubmissionError({
      code: 'VAT_V2_RUNTIME_BOOKING_INVALID_AUDIT_SNAPSHOT',
      message:
        'VAT V2-audit snapshot kunde inte skapas: ' +
        auditSnapshotResult.validation.errors.map(error => error.message).join(' '),
    })
  }

  return {
    date: input.date,
    description: input.description,
    treatment_code: input.treatment.code,
    calculation_rate: input.treatment.calculationRate,
    deduction_entitlement: input.treatment.deductibleInputVat.entitlement,
    taxable_base: input.treatment.taxableBase,
    output_vat_amount: input.treatment.outputVat.amount,
    deductible_input_vat_amount: input.treatment.deductibleInputVat.amount,
    acquisition_base_field: input.treatment.acquisitionBaseField ?? null,
    output_vat_report_field: input.treatment.outputVat.reportField,
    deductible_input_vat_report_field:
      input.treatment.deductibleInputVat.reportField,
    payment_account_role: input.paymentRole,
    rule_version: input.treatment.ruleVersion,
    facts_version: input.treatment.evidence.factsVersion,
    business_facts: input.businessFacts,
    idempotency_key: input.idempotencyKey,
    file_url: input.fileUrl ?? null,
  }

}

export async function bookVatV2EuServiceReverseChargeTransaction(
  input: BookVatV2EuServiceReverseChargeInput
): Promise<BookVatV2EuServiceReverseChargeResult> {
  const { rpc } = await verifiedProfileRpc()

  const payload = buildForeignPurchasePayload(input)

  let response: Awaited<ReturnType<typeof supabase.rpc>>
  try {
    response = await rpc(
      'book_vat_v2_eu_service_reverse_charge_atomic',
      { p_payload: payload }
    )
  } catch (error) {
    throw createVatV2RuntimeBookingSubmissionError(error)
  }

  const { data, error } = response

  if (error) {
    throw createVatV2RuntimeBookingSubmissionError(error)
  }

  if (!data?.success) {
    throw createVatV2RuntimeBookingSubmissionError({
      code: 'VAT_V2_RUNTIME_BOOKING_UNSUCCESSFUL_RESPONSE',
      message: 'The VAT V2 runtime booking RPC returned an unsuccessful response.',
    })
  }

  return {
    success: true,
    idempotentReplay: Boolean(data.idempotent_replay),
    transactionId: data.transaction_id as string,
    verNr: Number(data.ver_nr),
    vatAuditSnapshotId: data.vat_audit_snapshot_id as string,
  }
}

// BACKEND-SKYDD FÖR REDIGERING:
// All validering och själva UPDATE sker i databasen via en atomisk, server-side RPC.
// Klienten får därför inte själv avgöra ägarskap, låsta år eller vilka fält som får ändras.
interface TransactionUpdatePayload {
  date?: string
  description?: string
  amount?: number
  type?: string
  vat_rate?: number
  file_url?: string | null
}

export async function updateTransaction(
  txId: string,
  updates: TransactionUpdatePayload
) {
  await getUserId() // säkerställer giltig inloggning innan RPC-anropet

  const { data, error } = await supabase.rpc('update_transaction_safe', {
    p_tx_id: txId,
    p_updates: updates ?? {},
  })

  if (error) {
    throw new Error('Kunde inte uppdatera transaktionen: ' + error.message)
  }

  if (!data?.success) {
    throw new Error('Kunde inte uppdatera transaktionen av okänd anledning.')
  }
}

export async function getAccountBalances(year: number) {
  const startDate = `${year}-01-01`
  const endDate = `${year}-12-31`

  const { data, error } = await supabase.rpc('get_period_account_balances', {
    p_start_date: startDate,
    p_end_date: endDate,
  })

  if (error) throw error

  return normalizeAccountBalanceRows(data as AccountBalanceRpcRow[] | null)
}

/**
 * Kumulativ balans för balanskonton (1xxx-2xxx), från bokföringens start
 * till och med 31 december angivet år - till skillnad från
 * getAccountBalances() som bara summerar det angivna kalenderårets egna
 * rörelser.
 *
 * Själva summeringen sker server-side via read-only RPC så klienten inte
 * behöver ladda alla journalrader när datamängden växer.
 */
export async function getBalanceSheetBalances(year: number) {
  const endDate = `${year}-12-31`

  const { data, error } = await supabase.rpc('get_cumulative_account_balances', {
    p_through_date: endDate,
  })

  if (error) throw error

  return normalizeAccountBalanceRows(data as AccountBalanceRpcRow[] | null, {
    balanceSheetOnly: true,
  })
}

export type VatPeriodType = 'month' | 'quarter' | 'year'
export type VatPeriodStatus = 'open' | 'closed' | 'declared'
export type VatPeriodSource = 'sololedger' | 'imported_history'

export interface VatPeriod {
  id: string
  period_start: string
  period_end: string
  period_type: VatPeriodType
  status: VatPeriodStatus
  source: VatPeriodSource
  closing_amount: number | null
  closing_transaction_id: string | null
  declared_at: string | null
  skv_submitted_on: string | null
}

export interface EnsureVatPeriodsResult {
  success: boolean
  created_count: number
  existing_count: number
  period_type: VatPeriodType
  management_from: string
  through_date: string
}

export interface CloseVatPeriodResult {
  success: boolean
  already_closed: boolean
  vat_period_id: string
  status: VatPeriodStatus
  closing_amount: number | null
  closing_transaction_id: string | null
  transaction_created?: boolean
  ver_nr?: number
}

export interface DeclareVatPeriodResult {
  success: boolean
  already_declared: boolean
  vat_period_id: string
  status: 'declared'
  source: 'sololedger'
  declared_at: string
  skv_submitted_on: string | null
  closing_amount: number | null
  closing_transaction_id: string | null
  updated_at: string
}

export type TaxAccountEventKind = 'vat_debit' | 'vat_credit'

export interface TaxAccountEvent {
  id: string
  vat_period_id: string
  transaction_id: string
  event_kind: TaxAccountEventKind
  event_date: string
  amount: number
  created_at: string
}

export interface RecordVatSettlementResult {
  success: boolean
  idempotent_replay: boolean
  event_id: string
  transaction_id: string
  ver_nr: number | null
  event_kind: TaxAccountEventKind
  event_date: string
  amount: number
  cumulative_settled: number
  remaining_amount: number
  settlement_state: 'unsettled' | 'partially_settled' | 'fully_settled'
}

export type TaxAccountMovementKind =
  | 'business_to_tax_account'
  | 'owner_private_to_tax_account'
  | 'tax_account_to_business'
  | 'tax_account_to_owner_private'

export interface TaxAccountMovement {
  id: string
  vat_period_id: string | null
  transaction_id: string
  movement_kind: TaxAccountMovementKind
  movement_date: string
  amount: number
  payment_account_role: string | null
  counter_account_number: string
  created_at: string
}

export interface RecordTaxAccountMovementResult {
  success: boolean
  idempotent_replay: boolean
  movement_id: string
  transaction_id: string
  ver_nr: number | null
  vat_period_id: string | null
  movement_kind: TaxAccountMovementKind
  movement_date: string
  amount: number
  payment_account_role: string | null
  counter_account_number: string
  cumulative_movement: number | null
  remaining_amount: number | null
  movement_state: 'unmoved' | 'partially_moved' | 'fully_moved' | null
}

type VatPeriodRow = Omit<VatPeriod, 'closing_amount'> & {
  closing_amount: number | string | null
}

type TaxAccountEventRow = Omit<TaxAccountEvent, 'amount'> & {
  amount: number | string
}

type TaxAccountMovementRow = Omit<TaxAccountMovement, 'amount'> & {
  amount: number | string
}

function normalizeVatPeriod(row: VatPeriodRow): VatPeriod {
  return {
    ...row,
    closing_amount: row.closing_amount == null ? null : Number(row.closing_amount),
  }
}

function normalizeTaxAccountEvent(row: TaxAccountEventRow): TaxAccountEvent {
  return {
    ...row,
    amount: Number(row.amount),
  }
}

function normalizeTaxAccountMovement(row: TaxAccountMovementRow): TaxAccountMovement {
  return {
    ...row,
    amount: Number(row.amount),
  }
}

export async function ensureVatPeriods(throughDate: string): Promise<EnsureVatPeriodsResult> {
  await getUserId()

  const { data, error } = await supabase.rpc('ensure_vat_periods', {
    p_through_date: throughDate,
  })

  if (error) {
    throw new Error('Kunde inte säkerställa momsperioder: ' + error.message)
  }

  if (!data?.success) {
    throw new Error('Kunde inte säkerställa momsperioder av okänd anledning.')
  }

  return {
    success: Boolean(data.success),
    created_count: Number(data.created_count ?? 0),
    existing_count: Number(data.existing_count ?? 0),
    period_type: data.period_type as VatPeriodType,
    management_from: data.management_from as string,
    through_date: data.through_date as string,
  }
}

export async function getVatPeriods(startDate: string, endDate: string): Promise<VatPeriod[]> {
  const userId = await getUserId()

  const { data, error } = await supabase
    .from('vat_periods')
    .select('id, period_start, period_end, period_type, status, source, closing_amount, closing_transaction_id, declared_at, skv_submitted_on')
    .eq('user_id', userId)
    .lte('period_start', endDate)
    .gte('period_end', startDate)
    .order('period_start', { ascending: false })

  if (error) {
    throw new Error('Kunde inte hämta momsperioder: ' + error.message)
  }

  return ((data || []) as VatPeriodRow[]).map(normalizeVatPeriod)
}

export async function getTaxAccountEventsForPeriod(
  periodId: string
): Promise<TaxAccountEvent[]> {
  const userId = await getUserId()

  const { data, error } = await supabase
    .from('tax_account_events')
    .select(TAX_ACCOUNT_EVENT_SELECT_COLUMNS)
    .eq(TAX_ACCOUNT_EVENT_USER_FILTER_COLUMN, userId)
    .eq(TAX_ACCOUNT_EVENT_PERIOD_FILTER_COLUMN, periodId)
    .order('event_date', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error('Kunde inte hämta avräkningar från skattekontot: ' + error.message)
  }

  return ((data || []) as TaxAccountEventRow[]).map(normalizeTaxAccountEvent)
}

export async function getTaxAccountMovementsForPeriod(
  periodId: string
): Promise<TaxAccountMovement[]> {
  const userId = await getUserId()

  const { data, error } = await supabase
    .from('tax_account_movements')
    .select(TAX_ACCOUNT_MOVEMENT_SELECT_COLUMNS)
    .eq(TAX_ACCOUNT_MOVEMENT_USER_FILTER_COLUMN, userId)
    .eq(TAX_ACCOUNT_MOVEMENT_PERIOD_FILTER_COLUMN, periodId)
    .order('movement_date', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error('Kunde inte hämta överföringar till eller från skattekontot: ' + error.message)
  }

  return ((data || []) as TaxAccountMovementRow[]).map(normalizeTaxAccountMovement)
}

export async function closeVatPeriod(periodId: string): Promise<CloseVatPeriodResult> {
  await getUserId()

  const { data, error } = await supabase.rpc('close_vat_period_atomic', {
    p_vat_period_id: periodId,
  })

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error('Momsperioden kunde inte stängas av okänd anledning.')
  }

  return {
    success: Boolean(data.success),
    already_closed: Boolean(data.already_closed),
    vat_period_id: data.vat_period_id as string,
    status: data.status as VatPeriodStatus,
    closing_amount: data.closing_amount == null ? null : Number(data.closing_amount),
    closing_transaction_id: data.closing_transaction_id ?? null,
    transaction_created: data.transaction_created == null ? undefined : Boolean(data.transaction_created),
    ver_nr: data.ver_nr == null ? undefined : Number(data.ver_nr),
  }
}

export async function declareVatPeriod(
  periodId: string,
  skvSubmittedOn: string
): Promise<DeclareVatPeriodResult> {
  await getUserId()

  const { data, error } = await supabase.rpc(
    'declare_vat_period_atomic',
    buildDeclareVatPeriodRpcArgs(periodId, skvSubmittedOn)
  )

  if (error) {
    throw new Error(error.message)
  }

  if (!data?.success) {
    throw new Error('Momsperioden kunde inte markeras som deklarerad av okänd anledning.')
  }

  return {
    success: Boolean(data.success),
    already_declared: Boolean(data.already_declared),
    vat_period_id: data.vat_period_id as string,
    status: data.status as 'declared',
    source: data.source as 'sololedger',
    declared_at: data.declared_at as string,
    skv_submitted_on: data.skv_submitted_on ?? null,
    closing_amount: data.closing_amount == null ? null : Number(data.closing_amount),
    closing_transaction_id: data.closing_transaction_id ?? null,
    updated_at: data.updated_at as string,
  }
}

export async function recordVatSettlement(
  periodId: string,
  eventDate: string,
  amount: number,
  idempotencyKey: string
): Promise<RecordVatSettlementResult> {
  await getUserId()

  let response: Awaited<ReturnType<typeof supabase.rpc>>
  try {
    response = await supabase.rpc(
      RECORD_VAT_SETTLEMENT_RPC_NAME,
      buildRecordVatSettlementRpcArgs({
        periodId,
        eventDate,
        amount,
        idempotencyKey,
      })
    )
  } catch (error) {
    throw createVatSettlementSubmissionError(error)
  }

  const { data, error } = response

  if (error) {
    throw createVatSettlementSubmissionError(error)
  }

  if (!data?.success) {
    throw createVatSettlementSubmissionError({
      code: 'VAT_SETTLEMENT_UNSUCCESSFUL_RESPONSE',
      message: 'The VAT settlement RPC returned an unsuccessful response.',
    })
  }

  return {
    success: Boolean(data.success),
    idempotent_replay: Boolean(data.idempotent_replay),
    event_id: data.event_id as string,
    transaction_id: data.transaction_id as string,
    ver_nr: data.ver_nr == null ? null : Number(data.ver_nr),
    event_kind: data.event_kind as TaxAccountEventKind,
    event_date: data.event_date as string,
    amount: Number(data.amount),
    cumulative_settled: Number(data.cumulative_settled),
    remaining_amount: Number(data.remaining_amount),
    settlement_state: data.settlement_state as RecordVatSettlementResult['settlement_state'],
  }
}

export async function recordTaxAccountMovement(
  movementKind: TaxAccountMovementKind,
  movementDate: string,
  amount: number,
  vatPeriodId: string | null,
  idempotencyKey: string
): Promise<RecordTaxAccountMovementResult> {
  await getUserId()

  let response: Awaited<ReturnType<typeof supabase.rpc>>
  try {
    response = await supabase.rpc(
      RECORD_TAX_ACCOUNT_MOVEMENT_RPC_NAME,
      buildRecordTaxAccountMovementRpcArgs({
        movementKind,
        movementDate,
        amount,
        vatPeriodId,
        idempotencyKey,
      })
    )
  } catch (error) {
    throw createTaxAccountMovementSubmissionError(error)
  }

  const { data, error } = response

  if (error) {
    throw createTaxAccountMovementSubmissionError(error)
  }

  if (!data?.success) {
    throw createTaxAccountMovementSubmissionError({
      code: 'TAX_ACCOUNT_MOVEMENT_UNSUCCESSFUL_RESPONSE',
      message: 'The tax-account movement RPC returned an unsuccessful response.',
    })
  }

  return {
    success: Boolean(data.success),
    idempotent_replay: Boolean(data.idempotent_replay),
    movement_id: data.movement_id as string,
    transaction_id: data.transaction_id as string,
    ver_nr: data.ver_nr == null ? null : Number(data.ver_nr),
    vat_period_id: data.vat_period_id ?? null,
    movement_kind: data.movement_kind as TaxAccountMovementKind,
    movement_date: data.movement_date as string,
    amount: Number(data.amount),
    payment_account_role: data.payment_account_role ?? null,
    counter_account_number: data.counter_account_number as string,
    cumulative_movement:
      data.cumulative_movement == null ? null : Number(data.cumulative_movement),
    remaining_amount:
      data.remaining_amount == null ? null : Number(data.remaining_amount),
    movement_state: data.movement_state as RecordTaxAccountMovementResult['movement_state'],
  }
}

/**
 * Beräknar utgående/ingående moms och netto för en period ("Alternativ E", låst arkitekturbeslut).
 *
 * Summerar rörelser på momskonton (261x/262x/263x utgående, 264x ingående) inom
 * [startDate, endDate], men EXKLUDERAR alla momskontorader vars verifikation även
 * innehåller en rad på ett avräkningskonto (265x, t.ex. 2650). En sådan verifikation
 * är en intern momsombokning (flyttar ackumulerad moms till avräkningskontot),
 * inte en ny affärshändelse - och ska därför inte räknas som periodens moms.
 *
 * Detta ersätter den tidigare modellen som bara summerade 2611/2641 rakt av,
 * vilken visade 0 kr för importerad SIE-data eftersom källbokföringen gör
 * periodiska momsombokningar som nollar ut exakt de kontona inom samma period.
 *
 * Konton utanför 26xx (t.ex. betalningar mot 1930 vid en skattedeklaration)
 * påverkar aldrig resultatet - de saknar momskontorader att exkludera eller
 * räkna med i första läget.
 *
 * Legacy/V1-sammanställning som används av Dashboard/useAccountingData.
 * Momsrapportens SKV-fält går via vatReportService.ts så att native VAT V2
 * läses från auktoritativa audit snapshots istället för BAS-inferens.
 */
export interface MomsBreakdown {
  utgaendeMoms: number
  ingaendeMoms: number
  momsNetto: number
  momsAvrundning?: number
  manualReviewRequired?: boolean
  manualReviewMessage?: string | null

  // För momsrapport/SKV 4700. Optional för bakåtkompatibilitet med befintliga
  // initialvärden i Dashboard/useAccountingData tills UI-steget är uppdaterat.
  utgaendeMoms25?: number
  utgaendeMoms12?: number
  utgaendeMoms6?: number
  momspliktigForsaljning25?: number
  momspliktigForsaljning12?: number
  momspliktigForsaljning6?: number
  momspliktigForsaljning?: number
}

export async function getMomsBreakdown(startDate: string, endDate: string): Promise<MomsBreakdown> {
  const userId = await getUserId()
  const db = supabase as unknown as AccountingSupabaseClient
  const manualReviewMessage =
    'Momsöversikten kräver manuell kontroll eftersom perioden innehåller äldre/manuella/SIE-rader med omvänd momsindikator utan kontrollerbar deklarationsruta.'

  // STEG 1: hitta de verifikationer som faktiskt har en momsrad (261x–264x)
  // vars EGET raddatum ligger i vald period.
  //
  // Viktigt: vi använder inte detta begränsade resultat för att avgöra om
  // verifikationen är en intern momsombokning. En SIE-verifikation kan ha olika
  // datum på sina #TRANS-rader och 265x-raden kan därför ligga precis utanför
  // perioden. Det var den tidigare periodgränsbuggen.
  const period26Rows = await fetchAllRows<MomsBreakdownPeriodVatRow>({
    context: 'dashboard VAT candidate journal rows',
    createQuery: () => db
      .from('journal_entries')
      .select('account_number, transaction_id', { count: 'exact' })
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate)
      .like('account_number', '26%') as AccountingSupabaseFilterQuery<
        MomsBreakdownPeriodVatRow
      >,
  })

  const candidateTransactionIds = Array.from(new Set(
    period26Rows
      .filter(r => isOutputVatAccount(r.account_number) || isInputVatAccount(r.account_number))
      .map(r => r.transaction_id)
  ))

  if (candidateTransactionIds.length === 0) {
    return {
      utgaendeMoms: 0,
      ingaendeMoms: 0,
      momsNetto: 0,
      manualReviewRequired: false,
      manualReviewMessage: null,
      utgaendeMoms25: 0,
      utgaendeMoms12: 0,
      utgaendeMoms6: 0,
      momspliktigForsaljning25: 0,
      momspliktigForsaljning12: 0,
      momspliktigForsaljning6: 0,
      momspliktigForsaljning: 0,
    }
  }

  // STEG 2: hämta SAMTLIGA 26xx-rader för kandidatverifikationerna, oavsett
  // raddatum. Dessa fullständiga verifikationer används bara för att upptäcka
  // om en 265x-rad finns någonstans i samma verifikation.
  //
  // Själva momsbeloppen summeras fortfarande ENDAST från rader vars datum
  // ligger inom [startDate, endDate].
  const [all26Rows, candidateTransactions] = await Promise.all([
    fetchAllRowsByChunks<MomsBreakdownJournalRow, string>({
      context: 'dashboard VAT complete journal rows',
      values: candidateTransactionIds,
      createQuery: ids => db
        .from('journal_entries')
        .select('account_number, debit, credit, transaction_id, date', { count: 'exact' })
        .eq('user_id', userId)
        .in('transaction_id', ids)
        .like('account_number', '26%') as AccountingSupabaseFilterQuery<
          MomsBreakdownJournalRow
        >,
    }),
    fetchAllRowsByChunks<MomsBreakdownTransactionRow, string>({
      context: 'dashboard VAT transactions',
      values: candidateTransactionIds,
      createQuery: ids => db
        .from('transactions')
        .select('id, source, import_batch_id', { count: 'exact' })
        .eq('user_id', userId)
        .in('id', ids) as AccountingSupabaseFilterQuery<
          MomsBreakdownTransactionRow
        >,
    }),
  ])

  const importBatchIds = Array.from(new Set(
    candidateTransactions
      .map(tx => tx.import_batch_id)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  ))
  const importBatches =
    importBatchIds.length === 0
      ? [] as MomsBreakdownImportBatchRow[]
      : await fetchAllRowsByChunks<MomsBreakdownImportBatchRow, string>({
        context: 'dashboard VAT import batches',
        values: importBatchIds,
        createQuery: ids => db
          .from('import_batches')
          .select('id, status', { count: 'exact' })
          .eq('user_id', userId)
          .in('id', ids) as AccountingSupabaseFilterQuery<
            MomsBreakdownImportBatchRow
          >,
      })

  const importBatchStatusById = new Map(
    importBatches.map(batch => [batch.id, batch.status as string | null])
  )
  const transactionById = new Map(
    candidateTransactions.map(tx => [
      tx.id,
      {
        source: tx.source as string | null,
        importBatchStatus: tx.import_batch_id
          ? importBatchStatusById.get(tx.import_batch_id) ?? null
          : null,
      },
    ])
  )

  const byTransaction: Record<
    string,
    { account_number: string; debit: number; credit: number; date: string }[]
  > = {}

  all26Rows.forEach(e => {
    if (transactionById.get(e.transaction_id)?.source !== 'supplier_invoice' && !isLegacyVatInferenceTransaction(transactionById.get(e.transaction_id) ?? {
      source: undefined,
      importBatchStatus: null,
    })) return

    const key = e.transaction_id
    if (!byTransaction[key]) byTransaction[key] = []
    byTransaction[key].push({
      account_number: e.account_number,
      debit: Number(e.debit),
      credit: Number(e.credit),
      date: e.date,
    })
  })

  let utgaendeMoms25 = 0
  let utgaendeMoms12 = 0
  let utgaendeMoms6 = 0
  let ingaendeMoms = 0
  let manualReviewRequired = false

  Object.values(byTransaction).forEach(rows => {
    // Om SAMMA verifikation innehåller 265x är det en intern momsombokning.
    // Detta kontrolleras nu över hela verifikationen, även om 265x-raden ligger
    // utanför rapportperioden.
    const ärOmföring = rows.some(r => isSettlementAccount(r.account_number))
    if (ärOmföring) return

    const harTvetydigOmvändMoms = rows.some(r => (
      r.date >= startDate &&
      r.date <= endDate &&
      isLegacyReverseChargeVatIndicator(r.account_number)
    ))

    if (harTvetydigOmvändMoms) {
      manualReviewRequired = true
      return
    }

    rows.forEach(r => {
      // Bara momsradens eget datum avgör om beloppet hör till vald period.
      if (r.date < startDate || r.date > endDate) return

      const netCredit = r.credit - r.debit

      if (isOutputVatAccount(r.account_number)) {
        const rate = legacyVatRateForAccount(r.account_number)
        if (rate === 25) utgaendeMoms25 += netCredit
        if (rate === 12) utgaendeMoms12 += netCredit
        if (rate === 6) utgaendeMoms6 += netCredit
      } else if (isInputVatAccount(r.account_number)) {
        // Avdragsperspektiv: debetöverskott på 264x = positiv ingående moms.
        ingaendeMoms += -netCredit
      }
    })
  })

  const round2 = (n: number) => Math.round(n * 100) / 100

  utgaendeMoms25 = round2(utgaendeMoms25)
  utgaendeMoms12 = round2(utgaendeMoms12)
  utgaendeMoms6 = round2(utgaendeMoms6)
  ingaendeMoms = round2(ingaendeMoms)

  const utgaendeMoms = round2(utgaendeMoms25 + utgaendeMoms12 + utgaendeMoms6)
  const momsNetto = round2(utgaendeMoms - ingaendeMoms)

  // Försäljningsunderlaget kan härledas direkt från utgående moms när kontot
  // anger skattesatsen (261x=25 %, 262x=12 %, 263x=6 %). Det gör att även
  // importerad SIE-data utan transactions.vat_rate kan presenteras korrekt.
  const momspliktigForsaljning25 = round2(utgaendeMoms25 / 0.25)
  const momspliktigForsaljning12 = round2(utgaendeMoms12 / 0.12)
  const momspliktigForsaljning6 = round2(utgaendeMoms6 / 0.06)
  const momspliktigForsaljning = round2(
    momspliktigForsaljning25 + momspliktigForsaljning12 + momspliktigForsaljning6
  )

  return {
    utgaendeMoms,
    ingaendeMoms,
    momsNetto,
    manualReviewRequired,
    manualReviewMessage: manualReviewRequired ? manualReviewMessage : null,
    utgaendeMoms25,
    utgaendeMoms12,
    utgaendeMoms6,
    momspliktigForsaljning25,
    momspliktigForsaljning12,
    momspliktigForsaljning6,
    momspliktigForsaljning,
  }
}

export async function createCorrectionTransaction(originalTxId: string): Promise<number> {
  await getUserId() // säkerställer giltig inloggning innan RPC-anropet

  // Hela korrigeringsflödet sker nu atomärt i databasen:
  // korrigeringstransaktion + ver_nr + spegelvända journalrader och,
  // vid periodisering, även korrigering av vändningsverifikationen.
  // Om något steg misslyckas rullas ALLT tillbaka.
  const { data, error } = await supabase.rpc('create_correction_transaction_atomic', {
    p_original_tx_id: originalTxId,
  })

  if (error) {
    if (error.details?.startsWith('KAN124_')) {
      const blocked = new Error(error.message)
      blocked.name = 'CorrectionBlockedError'
      throw blocked
    }
    throw new Error('Korrigeringen misslyckades och rullades tillbaka: ' + error.message)
  }

  if (!data?.success) {
    throw new Error('Korrigeringen misslyckades av okänd anledning.')
  }

  return Number(data.ver_nr)
}

/**
 * Helt leverantörsförskott för en ej påbörjad enskild leverans nästa år.
 */
interface BookPeriodizedTransactionInput extends BookTransactionInput {
  future_date: string
  prepayment_basis: 'single_unstarted_delivery'
}

export async function bookPeriodizedTransaction(
  tx: BookPeriodizedTransactionInput
) {
  const amount = parseStandardBookingAmount(tx.amount)
  const { rpc } = await verifiedProfileRpc()
  await requireStandardBookingProtocol()

  // Hela periodiseringen sker nu atomärt i databasen:
  // båda transactions, båda verifikationsnumren och samtliga journalrader
  // skapas i samma PostgreSQL-transaktion. Om något steg misslyckas
  // rullas HELA periodiseringen tillbaka.
  const payload = {
    date: tx.date,
    future_date: tx.future_date,
    prepayment_basis: tx.prepayment_basis,
    idempotency_key: tx.idempotency_key,
    description: tx.description,
    amount,
    type: tx.type,
    vat_rate: tx.vat_rate ?? 0,
    input_vat_deduction_entitlement:
      tx.input_vat_deduction_entitlement ?? 'profile_default',
    file_url: tx.file_url ?? null,
  }

  const { data, error } = await rpc('book_periodized_transaction_atomic', {
    p_payload: payload,
  })

  if (error) {
    throw new StandardBookingSubmissionError(false)
  }

  parseStandardBookingReceipt(data, 'periodized')

  return {
    success: true,
    ver_nr: Number(data.ver_nr),
    reversal_ver_nr: Number(data.reversal_ver_nr),
    transaction_id: data.transaction_id as string,
    reversal_transaction_id: data.reversal_transaction_id as string,
    periodization_group_id: data.periodization_group_id as string,
  }
}

// ── RÄKENSKAPSÅRSLÅSNING ───────────────────────────────────────────────────
export async function isYearClosed(year: number): Promise<boolean> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('closed_years')
    .select('id')
    .eq('user_id', userId)
    .eq('year', year)
    .maybeSingle()
  if (error) throw new Error('Kunde inte kontrollera låsstatus: ' + error.message)
  return data !== null
}

export async function closeYear(year: number): Promise<void> {
  const { error } = await supabase.rpc('close_year_atomic', {
    p_year: year,
  })

  if (error) {
    throw new Error(error.message || 'Kunde inte låsa räkenskapsåret.')
  }
}

/**
 * Steg 2 av B10-arbetet: kumulativt bokfört resultat (R1-R10/R11-R17) för
 * ALLA resultatkonton (3xxx-8xxx), från bokföringens start t.o.m. 31
 * december angivet år - till skillnad från getAccountBalances(year) som
 * bara summerar det angivna kalenderåret.
 *
 * Bygger INGEN egen R1-R8-logik. Bygger bara ett kumulativt balansobjekt,
 * exakt samma mönster som getBalanceSheetBalances() (ingen nedre
 * datumgräns och samma debit-credit-konvention), men utan kontoprefix-filter.
 * calculateNeResult() läser ändå bara de resultatkonton (3xxx-8xxx) den bryr
 * sig om, så en äkta öppningsbalans (som bara innehåller balanskonton, t.ex.
 * 1930/2010) påverkar aldrig detta resultat, oavsett dess source/type.
 *
 * Returnerar HELA calculateNeResult()-resultatet (inte bara bokfRes), så att
 * R1-R8-nedbrytningen också går att inspektera isolerat vid verifiering -
 * kostar inget extra eftersom calculateNeResult() redan räknar ut alla
 * fälten tillsammans.
 * KAN-93: resultAfterTransfers används bara för B10 och inkluderar nettot
 * av tekniska 899x-konton. bokfRes och samtliga R-rader behåller sin betydelse.
 *
 * Själva summeringen sker server-side via read-only RPC så klienten inte
 * behöver ladda alla journalrader när datamängden växer.
 */
export async function getCumulativeResultat(year: number, includeReviewSources = false) {
  return calculateCumulativeNeResult(await loadCumulativeNeBalances(year), includeReviewSources)
}

// Preserve the existing RPC, normalization, order and error behavior.
async function loadCumulativeNeBalances(year: number) {
  const { data, error } = await supabase.rpc('get_cumulative_account_balances', {
    p_through_date: `${year}-12-31`,
  })
  if (error) throw error
  return normalizeAccountBalanceRows(data as AccountBalanceRpcRow[] | null)
}

export async function getNEData(year: number, includeReviewSources = false) {
  // One SQL snapshot gives both the annual balances and signed R1/R2 adjustment.
  const { data: salesData, error: salesError } = await supabase.rpc('get_ne_sales_summary', { p_year: year })
  const unavailable = salesError?.code === 'PGRST202' || salesError?.code === '42883'
  if (salesError && !unavailable) throw salesError
  const neSalesClassification = unavailable ? unavailableNeSalesClassification : parseNeSalesSummary(salesData)
  if (!unavailable && !Array.isArray(salesData?.balances)) throw new Error('NE-kontosaldon saknas.')
  const balances = unavailable ? await getAccountBalances(year) : normalizeAccountBalanceRows(salesData.balances as AccountBalanceRpcRow[])
  // Preserve both cumulative reads. They are not one atomic source snapshot;
  // KAN-100 step 1 extracts arithmetic only, not an archive-safe reader.
  const balanceSheetBalances = await getBalanceSheetBalances(year)

  const cumulativeBalances = await loadCumulativeNeBalances(year)
  // Fail closed against a database missing the KAN-96 safety protocol.
  const resultClosingReview = parseResultClosingReview(salesData?.result_closing_review, year)
  if (resultClosingReview.through_date !== `${year}-12-31`) throw new Error('Kontrollen av bokslutsposter täcker inte hela året.')
  return { ...calculateNeReport({ annualBalances: balances, balanceSheetBalances, cumulativeBalances, neSalesClassification }, includeReviewSources), ...(resultClosingReview.blocked ? { resultClosingReview } : {}) }
}

/** Exact saved request only; bearer is pinned by the existing profile guard. */
export async function bookPurchaseBookingAttempt(attempt: PurchaseBookingAttempt, assertOwner: () => void): Promise<unknown> {
  const { userId, rpc } = await verifiedProfileRpc()
  assertOwner()
  if (userId !== attempt.userId) throw new Error('Inloggningen har ändrats. Köpförsöket skickades inte.')
  const { data, error } = await rpc(attempt.kind === 'foreign' ? 'book_vat_v2_eu_service_reverse_charge_atomic' : 'book_fixed_asset_acquisition_atomic', { p_payload: attempt.payload })
  if (error) throw new Error('Köpets resultat kunde inte bekräftas.')
  return data
}
