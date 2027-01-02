'use client'
import { standardBookingAmountError } from '@/lib/standardBookingAmount'
import { actionAvailability, formActionAvailability, type ActionConditions } from '@/lib/actionAvailability'
import { useActionForms } from '@/hooks/useActionForms'
import ActionReason from './ActionReason'
import { formatLocalDateOnly } from '@/lib/vatLifecycleUi'
import { formatIsoDateSv } from '@/lib/dateUi'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import FavoriteChips, { Favorite } from './FavoriteChips'
import AccountingAttachmentHistory from './AccountingAttachmentHistory'
import SwedishDateInput from './SwedishDateInput'
import PurchaseCategoryGuide from './PurchaseCategoryGuide'
import type { CompanyVatProfileAdapterResult } from '@/lib/vatProfileAdapter'
import type {
  DomesticSalesVatTreatment,
  VatYesNoUnknown,
} from '@/lib/vatDomain'
import type {
  VatV2DeductionEntitlementSelection,
  VatV2PurchaseClassification,
} from '@/lib/vatBusinessFacts'
import {
  buildVatV2TransactionPreflight,
  describeVatV2PreflightError,
  VAT_V2_SUPPLIER_COUNTRIES,
  type VatV2SupplierCountryInput,
  type VatV2TransactionFacts,
} from '@/lib/vatTransactionPreflight'
import {
  type ConfiguredPaymentAccountRole,
} from '@/lib/paymentAccountRoles'
import { getOrdinarySalesVatPolicy } from '@/lib/domesticSalesVatPolicy'
import {
  buildVatV2BookingReadiness,
  getVatV2PaymentSourceOption,
  resolveVatV2PaymentSourceConfiguration,
  VAT_V2_PAYMENT_SOURCE_CHOICES,
  type VatV2PaymentSourceChoice,
} from '@/lib/vatPaymentSource'
import {
  buildVatV2RuntimeBookingRequest,
  createVatV2RuntimeSubmitGuard,
  describeVatV2RuntimeBookingError,
  shouldRequireOrdinaryV1AmountForVatV2Form,
  shouldShowOrdinaryV1FieldsForVatV2Form,
  type VatV2RuntimeBookingRequest,
} from '@/lib/vatRuntimeBooking'
import {
  categoryRedirectsToFixedAssets,
  categoryUsesDomesticSalesVatPolicy,
  getTransactionCategoryUiGroup,
  isOwnerDepositCategoryId,
} from '@/lib/accountCategoryUi'
import { newBookingCategoryError, visibleNewBookingCategories } from '@/lib/bookingCategoryVisibility'
import { shouldShowOrdinaryPurchaseInputVatPanel } from '@/lib/ordinaryPurchaseVatUi'

export interface FormData {
  date: string
  description: string
  amount: string
  type: string
  vatRate: number
  inputVatDeduction: OrdinaryInputVatDeductionSelection
  file: File | null
}

export type OrdinaryInputVatDeductionSelection =
  | 'profile_default'
  | 'none'
  | 'full'

interface KontoplanOption {
  hidden_from_new_booking?: boolean
  id: string
  name: string
  default_vat_rate?: number | string | null
  debit_account?: string | null
  credit_account?: string | null
}

interface TransactionFormProps {
  formData: FormData
  setFormData: (data: FormData) => void
  kontoplan: KontoplanOption[]
  kontoplanReady: boolean
  isYearLocked: boolean
  editingId: string | null
  editingBooked: boolean
  uploading: boolean
  reviewing?: boolean
  onForeignDraftChange?: (key: string) => void
  foreignBookingGeneration?: number
  externalBlockReason?: string | null
  externalBusy?: boolean
  externalStatusId?: string
  onClearAttachmentDraft?: () => void
  hasRetainedAttachmentDraft?: boolean
  periodisera: boolean
  setPeriodisera: (val: boolean) => void
  periodMonth: string
  setPeriodMonth: (val: string) => void
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  onVatV2Submit: (
    request: VatV2RuntimeBookingRequest,
    file: File | null
  ) => Promise<void>
  onCancelEdit: () => void
  userId: string
  onUploadAttachment?: (file: File) => Promise<string>
  vatStatus: 'registered' | 'not_registered' | 'unknown'
  domesticSalesVatTreatment: DomesticSalesVatTreatment
  companyVatProfileResult: CompanyVatProfileAdapterResult
  lastSubmitted: { type: string; amount: string; vatRate: number } | null
  onSaveFavorite: (name: string) => Promise<void>
  onDismissFavorite: () => void
  paymentAccountRoles: ConfiguredPaymentAccountRole[]
  paymentAccountRolesLoading: boolean
  paymentAccountRolesLoaded: boolean
  paymentAccountRolesError: string | null
  onRefreshPaymentAccountRoles: () => Promise<void>
  onOpenPaymentAccountSettings: () => void
  onOpenCustomerInvoices: () => void
  onOpenFixedAssets: () => void
  onOpenChart: () => void
}

const initialVatV2Facts: VatV2TransactionFacts = {
  enabled: false,
  supplierCountry: 'unknown',
  purchaseClassification: 'unknown',
  supplierVatCharged: 'unknown',
  calculationRate: 'unknown',
  acquisitionBaseAmount: '',
  deductionEntitlement: 'profile_default',
}

const VAT_V2_ACCOUNTING_CATEGORY_ID = 'vat_v2_eu_service_purchase'

function profileDeductionLabel(
  entitlement: CompanyVatProfileAdapterResult['profile']['defaultDeductionEntitlement']
) {
  if (entitlement === 'full') return 'Full avdragsrätt'
  if (entitlement === 'none') return 'Ingen avdragsrätt'
  return 'Saknas i Profil'
}

function deductionLabel(entitlement: 'full' | 'none') {
  return entitlement === 'full' ? 'full avdragsrätt' : 'ingen avdragsrätt'
}

function calculateInvoiceVatAmount(grossAmount: string, vatRate: number) {
  const amount = Number(grossAmount)
  if (!Number.isFinite(amount) || amount <= 0 || vatRate <= 0) return 0
  return Math.round((amount - amount / (1 + vatRate / 100)) * 100) / 100
}

function formatAmount(amount: number) {
  return new Intl.NumberFormat('sv-SE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

function purchaseClassificationLabel(
  classification: Exclude<VatV2PurchaseClassification, 'unknown'>
) {
  if (classification === 'software_subscription_service') {
    return 'programvara/prenumeration'
  }

  if (classification === 'other_service') return 'annan tjänst'
  return 'vara'
}

export default function TransactionForm({
  formData,
  setFormData,
  kontoplan,
  kontoplanReady,
  isYearLocked,
  editingId,
  editingBooked,
  uploading,
  reviewing = false,
  onForeignDraftChange,
  foreignBookingGeneration = 0,
  externalBlockReason = null,
  externalBusy = false,
  externalStatusId,
  onClearAttachmentDraft,
  hasRetainedAttachmentDraft = false,
  periodisera,
  setPeriodisera,
  periodMonth,
  setPeriodMonth,
  onSubmit,
  onVatV2Submit,
  onCancelEdit,
  userId,
  onUploadAttachment,
  vatStatus,
  domesticSalesVatTreatment,
  companyVatProfileResult,
  lastSubmitted,
  onSaveFavorite,
  onDismissFavorite,
  paymentAccountRoles,
  paymentAccountRolesLoading,
  paymentAccountRolesLoaded,
  paymentAccountRolesError,
  onRefreshPaymentAccountRoles,
  onOpenPaymentAccountSettings,
  onOpenCustomerInvoices,
  onOpenFixedAssets,
  onOpenChart,
}: TransactionFormProps) {
  const formFieldId = useId()
  const modeHelpId = useId()
  const [resetGeneration, setResetGeneration] = useState(0)
  const [invalidDateDraft, setInvalidDateDraft] = useState(false)
  const [categoryGuideDraft, setCategoryGuideDraft] = useState(false)
  const [categoryHelpTarget, setCategoryHelpTarget] = useState<HTMLDivElement | null>(null)
  const [ordinaryAmountSubmitAttempted, setOrdinaryAmountSubmitAttempted] = useState(false)
  const favoritePending = useRef(false)
  const [favoriteSaving, setFavoriteSaving] = useState(false)
  const [favoriteError, setFavoriteError] = useState('')
  const [favName, setFavName] = useState('')
  const [showFavInput, setShowFavInput] = useState(false)
  const [descriptionHighlight, setDescriptionHighlight] = useState(false)
  const [favRefreshKey, setFavRefreshKey] = useState(0)
  const categorySelectRef = useRef<HTMLSelectElement>(null)
  const supplierCountryRef = useRef<HTMLSelectElement>(null)
  const [vatV2Facts, setVatV2Facts] =
    useState<VatV2TransactionFacts>(initialVatV2Facts)
  const [vatV2PaymentSourceChoice, setVatV2PaymentSourceChoice] =
    useState<VatV2PaymentSourceChoice>('business_account')
  const [vatV2SubmitError, setVatV2SubmitError] = useState<string | null>(null)
  const [vatV2BlockedSubmitAttempted, setVatV2BlockedSubmitAttempted] =
    useState(false)
  const vatV2SubmitGuard = useRef<ReturnType<
    typeof createVatV2RuntimeSubmitGuard
  > | null>(null)
  const vatV2StatusRef = useRef<HTMLDivElement | null>(null)
  const completedForeign = useRef(foreignBookingGeneration)
  useEffect(() => {
    if (completedForeign.current === foreignBookingGeneration) return
    completedForeign.current = foreignBookingGeneration
    setVatV2Facts(initialVatV2Facts)
    setVatV2PaymentSourceChoice('business_account')
  }, [foreignBookingGeneration])
  const foreignDraftKey = JSON.stringify({ facts: vatV2Facts, payment: vatV2PaymentSourceChoice })
  useEffect(() => { onForeignDraftChange?.(foreignDraftKey) }, [foreignDraftKey, onForeignDraftChange])
  // Presentation only: show the reset notice when the user has foreign draft facts.
  const hasForeignDraft = vatV2Facts.supplierCountry !== initialVatV2Facts.supplierCountry ||
    vatV2Facts.purchaseClassification !== initialVatV2Facts.purchaseClassification ||
    vatV2Facts.supplierVatCharged !== initialVatV2Facts.supplierVatCharged ||
    vatV2Facts.calculationRate !== initialVatV2Facts.calculationRate ||
    vatV2Facts.acquisitionBaseAmount !== initialVatV2Facts.acquisitionBaseAmount ||
    vatV2Facts.deductionEntitlement !== initialVatV2Facts.deductionEntitlement ||
    vatV2PaymentSourceChoice !== 'business_account'
  const isNotVatRegistered = vatStatus === 'not_registered'
  const ordinarySalesVatPolicy =
    getOrdinarySalesVatPolicy(domesticSalesVatTreatment)
  const showVatV2Assessment = !editingId && !editingBooked
  const vatV2AssessmentEnabled =
    showVatV2Assessment && vatV2Facts.enabled
  const showOrdinaryV1Fields = shouldShowOrdinaryV1FieldsForVatV2Form({
    assessmentActive: vatV2AssessmentEnabled,
  })
  const ordinaryV1AmountRequired = shouldRequireOrdinaryV1AmountForVatV2Form({
    assessmentActive: vatV2AssessmentEnabled,
  })
  const ordinaryAmountError =
    !editingBooked && ordinaryV1AmountRequired &&
    (formData.amount !== '' || ordinaryAmountSubmitAttempted)
      ? standardBookingAmountError(formData.amount)
      : null

  const selectedCategoryIsOwnerDeposit =
    showOrdinaryV1Fields && isOwnerDepositCategoryId(formData.type)
  const ownerDepositVatInvalid =
    !editingBooked && selectedCategoryIsOwnerDeposit && formData.vatRate !== 0

  const categoryError = (id: string) => newBookingCategoryError(kontoplan, id, kontoplanReady)
  const availableCategories = visibleNewBookingCategories(kontoplan, kontoplanReady)
  const selectedCategoryError = !editingId && showOrdinaryV1Fields
    ? categoryError(formData.type) : null

  const { connect: connectForms, observe: observeForms, reason: formReason } = useActionForms()
  function handleOrdinarySubmit(e: FormEvent<HTMLFormElement>) {
    if (formActionAvailability(e.currentTarget, bookingConditions).disabled) { e.preventDefault(); return }
    if (!editingId && categoryError(formData.type)) {
      e.preventDefault()
      return
    }
    if (ownerDepositVatInvalid) {
      e.preventDefault()
      return
    }
    if (!editingBooked && standardBookingAmountError(formData.amount)) {
      e.preventDefault()
      setOrdinaryAmountSubmitAttempted(true)
      return
    }
    setOrdinaryAmountSubmitAttempted(false)
    onSubmit(e)
  }

  const vatV2Preflight = buildVatV2TransactionPreflight({
    companyProfile: companyVatProfileResult.profile,
    transaction: {
      ...vatV2Facts,
      enabled: vatV2AssessmentEnabled,
    },
    date: formData.date,
    description: formData.description,
    accountingCategoryId: vatV2AssessmentEnabled
      ? VAT_V2_ACCOUNTING_CATEGORY_ID
      : formData.type,
    ordinaryAmount: formData.amount,
  })
  const vatV2ProfileDeductionLabel = profileDeductionLabel(
    companyVatProfileResult.profile.defaultDeductionEntitlement
  )
  const showVatV2ManualRate =
    vatV2Facts.purchaseClassification === 'other_service'
  const vatV2GoodsUnsupported =
    vatV2Facts.purchaseClassification === 'goods'
  const vatV2TreatmentSummary =
    vatV2Preflight.status === 'ready'
      ? [
          purchaseClassificationLabel(
            vatV2Preflight.businessFacts.purchaseClassification
          ),
          `${vatV2Preflight.businessFacts.calculationRate} % svensk moms`,
          `${deductionLabel(vatV2Preflight.businessFacts.deductionEntitlement)} ${
            vatV2Preflight.businessFacts.deductionEntitlementSource ===
            'company_profile_default'
              ? 'enligt företagets inställningar'
              : 'valt för detta köp'
          }`,
        ].join(' · ')
      : null
  const vatV2PaymentSource = resolveVatV2PaymentSourceConfiguration(
    vatV2PaymentSourceChoice,
    paymentAccountRoles
  )
  const vatV2PaymentRoleConfigurationState =
    !vatV2AssessmentEnabled
      ? 'inactive'
      : paymentAccountRolesError
      ? 'error'
      : paymentAccountRolesLoading || !paymentAccountRolesLoaded
      ? 'loading'
      : 'loaded'
  const vatV2BookingReadiness = buildVatV2BookingReadiness({
    treatmentReady: vatV2Preflight.status === 'ready',
    roleConfigurationState: vatV2PaymentRoleConfigurationState,
    paymentSource: vatV2PaymentSource,
  })
  const vatV2RuntimeBooking = buildVatV2RuntimeBookingRequest({
    assessmentActive: vatV2AssessmentEnabled,
    transactionEvent: 'purchase',
    preflight: vatV2Preflight,
    bookingReadiness: vatV2BookingReadiness,
    date: formData.date,
    description: formData.description,
  })
  const vatV2PreflightBlockerMessages =
    vatV2Preflight.status === 'ready'
      ? []
      : vatV2Preflight.validation.errors.map(error => {
          if (
            vatV2GoodsUnsupported &&
            (
              error.code === 'unsupported_vat_treatment' ||
              error.code === 'unsupported_vat_v2_persistence_path'
            )
          ) {
            return 'Varuinköp från utlandet stöds inte ännu. SoloLedger kan därför inte göra en säker momsbedömning för detta köp.'
          }

          return describeVatV2PreflightError(error)
        })
  const vatV2RuntimeBlockerMessages =
    vatV2RuntimeBooking.status === 'blocked'
      ? vatV2RuntimeBooking.errors
          .filter(
            runtimeError =>
              !(
                vatV2Preflight.status !== 'ready' &&
                runtimeError.code === 'vat_treatment_not_ready'
              )
          )
          .map(describeVatV2RuntimeBookingError)
      : []
  const vatV2BlockedSubmitMessages = Array.from(
    new Set([
      ...vatV2PreflightBlockerMessages,
      ...vatV2RuntimeBlockerMessages,
    ])
  )
  const vatV2BlockedSubmitActive =
    vatV2BlockedSubmitAttempted && vatV2RuntimeBooking.status === 'blocked'
  const ordinaryCategoryMissing =
    showOrdinaryV1Fields &&
    !editingBooked &&
    !vatV2AssessmentEnabled &&
    !formData.type
  const selectedCategory = kontoplan.find(k => k.id === formData.type)
  const selectedCategoryUsesDomesticSalesVatPolicy =
    showOrdinaryV1Fields &&
    Boolean(
      selectedCategory &&
        categoryUsesDomesticSalesVatPolicy(selectedCategory)
    )
  const ordinarySalesVatBlocked =
    showOrdinaryV1Fields &&
    !editingBooked &&
    !vatV2AssessmentEnabled &&
    selectedCategoryUsesDomesticSalesVatPolicy &&
    ordinarySalesVatPolicy.status === 'blocked'
  const ordinarySaleVatRateLocked =
    isNotVatRegistered ||
    (
      selectedCategoryUsesDomesticSalesVatPolicy &&
      ordinarySalesVatPolicy.vatRateLocked
    )
  const showSalesFlowChoice =
    showOrdinaryV1Fields &&
    !editingId &&
    !editingBooked &&
    !vatV2AssessmentEnabled &&
    selectedCategoryUsesDomesticSalesVatPolicy
  const selectedCategoryRedirectsToFixedAssets =
    showOrdinaryV1Fields &&
    !editingId &&
    !editingBooked &&
    !vatV2AssessmentEnabled &&
    Boolean(
      selectedCategory &&
        categoryRedirectsToFixedAssets(selectedCategory)
    )
  const selectedCategoryIsCost =
    showOrdinaryV1Fields &&
    Boolean(
      selectedCategory &&
        getTransactionCategoryUiGroup(selectedCategory) === 'cost'
    )
  const ordinaryInputVatDeductionBaseEligible =
    showOrdinaryV1Fields &&
    selectedCategoryIsCost &&
    !editingBooked &&
    !vatV2AssessmentEnabled &&
    !selectedCategoryRedirectsToFixedAssets &&
    !isNotVatRegistered
  const companyDefaultDeduction =
    companyVatProfileResult.profile.defaultDeductionEntitlement
  const showOrdinaryInputVatDeduction =
    shouldShowOrdinaryPurchaseInputVatPanel({
      baseEligible: ordinaryInputVatDeductionBaseEligible,
      defaultDeductionEntitlement: companyDefaultDeduction,
      vatRate: formData.vatRate,
    })
  const effectiveOrdinaryInputVatDeduction =
    formData.inputVatDeduction === 'none'
      ? 'none'
      : formData.inputVatDeduction === 'full'
      ? 'full'
      : companyDefaultDeduction === 'full'
      ? 'full'
      : 'none'
  const ordinaryInvoiceVatAmount = calculateInvoiceVatAmount(
    formData.amount,
    formData.vatRate
  )
  const ordinaryDeductibleVatAmount =
    showOrdinaryInputVatDeduction &&
    effectiveOrdinaryInputVatDeduction === 'full'
      ? ordinaryInvoiceVatAmount
      : 0
  const ordinaryExpenseAmount =
    showOrdinaryInputVatDeduction && Number(formData.amount) > 0
      ? Number(formData.amount) - ordinaryDeductibleVatAmount
      : 0
  const ordinaryInputVatDeductionMessage =
    companyDefaultDeduction === 'full'
      ? 'Fullt momsavdrag används enligt Profil om du inte väljer bort det för just detta köp.'
      : companyDefaultDeduction === 'none'
      ? 'Ingen avdragsgill moms enligt Profil. Hela fakturans belopp bokförs som kostnad.'
      : 'Avdragsrätten är inte fastställd i Profil. SoloLedger gör därför inget automatiskt momsavdrag.'
  const periodizedYearOneVatText =
    formData.vatRate === 0 || isNotVatRegistered
      ? 'Hela beloppet → konto 1790. Ingen moms bokförs.'
      : showOrdinaryInputVatDeduction &&
    effectiveOrdinaryInputVatDeduction !== 'full'
      ? 'Ingen moms bokas på 2641. Hela beloppet → konto 1790.'
      : 'Moms bokas direkt. Netto → konto 1790.'

  function updateVatV2Facts(update: Partial<VatV2TransactionFacts>) {
    setVatV2SubmitError(null)
    setVatV2BlockedSubmitAttempted(false)
    setVatV2Facts(prev => ({
      ...prev,
      ...update,
    }))
  }

  function resetVatV2Draft(enabled: boolean) {
    vatV2SubmitGuard.current = null
    setVatV2SubmitError(null)
    setVatV2BlockedSubmitAttempted(false)
    setVatV2Facts(
      enabled
        ? { ...initialVatV2Facts, enabled: true }
        : initialVatV2Facts
    )
    setVatV2PaymentSourceChoice('business_account')
    if (enabled) {
      setPeriodisera(false)
    }

  }

  function handleVatV2Toggle(enabled: boolean) {
    resetVatV2Draft(enabled)
    if (enabled) void onRefreshPaymentAccountRoles()
  }

  async function handleVatV2Submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    e.stopPropagation()
    if (formActionAvailability(e.currentTarget, bookingConditions).disabled) return

    setVatV2SubmitError(null)

    if (vatV2RuntimeBooking.status !== 'ready') {
      setVatV2BlockedSubmitAttempted(true)
      requestAnimationFrame(() => vatV2StatusRef.current?.focus())
      return
    }

    setVatV2BlockedSubmitAttempted(false)

    if (!vatV2SubmitGuard.current) {
      vatV2SubmitGuard.current = createVatV2RuntimeSubmitGuard()
    }

    try {
      const result = await vatV2SubmitGuard.current.run(() =>
        onVatV2Submit(vatV2RuntimeBooking.request, formData.file)
      )

      if (result.status === 'blocked_duplicate') {
        setVatV2SubmitError('Bokningen behandlas redan.')
        return
      }

      // Opening the review preserves every foreign field; only confirmed booking resets it.
    } catch (error) {
      setVatV2SubmitError(
        error instanceof Error
          ? error.message
          : 'Utlandsinköpet kunde inte bokföras.'
      )
    }
  }

  const bookingConditions: ActionConditions = {
    busy: uploading || externalBusy,
    busyReason: reviewing ? 'Granskningen hämtas. Vänta tills den är klar.' : externalBusy && !uploading ? 'En åtgärd pågår. Vänta tills den är klar.' : editingId ? 'Ändringen sparas. Vänta tills den är klar.' : 'Bokföring pågår. Vänta tills den är klar.',
    blockedReason: externalBlockReason || (isYearLocked ? 'Räkenskapsåret är låst för ändringar.'
      : selectedCategoryRedirectsToFixedAssets ? 'Bokför utrustningen under Inventarier.'
      : ordinarySalesVatBlocked ? 'Kontrollera försäljningens momsuppgifter i Profil.'
      : ordinaryCategoryMissing ? (selectedCategoryError || 'Välj en bokföringskategori.')
      : ownerDepositVatInvalid ? 'Kontrollera momsen för egen insättning.' : null),
    validationReason: vatV2AssessmentEnabled
      ? (vatV2RuntimeBooking.status === 'ready' ? null : vatV2PreflightBlockerMessages[0] || vatV2RuntimeBlockerMessages[0] || 'Fyll i uppgifterna för utlandsköpet.')
      : !editingBooked ? standardBookingAmountError(formData.amount) : null,
  }
  const bookingState = actionAvailability({ ...bookingConditions, validationReason: formReason('transaction') || bookingConditions.validationReason })
  const localBookingReasonId = useId()
  const localClearReasonId = useId()
  const sharedBusyStatus = externalBusy && Boolean(externalStatusId)
  const bookingReasonId = sharedBusyStatus ? externalStatusId! : localBookingReasonId
  const clearReasonId = sharedBusyStatus ? externalStatusId! : localClearReasonId
  const today = formatLocalDateOnly(new Date())
  const defaultPeriodMonth = `${Number(formData.date.slice(0, 4)) + 1}-01`
  const hasDraft = Boolean(formData.type || formData.description || formData.amount ||
    formData.date !== today || formData.vatRate !== 0 ||
    formData.inputVatDeduction !== 'profile_default' || formData.file ||
    periodisera || periodMonth !== defaultPeriodMonth || vatV2Facts.enabled || hasForeignDraft || invalidDateDraft || categoryGuideDraft || hasRetainedAttachmentDraft)
  const clearState = actionAvailability({
    busy: uploading || externalBusy,
    busyReason: 'Bokföring pågår. Vänta tills den är klar.',
    blockedReason: externalBlockReason,
    validationReason: hasDraft ? null : 'Formuläret är redan rensat.',
  })
  const clearExplanation = clearState.busy || externalBlockReason ? clearState.reason : null

  function clearDraft(event: React.MouseEvent<HTMLButtonElement>) {
    if (clearState.disabled || event.currentTarget.matches(':disabled')) return
    setFormData({ date: formatLocalDateOnly(new Date()), description: '', amount: '',
      type: '', vatRate: 0, inputVatDeduction: 'profile_default', file: null })
    setPeriodisera(false)
    setPeriodMonth(`${new Date().getFullYear() + 1}-01`)
    // Reset the whole registration view, including the selected booking mode.
    resetVatV2Draft(false)
    setOrdinaryAmountSubmitAttempted(false)
    setInvalidDateDraft(false)
    setCategoryGuideDraft(false)
    setDescriptionHighlight(false)
    setShowFavInput(false)
    setFavName('')
    onClearAttachmentDraft?.()
    // Also reset the native file input, uncommitted date text and category guide.
    setResetGeneration(value => value + 1)
  }
  const clearButton = !editingId && !editingBooked ? (
    <button type="button" onClick={clearDraft} disabled={clearState.disabled}
      aria-describedby={clearState.disabled && clearExplanation ? clearReasonId : undefined}
      className="inline-flex min-h-9 items-center justify-center gap-1.5 self-end whitespace-nowrap rounded text-xs font-medium text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:text-slate-600">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" className="size-3.5 shrink-0" stroke="currentColor" strokeWidth="1.5">
        <path d="M3 6a5 5 0 1 1 0 4M3 2v4h4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>Rensa formulär</span>
    </button>
  ) : null

  function categoryVatRate(id: string) {
    const account = kontoplan.find(item => item.id === id)
    return (
      !id ||
      isOwnerDepositCategoryId(id) ||
      isNotVatRegistered ||
      (account && categoryUsesDomesticSalesVatPolicy(account) && ordinarySalesVatPolicy.vatRateLocked)
        ? 0
        : Number(account?.default_vat_rate) || 0
    )
  }

  function selectCategory(id: string) {
    setFormData({
      ...formData,
      type: id,
      vatRate: categoryVatRate(id),
      inputVatDeduction: 'profile_default',
    })
  }

  function guideChangesCategoryFields(id: string) {
    return id !== formData.type || (id === 'eget_uttag' && formData.vatRate !== 0)
  }

  function guideVatChange(id: string) {
    if (!guideChangesCategoryFields(id)) return null
    const nextRate = categoryVatRate(id)
    const changes = []
    if (nextRate !== formData.vatRate) {
      changes.push(`Moms på fakturan ändras från ${formData.vatRate} % till ${nextRate} %.`)
    }
    if (formData.inputVatDeduction !== 'profile_default') {
      changes.push('Det manuella valet av momsavdrag återställs till företagsprofilens standard.')
    }
    return changes.length ? changes.join(' ') : null
  }

  function handleFavoriteSelect(fav: Favorite) {
    if (categoryError(fav.type)) return
    const favoriteCategory = kontoplan.find(k => k.id === fav.type)
    const favoriteUsesDomesticSalesVatPolicy = Boolean(
      favoriteCategory &&
        categoryUsesDomesticSalesVatPolicy(favoriteCategory)
    )
    setFormData({
      ...formData,
      type: fav.type,
      amount: fav.amount.toString(),
      vatRate:
        isOwnerDepositCategoryId(fav.type) ||
        isNotVatRegistered ||
        (
          favoriteUsesDomesticSalesVatPolicy &&
          ordinarySalesVatPolicy.vatRateLocked
        )
          ? 0
          : fav.vat_rate,
      inputVatDeduction: 'profile_default',
      description: '',
    })
    setDescriptionHighlight(true)
    setTimeout(() => setDescriptionHighlight(false), 2000)
  }

  const favoriteState = actionAvailability({ busy: favoriteSaving, busyReason: 'Sparar favoriten…', validationReason: !favName.trim() ? 'Ange ett namn på favoriten.' : null })
  async function handleSaveFav() {
    if (favoritePending.current || favoriteState.disabled) return
    favoritePending.current = true; setFavoriteSaving(true); setFavoriteError('')
    try {
      await onSaveFavorite(favName.trim())
      setFavName(''); setShowFavInput(false); setFavRefreshKey(k => k + 1)
    } catch { setFavoriteError('Favoriten kunde inte sparas. Försök igen.') }
    finally { favoritePending.current = false; setFavoriteSaving(false) }
  }

  return (
    <div
      className={`bg-white rounded-2xl border p-4 sm:p-5 mb-5 shadow-sm transition-all [&_input]:focus-visible:outline-2 [&_input]:focus-visible:outline-offset-2 [&_select]:focus-visible:outline-2 [&_select]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 ${vatV2AssessmentEnabled ? '[&_input]:focus-visible:outline-blue-700 [&_select]:focus-visible:outline-blue-700 [&_button]:focus-visible:outline-blue-700' : '[&_input]:focus-visible:outline-emerald-700 [&_select]:focus-visible:outline-emerald-700 [&_button]:focus-visible:outline-emerald-700'} ${
        editingId
          ? 'border-amber-300 shadow-amber-100'
          : 'sl-section-shell'
      }`}
    >
      <h2 className="mb-4 text-lg font-semibold text-slate-900">
        {editingId ? editingBooked ? 'Hantera bilaga' : 'Redigera bokföringshändelse' : 'Registrera bokföringshändelse'}
      </h2>
      {showVatV2Assessment && (
        <div className="mb-4">
          <div role="group" aria-label="Bokföringssätt" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button type="button" aria-label="Vanlig bokföring" aria-pressed={!vatV2Facts.enabled} aria-describedby={modeHelpId}
              disabled={isYearLocked} onClick={() => { if (vatV2Facts.enabled) handleVatV2Toggle(false) }}
              className={`min-h-11 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${!vatV2Facts.enabled ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
              <span className="block text-sm font-semibold">Vanlig bokföring</span>
              <span className="mt-1 block text-[13px] leading-relaxed">Svenska inköp, intäkter, egna insättningar och uttag.</span>
            </button>
            <button type="button" aria-label="Utlandsköp" aria-pressed={vatV2Facts.enabled} aria-describedby={modeHelpId}
              disabled={isYearLocked} onClick={() => { if (!vatV2Facts.enabled) handleVatV2Toggle(true) }}
              className={`min-h-11 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${vatV2Facts.enabled ? 'border-blue-700 bg-blue-50 text-blue-950 ring-1 ring-blue-700' : 'border-blue-300 bg-blue-50/40 text-blue-950 hover:bg-blue-50'}`}>
              <span className="block text-sm font-semibold"><span aria-hidden="true" className="mr-1">🌐</span> Utlandsköp</span>
              <span className="mt-1 block text-[13px] leading-relaxed">Köp från utländsk leverantör, även digitala tjänster.</span>
            </button>
          </div>
          <p id={modeHelpId} className="mt-3 text-[13px] leading-relaxed text-slate-600">
            Adobe, Google och Microsoft kan fakturera från olika länder. Kontrollera säljare, land och moms på fakturan – namnet avgör inte.
          </p>
          {vatV2Facts.enabled && hasForeignDraft && <p role="status" className="mt-2 text-[13px] leading-relaxed text-blue-900">
            Byte till Vanlig bokföring rensar utlandsuppgifterna och återställer betalningsvalet. Datum, beskrivning och bilaga behålls.
          </p>}
          {!vatV2Facts.enabled && periodisera && <p role="status" className="mt-2 text-[13px] leading-relaxed text-slate-700">
            Väljer du Utlandsköp stängs periodiseringen av.
          </p>}
        </div>
      )}
      {/* Favorit-chips — visas bara när man inte redigerar */}
      {!editingId && (
        <FavoriteChips
          userId={userId}
          onSelect={handleFavoriteSelect}
          refreshKey={favRefreshKey}
          categoryError={categoryError}
        />
      )}

      {formData.type && selectedCategoryError && <p role="alert" className="mb-3 text-sm text-amber-800">{selectedCategoryError}</p>}
      {editingId && <AccountingAttachmentHistory owner={userId} entityType="transaction" entityId={editingId} locked={isYearLocked} onUpload={onUploadAttachment} />}
      <form key={resetGeneration} ref={connectForms} data-action-id="transaction" onInput={event => {
        observeForms()
        const target = event.target
        if (target instanceof HTMLInputElement && target.getAttribute('aria-label') === 'Datum') setInvalidDateDraft(target.value !== formatIsoDateSv(formData.date))
      }} onChange={observeForms} onSubmit={vatV2AssessmentEnabled ? handleVatV2Submit : handleOrdinarySubmit}>
        {editingBooked ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 px-5 py-4">
            <div>
              <p className="text-[13px] font-semibold text-amber-600">
                Hantera bilaga
              </p>

              <p className="mt-1 text-[13px] font-medium text-slate-600">
                Verifikationen är bokförd och låst. Här kan du komplettera eller byta bilaga.
              </p>
            </div>

            {/* Avbryt här uppe — endast desktop */}
            <button
              type="button"
              onClick={onCancelEdit}
              className="hidden lg:block text-[13px] font-semibold text-slate-600 hover:text-gray-600 transition-colors"
            >
              Avbryt
            </button>
          </div>
        ) : (
          <div className={`grid grid-cols-2 lg:grid-cols-12 gap-3 items-start lg:items-end mb-4 ${showVatV2Assessment && showOrdinaryV1Fields && !isYearLocked ? `lg:gap-y-12 ${showOrdinaryInputVatDeduction ? '' : 'lg:pb-9'}` : ''}`}>

            {/* Datum */}
            <div className="lg:col-span-2 flex flex-col gap-1">
              <label className="text-[13px] font-semibold text-slate-600 ml-1">
                Datum
              </label>

              <SwedishDateInput
                value={formData.date}
                ariaLabel="Datum"
                disabled={editingBooked || isYearLocked}
                onChange={value => {
                  setFormData({
                    ...formData,
                    date: value,
                  })
                  setVatV2BlockedSubmitAttempted(false)
                }}
                className={`p-3 rounded-xl border outline-none font-medium text-sm transition-colors ${
                  editingBooked || isYearLocked
                    ? 'border-gray-100 bg-gray-100 text-slate-600 cursor-not-allowed'
                    : 'border-gray-200 bg-white text-gray-700 shadow-sm focus:border-emerald-300 focus-visible:ring-2 focus-visible:ring-emerald-100'
                } ${isYearLocked ? 'opacity-40' : ''}`}
                required
              />
            </div>

            {showOrdinaryV1Fields && (
              <div className="relative lg:col-span-3 flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-slate-600 ml-1">
                  Kategori
                </label>

                <select
                  ref={categorySelectRef}
                  value={formData.type}
                  onChange={event => selectCategory(event.target.value)}
                  disabled={editingBooked || isYearLocked || (!editingId && !kontoplanReady)}
                  aria-label="Kategori"
                  required
                  className={`p-3 rounded-xl outline-none font-medium text-sm ${
                    editingBooked || isYearLocked
                      ? 'bg-gray-100 text-slate-600 cursor-not-allowed'
                      : 'border border-slate-300 bg-white text-slate-800 cursor-pointer'
                  } ${isYearLocked ? 'opacity-40' : ''}`}
                >
                  {(() => {
                    const choices = editingId ? kontoplan : availableCategories
                    const income = choices.filter(
                      k => getTransactionCategoryUiGroup(k) === 'income'
                    )

                    const special = choices.filter(
                      k => getTransactionCategoryUiGroup(k) === 'other'
                    )

                    const costs = choices.filter(
                      k => getTransactionCategoryUiGroup(k) === 'cost'
                    )

                    return (
                      <>
                        <option value="" disabled>
                          Välj kategori...
                        </option>

                        {!editingId && formData.type && selectedCategoryError && (
                          <option value={formData.type} disabled>Vald kategori kan inte användas – välj en annan</option>
                        )}
                        <optgroup label="── Intäkter ──">
                          {income.map(item => (
                            <option
                              key={item.id}
                              value={item.id}
                            >
                              {item.name}
                            </option>
                          ))}
                        </optgroup>

                        <optgroup label="── Kostnader ──">
                          {costs.map(item => (
                            <option
                              key={item.id}
                              value={item.id}
                            >
                              {item.name}
                            </option>
                          ))}
                        </optgroup>

                        <optgroup label="── Övrigt ──">
                          {special.map(item => (
                            <option
                              key={item.id}
                              value={item.id}
                            >
                              {item.name}
                            </option>
                          ))}
                        </optgroup>
                      </>
                    )
                  })()}
                </select>
                {showVatV2Assessment && !isYearLocked && <div ref={setCategoryHelpTarget} className="lg:absolute lg:top-full lg:left-0 lg:mt-1" />}
              </div>
            )}

            {/* Beskrivning */}
            <div className={`col-span-2 flex flex-col gap-1 ${
              vatV2AssessmentEnabled ? 'lg:col-span-6' : 'lg:col-span-3'
            }`}>
              <label htmlFor={`${formFieldId}-description`} className="text-[13px] font-semibold text-slate-600 ml-1">
                Beskrivning
              </label>

              <input
                type="text"
                id={`${formFieldId}-description`}
                value={formData.description}
                disabled={isYearLocked}
                onChange={e => {
                  setFormData({
                    ...formData,
                    description: e.target.value,
                  })
                  setVatV2BlockedSubmitAttempted(false)
                }}
                className={`p-3 rounded-xl border outline-none font-medium text-sm transition-all ${
                  isYearLocked
                    ? 'border-gray-100 bg-gray-100 text-slate-600 opacity-40 cursor-not-allowed'
                    : 'border-gray-200 bg-white text-gray-700 shadow-sm focus:border-emerald-300 focus-visible:ring-2 focus-visible:ring-emerald-100'
                } ${
                  descriptionHighlight
                    ? 'border-amber-300 ring-2 ring-amber-400 bg-amber-50 animate-pulse'
                    : ''
                }`}
                placeholder={
                  descriptionHighlight
                    ? '← Fyll i beskrivning!'
                    : ''
                }
                required
              />
            </div>

            {showOrdinaryV1Fields && (
              <>
                {/* Fakturans moms */}
                {!selectedCategoryIsOwnerDeposit && (
                  <div className="lg:col-span-1 flex flex-col gap-1">
                    <label htmlFor={`${formFieldId}-vat`} className="text-[13px] font-semibold text-slate-600 ml-1">
                      Moms på fakturan
                    </label>

                    <select
                      id={`${formFieldId}-vat`}
                      value={formData.vatRate}
                      onChange={e =>
                        setFormData({
                          ...formData,
                          vatRate: Number(e.target.value),
                        })
                      }
                      disabled={editingBooked || isYearLocked || ordinarySaleVatRateLocked}
                      className={`p-3 rounded-xl outline-none font-medium text-sm ${
                        editingBooked || isYearLocked || ordinarySaleVatRateLocked
                          ? 'bg-gray-100 text-slate-600 cursor-not-allowed'
                          : 'border border-slate-300 bg-white text-slate-800 cursor-pointer'
                      } ${isYearLocked ? 'opacity-40' : ''}`}
                      title={
                        isNotVatRegistered
                          ? 'Företaget är markerat som inte momsregistrerat.'
                          : selectedCategoryUsesDomesticSalesVatPolicy &&
                            ordinarySalesVatPolicy.vatRateLocked
                          ? ordinarySalesVatPolicy.notice
                          : undefined
                      }
                    >
                      <option value={25}>25%</option>
                      <option value={12}>12%</option>
                      <option value={6}>6%</option>
                      <option value={0}>0%</option>
                    </select>
                  </div>
                )}

                {/* Belopp */}
                <div className="lg:col-span-2 flex flex-col gap-1">
                  <label htmlFor={`${formFieldId}-amount`} className="text-[13px] font-semibold text-slate-600 ml-1">
                    {selectedCategoryIsOwnerDeposit
                      ? 'Belopp'
                      : selectedCategoryUsesDomesticSalesVatPolicy
                      ? ordinarySalesVatPolicy.amountLabel
                      : isNotVatRegistered
                      ? 'Belopp'
                      : 'Belopp inkl. moms'}
                  </label>

                  <input
                    type="number"
                    id={`${formFieldId}-amount`}
                    step="0.01"
                    min="0.01"
                    max="9999999999999.99"
                    aria-invalid={Boolean(ordinaryAmountError)}
                    aria-describedby={ordinaryAmountError ? 'standard-booking-amount-error' : undefined}
                    value={formData.amount}
                    onChange={e =>
                      setFormData({
                        ...formData,
                        amount: e.target.value,
                      })
                    }
                    disabled={editingBooked || isYearLocked}
                    className={`p-3 rounded-xl border outline-none font-semibold text-sm transition-all ${
                      editingBooked || isYearLocked
                        ? 'bg-gray-100 text-slate-600 cursor-not-allowed'
                        : 'sl-money-input focus-visible:ring-2 focus-visible:ring-emerald-100'
                    } ${isYearLocked ? 'opacity-40' : ''}`}
                    required={ordinaryV1AmountRequired}
                  />
                  {ownerDepositVatInvalid && (
                    <p role="alert" className="text-[13px] font-bold text-red-700">
                      Egen insättning ska ha 0 % moms. Välj kategorin på nytt innan du bokför.
                    </p>
                  )}
                  {ordinaryAmountError && (
                    <p id="standard-booking-amount-error" role="alert" className="text-[13px] font-bold text-red-700">
                      {ordinaryAmountError}
                    </p>
                  )}
                </div>

                {showOrdinaryInputVatDeduction && (
                  <div className="col-span-2 lg:col-span-6 rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
                    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-emerald-700">
                          Avdragsgill ingående moms
                        </p>
                        <p className="mt-1 text-[13px] font-bold leading-relaxed text-emerald-700">
                          {ordinaryInputVatDeductionMessage}
                        </p>
                      </div>

                      {companyDefaultDeduction === 'full' && (
                        <label className="min-w-[220px] flex flex-col gap-1">
                          <span className="text-[13px] font-semibold text-emerald-700">
                            Detta köp
                          </span>
                          <select
                            value={formData.inputVatDeduction}
                            onChange={e =>
                              setFormData({
                                ...formData,
                                inputVatDeduction:
                                  e.target.value as OrdinaryInputVatDeductionSelection,
                              })
                            }
                            disabled={editingBooked || isYearLocked}
                            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-[13px] font-bold text-emerald-800 outline-none transition-colors focus:border-emerald-400 disabled:bg-gray-100 disabled:text-slate-600"
                          >
                            <option value="profile_default">
                              Fullt momsavdrag enligt Profil
                            </option>
                            <option value="none">
                              Inget momsavdrag för detta köp
                            </option>
                          </select>
                        </label>
                      )}
                    </div>

                    {ordinaryInvoiceVatAmount > 0 && (
                      <p className="mt-3 text-[13px] font-bold text-emerald-800">
                        Fakturans moms: {formatAmount(ordinaryInvoiceVatAmount)} kr.
                        Avdrag: {formatAmount(ordinaryDeductibleVatAmount)} kr.
                        Kostnad: {formatAmount(ordinaryExpenseAmount)} kr.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}


            {isNotVatRegistered && (
              <div className="col-span-2 lg:col-span-12 -mt-1 px-1">
                <p className="sl-secondary-copy text-[13px] font-bold">
                  Profilen anger att företaget inte är momsregistrerat. I det vanliga bokföringsformuläret används då 0 % moms. För köp från en utländsk säljare, kontrollera momsbehandlingen via Utlandsinköp.
                </p>
              </div>
            )}
            {!isNotVatRegistered &&
              selectedCategoryUsesDomesticSalesVatPolicy &&
              ordinarySalesVatPolicy.notice && (
                <div className="col-span-2 lg:col-span-12 -mt-1 px-1">
                  <p className={`text-[13px] font-bold ${
                    ordinarySalesVatPolicy.status === 'blocked'
                      ? 'text-amber-700'
                      : 'sl-secondary-copy'
                  }`}>
                    {ordinarySalesVatPolicy.blocker ??
                      ordinarySalesVatPolicy.notice}
                  </p>
                </div>
              )}
          </div>
        )}

        {selectedCategoryRedirectsToFixedAssets && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[13px] font-semibold text-amber-800">
                  Utrustning bokförs under Inventarier
                </p>
                <p className="mt-1 text-[13px] font-bold text-amber-800">
                  Har du köpt exempelvis en datormus, kamera, objektiv eller ett stativ? Gå till Inventarier så hjälper SoloLedger dig att bokföra köpet rätt, oavsett belopp.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenFixedAssets}
                className="h-10 rounded-xl bg-white px-4 text-[13px] font-semiboldr text-amber-800 shadow-sm ring-1 ring-amber-200 transition-colors hover:bg-amber-100"
              >
                Gå till Inventarier
              </button>
            </div>
          </div>
        )}

        {showSalesFlowChoice && (
          <div className="mb-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[13px] font-semibold text-emerald-700">
                  Försäljning
                </p>
                <p className="mt-1 text-[13px] font-bold text-emerald-700">
                  Direkt betald försäljning bokförs här. Kundfakturor registreras i Fakturor och bokförs när de betalas eller som kundfordran vid bokslut.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCustomerInvoices}
                className="h-10 rounded-xl bg-white px-4 text-[13px] font-semiboldr text-emerald-700 shadow-sm ring-1 ring-emerald-200 transition-colors hover:bg-emerald-100"
              >
                Registrera kundfaktura
              </button>
            </div>
          </div>
        )}

        {showVatV2Assessment && vatV2Facts.enabled && (
          <div
            className={`mb-4 rounded-2xl border-2 transition-all ${
              vatV2Facts.enabled
                ? 'border-blue-200 bg-blue-50/50'
                : 'border-gray-100 bg-gray-50/40'
            } ${isYearLocked ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            {vatV2Facts.enabled && !isYearLocked && (
              <div className="px-5 pb-4 border-t border-blue-100">
                <div className="grid grid-cols-1 gap-3 pt-4 md:grid-cols-2 xl:grid-cols-12 items-start">
                  <div className="min-w-0 md:col-span-1 xl:order-1 xl:col-span-3 flex flex-col gap-1">
                    <label className="text-[13px] font-semibold text-blue-700 ml-1">
                      Leverantörsland
                    </label>
                    <select
                      ref={supplierCountryRef}
                      value={vatV2Facts.supplierCountry}
                      onChange={e =>
                        updateVatV2Facts({
                          supplierCountry: e.target.value as VatV2SupplierCountryInput,
                        })
                      }
                      className="w-full min-w-0 p-3 bg-white border border-blue-100 rounded-xl outline-none font-medium text-sm text-blue-700 focus:border-blue-300 transition-colors"
                    >
                      <option value="unknown">Välj land</option>
                      {VAT_V2_SUPPLIER_COUNTRIES.map(country => (
                        <option key={country.code} value={country.code}>
                          {country.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0 md:col-span-1 xl:order-2 xl:col-span-4 flex flex-col gap-1">
                    <label className="text-[13px] font-semibold text-blue-700 ml-1">
                      Typ av inköp
                    </label>
                    <select
                      value={vatV2Facts.purchaseClassification ?? 'unknown'}
                      onChange={e => {
                        const purchaseClassification =
                          e.target.value as VatV2PurchaseClassification
                        updateVatV2Facts({
                          purchaseClassification,
                          calculationRate:
                            purchaseClassification ===
                            'software_subscription_service'
                              ? 25
                              : 'unknown',
                        })
                      }}
                      className="w-full min-w-0 p-3 bg-white border border-blue-100 rounded-xl outline-none font-medium text-sm text-blue-700 focus:border-blue-300 transition-colors"
                    >
                      <option value="unknown">Välj</option>
                      <option value="software_subscription_service">
                        Programvara/prenumeration
                      </option>
                      <option value="other_service">Annan tjänst</option>
                      <option value="goods">Vara</option>
                    </select>
                  </div>

                  <div className="min-w-0 md:col-span-1 xl:order-3 xl:col-span-2 flex flex-col gap-1">
                    <label className="text-[13px] font-semibold text-blue-700 ml-1">
                      Moms på fakturan
                    </label>
                    <select
                      value={vatV2Facts.supplierVatCharged}
                      onChange={e =>
                        updateVatV2Facts({
                          supplierVatCharged: e.target.value as VatYesNoUnknown,
                        })
                      }
                      className="w-full min-w-0 p-3 bg-white border border-blue-100 rounded-xl outline-none font-medium text-sm text-blue-700 focus:border-blue-300 transition-colors"
                    >
                      <option value="unknown">Okänt</option>
                      <option value="no">Nej</option>
                      <option value="yes">Ja</option>
                    </select>
                  </div>

                  {showVatV2ManualRate ? (
                    <div className="min-w-0 md:col-span-1 xl:order-5 xl:col-span-3 flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-blue-700 ml-1">
                        Svensk momssats
                      </label>
                      <select
                        value={vatV2Facts.calculationRate}
                        onChange={e =>
                          updateVatV2Facts({
                            calculationRate:
                              e.target.value === 'unknown'
                                ? 'unknown'
                                : Number(e.target.value) as 25 | 12 | 6 | 0,
                          })
                        }
                        className="w-full min-w-0 p-3 bg-white border border-blue-100 rounded-xl outline-none font-medium text-sm text-blue-700 focus:border-blue-300 transition-colors"
                      >
                        <option value="unknown">Välj</option>
                        <option value={25}>25%</option>
                        <option value={12}>12%</option>
                        <option value={6}>6%</option>
                        <option value={0}>0%</option>
                      </select>
                      <p className="text-[13px] font-bold text-blue-700 ml-1">
                        SoloLedger kan inte avgöra svensk momssats automatiskt för den här tjänsten.
                      </p>
                    </div>
                  ) : vatV2Facts.purchaseClassification ===
                    'software_subscription_service' ? (
                    <div className="min-w-0 md:col-span-1 xl:order-5 xl:col-span-3 flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-blue-700 ml-1">
                        Svensk moms
                      </label>
                      <div className="rounded-xl border border-blue-100 bg-white px-3 py-2">
                        <p className="text-[13px] font-bold text-blue-700">
                          25 % för stödd programvara/prenumeration.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`min-w-0 md:col-span-1 xl:order-5 xl:col-span-3 rounded-xl border px-3 py-2 ${
                        vatV2GoodsUnsupported
                          ? 'border-amber-200 bg-amber-50'
                          : 'border-blue-100 bg-white'
                      }`}
                    >
                      <p className={`text-[13px] font-semibold ${
                        vatV2GoodsUnsupported
                          ? 'text-amber-800'
                          : 'text-blue-700'
                      }`}>
                        Svensk moms
                      </p>
                      <p className={`mt-1 text-[13px] font-bold ${
                        vatV2GoodsUnsupported
                          ? 'text-amber-700'
                          : 'text-blue-700'
                      }`}>
                        {vatV2GoodsUnsupported
                          ? 'Varuinköp från utlandet stöds inte ännu.'
                          : 'Välj inköpstyp först.'}
                      </p>
                      {vatV2GoodsUnsupported && (
                        <p className="mt-1 text-[13px] font-bold text-amber-700">
                          SoloLedger kan därför inte göra en säker momsbedömning för detta köp.
                        </p>
                      )}
                    </div>
                  )}

                  <div
                    className="min-w-0 md:col-span-1 xl:order-4 xl:col-span-4 flex flex-col gap-1"
                  >
                    <label className="text-[13px] font-semibold text-blue-700 ml-1">
                      Inköpsbelopp
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={vatV2Facts.acquisitionBaseAmount}
                      onChange={e =>
                        updateVatV2Facts({
                          acquisitionBaseAmount: e.target.value,
                        })
                      }
                      className="w-full min-w-0 p-3 bg-white border border-blue-100 rounded-xl outline-none font-semibold text-sm text-blue-700 focus:border-blue-300 transition-colors"
                      placeholder="Belopp som momsen ska beräknas på"
                    />
                  </div>

                  <div className="min-w-0 md:col-span-1 xl:order-6 xl:col-span-5 flex flex-col gap-1">
                    <label className="text-[13px] font-semibold text-blue-700 ml-1">
                      Avdragsrätt för detta köp
                    </label>
                    <select
                      value={vatV2Facts.deductionEntitlement ?? 'profile_default'}
                      onChange={e =>
                        updateVatV2Facts({
                          deductionEntitlement:
                            e.target.value as VatV2DeductionEntitlementSelection,
                        })
                      }
                      className="w-full min-w-0 p-3 bg-white border border-blue-100 rounded-xl outline-none font-medium text-sm text-blue-700 focus:border-blue-300 transition-colors"
                    >
                      <option value="profile_default">
                        Följ företagets inställning - {vatV2ProfileDeductionLabel}
                      </option>
                      <option value="none">Ingen avdragsrätt</option>
                      <option value="full">Full avdragsrätt</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-blue-100 bg-white px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold text-blue-700">
                        Betalningskälla
                      </p>
                      <p className="mt-1 text-[13px] font-bold text-blue-700">
                        Välj hur inköpet betalades. Betalningskontot måste vara konfigurerat och sparat i Profil före bokning.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void onRefreshPaymentAccountRoles()}
                      disabled={paymentAccountRolesLoading}
                      className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-[13px] font-semibold text-blue-600 transition-colors hover:bg-blue-100 disabled:opacity-50"
                    >
                      Uppdatera
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {VAT_V2_PAYMENT_SOURCE_CHOICES.map(choice => {
                      const option = getVatV2PaymentSourceOption(choice)
                      const selected = choice === vatV2PaymentSourceChoice

                      return (
                        <button
                          key={choice}
                          type="button"
                          onClick={() => {
                            setVatV2PaymentSourceChoice(choice)
                            setVatV2SubmitError(null)
                            setVatV2BlockedSubmitAttempted(false)
                          }}
                          className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                            selected
                              ? 'border-blue-300 bg-blue-50 text-blue-800'
                              : 'border-gray-100 bg-gray-50 text-slate-600 hover:border-blue-100 hover:bg-blue-50/50'
                          }`}
                        >
                          <span className="block text-[13px] font-semibold">
                            {option.label}
                          </span>
                          <span className="mt-1 block text-[13px] font-bold">
                            {option.summary}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                    {paymentAccountRolesLoading || !paymentAccountRolesLoaded ? (
                      <p className="text-[13px] font-bold text-slate-600">
                        Kontrollerar betalningskonton...
                      </p>
                    ) : paymentAccountRolesError ? (
                      <p className="text-[13px] font-bold text-red-600">
                        {paymentAccountRolesError}
                      </p>
                    ) : vatV2PaymentSource.status === 'configured' ? (
                      <div>
                        <p className="text-[13px] font-semibold text-blue-700">
                          Valt betalningskonto
                        </p>
                        <p className="mt-1 text-[13px] font-bold text-blue-700">
                          {vatV2PaymentSourceChoice === 'owner_private'
                            ? `Det här köpet bokförs med konto ${vatV2PaymentSource.accountNumber} för privat betalning.`
                            : `Det här köpet bokförs med konto ${vatV2PaymentSource.accountNumber} för betalning från företagets konto.`}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-[180px] flex-1">
                          <p className="text-[13px] font-semibold text-amber-700">
                            {vatV2PaymentSource.status === 'invalid_configuration'
                              ? 'Det sparade kontot kan inte användas'
                              : 'Betalningskonto saknas'}
                          </p>
                          <p className="mt-1 text-[13px] font-bold text-amber-700">
                            Rekommendation: {vatV2PaymentSource.recommendation.accountNumber} ({vatV2PaymentSource.recommendation.label}). Du behöver själv välja konto i Profil; rekommendationen sparas inte automatiskt.
                          </p>
                          <p className="mt-1 text-[13px] font-bold text-amber-600">
                            {vatV2PaymentSource.recommendation.summary}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={onOpenPaymentAccountSettings}
                          className="rounded-xl bg-amber-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
                        >
                          Öppna Profil
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  ref={vatV2StatusRef}
                  tabIndex={vatV2BlockedSubmitActive ? -1 : undefined}
                  role={vatV2BlockedSubmitActive ? 'alert' : 'status'}
                  className={`mt-4 rounded-xl border px-4 py-3 ${
                    vatV2RuntimeBooking.status === 'ready'
                      ? 'border-blue-100 bg-blue-50'
                      : vatV2BlockedSubmitActive
                      ? 'border-amber-300 bg-amber-50 shadow-sm ring-2 ring-amber-200'
                      : 'border-amber-100 bg-amber-50'
                  }`}
                >
                  {vatV2Preflight.status === 'ready' ? (
                    <div>
                      <p className={`text-[13px] font-semibold ${
                        vatV2BlockedSubmitActive
                          ? 'text-amber-800'
                          : 'text-blue-700'
                      }`}>
                        {vatV2BlockedSubmitActive
                          ? 'Kan inte bokföra ännu'
                          : 'Momsbedömning klar'}
                      </p>
                      <p className={`mt-1 text-[13px] font-bold ${
                        vatV2RuntimeBooking.status === 'ready'
                          ? 'text-blue-700'
                          : 'text-amber-800'
                      }`}>
                        Moms hanteras automatiskt
                        {vatV2TreatmentSummary
                          ? `: ${vatV2TreatmentSummary}.`
                          : '.'}
                      </p>
                      <p className={`mt-1 text-[13px] font-bold ${
                        vatV2RuntimeBooking.status === 'ready'
                          ? 'text-blue-700'
                          : 'text-amber-800'
                      }`}>
                        Utgående moms {vatV2Preflight.treatment.outputVat.amount} kr,
                        avdragsgill ingående moms {vatV2Preflight.treatment.deductibleInputVat.amount} kr.
                      </p>
                      <p className={`mt-1 text-[13px] font-bold ${
                        vatV2RuntimeBooking.status === 'ready'
                          ? 'text-blue-700'
                          : 'text-amber-800'
                      }`}>
                        {vatV2RuntimeBooking.status === 'ready'
                          ? 'Redo att bokföra med vald betalningskälla.'
                          : vatV2BlockedSubmitActive
                          ? 'Bokföringen stoppades. Åtgärda punkterna nedan och försök igen.'
                          : 'Bokning hålls stängd tills alla uppgifter och betalningskällan är säkra.'}
                      </p>
                      {vatV2RuntimeBooking.status === 'blocked' && (
                        <ul className="mt-2 space-y-1">
                          {(vatV2BlockedSubmitActive
                            ? vatV2BlockedSubmitMessages
                            : vatV2RuntimeBooking.errors.map(describeVatV2RuntimeBookingError)
                          ).map((message, index) => (
                            <li
                              key={`${message}-${index}`}
                              className="text-[13px] font-bold text-amber-700"
                            >
                              {message}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : (
                    <div>
                      <p className={`text-[13px] font-semibold ${
                        vatV2BlockedSubmitActive
                          ? 'text-amber-800'
                          : 'text-amber-700'
                      }`}>
                        {vatV2BlockedSubmitActive
                          ? 'Kan inte bokföra ännu'
                          : 'Kan inte bedömas säkert ännu'}
                      </p>
                      {vatV2BlockedSubmitActive && (
                        <p className="mt-1 text-[13px] font-bold text-amber-800">
                          Bokföringen stoppades. Åtgärda punkterna nedan och försök igen.
                        </p>
                      )}
                      <ul className="mt-1 space-y-1">
                        {(vatV2BlockedSubmitActive
                          ? vatV2BlockedSubmitMessages
                          : vatV2PreflightBlockerMessages
                        ).map((message, index) => (
                          <li
                            key={`${message}-${index}`}
                            className="text-[13px] font-bold text-amber-700"
                          >
                            {message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {vatV2SubmitError && (
                    <p className="mt-3 text-[13px] font-bold text-red-600">
                      {vatV2SubmitError}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {showVatV2Assessment && showOrdinaryV1Fields && !isYearLocked && (
          <PurchaseCategoryGuide
            onDraftChange={setCategoryGuideDraft}
            triggerTarget={categoryHelpTarget}
            categories={kontoplan}
            ready={kontoplanReady}
            getVatChange={guideVatChange}
            onChooseCategory={id => {
              if (categoryError(id)) return
              if (guideChangesCategoryFields(id)) selectCategory(id)
              categorySelectRef.current?.focus()
            }}
            onOpenForeignPurchase={() => {
              handleVatV2Toggle(true)
              requestAnimationFrame(() => supplierCountryRef.current?.focus())
            }}
            onOpenFixedAssets={onOpenFixedAssets}
            onOpenChart={onOpenChart}
          />
        )}

        {/* Bilaga */}
        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-gray-50">
          <span className="text-[13px] font-semibold text-slate-600 whitespace-nowrap">
            Bilaga:
          </span>

          <label
            role="button" tabIndex={isYearLocked ? -1 : 0} aria-disabled={isYearLocked}
            onKeyDown={event => {
              if (!isYearLocked && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault(); event.currentTarget.querySelector('input')?.click()
              }
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold transition-all shadow-sm ${
              isYearLocked
                ? 'bg-gray-200 text-slate-600 cursor-not-allowed opacity-50'
                : vatV2AssessmentEnabled
                ? 'bg-blue-700 hover:bg-blue-800 text-white cursor-pointer hover:shadow-md'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer hover:shadow-md'
            }`}
          >
            <span>＋</span>
            <span>Välj fil</span>

            <input
              type="file"
              ref={node => { if (node && !formData.file) node.value = '' }}
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={isYearLocked}
              onChange={e =>
                setFormData({
                  ...formData,
                  file: e.target.files?.[0] || null,
                })
              }
              className="hidden"
            />
          </label>

          <span
            className={`text-[13px] font-medium truncate max-w-[220px] sm:max-w-md ${
              formData.file
                ? 'text-emerald-600 font-bold'
                : 'text-slate-600'
            }`}
          >
            {formData.file ? (
              <>
                {formData.file.name}{' '}
                <span className="text-emerald-500">
                  ✓
                </span>
              </>
            ) : (
              'Ingen fil vald'
            )}
          </span>
        </div>

        {/* Bokförd transaktion — spara bilaga */}
        {editingBooked && (
          <div className="mt-4 flex gap-2 justify-end">

            {/* Avbryt — endast mobil */}
            <button
              type="button"
              onClick={onCancelEdit}
              className="lg:hidden min-h-11 px-5 rounded-xl font-semibold text-[13px] border border-gray-200 bg-white text-slate-600 hover:bg-gray-50 transition-all"
            >
              Avbryt
            </button>

            <button
              type="submit"
              disabled={bookingState.disabled} aria-busy={bookingState.busy} aria-describedby={bookingState.disabled ? bookingReasonId : undefined}
              className={`sl-action min-h-11 px-5 rounded-xl font-semibold text-[13px] shadow-md transition-all text-white disabled:cursor-not-allowed disabled:border disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-600 disabled:opacity-100 disabled:shadow-none ${
                uploading
                  ? 'bg-gray-400'
                  : isYearLocked
                  ? 'bg-gray-300 opacity-40 cursor-not-allowed'
                  : 'bg-amber-500 hover:bg-amber-600'
              }`}
            >
              {uploading ? '...' : 'Spara bilaga'}
            </button>
          </div>
        )}

        {/* Periodisering — visas bara när man inte redigerar */}
        {!editingId && !vatV2AssessmentEnabled && (
          <div
            className={`mt-4 rounded-2xl border-2 transition-all duration-200 ${
              periodisera
                ? 'border-blue-300 bg-blue-50/60'
                : 'border-gray-100 bg-gray-50/40'
            } ${
              isYearLocked
                ? 'opacity-40 cursor-not-allowed'
                : ''
            }`}
          >
            <label className="flex items-center gap-3 px-5 py-3.5 cursor-pointer select-none">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={periodisera}
                  disabled={isYearLocked}
                  onChange={e =>
                    setPeriodisera(e.target.checked)
                  }
                  className="sr-only peer"
                />

                <div className="w-9 h-5 bg-gray-200 peer-checked:bg-blue-500 rounded-full transition-colors duration-200" />
                <div className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200 peer-checked:translate-x-4" />
              </div>

              <div>
                <span className="text-[13px] font-semibold text-gray-600 tracking-wide">
                  Förskott för en ej påbörjad leverans nästa år
                </span>

                <p className="sl-secondary-copy text-[13px] font-medium mt-0.5">
                  Jag bekräftar att hela betalningen avser en enda vara eller tjänst som börjar nästa år, i vald månad.
                </p>
              </div>
            </label>

            {periodisera && !isYearLocked && (
              <div className="px-5 pb-4 flex flex-wrap items-end gap-6 border-t border-blue-100">
                <p className="mt-3 w-full text-[13px] leading-relaxed text-blue-900">
                  Ange bankens faktiska betalningsdatum i Datum.{' '}
                  Förskottet måste överstiga 5 000 kr efter avdrag för avdragsgill moms. Vid högst 5 000 kr används vanlig kostnadsbokning enligt K1.
                  {' '}Detta flöde stöder inte delbetalningar, redan påbörjade prestationer, leasing, ränta eller försäkringspremier som löper över två år. Sådana underlag behöver bedömas separat. Ändra inte datum eller belopp för att komma förbi en spärr.
                </p>
                <div className="flex flex-col gap-1 mt-3">
                  <label className="text-[13px] font-semibold text-blue-500 ml-1">
                    Kostnaden avser (år/månad)
                  </label>

                  <input
                    type="month"
                    min={`${Number(formData.date.slice(0, 4)) + 1}-01`}
                    max={`${Number(formData.date.slice(0, 4)) + 1}-12`}
                    value={periodMonth}
                    onChange={e =>
                      setPeriodMonth(e.target.value)
                    }
                    className="p-2.5 bg-white border border-blue-200 rounded-xl outline-none font-medium text-sm text-blue-700 focus:border-blue-400 transition-colors"
                  />
                </div>

                <div className="mt-3 text-[13px] leading-relaxed text-blue-600 font-bold bg-blue-100/60 rounded-xl px-4 py-2.5 border border-blue-200">
                  <p className="font-semibold mb-1 text-blue-700">
                    Vad händer?
                  </p>

                  <p>
                    📅 <strong>Betalningsdagen ({formData.date}):</strong>{' '}
                    Bank krediteras.{' '}
                    {periodizedYearOneVatText}
                  </p>

                  <p>
                    🔄{' '}
                    <strong>
                      År 2 ({periodMonth}-01):
                    </strong>{' '}
                    1790 krediteras → kostnadskonto
                    debiteras.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Gemensam åtgärdsrad på desktop och mobil */}
        {!editingBooked && !vatV2AssessmentEnabled && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            {editingId && (
              <p className="mb-2 text-[13px] font-semibold text-amber-400 tracking-wide">
                Redigerar
              </p>
            )}

            <div className="flex gap-2 lg:ml-auto lg:w-fit lg:min-w-48">
              <button
                type="submit"
                disabled={bookingState.disabled} aria-busy={bookingState.busy} aria-describedby={bookingState.disabled ? bookingReasonId : undefined}
                className={`sl-action flex-1 min-h-11 whitespace-nowrap px-5 rounded-xl font-semibold text-[13px] shadow-md transition-all text-white disabled:cursor-not-allowed disabled:border disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-600 disabled:opacity-100 disabled:shadow-none ${
                  uploading
                    ? 'bg-gray-400'
                    : isYearLocked ||
                      ordinaryCategoryMissing ||
                      ordinarySalesVatBlocked ||
                      selectedCategoryRedirectsToFixedAssets
                    ? 'bg-gray-300 opacity-40 cursor-not-allowed'
                    : vatV2AssessmentEnabled
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : editingId
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {reviewing ? 'Granskar…' : uploading
                  ? '...'
                  : vatV2AssessmentEnabled
                    ? 'Granska utlandsköp'
                  : editingId
                  ? 'Spara'
                  : 'Granska bokföring'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="min-h-11 px-4 rounded-xl text-slate-600 hover:text-gray-600 font-bold text-sm transition-colors"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="mt-1 flex justify-end">{clearButton}</div>
          </div>
        )}
        {vatV2AssessmentEnabled && !editingBooked && (
          <div className="mt-4 flex flex-col items-end gap-1 border-t border-blue-100 pt-4">
            <button type="submit"
              disabled={bookingState.disabled} aria-busy={bookingState.busy} aria-describedby={bookingState.disabled ? bookingReasonId : undefined}
              className="sl-action min-h-11 w-full rounded-xl border border-blue-700 bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-600 disabled:opacity-100 disabled:shadow-none sm:w-auto">
              {reviewing ? 'Granskar…' : uploading ? '...' : 'Granska utlandsköp'}
            </button>
            {clearButton}
          </div>
        )}
        {!sharedBusyStatus && <ActionReason id={bookingReasonId} state={bookingState} />}
        {!sharedBusyStatus && !editingId && !editingBooked && <ActionReason id={clearReasonId} state={{ ...clearState, reason: clearExplanation }} />}
      </form>

      {/* ⭐ Favorit-banner — dyker upp efter att en transaktion bokförts */}
      {lastSubmitted && !editingId && (
        <div className="mt-4 flex flex-wrap items-center gap-y-2 gap-x-3 bg-emerald-50 border border-emerald-100 rounded-2xl px-5 py-3 animate-in fade-in duration-300">
          <span className="text-base">⭐</span>

          <p className="text-[13px] font-semibold text-emerald-600 tracking-wide flex-1 min-w-[110px]">
            Spara som favorit?
          </p>

          {showFavInput ? (
            <div className="w-full sm:w-auto"><div className="flex items-center gap-2">
              <input
                type="text"
                value={favName}
                onChange={e =>
                  setFavName(e.target.value)
                }
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void handleSaveFav() } }}
                placeholder="Namn på favorit..."
                autoFocus
                className="text-[13px] font-bold bg-white border border-emerald-200 rounded-lg px-3 py-1.5 outline-none focus:border-emerald-400 transition-colors flex-1 min-w-0 sm:flex-none"
              />

              <button type="button" disabled={favoriteState.disabled} aria-busy={favoriteState.busy} aria-describedby="favorite-save-reason"
                onClick={handleSaveFav}
                className="sl-action text-[13px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg transition-colors"
              >
                  {favoriteSaving ? 'Sparar…' : 'Spara'}
              </button>

              <button type="button" disabled={favoriteSaving}
                onClick={() => {
                  setShowFavInput(false)
                  setFavName('')
                }}
                className="text-gray-300 hover:text-slate-600 font-bold text-sm transition-colors"
              >
                ✕
              </button>
            </div><ActionReason state={favoriteState} id="favorite-save-reason" />{favoriteError && <p role="alert">{favoriteError}</p>}</div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setShowFavInput(true)
                }
                className="text-[13px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg transition-colors"
              >
                Ja, spara ⭐
              </button>

              <button
                onClick={onDismissFavorite}
                className="text-[13px] font-bold text-gray-300 hover:text-slate-600 transition-colors"
              >
                Nej tack
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
