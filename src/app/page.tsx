'use client'
import ForeignBookingReview from '@/components/ForeignBookingReview'
import { useForeignBookingReview } from '@/hooks/useForeignBookingReview'
import { foreignReviewInput, type ReviewedForeignDraft } from '@/lib/foreignBookingReview'
import PeriodizedBookingReview from '@/components/PeriodizedBookingReview'
import { usePeriodizedBookingReview } from '@/hooks/usePeriodizedBookingReview'
import type { ReviewedPeriodizedDraft } from '@/lib/periodizedBookingReview'
import { useActionForm } from '@/hooks/useActionForms'
import { passwordActionReason } from '@/lib/actionAvailability'
import ActionReason from '@/components/ActionReason'
import CorrectionReviewDialog from '@/components/CorrectionReviewDialog'
import { useCorrectionReview } from '@/hooks/useCorrectionReview'
import type { CorrectionReviewPlan } from '@/lib/correctionReview'
import { useCorrectionYearAttempt } from '@/hooks/useCorrectionYearAttempt'
import CorrectionYearRecovery from '@/components/CorrectionYearRecovery'
import type { CorrectionYearTarget } from '@/lib/correctionYearAttempt'
import { isCurrentProfileContext, requireProfileContext, type ProfileTicket } from '@/lib/profileContext'
import { useLastVerifiedValue } from '@/hooks/useLastVerifiedValue'
import { actionAvailability } from '@/lib/actionAvailability'
import { usePurchaseBookingAttempt } from '@/hooks/usePurchaseBookingAttempt'
import PurchaseBookingRecovery from '@/components/PurchaseBookingRecovery'
import { makePurchaseBookingAttempt, PurchaseBookingUncertainError, PurchaseBookingRejectedError } from '@/lib/purchaseBookingAttempt'
import { economicActionMessages } from '@/lib/economicAction'
import { useEconomicAction } from '@/hooks/useEconomicAction'
import EconomicActionNotice from '@/components/EconomicActionNotice'
import ResultNotice, { type ResultNoticeKind } from '@/components/ResultNotice'
import ConfirmationDialog from '@/components/ConfirmationDialog'
import { useConfirmation } from '@/hooks/useConfirmation'
import { parseStandardBookingAmount } from '@/lib/standardBookingAmount'
import { ordinaryReviewKey, plannedOrdinaryAttachment, type ReviewedOrdinaryDraft } from '@/lib/ordinaryBookingReview'
import { useOrdinaryBookingReview } from '@/hooks/useOrdinaryBookingReview'
import OrdinaryBookingReview from '@/components/OrdinaryBookingReview'
import { formatLocalDateOnly } from '@/lib/vatLifecycleUi'
import { yearCloseDateBlockReason } from '@/lib/yearCloseDate'
import { readStandardBookingAttempt, saveStandardBookingAttempt, clearStandardBookingAttempt, StandardBookingSubmissionError, type StandardBookingAttempt, type StandardBookingReceipt } from '@/lib/standardBookingAttempt'

export const dynamic = 'force-dynamic'

import { useCallback, useState, useEffect, useMemo, useRef, type FormEvent } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { bookStandardBookingAttempt, buildForeignPurchasePayload, isYearClosed, updateTransaction, getCustomerInvoices } from '@/lib/accountingService'
import { exportSIE } from '@/lib/sieExport'
import { encodeCP437 } from '@/lib/cp437'
import { getBankSaldo } from '@/lib/calculations'
import Layout from '@/components/Layout'
import NEBilaga from '@/components/NEBilaga'
import NEDeclarationArchive from '@/components/NEDeclarationArchive'
import NESectionNavigation from '@/components/NESectionNavigation'
import Kontoplan from '@/components/Kontoplan'
import FAQ from '@/components/FAQ'
import Momsrapport from '@/components/Momsrapport'
import CorrectionBlockedDialog, { type CorrectionBlockedNotice } from '@/components/CorrectionBlockedDialog'
import ProfileSettings from '@/components/ProfileSettings'
import type { ProfileSettingsDraft } from '@/lib/profileSettingsDraft'
import TransactionTable from '@/components/TransactionTable'
import EmptyBookkeepingState from '@/components/EmptyBookkeepingState'
import DashboardOverview, { TaxSettingsSection } from '@/components/DashboardOverview'
import TransactionForm, {
  type OrdinaryInputVatDeductionSelection,
} from '@/components/TransactionForm'
import CustomerInvoicesPanel from '@/components/CustomerInvoicesPanel'
import SupplierYearEndPanel from '@/components/SupplierYearEndPanel'
import YearEndGuide, { type YearEndDestination } from '@/components/YearEndGuide'
import FixedAssetsPanel from '@/components/FixedAssetsPanel'
import SieImportModal from '@/components/SieImportModal'

import SubscriptionGuard from '@/components/SubscriptionGuard'
import Paywall from '@/components/Paywall'
import PremiumQuotaDialog from '@/components/PremiumQuotaDialog'
import AdminPanel from '@/components/AdminPanel'

import { canCreateTransactions, FREE_TRANSACTION_LIMIT, getFreeTransactionUsage } from '@/lib/subscriptionLimits'
import { useAuth } from '@/hooks/useAuth'
import { useHelpNavigation } from '@/hooks/useHelpNavigation'
import { helpNavigationUrl } from '@/lib/helpNavigation'
import { newBookingCategoryError } from '@/lib/bookingCategoryVisibility'
import AccountingDataBoundary from '@/components/AccountingDataBoundary'
import { useAccountingData } from '@/hooks/useAccountingData'
import { profileToCompanyVatProfile } from '@/lib/vatProfileAdapter'
import { getTransactionHistoryViewState } from '@/lib/transactionHistoryState'
import { usePaymentAccountRoleConfiguration } from '@/hooks/usePaymentAccountRoleConfiguration'
import {
  buildPaymentAccountRoleSetups,
  paymentAccountRoleConfigurationNeedsAction,
} from '@/lib/paymentAccountRoleStatus'
import { type VatV2RuntimeBookingRequest } from '@/lib/vatRuntimeBooking'
import {
  isTransactionSystemManagedInUi,
  transactionSourceUiLabel,
} from '@/lib/transactionSourceUi'
import { customerInvoiceYearCloseBlockerFor } from '@/lib/customerInvoiceUi'
import {
  categoryRedirectsToFixedAssets,
  categoryUsesDomesticSalesVatPolicy,
} from '@/lib/accountCategoryUi'

export default function Home() {
  const auth = useAuth()
  const helpOwner = useRef<string | null>(null)
  useEffect(() => {
    const owner = auth.user?.id ?? null
    if (helpOwner.current && helpOwner.current !== owner &&
      (new URL(window.location.href).searchParams.has('help') || window.history.state?.soloLedgerHelpDestination)) {
      // Only public guide IDs are in the URL; still discard the previous visit
      // on sign-out/account change. A signed-out incoming link survives login.
      window.history.replaceState({ ...window.history.state, soloLedgerHelpDestination: null, soloLedgerHelpVisit: null }, '', helpNavigationUrl(window.location.href, null))
      window.dispatchEvent(new Event('sololedger-help-owner-change'))
    }
    helpOwner.current = owner
  }, [auth.user?.id])
  return <HomeSession key={auth.user?.id ?? "signed-out"} auth={auth} />
}

function HomeSession({ auth }: { auth: ReturnType<typeof useAuth> }) {
  const {
    user, profile, authLoading, profileError, retryProfile,
    authNotice, logoutBlocked, dismissAuthNotice, resetPassword, updatePassword,
    passwordRecoveryMode, exitPasswordRecoveryMode,
    handleAuth, handleLogout, setProfile, verifyProfile, profileContextKey, profileContextReady,
  } = auth

  const [isRegistering, setIsRegistering] = useState(false)
  const [showResetForm, setShowResetForm] = useState(false)
  const [recoveryPassword, setRecoveryPassword] = useState('')
  const [recoveryPasswordConfirm, setRecoveryPasswordConfirm] = useState('')
  const [recoverySaving, setRecoverySaving] = useState(false)
  const [recoveryNotice, setRecoveryNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [activeTab, setActiveTabState] = useState('dashboard')
  const [profileDraft, setProfileDraft] = useState<ProfileSettingsDraft | null>(null)
  // SSR-säkert: statiskt värde vid server-render
  const [taxControlTarget, setTaxControlTarget] = useState<HTMLDivElement | null>(null)
  const [taxSettingsFocusRequest, setTaxSettingsFocusRequest] = useState(0)
  const [selectedYear, setSelectedYear] = useState(2025)
  const yearEndScope = useMemo(() => ({ owner: user?.id, year: selectedYear }), [user?.id, selectedYear])
  type YearEndVisit = { scope: typeof yearEndScope; openControls: number[]; control: number | null }
  const [yearEndReturn, setYearEndReturn] = useState<YearEndVisit | null>(null)
  const [yearEndRestore, setYearEndRestore] = useState<YearEndVisit | null>(null)
  type NEGuideVisit = { scope: typeof yearEndScope; openDetails: number[] }
  const [neGuideReturn, setNEGuideReturn] = useState<NEGuideVisit | null>(null)
  const [neGuideRestore, setNEGuideRestore] = useState<NEGuideVisit | null>(null)
  // Menu and Help/history navigation start a standalone visit. Explicit guide
  // links and return buttons below retain their own scoped reading position.
  const startStandaloneVisit = useCallback((tab: string) => {
    setYearEndReturn(null)
    setYearEndRestore(null)
    setNEGuideReturn(null)
    setNEGuideRestore(null)
    setActiveTabState(tab)
  }, [])
  const help = useHelpNavigation(Boolean(user && !authLoading && !passwordRecoveryMode), startStandaloneVisit)
  function setActiveTab(tab: string, standalone = false) {
    if (tab !== 'profil') setTaxSettingsFocusRequest(0)
    if (tab === 'faq') { help.openHelpFromMenu(); return }
    if (activeTab === 'faq' || help.returnAvailable || new URL(window.location.href).searchParams.has('help')) help.leaveHelp(tab)
    if (standalone) { startStandaloneVisit(tab); return }
    // A related work-view link (for example Inventarier -> Profil) is still
    // part of an existing YearEnd visit; only the main menu ends that visit.
    setNEGuideReturn(null)
    setNEGuideRestore(null)
    setActiveTabState(tab)
  }
  function openYearEndDestination(destination: YearEndDestination, openControls: number[], control: number | null) {
    setYearEndReturn({ scope: yearEndScope, openControls, control })
    setYearEndRestore(null)
    setNEGuideRestore(destination === 'ne' && neGuideReturn?.scope === yearEndScope ? neGuideReturn : null)
    setNEGuideReturn(null)
    setActiveTabState(destination)
  }
  function returnToYearEndGuide() {
    if (!yearEndReturn||yearEndReturn.scope.owner!==user?.id) return
    setSelectedYear(yearEndReturn.scope.year)
    setYearEndRestore(yearEndReturn)
    setYearEndReturn(null)
    setNEGuideReturn(null)
    setNEGuideRestore(null)
    setActiveTabState('arsavslut')
  }
  function openYearEndFromNEGuide(openDetails: number[]) {
    setYearEndRestore(yearEndReturn?.scope === yearEndScope ? yearEndReturn : null)
    setYearEndReturn(null)
    setNEGuideRestore(null)
    setNEGuideReturn({ scope: yearEndScope, openDetails })
    setActiveTabState('arsavslut')
  }
  function returnToNEGuide() {
    if (neGuideReturn?.scope !== yearEndScope) return
    setNEGuideRestore(neGuideReturn)
    setNEGuideReturn(null)
    setYearEndReturn(null)
    setYearEndRestore(null)
    setActiveTabState('ne')
  }

  const {
    accountingDataReady, accountingDataError, retryAccountingData,
    transactions,
    balances,
    balanceSheetBalances,
    neData,
    journalMap,
    transactionHistoryError,
    transactionHistoryLoading,
    transactionHistoryComplete,
    kontoplan,
    kontoplanLoading,
    kontoplanLoaded,
    kontoplanError,
    isYearLocked,
    refreshDataWithStatus,
    loadKontoplanOptions,
    momsBreakdown,
  } = useAccountingData(user, selectedYear, profile?.subscription_type)
  const paymentAccountRoles = usePaymentAccountRoleConfiguration(user?.id)
  const transactionHistoryViewState = getTransactionHistoryViewState({
    isLoading: transactionHistoryLoading,
    error: transactionHistoryError,
    isComplete: transactionHistoryComplete,
    transactionCount: transactions.length,
  })

  const isAdmin = profile?.role === 'admin'
  const companyVatProfileResult = profileToCompanyVatProfile(profile)
  const paymentAccountRoleSetups = buildPaymentAccountRoleSetups({
    configuredRoles: paymentAccountRoles.configuredRoles,
    accounts: kontoplan,
    accountsState: {
      loaded: kontoplanLoaded,
      loading: kontoplanLoading,
      error: kontoplanError,
    },
  })
  const paymentAccountRolesNeedAction = paymentAccountRoleConfigurationNeedsAction({
    state: {
      paymentRoles: {
        loaded: paymentAccountRoles.loaded,
        loading: paymentAccountRoles.loading,
        error: paymentAccountRoles.error,
      },
      accounts: {
        loaded: kontoplanLoaded,
        loading: kontoplanLoading,
        error: kontoplanError,
      },
    },
    setups: paymentAccountRoleSetups,
  })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingBooked, setEditingBooked] = useState(false)
  const [showLimitPaywall, setShowLimitPaywall] = useState(false)
  const [freeUsageCount, setFreeUsageCount] = useState(0)


  const [uploading, setUploading] = useState(false)
  // Synchronous guard: React-state hinner inte alltid disable:a knappen mellan
  // två extremt snabba submit-events. Ref:en sätts direkt och stoppar ett andra
  // anrop innan något async-arbete eller databasanrop startas.
  const submitInFlightRef = useRef(false)
  const purchaseBooking = usePurchaseBookingAttempt(user?.id, profileContextReady)
  const correctionYear = useCorrectionYearAttempt(user?.id, profileContextReady)
  const correctionReview = useCorrectionReview(user?.id, JSON.stringify([profileContextKey, selectedYear, transactions, journalMap]))
  const [pendingBooking, setPendingBooking] = useState<StandardBookingAttempt | null>(null)
  const [bookingStorageError, setBookingStorageError] = useState<string | null>(null)
  const [bookingOwnerLoaded, setBookingOwnerLoaded] = useState<string | null>(null)
  const [retainedBookingAttachment, setRetainedBookingAttachment] = useState<{ userId: string; path: string } | null>(null)
  const uploadedOrdinaryFile = useRef<{ userId: string; file: File; path: string } | null>(null)
  useEffect(() => {
    function readPending() {
      setPendingBooking(null)
      setBookingStorageError(null)
      setBookingOwnerLoaded(null)
      if (!user?.id) return
      try {
        setPendingBooking(readStandardBookingAttempt(window.localStorage, user.id))
        setBookingOwnerLoaded(user.id)
      } catch (error) {
        setBookingStorageError(error instanceof Error ? error.message : 'Bokningsförsöket kunde inte läsas säkert.')
      }
    }
    readPending()
    window.addEventListener('storage', readPending)
    return () => window.removeEventListener('storage', readPending)
  }, [user?.id])
  const [showSieImport, setShowSieImport] = useState(false)
  const [correctionBlocked, setCorrectionBlocked] = useState<CorrectionBlockedNotice | null>(null)
  const [pageResult, setPageResult] = useState<{ scope: string; kind: ResultNoticeKind; text: string; target: 'general' | 'economic' | 'correction' } | null>(null)
  const resultScope = `${user?.id}:${profileContextKey}:${selectedYear}`
  const currentPageResult = pageResult?.scope === resultScope ? pageResult : null
  function showResult(text: string, kind: ResultNoticeKind = 'error', target: 'general' | 'economic' | 'correction' = 'general') {
    setPageResult({ scope: resultScope, kind, text, target })
  }
  const [activeModal, setActiveModal] = useState<null | 'bank' | 'skatt' | 'moms' | 'resultat'>(null)
  const [lastSubmitted, setLastSubmitted] = useState<{ type: string; amount: string; vatRate: number } | null>(null)
  const [customerInvoiceCheckRevision, setCustomerInvoiceCheckRevision] = useState(0)
  // A new visit, owner, year or retry needs its own confirmed read. Object
  // identity also distinguishes A -> B -> A before an older response arrives.
  const customerInvoiceCheckScope = useMemo(() => ({
    owner: user?.id, year: selectedYear, tab: activeTab, revision: customerInvoiceCheckRevision,
  }), [user?.id, selectedYear, activeTab, customerInvoiceCheckRevision])
  const [customerInvoiceYearCloseCheck, setCustomerInvoiceYearCloseCheck] = useState<{
    scope: typeof customerInvoiceCheckScope; reason: string | null; failed: boolean
  } | null>(null)
  const customerInvoiceYearCloseBlocker = customerInvoiceYearCloseCheck?.scope === customerInvoiceCheckScope
    ? customerInvoiceYearCloseCheck.reason
    : 'Kontrollerar kundfakturor inför årslåsning. Vänta tills kontrollen är klar.'

  // SSR-säkert: tomma strängar vid server-render, fylls i av useEffect nedan
  const [formData, setFormData] = useState({
    date: '2025-01-01', // ✅ VIKTIGT
    description: '',
    amount: '',
    type: '',
    vatRate: 0,
    inputVatDeduction: 'profile_default' as OrdinaryInputVatDeductionSelection,
    file: null as File | null
  })

  const [periodisera, setPeriodisera] = useState(false)
  // SSR-säkert: tom sträng vid server-render
  const [chosenPeriodMonth, setPeriodMonth] = useState('')
  const nextPaymentYear = Number(formData.date.slice(0, 4)) + 1
  const periodMonth = chosenPeriodMonth.startsWith(`${nextPaymentYear}-`)
    ? chosenPeriodMonth : `${nextPaymentYear}-01`

  // Sätter datum-defaultvärden efter hydration
  useEffect(() => {
    const today = formatLocalDateOnly(new Date())
    const year = Number(today.slice(0, 4))
    setSelectedYear(year)
    setFormData(prev => ({ ...prev, date: today }))
    setPeriodMonth(`${year + 1}-01`)
  }, [])

  const years = [selectedYear - 1, selectedYear, selectedYear + 1]

  async function refreshFreeUsageCount(): Promise<number> {
    if (!user?.id) {
      setFreeUsageCount(0)
      return 0
    }

    const count = await getFreeTransactionUsage(user.id)
    setFreeUsageCount(count)
    return count
  }

  const refreshBookkeepingAfterCustomerInvoice = useCallback(async () => {
    const status = await refreshDataWithStatus()
    await refreshFreeUsageCount()
    if (!status.ok) throw new Error('Visningen kunde inte uppdateras.')
  }, [refreshDataWithStatus, user?.id])
  const { action: economicAction, state: economicState } = useEconomicAction()
  const ordinaryReviewScope = ordinaryReviewKey({
    owner: user?.id, profileContextKey, selectedYear, activeTab,
    date: formData.date, description: formData.description, amount: formData.amount,
    type: formData.type, vatRate: formData.vatRate, deduction: formData.inputVatDeduction,
    editingId, periodisera, periodMonth, isYearLocked,
    retained: retainedBookingAttachment?.userId === user?.id ? retainedBookingAttachment?.path : null,
    category: kontoplan.find(account => account.id === formData.type),
    profile: profile && { vat_status: profile.vat_status, domestic_sales_vat_treatment: profile.domestic_sales_vat_treatment,
      default_deduction_entitlement: profile.default_deduction_entitlement, vat_period_type: profile.vat_period_type,
      vat_management_from: profile.vat_management_from, org_nr: profile.org_nr, vat_number: profile.vat_number },
  })
  const ordinaryReview = useOrdinaryBookingReview(user?.id, ordinaryReviewScope, formData.file)
  const verifiedCorrectionBlocked = useLastVerifiedValue(correctionYear.blocked, profileContextReady)
  const confirmation = useConfirmation(useMemo(() => ({ ordinaryReviewScope, file: formData.file, blocked: verifiedCorrectionBlocked, correctionBusy: correctionYear.busy, economicBusy: economicState.busy }), [ordinaryReviewScope, formData.file, verifiedCorrectionBlocked, correctionYear.busy, economicState.busy]))
  const periodizedReview = usePeriodizedBookingReview(user?.id, ordinaryReviewScope, formData.file)
  const [foreignDraftKey, setForeignDraftKey] = useState('')
  const [foreignBookingGeneration, setForeignBookingGeneration] = useState(0)
  const uploadedForeignFile = useRef<{ userId: string; file: File; path: string } | null>(null)
  const foreignReviewScope = ordinaryReviewKey({ ordinaryReviewScope, foreignDraftKey, roles: paymentAccountRoles.configuredRoles,
    foreignPurchaseReporting: profile?.foreign_purchase_reporting })
  const foreignReview = useForeignBookingReview(user?.id, foreignReviewScope, formData.file)

  useEffect(() => {
    let cancelled = false

    if (!customerInvoiceCheckScope.owner || customerInvoiceCheckScope.tab !== 'ne') return

    getCustomerInvoices(customerInvoiceCheckScope.year)
      .then(invoices => {
        if (cancelled) return
        const blocker = invoices
          .map(invoice => customerInvoiceYearCloseBlockerFor(invoice, customerInvoiceCheckScope.year))
          .find((reason): reason is string => Boolean(reason)) ?? null
        setCustomerInvoiceYearCloseCheck({ scope: customerInvoiceCheckScope, reason: blocker, failed: false })
      })
      .catch(error => {
        console.error('Kunde inte läsa fakturor inför årslåsning:', error)
        if (!cancelled) {
          setCustomerInvoiceYearCloseCheck({
            scope: customerInvoiceCheckScope,
            reason: 'Kunde inte kontrollera kundfakturor inför årslåsning. Försök igen.',
            failed: true,
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [customerInvoiceCheckScope])

  // Gratisgränsen gäller TOTALT över alla år, inte bara valt räkenskapsår.
  useEffect(() => {
    let cancelled = false

    if (!user?.id) {
      setFreeUsageCount(0)
      return
    }

    getFreeTransactionUsage(user.id)
      .then(count => {
        if (!cancelled) setFreeUsageCount(count)
      })
      .catch(err => console.error('Kunde inte läsa gratisanvändning:', err))

    return () => {
      cancelled = true
    }
  }, [user?.id])

  // Lås bakgrundsscrollen när betalväggen visas
  useEffect(() => {
    if (showLimitPaywall) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'auto'
    }
    return () => {
      document.body.style.overflow = 'auto'
    }
  }, [showLimitPaywall])


  async function handleExportSIE() {
    try {
      const content = await exportSIE(selectedYear)
      // #FORMAT PC8 i filens header kräver enligt SIE-specifikationen att
      // filens faktiska bytes är kodade som IBM Extended 8-bit ASCII
      // (codepage 437) - inte UTF-8, som new Blob([content]) annars skulle
      // ge implicit. Konverteringen sker HELT separat i src/lib/cp437.ts.
      const bytes = encodeCP437(content)
      const blob = new Blob( [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'application/octet-stream' } )
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `SIE-${selectedYear}.se`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      showResult('SIE-export misslyckades: ' + err.message)
    }
  }

  // UI-skyddet speglar momsprofilens separata försäljningsfakta: en
  // momsregistrerad firma kan fortfarande ha svensk försäljning utan moms.
  // Databasen är fortfarande den riktiga säkerhetsgränsen.
  useEffect(() => {
    if (editingBooked) return
    const selectedCategory = kontoplan.find(k => k.id === formData.type)
    if (
      !selectedCategory ||
      !categoryUsesDomesticSalesVatPolicy(selectedCategory)
    ) {
      return
    }
    if (
      profile?.vat_status === 'registered' &&
      profile.domestic_sales_vat_treatment === 'taxable'
    ) {
      return
    }
    setFormData(prev => prev.vatRate === 0 ? prev : { ...prev, vatRate: 0 })
  }, [
    editingBooked,
    formData.type,
    kontoplan,
    profile?.vat_status,
    profile?.domestic_sales_vat_treatment,
  ])

  async function handleFileUpload(file: File, plannedPath?: string): Promise<string> {
    if (!user) throw new Error("Ingen inloggad användare.")
    await verifyProfile()
    const ALLOWED_TYPES: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png':  'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    }
    const ext = ALLOWED_TYPES[file.type]
    if (!ext) {
      throw new Error(`Filtypen "${file.type}" är inte tillåten. Endast JPG, PNG, WebP och PDF accepteras.`)
    }
    if (plannedPath && (!plannedPath.startsWith(user.id + '/') || !plannedPath.endsWith('.' + ext))) throw new Error('Bilagevalet behöver granskas igen.')
    const safeName = plannedPath ?? `${user.id}/${Date.now()}-${crypto?.randomUUID?.() || Date.now().toString()}.${ext}`
    const { error } = await supabase.storage.from('attachments').upload(safeName, file)
    if (error) throw new Error('Filuppladdning misslyckades: ' + error.message)
    return safeName
  }

  function isSystemManagedTransaction(tx: { source?: string } | null | undefined) {
    return isTransactionSystemManagedInUi(tx)
  }

  function describeSystemManagedTransaction(tx: { source?: string } | null | undefined) {
    return transactionSourceUiLabel(tx) ?? 'Systemverifikationer'
  }

  async function runForeignPurchase(recover: boolean, reviewed?: ReviewedForeignDraft, close = false) {
    if (!user?.id || submitInFlightRef.current) throw new Error('Bokningen behandlas redan.')
    if (!economicAction.begin(economicActionMessages.foreignPurchase)) return
    setPageResult(null)
    submitInFlightRef.current = true
    setUploading(true)
    try {
      const result = await purchaseBooking.run('foreign', recover, async () => {
        if (!reviewed) throw new Error('Granska utlandsköpet innan du bekräftar.')
        foreignReview.assertCurrent(reviewed)
        if (isYearLocked) throw new Error('Räkenskapsåret är låst för ändringar.')
        await verifyProfile()
        const currentUsage = await refreshFreeUsageCount()
        const allowed = canCreateTransactions(profile ?? { subscription_type: 'free', subscription_end: null }, currentUsage, 1)
        if (!allowed) {
          setShowLimitPaywall(true)
          throw new Error('Gratisgränsen är nådd för nya verifikationer.')
        }
        const targetYear = parseInt(reviewed.input.date.slice(0, 4))
        if (await isYearClosed(targetYear)) throw new Error(`Räkenskapsår ${targetYear} är låst för ändringar.`)
        const fileUrl = reviewed.input.file_url
        if (reviewed.file && fileUrl) {
          const cached = uploadedForeignFile.current
          if (!cached || cached.userId !== user.id || cached.file !== reviewed.file || cached.path !== fileUrl) {
            await handleFileUpload(reviewed.file, fileUrl)
            uploadedForeignFile.current = { userId: user.id, file: reviewed.file, path: fileUrl }
          }
        }
        await verifyProfile()
        foreignReview.assertCurrent(reviewed)
        return makePurchaseBookingAttempt(user.id, 'foreign', { ...reviewed.input,
          idempotency_key: crypto.randomUUID(), review_version: 1, expected_review: reviewed.server })
      }, () => economicAction.sent(), close)
      if (!purchaseBooking.isCurrent()) return
      const receipt = result.receipt
      let notice = (receipt.idempotentReplay ? 'Utlandsköpet var redan bokfört.' : 'Utlandsköpet är bokfört.') + ' VER-' + receipt.verNr + '.'
      if (result.cleanupError) notice += ' Det sparade försöket kunde inte avslutas. Ladda om och återuppta samma försök.'
      economicAction.confirm(notice)
      foreignReview.close()
      uploadedForeignFile.current = null
      setForeignBookingGeneration(value => value + 1)
      setLastSubmitted(null)
      setFormData(prev => ({ ...prev, date: formatLocalDateOnly(new Date()), description: '', amount: '', type: '', vatRate: 0, file: null }))
      setPeriodisera(false)
      await economicAction.refresh(async () => { const status = await refreshDataWithStatus(); await refreshFreeUsageCount(); return status })
    } catch (error) {
      if (!purchaseBooking.isCurrent()) return
      // An earlier stored attempt may already have reached the server.
      if (error instanceof PurchaseBookingUncertainError) economicAction.sent()
      economicAction.fail(error instanceof PurchaseBookingRejectedError)
      foreignReview.close()
      throw new Error(error instanceof Error ? error.message : economicAction.current.message)
    } finally {
      economicAction.end()
      submitInFlightRef.current = false
      setUploading(false)
    }
  }

  async function handleVatV2RuntimeBooking(request: VatV2RuntimeBookingRequest, file: File | null) {
    if (!user?.id || submitInFlightRef.current || economicAction.current.busy || correctionYear.busy) return
    submitInFlightRef.current = true
    try {
      await foreignReview.start(async () => {
        await verifyProfile()
        if (file !== formData.file || editingId || !profileContextReady || isYearLocked) throw new Error('Kontrollera formulär och räkenskapsår innan du granskar.')
        if (bookingOwnerLoaded !== user.id || bookingStorageError || readStandardBookingAttempt(window.localStorage, user.id) || !purchaseBooking.ready || purchaseBooking.pending) throw new Error('Återuppta sparade försök innan du granskar ett nytt köp.')
        const cached = uploadedForeignFile.current
        const fileUrl = file ? cached?.userId === user.id && cached.file === file ? cached.path : plannedOrdinaryAttachment(user.id, file) : null
        return foreignReviewInput(buildForeignPurchasePayload({ ...request, idempotencyKey: '', fileUrl }))
      })
    } finally { submitInFlightRef.current = false }
  }

  async function resumeForeignPurchase() {
    try { await runForeignPurchase(true) }
    catch (error) { if (purchaseBooking.isCurrent()) showResult(error instanceof Error ? error.message : 'Återuppta samma sparade försök.', 'warning', 'economic') }
  }

  async function startOrdinaryReview() {
    if (!user?.id || submitInFlightRef.current || economicAction.current.busy || correctionYear.busy) return
    submitInFlightRef.current = true
    try {
      await ordinaryReview.start(async () => {
        await verifyProfile()
        if (editingId || periodisera || !profileContextReady || isYearLocked) throw new Error('Kontrollera formulär och räkenskapsår innan du granskar.')
        if (bookingOwnerLoaded !== user.id || bookingStorageError || readStandardBookingAttempt(window.localStorage, user.id) || !purchaseBooking.ready || purchaseBooking.pending) throw new Error('Återuppta sparade försök innan du granskar en ny bokning.')
        const categoryError = newBookingCategoryError(kontoplan, formData.type, kontoplanLoaded && !kontoplanLoading && !kontoplanError)
        if (categoryError) throw new Error(categoryError)
        const category = kontoplan.find(account => account.id === formData.type)
        if (category && categoryRedirectsToFixedAssets(category)) throw new Error('Utrustning bokförs under Inventarier.')
        const smallBusinessSale = category?.credit_account === '3010' && profile?.domestic_sales_vat_treatment === 'small_business_exempt'
        if (smallBusinessSale) {
          const confirmed = await confirmation.ask({ title: 'Bekräfta småföretagarundantaget',
            description: 'Bekräfta att detta är vanlig svensk försäljning och att småföretagarundantaget gällde försäljningen på angivet datum. Beloppet kommer då att visas i NE R2.',
            confirmLabel: 'Bekräfta uppgifterna och granska bokföringen' })
          if (!confirmed || !confirmation.isCurrent()) throw new Error('Granskningen avbröts. Dina uppgifter finns kvar.')
          await verifyProfile()
          if (!confirmation.isCurrent()) throw new Error('Uppgifterna ändrades. Granska bokföringen igen.')
        }
        const cached = uploadedOrdinaryFile.current
        const fileUrl = formData.file
          ? cached?.userId === user.id && cached.file === formData.file ? cached.path : plannedOrdinaryAttachment(user.id, formData.file)
          : retainedBookingAttachment?.userId === user.id ? retainedBookingAttachment.path : null
        return { date: formData.date, description: formData.description, amount: parseStandardBookingAmount(formData.amount),
          type: formData.type, vat_rate: formData.vatRate, input_vat_deduction_entitlement: formData.inputVatDeduction,
          file_url: fileUrl, ne_sales_basis: smallBusinessSale ? 'small_business_exempt' : null, ne_sales_basis_confirmed: smallBusinessSale }
      })
    } finally { submitInFlightRef.current = false }
  }

  async function startPeriodizedReview() {
    if (!user?.id || submitInFlightRef.current || economicAction.current.busy || correctionYear.busy) return
    submitInFlightRef.current = true
    try {
      await periodizedReview.start(async () => {
        await verifyProfile()
        if (editingId || !periodisera || !profileContextReady || isYearLocked) throw new Error('Kontrollera formulär och räkenskapsår innan du granskar.')
        if (bookingOwnerLoaded !== user.id || bookingStorageError || readStandardBookingAttempt(window.localStorage, user.id) || !purchaseBooking.ready || purchaseBooking.pending) throw new Error('Återuppta sparade försök innan du granskar en ny bokning.')
        const categoryError = newBookingCategoryError(kontoplan, formData.type, kontoplanLoaded && !kontoplanLoading && !kontoplanError)
        if (categoryError) throw new Error(categoryError)
        const category = kontoplan.find(account => account.id === formData.type)
        if (category && categoryRedirectsToFixedAssets(category)) throw new Error('Utrustning bokförs under Inventarier.')
        const cached = uploadedOrdinaryFile.current
        const fileUrl = formData.file
          ? cached?.userId === user.id && cached.file === formData.file ? cached.path : plannedOrdinaryAttachment(user.id, formData.file)
          : retainedBookingAttachment?.userId === user.id ? retainedBookingAttachment.path : null
        return { date: formData.date, description: formData.description, amount: parseStandardBookingAmount(formData.amount),
          type: formData.type, vat_rate: formData.vatRate, input_vat_deduction_entitlement: formData.inputVatDeduction,
          file_url: fileUrl, future_date: periodMonth + '-01', prepayment_basis: 'single_unstarted_delivery' }
      })
    } finally { submitInFlightRef.current = false }
  }

  async function finishStandardBooking(attempt: StandardBookingAttempt, result: StandardBookingReceipt) {
    // Booking is confirmed. Every subsequent failure is a display/local-storage issue.
    let notice = (result.idempotent_replay ? 'Bokföringen var redan klar.' : 'Bokföringen är klar.') +
      ' VER-' + result.ver_nr + (result.reversal_ver_nr ? ' och VER-' + result.reversal_ver_nr : '') + '.'
    economicAction.confirm(notice)
    try {
      clearStandardBookingAttempt(window.localStorage, attempt)
      setPendingBooking(null)
    } catch {
      notice += ' Det sparade försöket kunde inte avslutas. Ladda om och återuppta samma försök.'
      economicAction.confirm(notice)
    }
    setLastSubmitted({ type: attempt.payload.type, amount: String(attempt.payload.amount), vatRate: attempt.payload.vat_rate })
    setFormData(prev => ({ ...prev, date: formatLocalDateOnly(new Date()), description: '', amount: '', type: '', vatRate: 0, inputVatDeduction: 'profile_default', file: null }))
    setPeriodisera(false)
    setRetainedBookingAttachment(null)
    uploadedOrdinaryFile.current = null
    try {
      const status = await refreshDataWithStatus()
      await refreshFreeUsageCount()
      if (!status.ok) { economicAction.displayFailed(); notice += ' Uppdatera sidan för att läsa aktuella siffror.' }
    } catch {
      economicAction.displayFailed()
      notice += ' Uppdatera sidan för att läsa aktuella siffror.'
    }
  }

  async function runStandardBooking(recover: boolean, reviewed?: ReviewedOrdinaryDraft | ReviewedPeriodizedDraft) {
    if (!user?.id || submitInFlightRef.current) return
    // Same-browser tabs cannot both create an attempt from stale empty storage.
    if (!navigator.locks) { showResult('Webbläsaren saknar stöd för säker bokningsåterhämtning. Använd en uppdaterad webbläsare.'); return }
    const owner = user.id
    let originTicket: ProfileTicket | null = null
    if (!economicAction.begin(economicActionMessages.booking)) return
    setPageResult(null)
    submitInFlightRef.current = true
    setUploading(true)
    try {
      originTicket = requireProfileContext()
      await navigator.locks.request('sololedger.standardBooking.' + owner, { ifAvailable: true }, async lock => {
        if (!lock) { showResult('Ett bokningsförsök hanteras i en annan flik. Vänta tills det är klart.', 'error', 'economic'); return }
        await verifyProfile()
        let attempt = readStandardBookingAttempt(window.localStorage, owner)
        if (attempt) {
          setPendingBooking(attempt)
          if (!recover) { showResult('Återuppta det sparade bokningsförsöket först.', 'error', 'economic'); return }
        } else {
          if (recover) { setPendingBooking(null); return }
          if (!reviewed) throw new Error('Granska bokföringen innan du bekräftar. Ingen bokning skickades.')
          if (periodisera) periodizedReview.assertCurrent(reviewed as ReviewedPeriodizedDraft)
          else ordinaryReview.assertCurrent(reviewed as ReviewedOrdinaryDraft)
          if (bookingOwnerLoaded !== owner || bookingStorageError) throw new Error('Bokningslagringen är inte klar. Ladda om sidan.')
          if (isYearLocked) throw new Error('Räkenskapsåret är låst för ändringar.')
          const categoryError = newBookingCategoryError(kontoplan, formData.type,
            kontoplanLoaded && !kontoplanLoading && !kontoplanError)
          if (categoryError) throw new Error(categoryError)
          const category = kontoplan.find(k => k.id === formData.type)
          if (category && categoryRedirectsToFixedAssets(category)) {
            setActiveTab('inventarier')
            throw new Error('Utrustning bokförs under Inventarier. Gå till Inventarier så hjälper SoloLedger dig att bokföra köpet rätt, oavsett belopp.')
          }
          const amount = parseStandardBookingAmount(formData.amount)
          const usage = await refreshFreeUsageCount()
          if (!canCreateTransactions(profile ?? { subscription_type: 'free', subscription_end: null }, usage, periodisera ? 2 : 1)) {
            setShowLimitPaywall(true); return
          }
          if (await isYearClosed(Number(formData.date.slice(0,4)))) throw new Error('Räkenskapsåret är låst för ändringar.')
          const neSmallBusinessSale = !periodisera && category?.credit_account === '3010' &&
            profile?.domestic_sales_vat_treatment === 'small_business_exempt'
          // Ordinary NE facts were explicitly confirmed before server review.
          let fileUrl: string | null = retainedBookingAttachment && retainedBookingAttachment.userId === owner ? retainedBookingAttachment.path : null
          if (formData.file) {
            const cached = uploadedOrdinaryFile.current
            fileUrl = cached && cached.userId === owner && cached.file === formData.file ? cached.path : await handleFileUpload(formData.file, reviewed?.input.file_url ?? undefined)
            uploadedOrdinaryFile.current = { userId: owner, file: formData.file, path: fileUrl }
          }
          if (periodisera) periodizedReview.assertCurrent(reviewed as ReviewedPeriodizedDraft)
          else ordinaryReview.assertCurrent(reviewed as ReviewedOrdinaryDraft)
          if (fileUrl !== reviewed.input.file_url) throw new Error('Bilagan ändrades. Granska bokföringen igen.')
          attempt = {
            version: 1, userId: owner, kind: periodisera ? 'periodized' : 'ordinary',
            payload: {
              idempotency_key: crypto.randomUUID(), date: formData.date,
              description: formData.description, amount, type: formData.type,
              vat_rate: formData.vatRate, input_vat_deduction_entitlement: formData.inputVatDeduction,
              file_url: fileUrl,
              ...(periodisera ? { future_date: periodMonth + '-01' } : {
                ne_sales_basis: neSmallBusinessSale ? 'small_business_exempt' as const : null,
                ne_sales_basis_confirmed: neSmallBusinessSale,
              }),
            },
          }
          attempt.payload = { ...reviewed!.input, idempotency_key: attempt.payload.idempotency_key, review_version: 1, expected_review: reviewed!.server }
          await verifyProfile()
          saveStandardBookingAttempt(window.localStorage, attempt)
          setPendingBooking(attempt)
        }
        let result: StandardBookingReceipt
        try {
          await verifyProfile()
          economicAction.sent()
          result = await bookStandardBookingAttempt(attempt)
          if (!isCurrentProfileContext(originTicket!)) return
        } catch (error) {
          if (!isCurrentProfileContext(originTicket!)) return
          if (error instanceof StandardBookingSubmissionError && error.confirmedRejection) {
            // Only an explicit DB rejection after locked receipt lookup releases the attempt.
            clearStandardBookingAttempt(window.localStorage, attempt)
            setPendingBooking(null)
            const p = attempt.payload
            setRetainedBookingAttachment(p.file_url ? { userId: owner, path: p.file_url } : null)
            setFormData(prev => ({ ...prev, date: p.date, description: p.description, amount: String(p.amount), type: p.type, vatRate: p.vat_rate, inputVatDeduction: p.input_vat_deduction_entitlement }))
            setPeriodisera(attempt.kind === 'periodized')
            if (p.future_date) setPeriodMonth(p.future_date.slice(0,7))
          }
          throw error
        }
        ordinaryReview.close(); periodizedReview.close()
        await finishStandardBooking(attempt, result)
      })
    } catch (error) {
      if (originTicket && !isCurrentProfileContext(originTicket)) return
      economicAction.fail(error instanceof StandardBookingSubmissionError && error.confirmedRejection)
      showResult(error instanceof Error ? error.message : economicAction.current.message, 'error', 'economic')
    } finally {
      ordinaryReview.close(); periodizedReview.close()
      economicAction.end()
      submitInFlightRef.current = false
      setUploading(false)
    }
  }

  async function handleAddTransaction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editingId) { if (periodisera) await startPeriodizedReview(); else await startOrdinaryReview(); return }
    if (isYearLocked || submitInFlightRef.current) return
    const editingTx = transactions.find(tx => tx.id === editingId)
    if (isSystemManagedTransaction(editingTx)) {
      showResult(describeSystemManagedTransaction(editingTx) + ' är systemverifikationer och kan inte ändras.'); return
    }
    if (!economicAction.begin(economicActionMessages.transactionEdit)) return
    setPageResult(null)
    submitInFlightRef.current = true
    setUploading(true)
    try {
      if (await isYearClosed(Number(formData.date.slice(0,4)))) throw new Error('Räkenskapsåret är låst för ändringar.')
      const updatePayload: { date: string; description: string; amount?: number; type?: string; vat_rate?: number; file_url?: string } = { date: formData.date, description: formData.description }
      if (!editingBooked) {
        updatePayload.amount = parseStandardBookingAmount(formData.amount)
        updatePayload.type = formData.type
        updatePayload.vat_rate = formData.vatRate
      }
      if (formData.file) updatePayload.file_url = await handleFileUpload(formData.file)
      economicAction.sent()
      await updateTransaction(editingId, updatePayload)
      economicAction.confirm('Ändringen är sparad.')
      setEditingId(null); setEditingBooked(false)
      setLastSubmitted({ type: formData.type, amount: formData.amount, vatRate: formData.vatRate })
      setFormData(prev => ({ ...prev, date: formatLocalDateOnly(new Date()), description: '', amount: '', type: '', vatRate: 0, inputVatDeduction: 'profile_default', file: null }))
      setPeriodisera(false)
      await economicAction.refresh(async () => { const status = await refreshDataWithStatus(); await refreshFreeUsageCount(); return status })
    } catch {
      economicAction.fail()
    } finally {
      economicAction.end()
      submitInFlightRef.current = false
      setUploading(false)
    }
  }

  function getCorrectionAvailability(tx: (typeof transactions)[number]) {
    const verNr = journalMap[tx.id]?.[0]?.ver_nr
    return actionAvailability({ busy: economicAction.current.busy || correctionYear.busy || correctionReview.loading,
      blockedReason: !profileContextReady ? 'Företagsprofilen behöver kontrolleras först.'
        : isYearLocked ? 'Räkenskapsåret är låst för ändringar.'
        : correctionYear.blocked ? correctionYear.attempt?.outcome.kind === 'unknown'
          ? 'Kontrollera och avsluta det sparade rättelse- eller årslåsförsöket först.'
          : correctionYear.error || 'Kontrollera lagringen för rättelser och årslås först.'
        : !Number.isSafeInteger(verNr) || verNr <= 0 ? 'Originalverifikationen kunde inte identifieras säkert. Läs in bokföringen igen.' : null })
  }
  function getEditAvailability() {
    return actionAvailability({ busy: economicAction.current.busy || correctionYear.busy,
      blockedReason: !profileContextReady ? 'Företagsprofilen behöver kontrolleras först.' : isYearLocked ? 'Räkenskapsåret är låst för ändringar.' : null })
  }
  async function handleDelete(tx: any) {
    if (getCorrectionAvailability(tx).disabled) return
    if (isSystemManagedTransaction(tx)) {
      showResult(`${describeSystemManagedTransaction(tx)} är systemverifikationer och kan inte korrigeras här.`)
      return
    }

    const journal = journalMap[tx.id] || []
    const verNr = journal[0]?.ver_nr
    const preview = await correctionReview.start({ kind: 'correction', transactionId: tx.id, verNr })
    if (preview?.blocked) setCorrectionBlocked({ message: preview.blocked, verNr, description: tx.description ?? '' })
  }

  async function confirmReviewedCorrection() {
    const draft = correctionReview.review
    if (!draft || correctionYear.blocked || correctionYear.busy || economicAction.current.busy) return
    correctionReview.assertCurrent(draft)
    await runCorrectionYear(draft.input, draft.server.bookings[0].original.description, draft.server)
    correctionReview.close()
  }

  async function runCorrectionYear(target: CorrectionYearTarget, description = '', review?: CorrectionReviewPlan) {
    const ticket = requireProfileContext()
    setPageResult(null)
    try {
      const result = await correctionYear.run(target, review)
      requireProfileContext(ticket)
      if (result.outcome.correctionBlocked && target.kind === 'correction') {
        setCorrectionBlocked({ message: result.outcome.message, verNr: target.verNr, description })
      }
      if (result.outcome.kind === 'succeeded') {
        // The existing refresh rejects stale year scopes. Never apply an old
        // year's boolean to the selected year after a delayed response.
        try {
          const status = await refreshDataWithStatus()
          requireProfileContext(ticket)
          if (!status.ok) showResult('Sidan kunde inte uppdateras. Ladda om uppgifterna. Skicka inte åtgärden igen.', 'warning', 'correction')
        } catch {
          requireProfileContext(ticket)
          showResult('Sidan kunde inte uppdateras. Ladda om uppgifterna. Skicka inte åtgärden igen.', 'warning', 'correction')
        }
      }
    } catch {
      try { requireProfileContext(ticket) } catch { return }
      showResult('Försöket kunde inte slutföras säkert. Kontrollera det sparade försöket innan du fortsätter.', 'warning')
    }
  }

  const handleEdit = (tx: any) => {
    if (getEditAvailability().disabled) return
    if (isSystemManagedTransaction(tx)) {
      showResult(`${describeSystemManagedTransaction(tx)} är systemverifikationer och kan inte ändras.`)
      return
    }

    setEditingId(tx.id)
    setEditingBooked(tx.booked === true)
    setFormData({
      date: tx.date,
      description: tx.description,
      amount: tx.amount.toString(),
      type: tx.type,
      vatRate: tx.vat_rate,
      inputVatDeduction: 'profile_default',
      file: null
    })
    // Scrolla till formuläret (inte sidans topp) — viktigt på mobil där
    // Ekonomiöversikt-korten annars hamnar mellan användaren och formuläret.
    requestAnimationFrame(() => {
      const formSection = document.getElementById('transaction-form-section')
      if (formSection) {
        const top = formSection.getBoundingClientRect().top + window.scrollY - 16
        window.scrollTo({ top, behavior: 'smooth' })
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditingBooked(false)
    setFormData(prev => ({ ...prev, description: '', amount: '', file: null, type: '', vatRate: 0 }))
  }

  async function handleLockYear() {
    if (economicAction.current.busy || correctionYear.blocked || correctionYear.busy) return
    const dateBlockReason = yearCloseDateBlockReason(selectedYear)
    if (dateBlockReason) {
      showResult(dateBlockReason)
      return
    }
    const confirmed = await confirmation.ask({ title: `Lås bokföringsår ${selectedYear}`,
      description: `Detta låser alla verifikationer för ${selectedYear} permanent och kan inte ångras enligt god redovisningssed.`,
      confirmLabel: `Lås bokföringsår ${selectedYear}`, danger: true })
    if (!confirmed || !confirmation.isCurrent() || economicAction.current.busy || correctionYear.blocked || correctionYear.busy) return
    const currentDateBlockReason = yearCloseDateBlockReason(selectedYear)
    if (currentDateBlockReason) { showResult(currentDateBlockReason); return }
    await runCorrectionYear({ kind: 'yearLock', year: selectedYear })
  }

  async function handleFavorite(name: string) {
    if (!lastSubmitted || !user) return
    await supabase.from('favorites').insert({
      user_id: user.id,
      name,
      type: lastSubmitted.type,
      amount: Number(lastSubmitted.amount),
      vat_rate: lastSubmitted.vatRate,
    })
    setLastSubmitted(null)
  }


  const hasActiveSubscription =
    (profile?.subscription_type === 'paid' || profile?.subscription_type === 'trial') &&
    (!profile?.subscription_end || new Date(profile.subscription_end).getTime() > Date.now())
  const showFreeBanner = !hasActiveSubscription

  const authAction = useActionForm('auth', { observeAutofill: !user && !showResetForm && !logoutBlocked, busyReason: showResetForm ? 'Skickar återställningslänken…' : 'Kontrollerar inloggningen…' })
  const recoveryAction = useActionForm('recovery', { busy: recoverySaving, busyReason: 'Uppdaterar lösenordet…', validationReason: passwordActionReason(recoveryPassword, recoveryPasswordConfirm) })

  if (logoutBlocked) {
    return <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl p-8 max-w-sm text-center">
        <h1 className="font-bold mb-4">Åtkomsten är spärrad</h1>
        <p role="alert" className="mb-4">{authNotice?.text ?? 'Utloggningen behöver bekräftas innan du kan fortsätta.'}</p>
        <button type="button" className="bg-emerald-600 text-white rounded-xl p-3" onClick={handleLogout}>Försök logga ut igen</button>
      </div>
    </main>
  }

  if (authLoading && !authAction.state.busy) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-gray-400">Laddar...</div>
  }

  if (user && (!profile || profile.id !== user.id)) {
    if (profileError) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-[2.5rem] border border-red-100 shadow-sm p-8 max-w-sm w-full text-center">
            <p className="text-3xl mb-3">⚠️</p>
            <p className="text-sm font-black uppercase text-gray-700 mb-2">Kunde inte ladda din profil</p>
            <p className="text-xs text-gray-400 font-bold mb-6">
              Det tar ovanligt lång tid att hämta dina kontouppgifter. Kontrollera din uppkoppling och försök igen.
            </p>
            <button
              onClick={retryProfile}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl py-3 text-xs font-black uppercase tracking-widest transition-all"
            >
              Försök igen
            </button>
          </div>
        </div>
      )
    }
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-gray-400">Laddar...</div>
  }

  // Om användaren kom hit via en klickad återställningslänk: visa en
  // dedikerad "sätt nytt lösenord"-skärm direkt, istället för att tyst
  // släppa in dem i vanliga appen där det inte är uppenbart varför de
  // egentligen är inloggade.
  if (passwordRecoveryMode) {
    return (
      <div className="sl-auth min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <form {...recoveryAction.formProps}
          onSubmit={async (e) => {
            e.preventDefault()
            if (!recoveryAction.begin(e.currentTarget)) return
            setRecoveryNotice(null)
            setRecoverySaving(true)
            let result
            try { result = await updatePassword(recoveryPassword) }
            finally { setRecoverySaving(false); recoveryAction.end() }
            if (result.success) {
              setRecoveryNotice({ type: 'success', text: '✓ Lösenordet är uppdaterat! Du kan nu använda appen som vanligt.' })
              setRecoveryPassword('')
              setRecoveryPasswordConfirm('')
              setTimeout(() => exitPasswordRecoveryMode(), 1500)
            } else {
              setRecoveryNotice({ type: 'error', text: result.error })
            }
          }}
          className="bg-white p-10 rounded-[2.5rem] shadow-xl border-2 border-emerald-500 w-full max-w-sm text-center"
        >
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white font-black text-2xl italic mx-auto mb-6">S</div>
          <h1 className="text-lg font-black uppercase tracking-tighter italic text-gray-800 mb-2">SoloLedger</h1>
          <h2 className="auth-title">Sätt nytt lösenord</h2>

          {recoveryNotice && <ResultNotice kind={recoveryNotice.type} message={recoveryNotice.text} receipt={recoveryNotice.type === 'success'} eventKey={recoveryNotice} />}

          <label className="auth-label">Nytt lösenord (minst 6 tecken)<input
            type="password"
            value={recoveryPassword}
            onChange={e => setRecoveryPassword(e.target.value)}
            autoComplete="new-password" placeholder="Nytt lösenord (minst 6 tecken)"
            className="w-full bg-gray-50 rounded-2xl p-4 mb-3 text-center font-bold outline-none text-sm border border-transparent focus:border-emerald-300"
            required
          /></label>
          <label className="auth-label">Bekräfta nytt lösenord<input
            type="password"
            value={recoveryPasswordConfirm}
            onChange={e => setRecoveryPasswordConfirm(e.target.value)}
            autoComplete="new-password" placeholder="Bekräfta nytt lösenord"
            className="w-full bg-gray-50 rounded-2xl p-4 mb-6 text-center font-bold outline-none text-sm border border-transparent focus:border-emerald-300"
            required
          /></label>
          <button
            type="submit"
            disabled={recoveryAction.state.disabled} aria-busy={recoveryAction.state.busy} aria-describedby="recovery-reason"
            className="sl-action w-full bg-emerald-600 text-white p-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-emerald-700 transition-all shadow-md disabled:opacity-50"
          >
            {recoverySaving ? 'Uppdaterar...' : 'Spara nytt lösenord'}
          </button>
          <ActionReason state={recoveryAction.state} id="recovery-reason" />
        </form>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="sl-auth min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-xl border-2 border-emerald-500 w-full max-w-sm text-center">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white font-black text-2xl italic mx-auto mb-6">
            S
          </div>
  
          <h1 className="text-lg font-black uppercase tracking-tighter italic text-gray-800 mb-2">
            SoloLedger
          </h1>
  
          <h2 className="auth-title">
            {showResetForm
              ? 'Återställ lösenord'
              : isRegistering
                ? 'Skapa nytt konto'
                : 'Logga in'}
          </h2>
  
          {authNotice && <ResultNotice kind={authNotice.type} message={authNotice.text} receipt={authNotice.type === 'success'} eventKey={authNotice} />}
  
  {showResetForm ? (
            <form key="reset" {...authAction.formProps} onSubmit={async e => {
              e.preventDefault()
              if (!authAction.begin(e.currentTarget)) return
              try { await resetPassword(email) } finally { authAction.end() }
            }}>
              <label className="auth-label">E-postadress<input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email" placeholder="E-postadress"
                className="w-full bg-gray-50 rounded-2xl p-4 mb-3 text-center font-bold outline-none text-sm border border-transparent focus:border-emerald-300"
                required
              /></label>

              <p className="text-[10px] text-gray-400 font-bold mb-6 leading-relaxed">
                Vi skickar en länk till din e-post där du kan sätta ett nytt lösenord.
              </p>

              <button
                type="submit"
                disabled={authAction.state.disabled} aria-busy={authAction.state.busy} aria-describedby="auth-reason"
                className="sl-action w-full bg-emerald-600 text-white p-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-emerald-700 transition-all shadow-md mb-4"
              >
                {authAction.state.busy ? 'Skickar…' : 'Skicka återställningslänk'}
              </button>

              <ActionReason state={authAction.state} id="auth-reason" />
              <button
                type="button" disabled={authAction.state.busy}
                onClick={() => { setShowResetForm(false); dismissAuthNotice() }}
                className="text-[10px] text-gray-400 hover:text-emerald-600 font-black uppercase tracking-wider transition-colors"
              >
                Tillbaka till inloggning
              </button>
            </form>
          ) : (
            <form key="login" {...authAction.formProps}
              onSubmit={async e => {
                e.preventDefault()
                if (!authAction.begin(e.currentTarget)) return
                const values = new FormData(e.currentTarget)
                try { await handleAuth(e, { email: String(values.get('email') ?? ''), password: String(values.get('password') ?? ''), isRegistering }) } finally { authAction.end() }
              }}
            >
              <label className="auth-label">E-postadress<input
                type="email"
                name="email" defaultValue={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email" placeholder="E-postadress"
                className="w-full bg-gray-50 rounded-2xl p-4 mb-3 text-center font-bold outline-none text-sm border border-transparent focus:border-emerald-300"
                required
              /></label>
  
              <label className="auth-label">Lösenord<input
                type="password"
                name="password" defaultValue={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete={isRegistering ? 'new-password' : 'current-password'} placeholder="Lösenord"
                className="w-full bg-gray-50 rounded-2xl p-4 mb-2 text-center font-bold outline-none text-sm border border-transparent focus:border-emerald-300"
                required
              /></label>
  
              {!isRegistering && (
                <button
                  type="button" disabled={authAction.state.busy}
                  onClick={() => {
                    setShowResetForm(true)
                    dismissAuthNotice()
                  }}
                  className="block ml-auto mb-4 text-[9px] text-gray-400 hover:text-emerald-600 font-bold uppercase tracking-wider transition-colors"
                >
                  Glömt lösenord?
                </button>
              )}
  
              <button
                type="submit" disabled={authAction.state.disabled} aria-busy={authAction.state.busy} aria-describedby="auth-reason"
                className={`sl-action w-full bg-emerald-600 text-white p-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-emerald-700 transition-all shadow-md mb-4 ${
                  isRegistering ? '' : 'mt-2'
                }`}
              >
                {authAction.state.busy ? 'Vänta…' : isRegistering ? 'Registrera dig' : 'Logga in'}
              </button>
  
              <ActionReason state={authAction.state} id="auth-reason" />
              <button
                type="button" disabled={authAction.state.busy}
                onClick={() => {
                  setIsRegistering(!isRegistering)
                  dismissAuthNotice()
                }}
                className="text-[10px] text-gray-400 hover:text-emerald-600 font-black uppercase tracking-wider transition-colors"
              >
                {isRegistering
                  ? 'Har du redan ett konto? Logga in'
                  : 'Inget konto? Skapa ett här'}
              </button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <Layout 
      activeTab={activeTab} 
      setActiveTab={tab => setActiveTab(tab, true)}
      onLogout={handleLogout}
      isAdmin={isAdmin}
    >
      <ConfirmationDialog controller={confirmation} />
      {correctionReview.error && <p role="alert" className="my-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{correctionReview.error}</p>}
      {correctionReview.review && <CorrectionReviewDialog draft={correctionReview.review} busy={correctionYear.busy} onBack={correctionReview.close} onConfirm={confirmReviewedCorrection} />}
      <CorrectionYearRecovery key={`${user.id}:${profileContextKey}`} controller={correctionYear} onResolved={refreshDataWithStatus} warning={currentPageResult?.target === 'correction' ? currentPageResult.text : undefined} onWarningHandled={() => setPageResult(previous => previous?.target === 'correction' ? null : previous)} />
      <EconomicActionNotice id="bookkeeping-economic-status" state={economicState} detail={currentPageResult?.target === 'economic' ? currentPageResult.text : undefined} />
      {currentPageResult?.target === 'general' && <ResultNotice kind={currentPageResult.kind} message={currentPageResult.text} />}
      <fieldset disabled={economicState.busy || correctionYear.busy} className="m-0 min-w-0 border-0 p-0">
      {correctionBlocked && <CorrectionBlockedDialog notice={correctionBlocked}
        onClose={() => setCorrectionBlocked(null)}
        onOpenVatReport={() => { setCorrectionBlocked(null); setActiveTab('moms') }} />}
      {showLimitPaywall && <PremiumQuotaDialog user={user} onClose={() => setShowLimitPaywall(false)} />}

      <SieImportModal key={`sie-import:${user.id}:${profileContextKey}`}
        isOpen={showSieImport}
        onClose={() => setShowSieImport(false)}
        refreshData={refreshBookkeepingAfterCustomerInvoice}
        userId={user.id}
        profile={profile}
        onLimitReached={() => {
          setShowSieImport(false)
          setShowLimitPaywall(true)
        }}
        onUsageChanged={async () => { await refreshFreeUsageCount() }}
      />

<div className="sl-page-header mb-5 px-4 sm:px-6 lg:px-8">
  <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
    <div className="min-w-0">
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900">
        {activeTab === 'dashboard'
          ? 'Bokföring'
          : activeTab === 'kontoplan'
            ? 'Bokföringskategorier'
            : activeTab === 'fakturor'
              ? 'Fakturor'
            : activeTab === 'leverantorsskulder' ? 'Bokslutsskulder'
            : activeTab === 'arsavslut' ? 'Årsavslut'
            : activeTab === 'sakert-uttag' ? 'Säkert uttag'
            : activeTab === 'inventarier'
              ? 'Inventarier'
            : activeTab === 'faq'
              ? 'Hjälp & FAQ'
              : activeTab === 'moms'
                ? 'Momsrapport'
                : activeTab === 'profil'
                  ? 'Profilinställningar'
                  : activeTab === 'admin'
                    ? 'Admin'
                    : 'NE-Bilaga'}
      </h1>

      <div className="flex flex-col gap-1 mt-1">
        <p className="text-[10px] text-gray-500 font-bold">
          Inloggad som:{' '}
          <span className="text-xs text-gray-700 font-black">
            {user?.email}
          </span>
        </p>

        {showFreeBanner && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 mt-0.5">
            <span className="text-[10px] text-amber-600 font-black uppercase tracking-wider">
              Gratisplan — uppgradera för obegränsat
            </span>

            <span className="text-[10px] bg-amber-50 text-amber-700 font-black px-2 py-0.5 rounded-full border border-amber-200 shadow-sm w-fit">
              📊 {freeUsageCount} / {FREE_TRANSACTION_LIMIT} verifikationer använda
            </span>
          </div>
        )}
      </div>
    </div>

    <div role="group" aria-label="Ekonomikontroller" className="flex min-w-0 flex-wrap items-center gap-2 2xl:max-w-3xl 2xl:justify-end [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-emerald-700">
      {!['profil', 'faq', 'kontoplan', 'moms', 'sakert-uttag'].includes(activeTab) && (
        <div className="h-10 flex items-center gap-2 bg-white px-3 rounded-xl border border-gray-200 shadow-sm">
          <span className="text-xs font-semibold text-slate-600">
            År
          </span>

          <select
            aria-label="Räkenskapsår"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-emerald-50 border-none rounded-lg px-3 py-1 font-black text-sm text-emerald-600 outline-none cursor-pointer hover:bg-emerald-100 transition-colors focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {years.map(y => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <>
          <button
            onClick={() => setShowSieImport(true)}
            className="min-h-11 border border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white px-4 rounded-xl text-xs font-semibold transition-colors"
          >
            Importera SIE
          </button>

          <button
            onClick={handleExportSIE}
            className="min-h-11 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-4 rounded-xl text-xs font-semibold transition-colors"
          >
            Exportera SIE
          </button>
        </>
      )}

    </div>
  </div>
</div>

      {activeTab !== 'inventarier' && <PurchaseBookingRecovery pending={purchaseBooking.pending} error={purchaseBooking.error}
        ready={purchaseBooking.ready} busy={uploading || economicState.busy} onRefresh={purchaseBooking.refresh}
        onClose={purchaseBooking.pending?.kind === 'foreign' ? () => { void runForeignPurchase(true, undefined, true).catch(error => { if (purchaseBooking.isCurrent()) showResult(error.message, 'warning', 'economic') }) } : undefined}
        onResume={() => { if (purchaseBooking.pending?.kind === 'asset') setActiveTab('inventarier'); else void resumeForeignPurchase() }} />}

      {activeTab === 'dashboard' && bookingOwnerLoaded === user.id && pendingBooking && pendingBooking.userId === user.id && (
        <div role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="font-bold">Ett bokningsförsök behöver bekräftas</p>
          <p>{pendingBooking.payload.description} · {pendingBooking.payload.date} · {pendingBooking.payload.amount} kr</p>
          <p>Återuppta samma underlag för att kontrollera resultatet. En redan genomförd bokning skapas inte igen.</p>
          <button type="button" disabled={uploading} onClick={() => runStandardBooking(true)} className="mt-3 rounded-xl bg-blue-600 px-4 py-2 font-bold text-white disabled:opacity-50">Återuppta bokningsförsöket</button>
        </div>
      )}

      {help.returnAvailable && activeTab !== 'faq' && (
        <div className="mx-auto mb-5 max-w-7xl rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <button type="button" onClick={help.openHelp} className="min-h-11 rounded-lg px-3 py-2 font-semibold text-emerald-800 underline focus-visible:outline-2 focus-visible:outline-emerald-700">Tillbaka till Hjälp & FAQ</button>
        </div>
      )}
      {yearEndReturn?.scope.owner === user?.id && activeTab !== 'arsavslut' && (
        <div className="mb-4 px-4 sm:px-6 lg:px-8"><button type="button" onClick={returnToYearEndGuide} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700">Tillbaka till årsavslutet {yearEndReturn.scope.year}</button></div>
      )}
      <AccountingDataBoundary required={!['kontoplan', 'fakturor', 'leverantorsskulder', 'inventarier', 'moms', 'faq', 'profil', 'admin', 'arsavslut', 'ne'].includes(activeTab)} ready={accountingDataReady} error={accountingDataError} year={selectedYear} onRetry={retryAccountingData}>
      {(activeTab === 'dashboard' || activeTab === 'sakert-uttag' || activeTab === 'profil') && (
          <DashboardOverview
            taxSettingsOnly={activeTab === 'profil'} taxYears={years} onOpenTaxSettings={() => { setTaxSettingsFocusRequest(request => request + 1); setActiveTab('profil') }}
            owner={user.id} historySession={profileContextReady ? profileContextKey : null} taxControlTarget={taxControlTarget} refreshKey={transactions} balances={balances} bankSaldo={getBankSaldo(balanceSheetBalances)}
            resultClosingReview={neData?.resultClosingReview}
            momsBreakdown={momsBreakdown ?? { utgaendeMoms: 0, ingaendeMoms: 0, momsNetto: 0 }}
            onOpenVat={() => setActiveTab('moms')} onOpenNe={() => setActiveTab('ne')}
            onOpenWithdrawal={() => setActiveTab('sakert-uttag')}
            onBackFromWithdrawal={activeTab === 'sakert-uttag' ? () => setActiveTab('dashboard') : undefined}
            selectedYear={selectedYear}
            transactions={transactions}
            journalMap={journalMap}
            setActiveModal={setActiveModal}
            activeModal={activeModal}
          />
      )}
      <div key={user.id} hidden={activeTab !== 'dashboard'}>
          {isYearLocked && (
            <div className="flex items-center gap-3 bg-amber-50 border-2 border-amber-300 rounded-[2rem] px-6 py-4 mb-4 shadow-sm animate-in fade-in duration-200">
              <span className="text-xl">🔒</span>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-amber-700">
                  Räkenskapsår {selectedYear} är låst
                </p>
                <p className="text-[10px] font-bold text-amber-600 mt-0.5">
                  Detta räkenskapsår är låst och kan inte ändras enligt god redovisningssed.
                </p>
              </div>
            </div>
          )}

          {paymentAccountRolesNeedAction && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-blue-50 border-2 border-blue-100 rounded-[2rem] px-6 py-4 mb-4 shadow-sm">
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-blue-700">
                  Slutför betalningskonton
                </p>
                <p className="text-[10px] font-bold text-blue-600 mt-0.5">
                  Vanlig bokföring fungerar ändå. Utlandsinköp och vissa skattekontoflöden behöver däremot veta vilka konton du har valt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profil')}
                className="h-10 rounded-xl bg-blue-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                Öppna Profil
              </button>
            </div>
          )}

          <div id="transaction-form-section">
            {periodizedReview.error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{periodizedReview.error}</p>}
            {ordinaryReview.error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{ordinaryReview.error}</p>}
            {bookingStorageError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-800">{bookingStorageError}</p>}
            {!pendingBooking && retainedBookingAttachment?.userId === user.id && (
              <p className="mb-3 text-sm text-gray-700">Bilagan från det avvisade försöket följer med nästa bokning. En ny vald fil ersätter den. <button type="button" onClick={() => setRetainedBookingAttachment(null)} className="underline">Ta bort sparad bilaga</button></p>
            )}
            <fieldset disabled={Boolean(pendingBooking || bookingStorageError || bookingOwnerLoaded !== user.id || !purchaseBooking.ready || purchaseBooking.pending)} className="min-w-0">
            <TransactionForm
              userId={user.id}
              onUploadAttachment={handleFileUpload}
              onClearAttachmentDraft={() => { setRetainedBookingAttachment(null); uploadedOrdinaryFile.current = null; uploadedForeignFile.current = null }}
              hasRetainedAttachmentDraft={retainedBookingAttachment?.userId === user.id}
              vatStatus={profile?.vat_status ?? 'unknown'}
              domesticSalesVatTreatment={
                profile?.domestic_sales_vat_treatment ?? 'unknown'
              }
              companyVatProfileResult={companyVatProfileResult}
              formData={formData}
              setFormData={setFormData}
              kontoplan={kontoplan}
              kontoplanReady={kontoplanLoaded && !kontoplanLoading && !kontoplanError}
              isYearLocked={isYearLocked}
              editingId={editingId}
              editingBooked={editingBooked}
              uploading={uploading || ordinaryReview.loading || periodizedReview.loading || foreignReview.loading}
              reviewing={ordinaryReview.loading || periodizedReview.loading || foreignReview.loading}
              externalBusy={economicState.busy || correctionYear.busy}
              externalStatusId={economicState.busy ? 'bookkeeping-economic-status' : undefined}
              externalBlockReason={economicState.busy || correctionYear.busy ? 'En åtgärd pågår. Vänta tills den är klar.'
                : !profileContextReady ? 'Företagsprofilen behöver kontrolleras först.'
                : pendingBooking ? 'Återuppta samma sparade bokningsförsök först.'
                : bookingStorageError ? 'Bokningslagringen behöver kontrolleras först.'
                : bookingOwnerLoaded !== user.id || !purchaseBooking.ready ? 'Kontrollera sparade bokningsförsök innan du fortsätter.'
                : purchaseBooking.pending ? 'Återuppta samma sparade köpförsök först.' : null}
              periodisera={periodisera}
              setPeriodisera={setPeriodisera}
              periodMonth={periodMonth}
              setPeriodMonth={setPeriodMonth}
              onSubmit={handleAddTransaction}
              onVatV2Submit={handleVatV2RuntimeBooking}
              onForeignDraftChange={setForeignDraftKey}
              foreignBookingGeneration={foreignBookingGeneration}
              onCancelEdit={cancelEdit}
              lastSubmitted={lastSubmitted}
              onSaveFavorite={handleFavorite}
              onDismissFavorite={() => setLastSubmitted(null)}
              paymentAccountRoles={paymentAccountRoles.configuredRoles}
              paymentAccountRolesLoading={paymentAccountRoles.loading}
              paymentAccountRolesLoaded={paymentAccountRoles.loaded}
              paymentAccountRolesError={paymentAccountRoles.error}
              onRefreshPaymentAccountRoles={paymentAccountRoles.reload}
              onOpenPaymentAccountSettings={() => setActiveTab('profil')}
              onOpenCustomerInvoices={() => setActiveTab('fakturor')}
              onOpenFixedAssets={() => setActiveTab('inventarier')}
              onOpenChart={() => setActiveTab('kontoplan')}
            />
            </fieldset>
            {foreignReview.error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{foreignReview.error}</p>}
            {foreignReview.review && <ForeignBookingReview draft={foreignReview.review} busy={uploading}
              onBack={() => { if (!submitInFlightRef.current) foreignReview.close() }}
              onConfirm={async () => { try { await runForeignPurchase(false, foreignReview.review!) } catch (error) { if (purchaseBooking.isCurrent()) showResult(error instanceof Error ? error.message : 'Köpets resultat kunde inte bekräftas.', 'warning', 'economic') } }} />}
            {periodizedReview.review && <PeriodizedBookingReview draft={periodizedReview.review} busy={uploading}
              onBack={() => { if (!submitInFlightRef.current) periodizedReview.close() }}
              onConfirm={() => runStandardBooking(false, periodizedReview.review!)} />}
            {ordinaryReview.review && <OrdinaryBookingReview draft={ordinaryReview.review} busy={uploading}
              onBack={() => { if (!submitInFlightRef.current) ordinaryReview.close() }}
              onConfirm={() => runStandardBooking(false, ordinaryReview.review!)} />}
          </div>

      </div>
      {activeTab === 'sakert-uttag' ? null : activeTab === 'dashboard' ? (
        <>
          {transactionHistoryError && (
            <div className="bg-red-50 border-2 border-red-200 rounded-[2rem] px-6 py-5 mb-4 shadow-sm">
              <p className="text-[11px] font-black uppercase tracking-widest text-red-700">
                Historiken kunde inte laddas komplett
              </p>
              <p className="text-sm font-bold text-red-700 mt-2">
                SoloLedger visar inte en ofullständig transaktionshistorik som komplett. Försök byta år eller ladda om sidan.
              </p>
              <p className="text-xs font-medium text-red-600 mt-2">
                {transactionHistoryError}
              </p>
            </div>
          )}

          {transactionHistoryViewState === 'loading' ? (
            <div className="bg-white border-2 border-emerald-100 rounded-[2rem] p-10 text-center shadow-sm" role="status" aria-live="polite">
              <p className="text-lg font-black text-emerald-700">
                Laddar transaktionshistorik för {selectedYear}
              </p>
              <p className="sl-secondary-copy mt-2">
                SoloLedger visar historiken först när hela året är verifierat.
              </p>
            </div>
          ) : transactionHistoryViewState === 'empty' ? (
  <EmptyBookkeepingState
    selectedYear={selectedYear}
    onImportSIE={() => setShowSieImport(true)}
  />
) : transactionHistoryViewState === 'table' ? (
  <TransactionTable
    onUploadAttachment={handleFileUpload}
    transactions={transactions}
    journalMap={journalMap}
    kontoplan={kontoplan}
    isYearLocked={isYearLocked}
    editingId={editingId}
    selectedYear={selectedYear}
    onEdit={handleEdit}
    onDelete={handleDelete}
    getCorrectionAvailability={getCorrectionAvailability}
    getEditAvailability={getEditAvailability}
    onFavorite={handleFavorite}
  />
) : null}        </>
      ) : activeTab === 'arsavslut' ? (
        <YearEndGuide owner={user.id} key={`${user.id}:${selectedYear}`} companyName={profile?.company_name}
          contextKey={profileContextKey} contextReady={profileContextReady}
          year={selectedYear} ready={accountingDataReady} error={accountingDataError} locked={isYearLocked}
          initialOpenControls={yearEndRestore?.scope.owner === user.id && yearEndRestore.scope.year === selectedYear ? yearEndRestore.openControls : []}
          initialControl={yearEndRestore?.scope.owner === user.id && yearEndRestore.scope.year === selectedYear ? yearEndRestore.control : null}
          showNEGuideReturn={neGuideReturn?.scope === yearEndScope}
          onReturnToNEGuide={returnToNEGuide}
          onNavigate={openYearEndDestination} />
      ) : activeTab === 'kontoplan' ? (
        <Kontoplan onAccountCreated={loadKontoplanOptions} />
      ) : activeTab === 'fakturor' ? (
        <CustomerInvoicesPanel
          key={`${user.id}:${selectedYear}`}
          owner={user.id}
          verifyProfile={verifyProfile}
          selectedYear={selectedYear}
          isYearLocked={isYearLocked}
          vatStatus={profile?.vat_status ?? 'unknown'}
          domesticSalesVatTreatment={
            profile?.domestic_sales_vat_treatment ?? 'unknown'
          }
          onUploadAttachment={handleFileUpload}
          onBookkeepingChanged={refreshBookkeepingAfterCustomerInvoice}
        />
      ) : activeTab === 'leverantorsskulder' ? (
        <SupplierYearEndPanel key={`${user.id}:${selectedYear}:${profileContextKey}`}
          owner={user.id} selectedYear={selectedYear} isYearLocked={isYearLocked||!accountingDataReady} accountingReady={accountingDataReady}
          externalBusy={economicState.busy || correctionYear.busy}
          externalActionReason={!profileContextReady ? 'Företagsprofilen behöver kontrolleras först.' : null}
          onUploadAttachment={handleFileUpload} onBookkeepingChanged={refreshBookkeepingAfterCustomerInvoice}
          onOpenBookkeeping={year=>{setSelectedYear(year);setActiveTab('dashboard')}}/>
      ) : activeTab === 'inventarier' ? (
        <FixedAssetsPanel
          owner={user.id}
          onOpenForeignPurchase={() => setActiveTab('dashboard')}
          key={`${user.id}:${selectedYear}`}
          verifyProfile={verifyProfile}
          selectedYear={selectedYear}
          isYearLocked={isYearLocked}
          companyVatProfileResult={companyVatProfileResult}
          paymentAccountRoles={paymentAccountRoles.configuredRoles}
          paymentAccountRolesLoading={paymentAccountRoles.loading}
          paymentAccountRolesLoaded={paymentAccountRoles.loaded}
          paymentAccountRolesError={paymentAccountRoles.error}
          onRefreshPaymentAccountRoles={paymentAccountRoles.reload}
          onOpenPaymentAccountSettings={() => setActiveTab('profil')}
          onBookkeepingChanged={refreshBookkeepingAfterCustomerInvoice}
        />
      ) : activeTab === 'moms' ? (
        <SubscriptionGuard
          user={user}
          profile={profile}
          requiredLevel="paid"
          fallback={<Paywall feature="Momsrapport" user={user} />}
        >
          <Momsrapport
            key={user.id}
            profile={profile}
            onBookkeepingRefresh={refreshDataWithStatus}
            paymentAccountRolesLoading={paymentAccountRoles.loading}
            paymentAccountRolesLoaded={paymentAccountRoles.loaded}
            paymentAccountRolesError={paymentAccountRoles.error}
            kontoplanLoading={kontoplanLoading}
            kontoplanLoaded={kontoplanLoaded}
            kontoplanError={kontoplanError}
            paymentAccountRoleSetups={paymentAccountRoleSetups}
            onRefreshPaymentAccountRoles={paymentAccountRoles.reload}
            onOpenPaymentAccountSettings={() => setActiveTab('profil')}
          />
        </SubscriptionGuard>
      ) : activeTab === 'faq' ? (
        <FAQ reading={help.reading} onReadingChange={help.setReading} unknownId={help.unknownId} focusRevision={help.focusRevision} onQuestion={help.openQuestion} onNavigate={help.openDestination} />
      ) : activeTab === 'profil' ? (
        <ProfileSettings taxSettings={<TaxSettingsSection onTarget={setTaxControlTarget} focusRequest={taxSettingsFocusRequest} onFocusComplete={() => setTaxSettingsFocusRequest(0)} onOpenWithdrawal={() => setActiveTab('sakert-uttag')} />} draft={profileDraft} onDraftChange={setProfileDraft}
          key={user.id}
          verifyProfile={verifyProfile}
          user={user} 
          profile={profile} 
          onProfileUpdate={(updated) => setProfile(updated)} 
          onUpdatePassword={updatePassword}
          onBookkeepingChanged={refreshBookkeepingAfterCustomerInvoice}
          kontoplan={kontoplan}
          kontoplanLoading={kontoplanLoading}
          kontoplanLoaded={kontoplanLoaded}
          kontoplanError={kontoplanError}
          paymentAccountRoles={paymentAccountRoles.configuredRoles}
          paymentAccountRolesLoading={paymentAccountRoles.loading}
          paymentAccountRolesLoaded={paymentAccountRoles.loaded}
          paymentAccountRolesError={paymentAccountRoles.error}
          onRefreshPaymentAccountRoles={paymentAccountRoles.reload}
          onSavePaymentAccountRole={paymentAccountRoles.saveRole}
          onClearPaymentAccountRole={paymentAccountRoles.clearRole}
        />
      ) : activeTab === 'admin' && isAdmin ? (
        <AdminPanel />
      ) : (
        <SubscriptionGuard
          user={user}
          profile={profile}
          requiredLevel="paid"
          fallback={<Paywall feature="NE-Bilaga" user={user} />}
        >
          <div className="sl-ne mx-auto max-w-7xl">
          <NESectionNavigation ready={accountingDataReady} source={neData}>
          <AccountingDataBoundary ready={accountingDataReady} error={accountingDataError} year={selectedYear} onRetry={retryAccountingData}>
          {customerInvoiceYearCloseCheck?.scope === customerInvoiceCheckScope && customerInvoiceYearCloseCheck.failed && (
            <button type="button" className="mb-4 underline" onClick={() => setCustomerInvoiceCheckRevision(revision => revision + 1)}>
              Kontrollera kundfakturor igen
            </button>
          )}
          <NEBilaga
            key={`${user.id}:${selectedYear}`}
            userId={user.id}
            neData={neData}
            companyName={profile?.company_name}
            onOpenYearEnd={openYearEndFromNEGuide}
            initialGuideOpenDetails={neGuideRestore?.scope === yearEndScope ? neGuideRestore.openDetails : undefined}
            selectedYear={selectedYear}
            isYearLocked={isYearLocked}
            externalYearCloseBlockReason={correctionYear.blocked ? 'Kontrollera det sparade försöket för rättelse eller årslås innan du fortsätter.' : yearCloseDateBlockReason(selectedYear) ?? customerInvoiceYearCloseBlocker}
            onLockYear={handleLockYear}
          />
          </AccountingDataBoundary>
          </NESectionNavigation>
          <NEDeclarationArchive
            key={`${user.id}:${selectedYear}`}
            owner={user.id}
            year={selectedYear}
            locked={accountingDataReady&&isYearLocked}
            ready={accountingDataReady}
            error={accountingDataError}
            onOpenYearEnd={()=>openYearEndFromNEGuide([0,1])}
          />
          </div>
        </SubscriptionGuard>
      )}
      </AccountingDataBoundary>
      </fieldset>
    </Layout>
  )
}
