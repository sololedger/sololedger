'use client'

import AccountingDataBoundary from './AccountingDataBoundary'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabaseClient'
import SwedishDateInput from '@/components/SwedishDateInput'
import { parseSvDateToIso } from '@/lib/dateUi'
import {
  bookCustomerInvoiceYearEndReceivable,
  createCustomerInvoice,
  getCustomerInvoices,
  recordCustomerInvoicePayment,
  settleCustomerInvoiceReceivable,
  undoCustomerInvoicePayment,
  updateCustomerInvoiceUnbooked,
  type CustomerInvoice,
  type CustomerInvoiceVatTreatment,
} from '@/lib/accountingService'
import {
  customerInvoiceHasUnsafeVatBlocker,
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
  onUploadAttachment: (file: File) => Promise<string>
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
  const [invoices, setInvoices] = useState<CustomerInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const invoiceLoadSequence = useRef(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [paymentDates, setPaymentDates] = useState<Record<string, string>>({})
  const [formValidity, setFormValidity] = useState<Record<string, boolean>>({})
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null)
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<InvoiceFormState>(() =>
    initialForm({ vatStatus, domesticSalesVatTreatment })
  )
  const [editAttachmentUrl, setEditAttachmentUrl] = useState<string | null>(null)
  const [pendingUndoInvoice, setPendingUndoInvoice] = useState<CustomerInvoice | null>(null)
  const undoDialogRef = useRef<HTMLDialogElement>(null)
  const undoReturnFocus = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (!pendingUndoInvoice || !undoDialogRef.current) return
    const dialog = undoDialogRef.current
    dialog.showModal()
    return () => {
      dialog.close()
      if (undoReturnFocus.current?.isConnected) undoReturnFocus.current.focus()
    }
  }, [pendingUndoInvoice])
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
      if (!isCurrent()) return
      setInvoices(rows)
      setNotice(current =>
        options?.clearNoticeOnSuccess
          ? null
          : current?.type === 'error'
            ? current
            : null
      )
    } catch (error) {
      if (!isCurrent()) return
      setLoadError(`Kunde inte hämta fakturor för ${selectedYear}. Inga belopp visas. Försök igen.`)
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Kunde inte hämta fakturor.',
      })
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

  // Presentation only: read native validity after the shared date input has
  // updated both its visible text and calendar value. RPC validation remains authoritative.
  function observeFormValidity(event: FormEvent<HTMLFormElement>, key: string) {
    const element = event.currentTarget
    requestAnimationFrame(() => {
      if (element.isConnected) {
        setFormValidity(previous => ({ ...previous, [key]: element.checkValidity() }))
      }
    })
  }

  async function refreshAfterAction(message: string) {
    await loadInvoices()
    await onBookkeepingChanged()
    setNotice({ type: 'success', text: message })
  }

  async function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    setBusyKey('create')

    try {
      const grossAmount = Number(form.grossAmount)
      if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
        throw new Error('Fakturabeloppet måste vara större än 0.')
      }
      if (!form.attachment) {
        throw new Error('Lägg till fakturaunderlaget innan du registrerar fakturan.')
      }
      if (form.vatTreatment === 'taxable' && !vatPolicy.taxableAllowed) {
        throw new Error(vatPolicy.taxableBlocker ?? 'Kundfakturan kan inte registreras med svensk moms enligt Profil.')
      }

      await verifyProfile()
      const attachmentUrl = await onUploadAttachment(form.attachment)
      await verifyProfile()
      await createCustomerInvoice({
        invoiceNumber: form.invoiceNumber,
        customerName: form.customerName,
        invoiceDate: form.invoiceDate,
        serviceDate: form.serviceDate,
        dueDate: form.dueDate,
        grossAmount,
        vatTreatment: form.vatTreatment,
        vatRate: form.vatTreatment === 'taxable' ? Number(form.vatRate) : null,
        attachmentUrl,
      })

      setForm(initialForm({ vatStatus, domesticSalesVatTreatment }))
      await refreshAfterAction('Fakturan är registrerad. Ingen bokföring skapades ännu.')
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Fakturan kunde inte registreras.',
      })
    } finally {
      setBusyKey(null)
    }
  }

  async function handleBookYearEndReceivable(invoice: CustomerInvoice) {
    setNotice(null)
    setBusyKey(`year-end-${invoice.id}`)

    try {
      await bookCustomerInvoiceYearEndReceivable(
        invoice.id,
        selectedYear,
        crypto.randomUUID()
      )
      await refreshAfterAction(
        `Faktura ${invoice.invoiceNumber} är bokförd som kundfordran vid bokslut.`
      )
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error
          ? error.message
          : 'Fakturan kunde inte bokföras som kundfordran vid bokslut.',
      })
    } finally {
      setBusyKey(null)
    }
  }

  async function handleBookAllYearEndReceivables() {
    if (yearEndCandidates.length === 0) return
    setNotice(null)
    setBusyKey('year-end-all')

    let completed = 0
    try {
      for (const invoice of yearEndCandidates) {
        await bookCustomerInvoiceYearEndReceivable(
          invoice.id,
          selectedYear,
          crypto.randomUUID()
        )
        completed += 1
      }

      await refreshAfterAction(
        `${completed} obetalda fakturor är bokförda som kundfordran vid bokslut ${selectedYear}.`
      )
    } catch (error) {
      await loadInvoices()
      await onBookkeepingChanged()
      setNotice({
        type: 'error',
        text: error instanceof Error
          ? `${completed} fakturor hann hanteras. Sedan stoppade SoloLedger: ${error.message}`
          : `${completed} fakturor hann hanteras. Sedan stoppade SoloLedger åtgärden.`,
      })
    } finally {
      setBusyKey(null)
    }
  }

  async function handlePayment(invoice: CustomerInvoice) {
    const paymentDate = parseSvDateToIso(paymentDates[invoice.id] ?? '')
    if (!paymentDate) {
      setNotice({ type: 'error', text: 'Ange ett giltigt betalningsdatum innan du registrerar betalningen.' })
      return
    }
    const hasReceivable = hasAnyCustomerInvoiceYearEndBooking(invoice)
    setNotice(null)
    setBusyKey(`payment-${invoice.id}`)

    try {
      if (hasReceivable) {
        await settleCustomerInvoiceReceivable(invoice.id, paymentDate, crypto.randomUUID())
      } else {
        await recordCustomerInvoicePayment(invoice.id, paymentDate, crypto.randomUUID())
      }

      setPaymentDates(previous => ({ ...previous, [invoice.id]: '' }))
      await refreshAfterAction(
        hasReceivable
          ? `Betalningen för faktura ${invoice.invoiceNumber} är registrerad utan ny intäkt eller moms.`
          : `Betalningen för faktura ${invoice.invoiceNumber} är registrerad som direkt betald försäljning.`
      )
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Betalningen kunde inte registreras.',
      })
    } finally {
      setBusyKey(null)
    }
  }

  function beginEdit(invoice: CustomerInvoice) {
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
    setNotice(null)
    setBusyKey(`edit-${invoice.id}`)

    try {
      const grossAmount = Number(editForm.grossAmount)
      if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
        throw new Error('Fakturabeloppet måste vara större än 0.')
      }

      const attachmentUrl = editForm.attachment
        ? await onUploadAttachment(editForm.attachment)
        : editAttachmentUrl

      if (!attachmentUrl) {
        throw new Error('Fakturaunderlag krävs för kundfaktura.')
      }
      const editVatRate = editForm.vatTreatment === 'taxable' ? Number(editForm.vatRate) : null
      const vatRelevantChanged =
        editForm.vatTreatment !== invoice.vatTreatment ||
        editVatRate !== invoice.vatRate ||
        grossAmount !== invoice.grossAmount ||
        editForm.invoiceDate !== invoice.invoiceDate ||
        editForm.serviceDate !== invoice.serviceDate ||
        attachmentUrl !== invoice.attachmentUrl

      if (vatRelevantChanged && editForm.vatTreatment === 'taxable' && !vatPolicy.taxableAllowed) {
        throw new Error(vatPolicy.taxableBlocker ?? 'Kundfakturan kan inte uppdateras med svensk moms enligt Profil.')
      }

      await verifyProfile()
      await updateCustomerInvoiceUnbooked({
        invoiceId: invoice.id,
        invoiceNumber: editForm.invoiceNumber,
        customerName: editForm.customerName,
        invoiceDate: editForm.invoiceDate,
        serviceDate: editForm.serviceDate,
        dueDate: editForm.dueDate,
        grossAmount,
        vatTreatment: editForm.vatTreatment,
        vatRate: editVatRate,
        attachmentUrl,
      })

      cancelEdit()
      await refreshAfterAction(`Faktura ${editForm.invoiceNumber} är uppdaterad.`)
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Fakturan kunde inte uppdateras.',
      })
    } finally {
      setBusyKey(null)
    }
  }

  async function confirmUndoPayment() {
    const invoice = pendingUndoInvoice
    if (!invoice) return
    setNotice(null)
    setBusyKey(`undo-payment-${invoice.id}`)

    try {
      await undoCustomerInvoicePayment(invoice.id, crypto.randomUUID())
      setPendingUndoInvoice(null)
      await refreshAfterAction(`Betalningen för faktura ${invoice.invoiceNumber} är ångrad. Fakturan är obetald igen.`)
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Betalningen kunde inte ångras.',
      })
    } finally {
      setBusyKey(null)
    }
  }

  function requestUndoPayment(invoice: CustomerInvoice) {
    setNotice(null)
    setPendingUndoInvoice(invoice)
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
    <AccountingDataBoundary ready={!loading && !loadError} error={loadError} year={selectedYear} onRetry={() => void loadInvoices()}>
    <section
      data-testid="customer-invoices-panel"
      className="sl-invoices mb-6 rounded-[2rem] border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
    >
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
            <p className="text-[9px] font-black uppercase text-blue-500">Kundfordran kvar</p>
            <p className="mt-1 text-lg font-black text-blue-700">{yearEndCandidates.length}</p>
          </div>
          <div className="col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 sm:col-span-1">
            <p className="text-[9px] font-black uppercase text-emerald-600">Summa</p>
            <p className="mt-1 text-sm font-black text-emerald-700">
              {fmtCustomerInvoiceCurrency(yearEndTotal)}
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`mb-4 rounded-xl border px-4 py-3 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {notice.text}
        </div>
      )}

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
              disabled={isYearLocked || yearEndCandidates.length === 0 || busyKey !== null}
              className="h-10 rounded-xl bg-blue-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {busyKey === 'year-end-all' ? 'Hanterar...' : 'Bokför kundfordran'}
            </button>
          </div>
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
      <form onSubmit={handleCreateInvoice} onChange={event => observeFormValidity(event, 'create')} className="border-t border-gray-100 pt-5">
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
            disabled={busyKey !== null || isYearLocked || !form.attachment || !formValidity.create || (form.vatTreatment === 'taxable' && !vatPolicy.taxableAllowed)}
            className="h-10 rounded-xl bg-emerald-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {busyKey === 'create' ? 'Registrerar...' : 'Registrera faktura'}
          </button>
        </div>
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
                const paymentDateIso = parseSvDateToIso(paymentDate)
                const receivableDate = invoice.bookings
                  .filter(booking => booking.bookingKind === 'year_end_receivable')
                  .map(booking => booking.bookingDate).sort().at(-1)
                const paymentBlockedReason = invoice.vatTreatment === 'unknown'
                  ? 'SoloLedger stoppar betalning och bokslut tills fakturans momsstatus är säker.'
                  : !paymentDateIso || !formValidity[`payment-${invoice.id}`]
                    ? 'Ange ett giltigt betalningsdatum innan du registrerar betalningen.'
                    : isYearLocked && Number(paymentDateIso.slice(0, 4)) === selectedYear
                      ? `Räkenskapsår ${selectedYear} är låst för ändringar.`
                      : !anyReceivableBooked && paymentDateIso.slice(0, 4) !== invoice.invoiceDate.slice(0, 4)
                        ? 'Betalning utanför fakturaåret kräver årsskiftesbokning av kundfordran först.'
                        : receivableDate && paymentDateIso <= receivableDate
                          ? 'Betalningsdatumet måste ligga efter bokslutsbokningen.'
                          : null
                const undoYearIsKnownLocked = isYearLocked && Number(invoice.paidAt?.slice(0, 4)) === selectedYear
                const editYearIsKnownLocked = isYearLocked && (
                  customerInvoiceYearEndFiscalYear(invoice) === selectedYear ||
                  (isEditing && customerInvoiceYearEndFiscalYear({ ...invoice, invoiceDate: editForm.invoiceDate, serviceDate: editForm.serviceDate }) === selectedYear)
                )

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
                            onChange={event => observeFormValidity(event, `edit-${invoice.id}`)}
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
                                onClick={cancelEdit}
                                className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-[9px] font-black uppercase tracking-wider text-gray-600 hover:bg-gray-50"
                              >
                                Avbryt
                              </button>
                              <button
                                type="submit"
                                disabled={busyKey !== null || editYearIsKnownLocked || formValidity[`edit-${invoice.id}`] === false || (!editForm.attachment && !editAttachmentUrl)}
                                className="h-9 rounded-xl bg-emerald-600 px-3 text-[9px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                              >
                                {busyKey === `edit-${invoice.id}` ? 'Sparar...' : 'Spara ändringar'}
                              </button>
                            </div>
                            {editYearIsKnownLocked && <p className="mt-2 text-[13px] text-amber-800">Räkenskapsår {selectedYear} är låst för ändringar.</p>}
                            {formValidity[`edit-${invoice.id}`] === false && <p className="mt-2 text-[13px] text-amber-800">Kontrollera obligatoriska fakturauppgifter och giltiga datum.</p>}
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
                                  setFormValidity(previous => ({ ...previous, [`edit-${invoice.id}`]: true }))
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
                                disabled={isYearLocked || busyKey !== null}
                                className="h-9 rounded-xl bg-blue-600 px-3 text-[9px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                              >
                                {busyKey === `year-end-${invoice.id}` ? 'Hanterar...' : 'Bokför kundfordran'}
                              </button>
                            )}
                          </div>

                          {invoice.paymentStatus === 'unpaid' && (
                            <form
                              aria-label={`Registrera betalning för faktura ${invoice.invoiceNumber}`}
                              onChange={event => observeFormValidity(event, `payment-${invoice.id}`)}
                              onSubmit={event => {
                                event.preventDefault()
                                // Validate the visible text too: the shared date input may still
                                // hold its last valid ISO value while the user edits invalid text.
                                if (!event.currentTarget.reportValidity()) return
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
                                  disabled={busyKey !== null || paymentBlockedReason !== null}
                                  aria-describedby={`payment-reason-${invoice.id}`}
                                  className="h-9 rounded-xl bg-emerald-600 px-3 text-[9px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                                >
                                  {busyKey === `payment-${invoice.id}` ? 'Registrerar...' : 'Registrera betalning'}
                                </button>
                              </div>
                              <p id={`payment-reason-${invoice.id}`} className="text-[13px] text-amber-800">
                                {paymentBlockedReason}
                              </p>
                            </form>
                          )}

                          {canUndoPayment && (
                            <button
                              type="button"
                              onClick={event => {
                                undoReturnFocus.current = event.currentTarget
                                requestUndoPayment(invoice)
                              }}
                              disabled={busyKey !== null || undoYearIsKnownLocked}
                              className="h-9 rounded-xl border border-red-200 bg-white px-3 text-[9px] font-black uppercase tracking-wider text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400"
                            >
                              {busyKey === `undo-payment-${invoice.id}` ? 'Ångrar...' : 'Ångra registrerad betalning'}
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

      {pendingUndoInvoice && (
        <dialog
          ref={undoDialogRef}
          className="invoice-undo-dialog"
          aria-labelledby="undo-customer-invoice-payment-title"
          aria-busy={busyKey === `undo-payment-${pendingUndoInvoice.id}`}
          onKeyDown={event => {
            if (event.key !== 'Tab') return
            const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
            const first = buttons[0]
            const last = buttons[buttons.length - 1]
            if (!first) {
              event.preventDefault()
            } else if (event.shiftKey && document.activeElement === first) {
              event.preventDefault()
              last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first.focus()
            }
          }}
          onCancel={event => {
            event.preventDefault()
            if (busyKey !== `undo-payment-${pendingUndoInvoice.id}`) setPendingUndoInvoice(null)
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-5 shadow-xl"
          >
            <p
              id="undo-customer-invoice-payment-title"
              className="text-base font-black tracking-tight text-gray-900"
            >
              Ångra registrerad betalning?
            </p>
            <p className="mt-2 text-xs font-bold leading-relaxed text-gray-600">
              SoloLedger skapar en korrigerande bokning för betalningen och gör fakturan obetald igen. Den ursprungliga verifikationen tas inte bort.
            </p>
            <p className="mt-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-[10px] font-bold text-gray-500">
              {pendingUndoInvoice.invoiceNumber} · {pendingUndoInvoice.customerName}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingUndoInvoice(null)}
                disabled={busyKey !== null}
                className="h-10 rounded-xl border border-gray-200 bg-white px-4 text-[10px] font-black uppercase tracking-wider text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Avbryt
              </button>
              <button
                type="button"
                onClick={() => void confirmUndoPayment()}
                disabled={busyKey !== null || (isYearLocked && Number(pendingUndoInvoice.paidAt?.slice(0, 4)) === selectedYear)}
                className="h-10 rounded-xl bg-red-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {busyKey === `undo-payment-${pendingUndoInvoice.id}` ? 'Ångrar...' : 'Ångra betalning'}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </section>
    </AccountingDataBoundary>
  )
}
