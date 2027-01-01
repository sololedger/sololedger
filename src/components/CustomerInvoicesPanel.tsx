'use client'
import { actionAvailability, formActionReason } from '@/lib/actionAvailability'
import { useActionForms } from '@/hooks/useActionForms'
import ActionReason from './ActionReason'
import ClearDraftAction from './ClearDraftAction'
import CustomerInvoiceReview from './CustomerInvoiceReview'
import CustomerInvoiceBatchReview from './CustomerInvoiceBatchReview'
import { readReceivableBatch, saveReceivableBatch, makeReceivableBatch, receivableBatchUncertain, receivableItemArgs, applyReceivableReceipt, assertSameReceivableBatch, type ReceivableBatchProgress } from '@/lib/receivableBatchAttempt'
import { useCustomerInvoiceReview } from '@/hooks/useCustomerInvoiceReview'
import { reviewedCustomerInvoiceArgs, type CustomerInvoiceReviewAction } from '@/lib/customerInvoiceReview'
import { economicActionMessages } from '@/lib/economicAction'
import { useEconomicAction } from '@/hooks/useEconomicAction'
import ConfirmationDialog from './ConfirmationDialog'
import { useConfirmation } from '@/hooks/useConfirmation'
import { requireProfileContext, isCurrentProfileContext } from '@/lib/profileContext'
import ResultNotice, { resultNeedsAttention } from './ResultNotice'
import EconomicActionNotice from './EconomicActionNotice'
import { useInvoiceBookingAttempt } from '@/hooks/useInvoiceBookingAttempt'
import { makeInvoiceBookingAttempt, InvoiceAttemptRejectedError, InvoiceAttemptUncertainError, type InvoiceAction } from '@/lib/invoiceBookingAttempt'

import AccountingDataBoundary from './AccountingDataBoundary'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabaseClient'
import SwedishDateInput from '@/components/SwedishDateInput'
import { parseSvDateToIso } from '@/lib/dateUi'
import {
  buildCustomerInvoicePayload,
  getCustomerInvoices,
  getCustomerInvoiceReviewReceipt,
  type CustomerInvoice,
  type CustomerInvoiceVatTreatment,
} from '@/lib/accountingService'
import {
  customerInvoiceHasUnsafeVatBlocker,
  customerInvoiceUnsupportedYearNotice,
  customerInvoiceCanUndoPayment,
  customerInvoiceNeedsYearEndBooking,
  customerInvoicePaymentLabel,
  customerInvoiceVatLabel,
  customerInvoiceYearCloseBlockerFor,
  customerInvoiceYearEndLabel,
  customerInvoiceYearEndFiscalYear,
  defaultCustomerInvoiceVatTreatment,
  formatCustomerInvoiceDate,
  fmtCustomerInvoiceCurrency,
  getCustomerInvoiceVatPolicy,
  hasAnyCustomerInvoiceYearEndBooking,
} from '@/lib/customerInvoiceUi'
import {
  CUSTOMER_INVOICE_PAYMENT_FILTER_OPTIONS,
  CUSTOMER_INVOICE_SORT_OPTIONS,
  CUSTOMER_INVOICE_YEAR_END_FILTER_OPTIONS,
  DEFAULT_CUSTOMER_INVOICE_FILTERS,
  filterCustomerInvoices,
  hasActiveCustomerInvoiceFilters,
  type CustomerInvoicePaymentFilter,
  type CustomerInvoiceSortMode,
  type CustomerInvoiceYearEndFilter,
} from '@/lib/customerInvoiceFilters'
import type { DomesticSalesVatTreatment } from '@/lib/vatDomain'
import AccountingAttachmentHistory from './AccountingAttachmentHistory'

interface CustomerInvoicesPanelProps {
  owner?: string
  verifyProfile: () => Promise<string>
  selectedYear: number
  isYearLocked: boolean
  vatStatus: 'registered' | 'not_registered' | 'unknown'
  domesticSalesVatTreatment: DomesticSalesVatTreatment
  onUploadAttachment: (file: File, plannedPath?: string) => Promise<string>
  onBookkeepingChanged: () => Promise<void>
}

interface InvoiceFormState {
  invoiceNumber: string
  customerName: string
  invoiceDate: string
  serviceDate: string
  dueDate: string
  grossAmount: string
  vatTreatment: CustomerInvoiceVatTreatment
  vatRate: string
  attachment: File | null
}

function initialForm(input: {
  vatStatus: CustomerInvoicesPanelProps['vatStatus']
  domesticSalesVatTreatment: DomesticSalesVatTreatment
}): InvoiceFormState {
  return {
    invoiceNumber: '',
    customerName: '',
    invoiceDate: '',
    serviceDate: '',
    dueDate: '',
    grossAmount: '',
    vatTreatment: defaultCustomerInvoiceVatTreatment(input),
    vatRate: '25',
    attachment: null,
  }
}

function invoiceVerificationSuffix(name: InvoiceAction, verNr: unknown) {
  if (name === 'create_customer_invoice_atomic' || name === 'update_customer_invoice_unbooked_atomic') return ''
  return verNr ? ` VER-${verNr}.` : ''
}

function invoiceBookingLabel(booking: CustomerInvoice['bookings'][number]) {
  if (booking.bookingKind === 'historical_payment_same_year') {
    return `${formatCustomerInvoiceDate(booking.bookingDate)}: historisk betalning`
  }
  if (booking.bookingKind === 'year_end_receivable') {
    return `${formatCustomerInvoiceDate(booking.bookingDate)}: kundfordran vid bokslut`
  }
  if (booking.bookingKind === 'receivable_settlement') {
    return `${formatCustomerInvoiceDate(booking.bookingDate)}: betalning av kundfordran`
  }
  if (booking.bookingKind === 'payment_same_year_reversal') {
    return `${formatCustomerInvoiceDate(booking.bookingDate)}: direktbetalning ångrad`
  }
  if (booking.bookingKind === 'receivable_settlement_reversal') {
    return `${formatCustomerInvoiceDate(booking.bookingDate)}: betalning av kundfordran ångrad`
  }
  return `${formatCustomerInvoiceDate(booking.bookingDate)}: betalning bokförd`
}

export default function CustomerInvoicesPanel({
  owner,
  verifyProfile,
  selectedYear,
  isYearLocked,
  vatStatus,
  domesticSalesVatTreatment,
  onUploadAttachment,
  onBookkeepingChanged,
}: CustomerInvoicesPanelProps) {
  const [form, setForm] = useState<InvoiceFormState>(() =>
    initialForm({ vatStatus, domesticSalesVatTreatment })
  )
  const [createResetGeneration, setCreateResetGeneration] = useState(0)
  const [createNativeDraft, setCreateNativeDraft] = useState(false)
  const [invoices, setInvoices] = useState<CustomerInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const invoiceLoadSequence = useRef(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const { action, state: actionState } = useEconomicAction()
  const invoiceAttempt = useInvoiceBookingAttempt(owner)
  async function verifyInvoiceOwner() {
    const ticket = requireProfileContext()
    // verifyProfile returns a bearer token, never an owner id.
    await verifyProfile()
    requireProfileContext(ticket)
    if (!owner || ticket.userId !== owner) throw new Error('Inloggningen har ändrats. Läs in profilen igen.')
    return ticket.userId
  }
  const [batchSnapshot,setBatchSnapshot]=useState<{owner:string;progress:ReceivableBatchProgress|null;error:string|null}|null>(null)
  const batchProgress=batchSnapshot && batchSnapshot.owner===owner?batchSnapshot.progress:null
  const batchStorageError=batchSnapshot && batchSnapshot.owner===owner?batchSnapshot.error:null
  useEffect(()=>{
    const refresh=()=>{if(!owner||!invoiceAttempt.isCurrent())return;try{setBatchSnapshot({owner,progress:readReceivableBatch(localStorage,owner),error:null})}catch(e){setBatchSnapshot({owner,progress:null,error:e instanceof Error?e.message:'Fakturalistan kunde inte läsas säkert.'})}}
    refresh();window.addEventListener('storage',refresh);window.addEventListener('sololedger-receivable-batch-changed',refresh)
    return()=>{window.removeEventListener('storage',refresh);window.removeEventListener('sololedger-receivable-batch-changed',refresh)}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[owner,invoiceAttempt.ready])
  function persistBatch(b:ReceivableBatchProgress){
    if(!invoiceAttempt.isCurrent()||b.userId!==owner)throw new Error('Inloggningen har ändrats. Kontrollera listan med rätt användare.')
    saveReceivableBatch(localStorage,b);setBatchSnapshot({owner:b.userId,progress:b,error:null});window.dispatchEvent(new Event('sololedger-receivable-batch-changed'))
  }
  const invoiceReceipt = useRef('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [paymentDates, setPaymentDates] = useState<Record<string, string>>({})
  const { connect: connectForms, observe: observeForms, reason: nativeFormReason } = useActionForms()
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null)
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<InvoiceFormState>(() =>
    initialForm({ vatStatus, domesticSalesVatTreatment })
  )
  const [editAttachmentUrl, setEditAttachmentUrl] = useState<string | null>(null)

  const [invoiceFilters, setInvoiceFilters] = useState({
    ...DEFAULT_CUSTOMER_INVOICE_FILTERS,
  })

  const loadInvoices = useCallback(async (options?: { clearNoticeOnSuccess?: boolean }) => {
    const sequence = ++invoiceLoadSequence.current
    const isCurrent = () => invoiceLoadSequence.current === sequence
    setLoading(true)
    setLoadError(null)
    setInvoices([])
    try {
      const rows = await getCustomerInvoices(selectedYear)
      if (!isCurrent()) return false
      setInvoices(rows)
      setNotice(current =>
        options?.clearNoticeOnSuccess
          ? null
          : current?.type === 'error'
            ? current
            : null
      )
      return true
    } catch (error) {
      if (!isCurrent()) return false
      setLoadError(`Kunde inte hämta fakturor för ${selectedYear}. Inga belopp visas. Försök igen.`)
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Kunde inte hämta fakturor.',
      })
      return false
    } finally {
      if (isCurrent()) setLoading(false)
    }
  }, [selectedYear])

  const vatPolicy = useMemo(
    () => getCustomerInvoiceVatPolicy({ vatStatus, domesticSalesVatTreatment }),
    [domesticSalesVatTreatment, vatStatus]
  )

  useEffect(() => {
    setForm(prev => ({
      ...prev,
      vatTreatment: prev.vatTreatment === 'unknown' ? vatPolicy.safeDefault : prev.vatTreatment,
    }))
  }, [vatPolicy])

  useEffect(() => {
    void loadInvoices()
  }, [loadInvoices])

  const yearEndBlockers = useMemo(
    () => invoices
      .map(invoice => customerInvoiceYearCloseBlockerFor(invoice, selectedYear))
      .filter((reason): reason is string => Boolean(reason)),
    [invoices, selectedYear]
  )

  const unpaidInvoices = invoices.filter(invoice => invoice.paymentStatus === 'unpaid')
  const yearEndCandidates = invoices.filter(invoice =>
    customerInvoiceNeedsYearEndBooking(invoice, selectedYear)
  )
  const unsafeVatBlockers = invoices.filter(invoice =>
    customerInvoiceHasUnsafeVatBlocker(invoice, selectedYear)
  )
  const filteredInvoices = useMemo(
    () => filterCustomerInvoices({
      invoices,
      filters: invoiceFilters,
      selectedYear,
    }),
    [invoiceFilters, invoices, selectedYear]
  )
  const invoiceFiltersActive = hasActiveCustomerInvoiceFilters(invoiceFilters)
  const yearEndTotal = yearEndCandidates.reduce(
    (sum, invoice) => sum + invoice.grossAmount,
    0
  )

  function clearInvoiceFilters() {
    setInvoiceFilters({ ...DEFAULT_CUSTOMER_INVOICE_FILTERS })
  }

  function filterButtonClass(active: boolean) {
    return `h-8 rounded-full border px-3 text-[10px] font-black uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100 ${
      active
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm'
        : 'border-gray-200 bg-white text-gray-400 hover:border-gray-300 hover:text-gray-600'
    }`
  }

  const invoiceAttemptReason = invoiceAttempt.error ?? (invoiceAttempt.pending ? 'Ett fakturaförsök behöver bekräftas. Nya fakturaåtgärder är spärrade tills resultatet är bekräftat.' : !invoiceAttempt.ready ? 'Kontrollerar sparade fakturaförsök. Vänta tills kontrollen är klar.' : null)
  const invoiceReview = useCustomerInvoiceReview(owner, JSON.stringify({form,paymentDates,invoices,selectedYear,isYearLocked,vatStatus,domesticSalesVatTreatment}), form.attachment)
  const uploadedInvoiceFile = useRef<{owner:string;file:File;path:string}|null>(null)
  const plannedInvoiceFile = useRef<{owner:string;file:File;path:string}|null>(null)
  const writeConditions = { busy: busyKey !== null || actionState.busy || invoiceReview.loading, busyReason: actionState.message || 'Fakturaåtgärden pågår. Vänta tills den är klar.', blockedReason: invoiceAttemptReason || batchStorageError || (receivableBatchUncertain(batchProgress)?'Fakturalistan har ett osäkert resultat. Kontrollera kvittona eller återuppta samma sparade försök.':null) }
  const confirmation = useConfirmation(useMemo(() => ({ owner, editingInvoiceId, editForm, editAttachmentUrl, invoices, selectedYear, isYearLocked, vatStatus, domesticSalesVatTreatment, pending: invoiceAttempt.pending, error: invoiceAttempt.error, ready: invoiceAttempt.ready, batchStorageError }), [owner, editingInvoiceId, editForm, editAttachmentUrl, invoices, selectedYear, isYearLocked, vatStatus, domesticSalesVatTreatment, invoiceAttempt.pending, invoiceAttempt.error, invoiceAttempt.ready, batchStorageError]))
  const hasSharedWriteReason = writeConditions.busy || !!writeConditions.blockedReason
  const initialCreateForm = initialForm({ vatStatus, domesticSalesVatTreatment })
  const hasCreateDraft = createNativeDraft || (Object.keys(initialCreateForm) as (keyof InvoiceFormState)[]).some(key => form[key] !== initialCreateForm[key])
  const clearCreateBlock = invoiceAttemptReason || (actionState.kind === 'unknown' ? 'Kontrollera det sparade fakturaförsöket innan du rensar.' : null)
  const clearCreateState = actionAvailability({ busy: writeConditions.busy, busyReason: 'En fakturaåtgärd pågår. Vänta tills den är klar.', blockedReason: clearCreateBlock, validationReason: hasCreateDraft ? null : 'Formuläret är redan rensat.' })
  function clearCreateDraft(event: React.MouseEvent<HTMLButtonElement>) {
    if (clearCreateState.disabled || action.current.busy || action.current.kind === 'unknown' || !invoiceAttempt.isCurrent() || event.currentTarget.matches(':disabled')) return
    setForm(initialForm({ vatStatus, domesticSalesVatTreatment }))
    setCreateNativeDraft(false)
    setCreateResetGeneration(value => value + 1)
  }
  function observeCreateDraft(event: FormEvent<HTMLFormElement>) {
    const element = event.currentTarget
    // Let controlled date fields finish handling input before observing their text.
    requestAnimationFrame(() => {
      if (element.isConnected) setCreateNativeDraft(Array.from(element.querySelectorAll<HTMLInputElement>('input[type="text"]')).some(control => control.value !== ''))
    })
  }
  function createAvailability(nativeReason = nativeFormReason('invoice-create')) {
    return actionAvailability({ ...writeConditions, blockedReason: writeConditions.blockedReason || (isYearLocked ? 'Räkenskapsåret är låst för ändringar.' : null),
      validationReason: nativeReason || customerInvoiceUnsupportedYearNotice(form) || (!form.attachment ? 'Lägg till fakturaunderlaget innan du registrerar fakturan.' : form.vatTreatment === 'taxable' && !vatPolicy.taxableAllowed ? vatPolicy.taxableBlocker ?? 'Kontrollera företagets momsinställningar i Profil.' : null) })
  }
  function editYearLocked(invoice: CustomerInvoice) {
    return isYearLocked && (customerInvoiceYearEndFiscalYear(invoice) === selectedYear ||
      (editingInvoiceId === invoice.id && customerInvoiceYearEndFiscalYear({ ...invoice, invoiceDate: editForm.invoiceDate, serviceDate: editForm.serviceDate }) === selectedYear))
  }
  function editPolicyReason(invoice: CustomerInvoice, attachmentUrl: string | null = editForm.attachment ? null : editAttachmentUrl) {
      const grossAmount = Number(editForm.grossAmount)
      const editVatRate = editForm.vatTreatment === 'taxable' ? Number(editForm.vatRate) : null
      const vatRelevantChanged =
        editForm.vatTreatment !== invoice.vatTreatment ||
        editVatRate !== invoice.vatRate ||
        grossAmount !== invoice.grossAmount ||
        editForm.invoiceDate !== invoice.invoiceDate ||
        editForm.serviceDate !== invoice.serviceDate ||
        attachmentUrl !== invoice.attachmentUrl

      return vatRelevantChanged && editForm.vatTreatment === 'taxable' && !vatPolicy.taxableAllowed
        ? vatPolicy.taxableBlocker ?? 'Kundfakturan kan inte uppdateras med svensk moms enligt Profil.' : null
  }
  function editAvailability(invoice: CustomerInvoice, nativeReason = nativeFormReason('invoice-edit-'+invoice.id)) {
    return actionAvailability({ ...writeConditions, blockedReason: writeConditions.blockedReason || (editYearLocked(invoice) ? 'Räkenskapsåret är låst för ändringar.' : null), validationReason: nativeReason || customerInvoiceUnsupportedYearNotice(editForm) || (!editForm.attachment && !editAttachmentUrl ? 'Lägg till fakturaunderlaget innan du sparar.' : editPolicyReason(invoice)) })
  }
  function paymentReason(invoice: CustomerInvoice, nativeReason: string | null) {
    const paymentDateIso = parseSvDateToIso(paymentDates[invoice.id] ?? '')
    const anyReceivableBooked = hasAnyCustomerInvoiceYearEndBooking(invoice)
    const receivableDate = invoice.bookings.filter(booking => booking.bookingKind === 'year_end_receivable').map(booking => booking.bookingDate).sort().at(-1)
    return customerInvoiceUnsupportedYearNotice(invoice) || (invoice.vatTreatment === 'unknown' ? 'SoloLedger stoppar betalning och bokslut tills fakturans momsstatus är säker.'
      : nativeReason || !paymentDateIso ? nativeReason || 'Ange ett giltigt betalningsdatum innan du registrerar betalningen.'
      : isYearLocked && Number(paymentDateIso.slice(0,4)) === selectedYear ? 'Räkenskapsår '+selectedYear+' är låst för ändringar.'
      : !anyReceivableBooked && paymentDateIso.slice(0,4) !== invoice.invoiceDate.slice(0,4) ? 'Betalning utanför fakturaåret kräver årsskiftesbokning av kundfordran först.'
      : receivableDate && paymentDateIso <= receivableDate ? 'Betalningsdatumet måste ligga efter bokslutsbokningen.' : null)
  }
  function yearEndAvailability() {
    return actionAvailability({ ...writeConditions, blockedReason: writeConditions.blockedReason || (isYearLocked ? 'Räkenskapsåret är låst för ändringar.' : null), validationReason: yearEndCandidates.length === 0 ? 'Det finns inga kundfordringar att bokföra för året.' : null })
  }
  function undoAvailability(invoice: CustomerInvoice) {
    return actionAvailability({ ...writeConditions, blockedReason: writeConditions.blockedReason || (isYearLocked && Number(invoice.paidAt?.slice(0,4)) === selectedYear ? 'Betalningen ligger i ett låst räkenskapsår och kan inte ångras automatiskt.' : null) })
  }
  function paymentAvailability(invoice: CustomerInvoice, nativeReason = nativeFormReason('invoice-payment-'+invoice.id)) {
    return actionAvailability({ ...writeConditions, validationReason: paymentReason(invoice, nativeReason) })
  }

  async function refreshAfterAction(message: string) {
    action.confirm(message + invoiceReceipt.current)
    const invoicesOk = await loadInvoices()
    const centralOk = await action.refresh(onBookkeepingChanged)
    if (!invoicesOk || !centralOk) action.displayFailed()
    setNotice(null)
  }

  async function runInvoiceWrite(name: InvoiceAction, args: Record<string, unknown>, onDispatch?:()=>void, onConfirmed?:(receipt:Record<string,unknown>)=>void) {
    const result = await invoiceAttempt.run(false, async () => {
      const verifiedOwner = await verifyInvoiceOwner()
      if (!owner || verifiedOwner !== owner) throw new Error('Inloggningen har ändrats. Läs in profilen igen.')
      return makeInvoiceBookingAttempt(owner, name, args)
    }, () => { onDispatch?.(); action.sent() })
    if (!invoiceAttempt.isCurrent()) throw new Error('Inloggningen har ändrats.')
    onConfirmed?.(result.receipt)
    invoiceReceipt.current = invoiceVerificationSuffix(name, result.receipt.ver_nr)
    if (result.cleanupError) {
      const wording = name === 'create_customer_invoice_atomic' ? economicActionMessages.invoiceCreate
        : name === 'update_customer_invoice_unbooked_atomic' ? economicActionMessages.invoiceEdit
        : name === 'undo_customer_invoice_payment_atomic' ? economicActionMessages.invoicePaymentUndo
        : name === 'book_customer_invoice_year_end_receivable_atomic' ? economicActionMessages.invoiceReceivable
        : economicActionMessages.invoicePayment
      action.confirm(wording.done + invoiceReceipt.current + ' Det sparade försöket kunde inte avslutas. Återuppta samma försök.')
      throw new Error('Det sparade försöket kunde inte avslutas i webbläsaren. Återuppta samma försök.')
    }
  }

  function invoiceFailure(error: unknown) {
    if (!invoiceAttempt.isCurrent()) return
    if (error instanceof InvoiceAttemptUncertainError) action.sent()
    action.fail(error instanceof InvoiceAttemptRejectedError)
    setNotice(error instanceof Error ? { type: 'error', text: error.message } : null)
  }

  async function resumeInvoiceAttempt() {
    const saved = invoiceAttempt.pending
    if (!saved) return
    const name = saved.request.action
    const wording = name === 'create_customer_invoice_atomic' ? economicActionMessages.invoiceCreate
      : name === 'update_customer_invoice_unbooked_atomic' ? economicActionMessages.invoiceEdit
      : name === 'undo_customer_invoice_payment_atomic' ? economicActionMessages.invoicePaymentUndo
      : name === 'book_customer_invoice_year_end_receivable_atomic' ? economicActionMessages.invoiceReceivable
      : economicActionMessages.invoicePayment
    if (!action.begin(wording)) return
    setBusyKey('recovery')
    setNotice(null)
    try {
      const result = await invoiceAttempt.run(true, async () => { throw new Error('Återuppta samma sparade försök.') }, () => action.sent())
      if (!invoiceAttempt.isCurrent()) return
      if(name==='book_customer_invoice_year_end_receivable_atomic' && owner){
        const b=readReceivableBatch(localStorage,owner)
        if(b?.items.some(i=>i.key===result.receipt.attempt_key))persistBatch(applyReceivableReceipt(b,String(result.receipt.attempt_key),result.receipt))
      }
      invoiceReceipt.current = invoiceVerificationSuffix(name, result.receipt.ver_nr)
      await refreshAfterAction(wording.done + (result.cleanupError ? ' Det sparade försöket kunde inte avslutas. Återuppta samma försök.' : ''))
    } catch (error) { invoiceFailure(error) }
    finally { action.end(); setBusyKey(null) }
  }

  async function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createAvailability(formActionReason(event.currentTarget)).disabled) return
    await invoiceReview.start(async () => {
      const verified = await verifyInvoiceOwner()
      if (!owner || verified !== owner || !form.attachment) throw new Error('Kontrollera inloggningen och fakturaunderlaget.')
      const ext: Record<string,string> = {'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'}
      if (!ext[form.attachment.type]) throw new Error('Endast JPG, PNG, WebP och PDF accepteras.')
      const cached = uploadedInvoiceFile.current ?? plannedInvoiceFile.current
      const path = cached?.owner === owner && cached.file === form.attachment ? cached.path : owner+'/'+crypto.randomUUID()+'.'+ext[form.attachment.type]
      plannedInvoiceFile.current = {owner,file:form.attachment,path}
      return {action:'create_customer_invoice_atomic',args:{p_payload:buildCustomerInvoicePayload({invoiceNumber:form.invoiceNumber,customerName:form.customerName,invoiceDate:form.invoiceDate,serviceDate:form.serviceDate,dueDate:form.dueDate,grossAmount:Number(form.grossAmount),vatTreatment:form.vatTreatment,vatRate:form.vatTreatment==='taxable'?Number(form.vatRate):null,attachmentUrl:path})}}
    })
  }

  async function confirmInvoiceReview() {
    const r = invoiceReview.review
    if (!r || action.current.busy || busyKey !== null || invoiceAttemptReason) return
    const creating = r.input.action === 'create_customer_invoice_atomic'
    const undo = r.input.action === 'undo_customer_invoice_payment_atomic'
    const receivable = r.input.action === 'book_customer_invoice_year_end_receivable_atomic'
    const wording = creating ? economicActionMessages.invoiceCreate : undo ? economicActionMessages.invoicePaymentUndo : receivable ? economicActionMessages.invoiceReceivable : economicActionMessages.invoicePayment
    if (!action.begin(wording)) return
    setBusyKey('review-confirm');setNotice(null)
    try {
      if (await verifyInvoiceOwner() !== r.owner) throw new Error('Inloggningen har ändrats.')
      invoiceReview.assertCurrent(r)
      if (creating) {
        if (!r.file) throw new Error('Fakturaunderlaget saknas.')
        const path = r.server.invoice.attachment_url!
        const cached = uploadedInvoiceFile.current
        if (!cached || cached.owner !== r.owner || cached.file !== r.file || cached.path !== path) {
          const uploaded = await onUploadAttachment(r.file,path)
          if (uploaded !== path) throw new Error('Bilagan ändrades. Granska igen.')
          uploadedInvoiceFile.current = {owner:r.owner,file:r.file,path}
        }
        invoiceReview.assertCurrent(r)
      }
      await runInvoiceWrite(r.input.action,reviewedCustomerInvoiceArgs(r.input,r.server,crypto.randomUUID()))
      if (!invoiceAttempt.isCurrent()) return
      invoiceReview.close()
      if (creating) {setForm(initialForm({vatStatus,domesticSalesVatTreatment}));setCreateResetGeneration(v=>v+1);uploadedInvoiceFile.current=null;plannedInvoiceFile.current=null}
      else if (!undo && !receivable) setPaymentDates(previous=>({...previous,[String(r.input.args.p_invoice_id)]:''}))
      await refreshAfterAction(creating?'Fakturan är registrerad. Ingen bokföring har skapats.':undo?'Betalningen är ångrad. Originalverifikationen bevaras och fakturan är obetald igen.':receivable?'Kundfordran är bokförd vid bokslut. Fakturan är fortfarande obetald.':r.input.action==='settle_customer_invoice_receivable_atomic'?'Betalningen är registrerad utan ny intäkt eller moms.':'Betalningen är registrerad som direkt betald försäljning.')
    } catch (error) {
      invoiceFailure(error)
      // A sent/uncertain attempt is resumed with its exact saved request. Never reconfirm it.
      invoiceReview.close()
    } finally {action.end();setBusyKey(null)}
  }

  async function handleBookYearEndReceivable(invoice: CustomerInvoice) {
    if(yearEndAvailability().disabled)return
    await invoiceReview.start(async()=>{
      if(await verifyInvoiceOwner()!==owner)throw new Error('Inloggningen har ändrats.')
      return {action:'book_customer_invoice_year_end_receivable_atomic',args:{p_invoice_id:invoice.id,p_fiscal_year:selectedYear}}
    })
  }
  async function handleBookAllYearEndReceivables() {
    if(yearEndAvailability().disabled)return
    await invoiceReview.startBatch(yearEndCandidates.map(i=>i.id),selectedYear)
  }
  async function confirmReceivableBatch(){
    const draft=invoiceReview.batchReview
    if(!draft||!owner||action.current.busy||writeConditions.blockedReason)return
    if(!action.begin(economicActionMessages.invoiceReceivables))return
    setBusyKey('year-end-all');setNotice(null)
    let progress:ReceivableBatchProgress|null=null
    try{
      invoiceReview.assertCurrentBatch(draft)
      const verified=await verifyInvoiceOwner();if(verified!==owner)throw new Error('Inloggningen har ändrats.')
      if(!navigator.locks)throw new Error('Webbläsaren saknar stöd för säkra fakturalistor.')
      await navigator.locks.request('sololedger.receivableBatch.'+owner,{ifAvailable:true},async lock=>{
        if(!lock)throw new Error('Fakturalistan hanteras i en annan flik.')
        const stored=readReceivableBatch(localStorage,owner)
        if(receivableBatchUncertain(stored))throw new Error('Kontrollera den tidigare listans osäkra resultat först.')
        invoiceReview.assertCurrentBatch(draft)
        progress=makeReceivableBatch(draft);persistBatch(progress)
        for(let index=0;index<progress.items.length;index++){
          invoiceReview.assertCurrentBatch(draft);assertSameReceivableBatch(readReceivableBatch(localStorage,owner),progress)
          const item=progress.items[index]
          try{
            await runInvoiceWrite('book_customer_invoice_year_end_receivable_atomic',receivableItemArgs(item),()=>{
              invoiceReview.assertCurrentBatch(draft)
              progress={...progress!,items:progress!.items.map((i,n)=>n===index?{...i,status:'pending'}:i)};persistBatch(progress)
            },receipt=>{progress=applyReceivableReceipt(progress!,item.key,receipt);persistBatch(progress)})
          }catch(error){
            if(!invoiceAttempt.isCurrent())throw error
            const status=progress.items[index].status
            if(status!=='confirmed'){
              const sent=progress.items[index].status==='pending'
              progress={...progress,items:progress.items.map((i,n)=>n!==index?i:{...i,status:error instanceof InvoiceAttemptRejectedError?'rejected':sent?'uncertain':'unprocessed'})};persistBatch(progress)
            }
            throw error
          }
        }
      })
      invoiceReview.close()
      await refreshAfterAction('Samtliga granskade kundfordringar är bokförda individuellt. Se listans verifikationer nedan.')
    }catch(error){
      if(invoiceAttempt.isCurrent()){
        const stopped=progress as ReceivableBatchProgress|null
        const count=stopped?.items.filter(i=>i.status==='confirmed').length??0
        if(receivableBatchUncertain(stopped))action.fail(false,`${count} kundfordringar är bekräftade. `)
        else action.confirm(`Listan stoppades. ${count} kundfordringar är bekräftade; se avvisade och ännu inte behandlade fakturor nedan. Ingen automatisk fortsättning sker.`)
        setNotice({type:'error',text:error instanceof Error?error.message:'Listan stoppades. Kontrollera delresultaten.'});invoiceReview.close()
        await action.refresh(async()=>{const ok=await loadInvoices();await onBookkeepingChanged();return ok})
      }
    }finally{action.end();setBusyKey(null)}
  }
  async function checkReceivableBatch(){
    if(!owner||action.current.busy||busyKey!==null)return
    setBusyKey('batch-receipts');setNotice(null)
    try{
      let b=readReceivableBatch(localStorage,owner);if(!b)return
      for(const item of b.items.filter(i=>i.status==='pending'||i.status==='uncertain')){
        const receipt=await getCustomerInvoiceReviewReceipt(receivableItemArgs(item));if(!invoiceAttempt.isCurrent())return
        assertSameReceivableBatch(readReceivableBatch(localStorage,owner),b)
        if(receipt){b=applyReceivableReceipt(b,item.key,receipt);persistBatch(b)}
      }
      await loadInvoices();await onBookkeepingChanged()
      setNotice({type:'success',text:'Listans kvitton är kontrollerade utan ny bokföring. Inget saknat kvitto tolkas som ett avslag. Återuppta ett kvarvarande sparat försök separat.'})
    }catch(e){if(invoiceAttempt.isCurrent())setNotice({type:'error',text:e instanceof Error?e.message:'Kvittona kunde inte kontrolleras.'})}
    finally{setBusyKey(null)}
  }

  async function handlePayment(invoice: CustomerInvoice) {
    if (paymentAvailability(invoice).disabled) return
    const paymentDate = parseSvDateToIso(paymentDates[invoice.id] ?? '')
    if (!paymentDate) return
    await invoiceReview.start(async () => {
      if (await verifyInvoiceOwner() !== owner) throw new Error('Inloggningen har ändrats.')
      return {action:(hasAnyCustomerInvoiceYearEndBooking(invoice)?'settle_customer_invoice_receivable_atomic':'record_customer_invoice_payment_atomic') as CustomerInvoiceReviewAction,args:{p_invoice_id:invoice.id,p_payment_date:paymentDate}}
    })
  }

  function beginEdit(invoice: CustomerInvoice) {
    if (action.current.busy || writeConditions.blockedReason || editYearLocked(invoice)) return
    setNotice(null)
    setEditingInvoiceId(invoice.id)
    setEditAttachmentUrl(invoice.attachmentUrl)
    setEditForm({
      invoiceNumber: invoice.invoiceNumber,
      customerName: invoice.customerName,
      invoiceDate: invoice.invoiceDate,
      serviceDate: invoice.serviceDate,
      dueDate: invoice.dueDate,
      grossAmount: String(invoice.grossAmount),
      vatTreatment: invoice.vatTreatment,
      vatRate: String(invoice.vatRate ?? 25),
      attachment: null,
    })
  }

  function cancelEdit() {
    setEditingInvoiceId(null)
    setEditAttachmentUrl(null)
    setEditForm(initialForm({ vatStatus, domesticSalesVatTreatment }))
    setNotice(null)
  }

  async function handleEditInvoice(invoice: CustomerInvoice, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const editElement = event.currentTarget
    if (editAvailability(invoice, formActionReason(editElement)).disabled) return
    let ticket
    try { ticket = requireProfileContext() } catch { setNotice({ type: 'error', text: 'Företagsprofilen behöver verifieras innan fakturan kan ändras.' }); return }
    const confirmed = await confirmation.ask({ title: 'Spara fakturans ändringar', confirmLabel: 'Spara fakturans ändringar',
      description: 'Uppdaterar den obokförda fakturan och dess underlag. Ingen bokföring eller betalning skapas.',
      details: <dl className="grid gap-3 sm:grid-cols-2">
        <div><dt>Fakturanummer</dt><dd className="font-semibold">{invoice.invoiceNumber} → {editForm.invoiceNumber}</dd></div>
        <div><dt>Kund</dt><dd>{editForm.customerName}</dd></div>
        <div><dt>Fakturadatum</dt><dd>{formatCustomerInvoiceDate(editForm.invoiceDate)}</dd></div>
        <div><dt>Utförandedatum</dt><dd>{formatCustomerInvoiceDate(editForm.serviceDate)}</dd></div>
        <div><dt>Förfallodatum</dt><dd>{formatCustomerInvoiceDate(editForm.dueDate)}</dd></div>
        <div><dt>Belopp</dt><dd>{fmtCustomerInvoiceCurrency(Number(editForm.grossAmount))}</dd></div>
        <div><dt>Moms</dt><dd>{customerInvoiceVatLabel({ ...invoice, vatTreatment: editForm.vatTreatment, vatRate: editForm.vatTreatment === 'taxable' ? Number(editForm.vatRate) : null })}</dd></div>
        <div><dt>Fakturaunderlag</dt><dd>{editForm.attachment?.name ?? 'Befintligt underlag behålls'}</dd></div>
      </dl> })
    if (!confirmed || !confirmation.isCurrent() || !isCurrentProfileContext(ticket) || ticket.userId !== owner || !editElement.isConnected || editAvailability(invoice, formActionReason(editElement)).disabled) return
    setNotice(null)
    if (!action.begin(economicActionMessages.invoiceEdit)) return
    setBusyKey(`edit-${invoice.id}`)

    try {
      const grossAmount = Number(editForm.grossAmount)
      if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
        throw new Error('Fakturabeloppet måste vara större än 0.')
      }

      const attachmentUrl = editForm.attachment
        ? await onUploadAttachment(editForm.attachment)
        : editAttachmentUrl

      requireProfileContext(ticket)
      if (!confirmation.isCurrent()) throw new Error('Fakturauppgifterna ändrades. Granska ändringarna igen.')
      if (!attachmentUrl) {
        throw new Error('Fakturaunderlag krävs för kundfaktura.')
      }
      const editVatRate = editForm.vatTreatment === 'taxable' ? Number(editForm.vatRate) : null
      const policyReason = editPolicyReason(invoice, attachmentUrl)
      if (policyReason) throw new Error(policyReason)

      await verifyInvoiceOwner()
      requireProfileContext(ticket)
      if (!confirmation.isCurrent()) throw new Error('Fakturauppgifterna ändrades. Granska ändringarna igen.')
      await runInvoiceWrite('update_customer_invoice_unbooked_atomic', { p_invoice_id: invoice.id, p_payload: { ...buildCustomerInvoicePayload({
        invoiceNumber: editForm.invoiceNumber,
        customerName: editForm.customerName,
        invoiceDate: editForm.invoiceDate,
        serviceDate: editForm.serviceDate,
        dueDate: editForm.dueDate,
        grossAmount,
        vatTreatment: editForm.vatTreatment,
        vatRate: editVatRate,
        attachmentUrl,
      }), idempotency_key: crypto.randomUUID() } })

      cancelEdit()
      await refreshAfterAction(`Faktura ${editForm.invoiceNumber} är uppdaterad.`)
    } catch (error) {
      invoiceFailure(error)
    } finally {
      action.end()
      setBusyKey(null)
    }
  }

  async function requestUndoPayment(invoice: CustomerInvoice) {
    if (action.current.busy || undoAvailability(invoice).disabled) return
    await invoiceReview.start(async () => {
      if (await verifyInvoiceOwner() !== owner) throw new Error('Inloggningen har ändrats.')
      return {action:'undo_customer_invoice_payment_atomic',args:{p_invoice_id:invoice.id}}
    })
  }

  async function openAttachment(invoice: CustomerInvoice) {
    if (!invoice.attachmentUrl) return
    const { data, error } = await supabase
      .storage
      .from('attachments')
      .createSignedUrl(invoice.attachmentUrl, 60)
    if (error || !data?.signedUrl) {
      setNotice({
        type: 'error',
        text: error?.message ?? 'Kunde inte öppna fakturaunderlaget.',
      })
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  return (
    <>
    <ConfirmationDialog controller={confirmation} />
    <div id="invoice-action-status"><EconomicActionNotice state={actionState} detail={notice?.type === 'error' && (actionState.kind !== 'succeeded' || resultNeedsAttention(actionState.message)) ? notice.text : undefined} />
    {invoiceReview.error && <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{invoiceReview.error}</p>}
    {(invoiceAttempt.pending || invoiceAttempt.error || !invoiceAttempt.ready) && <div role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <p>{invoiceAttemptReason}</p>
      {invoiceAttempt.pending && <button type="button" disabled={actionState.busy} onClick={() => void resumeInvoiceAttempt()} className="mt-2 min-h-11 font-bold underline">Återuppta samma fakturaförsök</button>}
      {invoiceAttempt.error && <button type="button" disabled={actionState.busy} onClick={invoiceAttempt.refresh} className="mt-2 min-h-11 font-bold underline">Kontrollera lagringen igen</button>}
    </div>}</div>
    <AccountingDataBoundary ready={!loading && !loadError} error={loadError} year={selectedYear} onRetry={() => void loadInvoices()}>
    <section ref={connectForms} onInputCapture={observeForms} onChangeCapture={observeForms}
      data-testid="customer-invoices-panel"
      className="sl-invoices mb-6 rounded-[2rem] border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
    >
    <fieldset disabled={actionState.busy || !invoiceAttempt.ready || !!invoiceAttempt.pending} className="min-w-0">
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">
            Fakturor
          </p>
          <h2 className="mt-1 text-lg font-black tracking-tight text-gray-900">
            Kundfakturor som ska följas upp
          </h2>
          <p className="mt-2 text-xs font-bold leading-relaxed text-gray-500">
            Direktbetalningar bokförs i Bokföring. Här registreras kundfakturor som skickats ut men inte nödvändigtvis är betalda.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
            <p className="text-[9px] font-black uppercase text-gray-400">Obetalda</p>
            <p className="mt-1 text-lg font-black text-gray-900">{unpaidInvoices.length}</p>
          </div>
          <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
            <p className="text-[9px] font-black uppercase text-blue-500">Kvar att bokföra</p>
            <p className="mt-1 text-lg font-black text-blue-700">{yearEndCandidates.length}</p>
          </div>
          <div className="col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 sm:col-span-1">
            <p className="text-[9px] font-black uppercase text-emerald-600">Belopp att bokföra</p>
            <p className="mt-1 text-sm font-black text-emerald-700">
              {fmtCustomerInvoiceCurrency(yearEndTotal)}
            </p>
          </div>
        </div>
      </div>

      {notice && (notice.type !== 'error' || actionState.kind === 'idle' || (actionState.kind === 'succeeded' && !resultNeedsAttention(actionState.message))) && <ResultNotice kind={notice.type} message={notice.text} receipt={notice.type === 'success'} eventKey={notice} />}

      {(yearEndCandidates.length > 0 || unsafeVatBlockers.length > 0) && (
        <div className="invoice-year-end-frame">
        <details className="invoice-year-end rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <summary>
            <strong>Bokslut {selectedYear}: {yearEndCandidates.length} fakturor behöver kundfordran</strong>
            <span>
              {unsafeVatBlockers.length > 0
                ? unsafeVatBlockers.length + ' med oklar moms – betalning och bokslut stoppas'
                : 'Visa vägledning och åtgärder'}
              {' '}<span aria-hidden="true" className="invoice-disclosure-icon" />
            </span>
          </summary>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-800">
                Obetalda fakturor vid årets slut
              </p>
              <p className="mt-1 text-[10px] font-bold leading-relaxed text-amber-800">
                Kundfordran är pengar som kunden är skyldig företaget. Är fakturan obetald den 31 december bokför du den som kundfordran vid bokslut för det år fakturan hör till. Försäljningen och eventuell moms bokförs då tillsammans med fordran.
              </p>
              <p className="mt-1 text-[10px] font-bold leading-relaxed text-amber-800">
                Bokför först kundfordran. När kunden betalar efter årsskiftet registrerar du betalningen på det faktiska betalningsdatumet. Då regleras kundfordran utan ny försäljning eller moms. En momsfri faktura bokförs utan moms även vid bokslut.
              </p>
              <p className="mt-1 text-[10px] font-bold leading-relaxed text-amber-800">
                {yearEndCandidates.length} fakturor återstår att bokföra som kundfordran vid bokslut {selectedYear}.
                {unsafeVatBlockers.length > 0
                  ? ` ${unsafeVatBlockers.length} stoppas tills momsfakta är klar.`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleBookAllYearEndReceivables()}
              disabled={yearEndAvailability().disabled} aria-busy={yearEndAvailability().busy} aria-describedby={hasSharedWriteReason?'invoice-action-status':'invoice-year-end-reason'}
              className="sl-action h-10 rounded-xl bg-blue-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {busyKey === 'year-end-all' ? 'Hanterar...' : 'Granska kundfordringar'}
            </button>
          </div>
          {!hasSharedWriteReason && <ActionReason state={yearEndAvailability()} id="invoice-year-end-reason" />}
          </details>
          {yearEndBlockers.length > 0 && (
            <ul className="invoice-visible-warnings" aria-label="Viktiga bokslutsvarningar">
              {yearEndBlockers.map(reason => (
                <li key={reason} className="text-[10px] font-bold leading-relaxed text-amber-800">
                  {reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <details className="invoice-registration">
        <summary>
          <span>Registrera faktura</span>
          <span className="invoice-summary-hint">
            Lägg till ett skickat fakturaunderlag <span aria-hidden="true" className="invoice-disclosure-icon" />
          </span>
        </summary>
      <form key={createResetGeneration} onInputCapture={observeCreateDraft} data-action-id="invoice-create" onSubmit={handleCreateInvoice} className="border-t border-gray-100 pt-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-8">
          <label className="flex flex-col gap-1 xl:col-span-1">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Fakturanr</span>
            <input
              value={form.invoiceNumber}
              onChange={event => setForm(prev => ({ ...prev, invoiceNumber: event.target.value }))}
              className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
              required
            />
          </label>

          <label className="flex flex-col gap-1 xl:col-span-2">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Kund</span>
            <input
              value={form.customerName}
              onChange={event => setForm(prev => ({ ...prev, customerName: event.target.value }))}
              className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Fakturadatum</span>
            <SwedishDateInput
              value={form.invoiceDate}
              ariaLabel="Fakturadatum"
              onChange={value => setForm(prev => ({ ...prev, invoiceDate: value }))}
              className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Tjänstedatum</span>
            <SwedishDateInput
              value={form.serviceDate}
              ariaLabel="Tjänstedatum"
              onChange={value => setForm(prev => ({ ...prev, serviceDate: value }))}
              className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Förfallodatum</span>
            <SwedishDateInput
              value={form.dueDate}
              ariaLabel="Förfallodatum"
              onChange={value => setForm(prev => ({ ...prev, dueDate: value }))}
              className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Belopp inkl moms</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={form.grossAmount}
              onChange={event => setForm(prev => ({ ...prev, grossAmount: event.target.value }))}
              className="sl-money-input rounded-xl border p-3 text-sm font-black outline-none focus:border-emerald-300"
              required
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Momsfakta</span>
            <select
              value={form.vatTreatment}
              onChange={event => setForm(prev => ({
                ...prev,
                vatTreatment: event.target.value as CustomerInvoiceVatTreatment,
              }))}
              className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
            >
              <option value="unknown">Osäker - stoppa bokning</option>
              <option value="taxable" disabled={!vatPolicy.taxableAllowed}>
                Momspliktig svensk försäljning
              </option>
              <option value="exempt">Momsfri / ej moms</option>
            </select>
          </label>

          {form.vatTreatment === 'taxable' && (
            <label className="flex flex-col gap-1">
              <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Moms %</span>
              <select
                value={form.vatRate}
                onChange={event => setForm(prev => ({ ...prev, vatRate: event.target.value }))}
                className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
              >
                <option value="25">25%</option>
                <option value="12">12%</option>
                <option value="6">6%</option>
              </select>
            </label>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
          <span className="text-[9px] font-black uppercase text-gray-500">
            Fakturaunderlag
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-[9px] font-black uppercase tracking-wide text-white shadow-sm transition-colors hover:bg-emerald-700">
            <span>Välj fil</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={event =>
                setForm(prev => ({
                  ...prev,
                  attachment: event.target.files?.[0] ?? null,
                }))
              }
              className="sr-only"
              required
            />
          </label>
          <span
            className={`max-w-[260px] truncate text-[10px] font-bold ${
              form.attachment ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {form.attachment ? form.attachment.name : 'Underlag krävs för kundfaktura'}
          </span>
        </div>

        {form.vatTreatment === 'unknown' && (
          <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-[10px] font-bold text-amber-800">
            Fakturan kan sparas, men betalning och bokslut stoppas tills momsfakta är klar.
          </p>
        )}

        {vatPolicy.notice && (
          <p className="mt-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-[10px] font-bold text-gray-600">
            {vatPolicy.notice}
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={createAvailability().disabled} aria-busy={createAvailability().busy} aria-describedby={hasSharedWriteReason?'invoice-action-status':'invoice-create-reason'}
            className="h-10 rounded-xl bg-emerald-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {busyKey === 'create' ? 'Registrerar...' : 'Granska faktura'}
          </button>
        </div>
        <ClearDraftAction state={clearCreateState} showReason={clearCreateState.busy || !!clearCreateBlock} onClear={clearCreateDraft} />
        {!hasSharedWriteReason && <ActionReason state={createAvailability()} id="invoice-create-reason" />}
      </form>
      </details>

      <div className="mt-6 border-t border-gray-100 pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
              Registrerade fakturor
            </p>
            {invoices.length > 0 && (
              <p className="mt-1 text-[10px] font-bold text-gray-400">
                Visar {filteredInvoices.length} av {invoices.length} fakturor
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadInvoices({ clearNoticeOnSuccess: true })}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-gray-500 hover:bg-gray-50"
          >
            Uppdatera
          </button>
        </div>

        {loading ? (
          <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-xs font-bold text-gray-400">
            Hämtar fakturor...
          </p>
        ) : invoices.length === 0 ? (
          <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-xs font-bold text-gray-400">
            Inga kundfakturor registrerade till och med {selectedYear}.
          </p>
        ) : (
          <>
            <div className="mb-3 flex flex-col gap-2 rounded-2xl border border-gray-100 bg-gray-50/70 px-3 py-3">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <label className="relative w-full md:max-w-md">
                  <span className="sr-only">
                    Sök fakturor
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-gray-300"
                  >
                    ⌕
                  </span>
                  <input
                    type="search"
                    value={invoiceFilters.search}
                    onChange={event =>
                      setInvoiceFilters(prev => ({
                        ...prev,
                        search: event.target.value,
                      }))
                    }
                    placeholder="Fakturanr, kund, belopp eller fakturadatum"
                    className="h-10 w-full rounded-2xl border border-gray-200 bg-white pl-9 pr-4 text-sm font-bold text-gray-700 shadow-sm outline-none transition-colors placeholder:text-gray-300 focus:border-emerald-300 focus-visible:ring-2 focus-visible:ring-emerald-100"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 md:w-auto md:justify-start">
                  <span className="sr-only">Sortering</span>
                  <span className="text-[10px] font-black uppercase tracking-wide text-gray-300">
                    Sortering
                  </span>
                  <select
                    value={invoiceFilters.sort}
                    onChange={event =>
                      setInvoiceFilters(prev => ({
                        ...prev,
                        sort: event.target.value as CustomerInvoiceSortMode,
                      }))
                    }
                    className="h-9 max-w-full rounded-xl border border-gray-200 bg-white px-3 text-xs font-black text-gray-500 shadow-sm outline-none transition-colors focus:border-emerald-300 focus-visible:ring-2 focus-visible:ring-emerald-100"
                  >
                    {CUSTOMER_INVOICE_SORT_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wide text-gray-300">
                    Betalning
                  </span>
                  {CUSTOMER_INVOICE_PAYMENT_FILTER_OPTIONS.map(option => {
                    const active = invoiceFilters.payment === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setInvoiceFilters(prev => ({
                          ...prev,
                          payment: option.value as CustomerInvoicePaymentFilter,
                        }))}
                        className={filterButtonClass(active)}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wide text-gray-300">
                    Bokslut
                  </span>
                  {CUSTOMER_INVOICE_YEAR_END_FILTER_OPTIONS.map(option => {
                    const active = invoiceFilters.yearEnd === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setInvoiceFilters(prev => ({
                          ...prev,
                          yearEnd: option.value as CustomerInvoiceYearEndFilter,
                        }))}
                        className={filterButtonClass(active)}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>

                {invoiceFiltersActive && (
                  <>
                    <span className="mx-1 hidden h-4 w-px bg-gray-200 sm:block" aria-hidden="true" />
                    <span className="text-[11px] font-bold text-gray-400">
                      Visar {filteredInvoices.length} av {invoices.length} fakturor
                    </span>
                    <button
                      type="button"
                      onClick={clearInvoiceFilters}
                      className="h-8 rounded-full border border-gray-200 bg-white px-3 text-[10px] font-black uppercase tracking-wide text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-100"
                    >
                      Rensa
                    </button>
                  </>
                )}
              </div>
            </div>

            {filteredInvoices.length === 0 ? (
              <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-xs font-bold text-gray-400">
                Inga fakturor matchar sökning eller filter.
              </p>
            ) : (
          <div className="overflow-hidden rounded-xl border border-gray-100">
            <div className="hidden grid-cols-7 gap-3 bg-gray-50 px-4 py-3 text-[9px] font-black uppercase text-gray-400 md:grid">
              <span>Faktura</span>
              <span>Kund</span>
              <span>Datum</span>
              <span>Förfaller</span>
              <span>Belopp</span>
              <span>Status</span>
              <span>Detaljer</span>
            </div>
            <div className="divide-y divide-gray-100">
              {filteredInvoices.map(invoice => {
                const anyReceivableBooked = hasAnyCustomerInvoiceYearEndBooking(invoice)
                const needsYearEndBooking = customerInvoiceNeedsYearEndBooking(invoice, selectedYear)
                const paymentDate = paymentDates[invoice.id] ?? ''
                const expanded = expandedInvoiceId === invoice.id
                const paymentLabel = customerInvoicePaymentLabel(invoice)
                const yearEndLabel = customerInvoiceYearEndLabel(invoice, selectedYear)
                const blocker = customerInvoiceYearCloseBlockerFor(invoice, selectedYear)
                const canEditInvoice = invoice.paymentStatus === 'unpaid' && invoice.bookings.length === 0
                const canUndoPayment = customerInvoiceCanUndoPayment(invoice)
                const isEditing = editingInvoiceId === invoice.id
                const paymentState = paymentAvailability(invoice)
                const editState = editAvailability(invoice)
                const undoYearIsKnownLocked = isYearLocked && Number(invoice.paidAt?.slice(0, 4)) === selectedYear
                const editYearIsKnownLocked = editYearLocked(invoice)

                return (
                  <div
                    key={invoice.id}
                    data-testid="customer-invoice-card"
                    className={`px-4 py-3 transition-colors ${
                      expanded
                        ? 'bg-emerald-50/60 ring-1 ring-inset ring-emerald-200'
                        : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={`invoice-details-${invoice.id}`}
                      onClick={() => setExpandedInvoiceId(expanded ? null : invoice.id)}
                      className={`grid w-full grid-cols-1 gap-2 rounded-xl text-left md:grid-cols-7 md:items-center md:gap-3 ${
                        expanded ? 'bg-white px-3 py-2 shadow-sm' : ''
                      }`}
                    >
                      <span className="text-xs font-black text-gray-900">{invoice.invoiceNumber}</span>
                      <span className="text-xs font-bold text-gray-600">{invoice.customerName}</span>
                      <span className="text-[10px] font-bold text-gray-500"><span className="invoice-mobile-label">Datum </span>{formatCustomerInvoiceDate(invoice.invoiceDate)}</span>
                      <span className="text-[10px] font-bold text-gray-500"><span className="invoice-mobile-label">Förfaller </span>{formatCustomerInvoiceDate(invoice.dueDate)}</span>
                      <span className="text-xs font-black text-gray-900">
                        {fmtCustomerInvoiceCurrency(invoice.grossAmount)}
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-[9px] font-black uppercase ${
                          invoice.paymentStatus === 'paid'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}>
                          {paymentLabel}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[9px] font-black uppercase ${
                          anyReceivableBooked
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-gray-200 bg-white text-gray-500'
                        }`}>
                          {yearEndLabel}
                        </span>
                      </span>
                      <span className="text-[9px] font-black uppercase text-emerald-600 md:text-right">
                        {expanded ? 'Stäng' : 'Visa detaljer'}
                      </span>
                    </button>

                    {/* Keep draft inputs mounted while collapsed, including invalid date text. */}
                      <div
                        hidden={!expanded}
                        id={`invoice-details-${invoice.id}`}
                        className="invoice-details mt-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 shadow-sm"
                      >
                        <div data-testid="customer-invoice-details-header" className="mb-3 flex flex-col gap-3 border-b border-emerald-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="break-words text-xs font-black text-gray-900">
                              {invoice.invoiceNumber} · {invoice.customerName}
                            </p>
                            <p className="mt-0.5 text-[10px] font-bold text-gray-500">
                              {paymentLabel} · {yearEndLabel}
                            </p>
                          </div>
                          <div className="self-start rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 sm:shrink-0">
                            <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
                              Fakturabelopp
                            </p>
                            <p className="text-lg font-black tabular-nums text-gray-900">
                              {fmtCustomerInvoiceCurrency(invoice.grossAmount)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-bold text-gray-500">
                          <span>Tjänst {formatCustomerInvoiceDate(invoice.serviceDate)}</span>
                          <span>{customerInvoiceVatLabel(invoice)}</span>
                          <span>{invoice.attachmentUrl ? 'Underlag bifogat' : 'Underlag saknas'}</span>
                        </div>

                        {owner && <AccountingAttachmentHistory owner={owner} entityType="customer_invoice" entityId={invoice.id} locked={isYearLocked} onUpload={onUploadAttachment} />}

                        {invoice.bookings.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {invoice.bookings.map(booking => (
                              <span
                                key={booking.id}
                                className="rounded-md border border-gray-200 bg-white px-2 py-1 text-[9px] font-bold text-gray-500"
                              >
                                {invoiceBookingLabel(booking)}
                              </span>
                            ))}
                          </div>
                        )}

                        {blocker && (
                          <p className="mt-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-[10px] font-bold text-amber-800">
                            {blocker}
                          </p>
                        )}

                        {isEditing ? (
                          <form
                            onSubmit={event => void handleEditInvoice(invoice, event)}
                            data-action-id={'invoice-edit-'+invoice.id}
                            className="mt-3 rounded-xl border border-emerald-100 bg-white px-3 py-3"
                          >
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Fakturanr</span>
                                <input
                                  value={editForm.invoiceNumber}
                                  onChange={event => setEditForm(prev => ({ ...prev, invoiceNumber: event.target.value }))}
                                  className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                  required
                                />
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Kund</span>
                                <input
                                  value={editForm.customerName}
                                  onChange={event => setEditForm(prev => ({ ...prev, customerName: event.target.value }))}
                                  className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                  required
                                />
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Fakturadatum</span>
                                <SwedishDateInput
                                  value={editForm.invoiceDate}
                                  ariaLabel="Fakturadatum"
                                  onChange={value => setEditForm(prev => ({ ...prev, invoiceDate: value }))}
                                  className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                  required
                                />
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Tjänstedatum</span>
                                <SwedishDateInput
                                  value={editForm.serviceDate}
                                  ariaLabel="Tjänstedatum"
                                  onChange={value => setEditForm(prev => ({ ...prev, serviceDate: value }))}
                                  className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                  required
                                />
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Förfallodatum</span>
                                <SwedishDateInput
                                  value={editForm.dueDate}
                                  ariaLabel="Förfallodatum"
                                  onChange={value => setEditForm(prev => ({ ...prev, dueDate: value }))}
                                  className="rounded-xl border border-gray-200 bg-white p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                  required
                                />
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Belopp inkl moms</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  value={editForm.grossAmount}
                                  onChange={event => setEditForm(prev => ({ ...prev, grossAmount: event.target.value }))}
                                  className="sl-money-input rounded-xl border p-3 text-sm font-black outline-none focus:border-emerald-300"
                                  required
                                />
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Momsfakta</span>
                                <select
                                  value={editForm.vatTreatment}
                                  onChange={event => setEditForm(prev => ({
                                    ...prev,
                                    vatTreatment: event.target.value as CustomerInvoiceVatTreatment,
                                  }))}
                                  className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                >
                                  <option value="unknown">Osäker - stoppa bokning</option>
                                  <option
                                    value="taxable"
                                    disabled={!vatPolicy.taxableAllowed && editForm.vatTreatment !== 'taxable'}
                                  >
                                    Momspliktig svensk försäljning
                                  </option>
                                  <option value="exempt">Momsfri / ej moms</option>
                                </select>
                              </label>

                              {editForm.vatTreatment === 'taxable' && (
                                <label className="flex flex-col gap-1">
                                  <span className="ml-1 text-[9px] font-black uppercase text-gray-500">Moms %</span>
                                  <select
                                    value={editForm.vatRate}
                                    onChange={event => setEditForm(prev => ({ ...prev, vatRate: event.target.value }))}
                                    className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                  >
                                    <option value="25">25%</option>
                                    <option value="12">12%</option>
                                    <option value="6">6%</option>
                                  </select>
                                </label>
                              )}
                            </div>

                            {vatPolicy.notice && (
                              <p className="mt-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-[10px] font-bold text-gray-600">
                                {vatPolicy.notice}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2">
                              <span className="text-[9px] font-black uppercase text-gray-500">
                                Fakturaunderlag
                              </span>
                              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-[9px] font-black uppercase tracking-wide text-white shadow-sm transition-colors hover:bg-emerald-700">
                                <span>Byt fil</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,application/pdf"
                                  onChange={event =>
                                    setEditForm(prev => ({
                                      ...prev,
                                      attachment: event.target.files?.[0] ?? null,
                                    }))
                                  }
                                  className="sr-only"
                                />
                              </label>
                              <span className="max-w-[260px] truncate text-[10px] font-bold text-emerald-700">
                                {editForm.attachment?.name ?? (editAttachmentUrl ? 'Befintligt underlag behålls' : 'Underlag krävs')}
                              </span>
                            </div>

                            <div className="mt-3 flex justify-end gap-2">
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() => { if (!action.current.busy) cancelEdit() }}
                                className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-[9px] font-black uppercase tracking-wider text-gray-600 hover:bg-gray-50"
                              >
                                Avbryt
                              </button>
                              <button
                                type="submit"
                                disabled={editState.disabled} aria-busy={editState.busy} aria-describedby={hasSharedWriteReason?'invoice-action-status':'invoice-edit-reason-'+invoice.id}
                                className="h-9 rounded-xl bg-emerald-600 px-3 text-[9px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                              >
                                {busyKey === `edit-${invoice.id}` ? 'Sparar...' : 'Spara ändringar'}
                              </button>
                            </div>
                            {!hasSharedWriteReason && <ActionReason state={editState} id={'invoice-edit-reason-'+invoice.id} />}
                          </form>
                        ) : !canEditInvoice && invoice.paymentStatus === 'unpaid' && invoice.bookings.length > 0 ? (
                          <p className="mt-3 rounded-lg border border-gray-100 bg-white px-3 py-2 text-[10px] font-bold text-gray-500">
                            Fakturan är redan bokförd. Uppgifter som påverkar bokföringen kan inte ändras direkt.
                          </p>
                        ) : null}

                        <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                          <div className="flex flex-wrap gap-2">
                            {invoice.attachmentUrl && (
                              <button
                                type="button"
                                onClick={() => void openAttachment(invoice)}
                                className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-[9px] font-black uppercase tracking-wider text-gray-600 hover:bg-gray-50"
                              >
                                Öppna underlag
                              </button>
                            )}

                            {canEditInvoice && !isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  beginEdit(invoice)
                                }}
                                disabled={busyKey !== null || editYearIsKnownLocked}
                                className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-[9px] font-black uppercase tracking-wider text-gray-600 hover:bg-gray-50"
                              >
                                Redigera faktura
                              </button>
                            )}

                            {needsYearEndBooking && (
                              <button
                                type="button"
                                onClick={() => void handleBookYearEndReceivable(invoice)}
                                disabled={yearEndAvailability().disabled} aria-busy={yearEndAvailability().busy}
                                className="h-9 rounded-xl bg-blue-600 px-3 text-[9px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                              >
                                {busyKey === `year-end-${invoice.id}` ? 'Hanterar...' : 'Granska kundfordran'}
                              </button>
                            )}
                          </div>

                          {invoice.paymentStatus === 'unpaid' && (
                            <form
                              aria-label={`Registrera betalning för faktura ${invoice.invoiceNumber}`}
                              data-action-id={'invoice-payment-'+invoice.id}
                              onSubmit={event => {
                                event.preventDefault()
                                // Validate the visible text too: the shared date input may still
                                // hold its last valid ISO value while the user edits invalid text.
                                if (paymentAvailability(invoice, formActionReason(event.currentTarget)).disabled) return
                                void handlePayment(invoice)
                              }}
                              className="flex min-w-0 flex-col gap-2"
                            >
                              <p className="text-[10px] font-bold text-gray-700">
                                Hela fakturabeloppet bokförs vid betalning: {fmtCustomerInvoiceCurrency(invoice.grossAmount)}.
                                {anyReceivableBooked
                                  ? ' Betalningen reglerar den bokförda kundfordran. Ingen ny försäljning eller moms bokförs.'
                                  : ' Ange den dag kunden betalade. Vid betalning efter årsskiftet ska kundfordran bokföras först.'}
                              </p>
                              <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
                                <div className="min-w-0 flex-1">
                                  <label htmlFor={`payment-date-${invoice.id}`} className="mb-1 block text-[9px] font-black uppercase text-gray-500">
                                    Betalningsdatum
                                  </label>
                                <SwedishDateInput
                                  id={`payment-date-${invoice.id}`}
                                  value={paymentDate}
                                  ariaLabel="Betalningsdatum"
                                  required
                                  onChange={value => setPaymentDates(prev => ({
                                    ...prev,
                                    [invoice.id]: value,
                                  }))}
                                  className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 outline-none focus:border-emerald-300"
                                />
                                </div>
                                <button
                                  type="submit"
                                  disabled={paymentState.disabled} aria-busy={paymentState.busy}
                                  aria-describedby={hasSharedWriteReason?'invoice-action-status':'payment-reason-'+invoice.id}
                                  className="h-9 rounded-xl bg-emerald-600 px-3 text-[9px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                                >
                                  {busyKey === `payment-${invoice.id}` ? 'Registrerar...' : 'Granska betalning'}
                                </button>
                              </div>
                              {!hasSharedWriteReason && <ActionReason state={paymentState} id={'payment-reason-'+invoice.id} />}
                            </form>
                          )}

                          {canUndoPayment && (
                            <button
                              type="button"
                              onClick={() => void requestUndoPayment(invoice)}
                              disabled={undoAvailability(invoice).disabled} aria-busy={undoAvailability(invoice).busy}
                              className="h-9 rounded-xl border border-red-200 bg-white px-3 text-[9px] font-black uppercase tracking-wider text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400"
                            >
                              {busyKey === `undo-payment-${invoice.id}` ? 'Ångrar...' : 'Granska återföring'}
                            </button>
                          )}
                          {canUndoPayment && undoYearIsKnownLocked && <p className="text-[13px] text-amber-800">Betalningen ligger i ett låst räkenskapsår och kan inte ångras automatiskt.</p>}
                        </div>

                      </div>
                  </div>
                )
              })}
            </div>
          </div>
            )}
          </>
        )}
      </div>

    </fieldset>
    {batchProgress&&<section aria-label="Fakturalistans resultat" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <h3 className="font-bold">Fakturalistans resultat</h3>
      <p className="mt-2">Bekräftade: {batchProgress.items.filter(i=>i.status==='confirmed').length}. Osäkra: {batchProgress.items.filter(i=>i.status==='pending'||i.status==='uncertain').length}. Ännu inte behandlade: {batchProgress.items.filter(i=>i.status==='unprocessed').length}. Avvisade: {batchProgress.items.filter(i=>i.status==='rejected').length}.</p>
      <p className="mt-2">Varje faktura bokförs individuellt. Bekräftade bokningar behålls vid stopp. Ingen automatisk fortsättning eller ombokning sker.</p>
      <ul className="mt-3 space-y-2">{batchProgress.items.map(i=><li key={i.key}>{i.plan.invoice.invoice_number} · {i.plan.invoice.customer_name} · {i.status==='confirmed'?'Bekräftad · VER-'+i.verNr:i.status==='rejected'?'Avvisad':i.status==='unprocessed'?'Ännu inte behandlad':'Osäkert resultat – kontrollera kvittot'}</li>)}</ul>
      {receivableBatchUncertain(batchProgress)&&<button type="button" disabled={busyKey!==null||actionState.busy} onClick={()=>void checkReceivableBatch()} className="mt-3 min-h-11 font-semibold underline">Kontrollera listans kvitton utan bokföring</button>}
    </section>}
    {batchStorageError&&<p role="alert" className="mt-3 text-sm text-amber-900">{batchStorageError}</p>}
    </section>
    </AccountingDataBoundary>
    {invoiceReview.review && <CustomerInvoiceReview draft={invoiceReview.review} busy={busyKey !== null || actionState.busy} onBack={invoiceReview.close} onConfirm={confirmInvoiceReview} />}
    {invoiceReview.batchReview && <CustomerInvoiceBatchReview draft={invoiceReview.batchReview} busy={busyKey!==null||actionState.busy} onBack={invoiceReview.close} onConfirm={confirmReceivableBatch}/>}
    </>
  )
}
