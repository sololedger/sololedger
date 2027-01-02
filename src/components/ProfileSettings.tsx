'use client'
import { actionAvailability, passwordActionReason } from '@/lib/actionAvailability'
import { useActionForm } from '@/hooks/useActionForms'
import ActionReason from './ActionReason'
import { useSieUndoReview } from '@/hooks/useSieUndoReview'
import SieUndoReviewFeedback from './SieUndoReviewFeedback'
import type { SieUndoPlan } from '@/lib/sieUndoReview'
import { requireProfileContext, isCurrentProfileContext } from '@/lib/profileContext'
import { useState, useEffect, useRef, type Dispatch, type SetStateAction, type ReactNode } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { validateCompanyVatNumber } from '@/lib/companyProfile'
import type {
  DeductionEntitlement,
  DomesticSalesVatTreatment,
  ForeignPurchaseReporting,
} from '@/lib/vatDomain'
import type {
  ConfiguredPaymentAccountRole,
  PaymentAccountRole,
} from '@/lib/paymentAccountRoles'
import {
  buildPaymentAccountRoleSetups,
  paymentAccountRoleOptionLabel,
  paymentAccountRoleSetupSummary,
  type PaymentAccountRoleAccountLike,
} from '@/lib/paymentAccountRoleStatus'
import ConfirmationDialog from './ConfirmationDialog'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useConfirmation } from '@/hooks/useConfirmation'
import ResultNotice from './ResultNotice'
import { changeProfileDraft, clearSavedDraftFields, type ProfileDraftFields, type ProfileSettingsDraft } from '@/lib/profileSettingsDraft'
import SwedishDateInput from './SwedishDateInput'
import SieImportUndoAction from './SieImportUndoAction'
import { parseSvDateToIso } from '@/lib/dateUi'
import { buildProfilePatch, profileSaveBase, type ProfileColumn } from '@/lib/profileSettingsPatch'

type PersistedDefaultDeductionEntitlement = Exclude<DeductionEntitlement, 'partial'>

interface Props {
  taxSettings?: ReactNode
  draft?: ProfileSettingsDraft | null
  onDraftChange?: Dispatch<SetStateAction<ProfileSettingsDraft | null>>
  user: any
  profile: any
  verifyProfile: () => Promise<string>
  onProfileUpdate: (updated: any) => void | Promise<void>
  onUpdatePassword: (newPassword: string) => Promise<{ success: true } | { success: false; error: string }>
  onBookkeepingChanged?: () => Promise<void> | void
  kontoplan: PaymentAccountRoleAccountLike[]
  kontoplanLoading: boolean
  kontoplanLoaded: boolean
  kontoplanError: string | null
  paymentAccountRoles: ConfiguredPaymentAccountRole[]
  paymentAccountRolesLoading: boolean
  paymentAccountRolesLoaded: boolean
  paymentAccountRolesError: string | null
  onRefreshPaymentAccountRoles: () => Promise<void>
  onSavePaymentAccountRole: (
    role: PaymentAccountRole,
    accountNumber: string
  ) => Promise<ConfiguredPaymentAccountRole>
  onClearPaymentAccountRole: (role: PaymentAccountRole) => Promise<void>
}

interface SieImportBatch {
  id: string
  filename: string
  fiscal_year: number | null
  status: string
  verification_count: number
  imported_count: number
  completed_at: string | null
  undone_at: string | null
}

export default function ProfileSettings({
  taxSettings,
  draft: parentDraft, onDraftChange,
  user,
  profile,
  onProfileUpdate,
  verifyProfile,
  onUpdatePassword,
  onBookkeepingChanged,
  kontoplan,
  kontoplanLoading,
  kontoplanLoaded,
  kontoplanError,
  paymentAccountRoles,
  paymentAccountRolesLoading,
  paymentAccountRolesLoaded,
  paymentAccountRolesError,
  onRefreshPaymentAccountRoles,
  onSavePaymentAccountRole,
  onClearPaymentAccountRole,
}: Props) {
  const [localDraft, setLocalDraft] = useState<ProfileSettingsDraft | null>(null)
  const draft = parentDraft === undefined ? localDraft : parentDraft
  const setDraft = onDraftChange ?? setLocalDraft
  function draftField<K extends keyof ProfileDraftFields>(key: K, fallback: ProfileDraftFields[K]): [ProfileDraftFields[K], (value: ProfileDraftFields[K]) => void] {
    return [draft && draft.ownerId === user.id ? draft.fields[key] ?? fallback : fallback,
      value => setDraft(current => changeProfileDraft(current, user.id, key, value, profileSaveBase(profile)))]
  }
  const [companyName, setCompanyName] = draftField('companyName', profile?.company_name || '')
  const [orgNr, setOrgNr] = draftField('orgNr', profile?.org_nr || '')
  const [vatNumber, setVatNumber] = draftField('vatNumber', profile?.vat_number || '')
  const [vatStatus, setVatStatus] = draftField('vatStatus', profile?.vat_status || 'unknown')
  const [vatPeriodType, setVatPeriodType] = draftField('vatPeriodType', profile?.vat_period_type || '')
  const [vatManagementFrom, setVatManagementFrom] = draftField('vatManagementFrom', profile?.vat_management_from || '')
  const [domesticSalesVatTreatment, setDomesticSalesVatTreatment] = draftField('domesticSalesVatTreatment', profile?.domestic_sales_vat_treatment || 'unknown')
  const [foreignPurchaseReporting, setForeignPurchaseReporting] = draftField('foreignPurchaseReporting', profile?.foreign_purchase_reporting || 'unknown')
  const [defaultDeductionEntitlement, setDefaultDeductionEntitlement] = draftField('defaultDeductionEntitlement', profile?.default_deduction_entitlement || 'unknown')
  const [saving, setSaving] = useState(false)
  const [profileNotice, setProfileNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const profileReady = useProfileContextReady()
  const [portalNotice, setPortalNotice] = useState<string | null>(null)
  const [portalLoading, setPortalLoading] = useState(false)
  const [sieImports, setSieImports] = useState<SieImportBatch[]>([])
  const [sieImportsLoading, setSieImportsLoading] = useState(true)
  const [sieImportsError, setSieImportsError] = useState<string | null>(null)
  const sieUndo = useSieUndoReview(user?.id)
  const [sieUndoNotice, setSieUndoNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const sieUndoNoticeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (sieUndoNotice?.type === 'success') sieUndoNoticeRef.current?.focus()
  }, [sieUndoNotice])
  const [paymentRoleSaving, setPaymentRoleSaving] =
    useState<PaymentAccountRole | null>(null)
  const [paymentRoleNotice, setPaymentRoleNotice] =
    useState<{ type: 'error' | 'success'; text: string } | null>(null)

  const [newPassword, setNewPassword] = draftField('newPassword', '')
  const [confirmPassword, setConfirmPassword] = draftField('confirmPassword', '')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  const savedVatStatus = profile?.vat_status || 'unknown'
  const savedVatPeriodType = profile?.vat_period_type || ''
  const savedVatManagementFrom = profile?.vat_management_from || ''
  const savedDomesticSalesVatTreatment = profile?.domestic_sales_vat_treatment || 'unknown'
  const savedForeignPurchaseReporting = profile?.foreign_purchase_reporting || 'unknown'
  const savedDefaultDeductionEntitlement = profile?.default_deduction_entitlement || 'unknown'

  const hasChanges =
    companyName !== (profile?.company_name || '') ||
    orgNr !== (profile?.org_nr || '') ||
    vatNumber !== (profile?.vat_number || '') ||
    domesticSalesVatTreatment !== savedDomesticSalesVatTreatment ||
    foreignPurchaseReporting !== savedForeignPurchaseReporting ||
    defaultDeductionEntitlement !== savedDefaultDeductionEntitlement ||
    vatStatus !== savedVatStatus ||
    (vatStatus === 'registered' && (
      vatPeriodType !== savedVatPeriodType ||
      vatManagementFrom !== savedVatManagementFrom
    ))

  const paymentRoleSetups = buildPaymentAccountRoleSetups({
    configuredRoles: paymentAccountRoles,
    accounts: kontoplan,
    accountsState: {
      loaded: kontoplanLoaded,
      loading: kontoplanLoading,
      error: kontoplanError,
    },
  })

  const savedRole = (role: PaymentAccountRole) => paymentRoleSetups.find(setup => setup.role === role)?.accountNumber ?? ''
  const [businessRole, setBusinessRole] = draftField('business_payment_account', savedRole('business_payment_account'))
  const [privateRole, setPrivateRole] = draftField('owner_private_payment', savedRole('owner_private_payment'))
  const paymentRoleDrafts = { business_payment_account: businessRole, owner_private_payment: privateRole }
  const paymentRolesChanged = businessRole !== savedRole('business_payment_account') || privateRole !== savedRole('owner_private_payment')
  const confirmation = useConfirmation(JSON.stringify([user?.id, profile, paymentAccountRoles, kontoplan, paymentRoleDrafts, paymentAccountRolesLoading, paymentAccountRolesError, kontoplanLoading, kontoplanError, saving]))
  const setPaymentRoleDraft = (role: PaymentAccountRole, value: string) => role === 'business_payment_account' ? setBusinessRole(value) : setPrivateRole(value)

  useEffect(() => {
    if (!user?.id) {
      setSieImports([])
      setSieImportsLoading(false)
      return
    }

    let cancelled = false

    async function loadSieImports() {
      setSieImportsLoading(true)
      setSieImportsError(null)

      const { data, error } = await supabase
        .from('import_batches')
        .select('id, filename, fiscal_year, status, verification_count, imported_count, completed_at, undone_at')
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false, nullsFirst: false })

      if (cancelled) return

      if (error) {
        setSieImports([])
        setSieImportsError('Kunde inte ladda SIE-importhistoriken.')
      } else {
        setSieImports((data || []) as SieImportBatch[])
      }

      setSieImportsLoading(false)
    }

    loadSieImports()

    return () => {
      cancelled = true
    }
  }, [user?.id])


  async function handleUndoSieImport(item: SieImportBatch) {
    if (item.status === 'completed') await sieUndo.start(item.id)
  }
  async function finishSieUndo(plan?: SieUndoPlan) {
    const ticket = requireProfileContext()
    const result = await sieUndo.run(plan)
    try { requireProfileContext(ticket) } catch { return }
    if (!result || result.outcome.kind !== 'succeeded') return
    setSieImports(current => current.map(batch => batch.id === result.plan.import_batch_id ? { ...batch, status: 'undone', undone_at: result.outcome.undoneAt ?? batch.undone_at } : batch))
    setSieUndoNotice(null)
    try { await onBookkeepingChanged?.() }
    catch { try { requireProfileContext(ticket); setSieUndoNotice({ type: 'success', text: 'Ångringen är bekräftad. Rapportvyn kunde inte uppdateras; läs in sidan igen. Skicka inte ångringen på nytt.' }) } catch { /* changed owner */ } }
  }

  function profileReason(visibleDate?: HTMLInputElement | null) {
    if (!user?.id || profile?.id !== user.id) return 'Dina profiluppgifter kunde inte bekräftas för den här inloggningen. Läs in sidan igen innan du sparar.'
    if (vatStatus === 'registered' && (!vatPeriodType || !vatManagementFrom ||
      (visibleDate && (!visibleDate.validity.valid || parseSvDateToIso(visibleDate.value) !== vatManagementFrom)))) {
      return 'Välj hur ofta företaget redovisar moms och från vilket datum SoloLedger ska hantera momsen.'
    }
    if (vatStatus !== 'registered' && foreignPurchaseReporting === 'required') {
      return 'Utländska inköp kan bara markeras som deklarationspliktiga när företaget är momsregistrerat.'
    }
    const vatNumberValidation = validateCompanyVatNumber(vatNumber)
    if (!vatNumberValidation.valid) {
      return 'VAT-numret ska anges i svenskt format: SE följt av 12 siffror.'
    }

    return null
  }
  const profileAction = useActionForm('profile', { busy: saving, busyReason: 'Sparar profilen…', blockedReason: !profileReady ? 'Företagsprofilen kontrolleras. Vänta tills kontrollen är klar.' : !hasChanges ? 'Det finns inga ändringar att spara.' : null, validationReason: profileReason(), formValidationReason: form => profileReason(form.querySelector<HTMLInputElement>('[data-vat-start] input[type="text"]')) })
  const passwordAction = useActionForm('profile-password', { busy: passwordSaving, busyReason: 'Uppdaterar lösenordet…', validationReason: passwordActionReason(newPassword, confirmPassword) })

  async function handleSave(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!profileAction.begin(e.currentTarget)) return
    const vatNumberValidation = validateCompanyVatNumber(vatNumber)
    if (!vatNumberValidation.valid) { profileAction.end(); return }
    const submittedFields = draft && draft.ownerId === user.id ? { ...draft.fields } : {}
    const submittedProfile = { ...submittedFields }
    delete submittedProfile.business_payment_account
    delete submittedProfile.owner_private_payment
    delete submittedProfile.newPassword
    delete submittedProfile.confirmPassword
    setSaving(true)
    setProfileNotice(null)

    const vatSettings = vatStatus === 'registered'
      ? {
          vat_status: vatStatus,
          vat_period_type: vatPeriodType,
          vat_management_from: vatManagementFrom,
        }
      : {
          vat_status: vatStatus,
          vat_period_type: null,
          vat_management_from: null,
        }

    const vatV2ProfileSettings = {
      domestic_sales_vat_treatment: domesticSalesVatTreatment,
      foreign_purchase_reporting: foreignPurchaseReporting,
      default_deduction_entitlement: defaultDeductionEntitlement,
    }

    try {
      if (!draft?.profileBase) throw new Error('Läs in profilen igen innan du sparar.')
      const { patch, expected } = buildProfilePatch(submittedProfile, draft.profileBase, {
        company_name: companyName, org_nr: orgNr, vat_number: vatNumberValidation.value,
        ...vatSettings, ...vatV2ProfileSettings,
      })
      if (!Object.keys(patch).length) throw new Error('Profilen har ändrats sedan redigeringen började. Läs in sidan igen och kontrollera uppgifterna.')
      const token = await verifyProfile()
      let request = supabase
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
      for (const column of Object.keys(expected) as ProfileColumn[]) {
        const value = expected[column]!
        request = value === null ? request.is(column, null) : request.eq(column, value)
      }
      const { data, error } = await request
        .select('id')
        .maybeSingle()
        .setHeader('Authorization', `Bearer ${token}`)

      if (error) throw error
      if (data?.id !== user.id) throw new Error('Profiluppgifterna har ändrats i en annan vy. Dina ändringar har inte sparats. Läs in sidan igen och kontrollera de aktuella uppgifterna.')
      await verifyProfile()

      await onProfileUpdate({
        ...profile,
        ...patch,
      })
      setDraft(current => clearSavedDraftFields(current, user.id, submittedProfile))
      setProfileNotice({ type: 'success', text: 'Profilen är sparad.' })
    } catch (err: any) {
      setProfileNotice({ type: 'error', text: 'Kunde inte spara: ' + err.message })
    } finally {
      setSaving(false)
      profileAction.end()
    }
  }

  const rolePending = useRef(false)
  function roleAvailability(role: PaymentAccountRole, clear = false) {
    const setup = paymentRoleSetups.find(candidate => candidate.role === role)
    const selected = paymentRoleDrafts[role]
    return actionAvailability({ busy: paymentRoleSaving !== null, busyReason: 'Sparar betalningskontot…',
      blockedReason: profile?.id !== user?.id ? 'Dina profiluppgifter kunde inte bekräftas för den här inloggningen. Läs in sidan igen innan du sparar.' : paymentAccountRolesLoading || kontoplanLoading ? 'Invänta läsningen av betalningskonton och kontoplan.' : paymentAccountRolesError || kontoplanError ? 'Betalningskonton eller kontoplan kunde inte läsas. Läs in dem igen.' : null,
      validationReason: clear ? !setup || setup.status === 'unconfigured' ? 'Inget betalningskonto är valt.' : null
        : !setup?.options.some(option => option.accountNumber === selected) ? 'Välj ett giltigt konto från kontoplanen.' : selected === (setup.accountNumber ?? '') ? 'Det valda kontot är redan sparat.' : null })
  }
  async function handleSavePaymentRole(role: PaymentAccountRole) {
    if (rolePending.current || roleAvailability(role).disabled) return
    rolePending.current = true
    const setup = paymentRoleSetups.find(candidate => candidate.role === role)
    const accountNumber = paymentRoleDrafts[role]
    const option = setup?.options.find(
      candidate => candidate.accountNumber === accountNumber
    )

    if (!setup || !option) {
      rolePending.current = false
      setPaymentRoleNotice({
        type: 'error',
        text: 'Välj ett giltigt konto från kontoplanen innan du sparar.',
      })
      return
    }

    setPaymentRoleSaving(role)
    setPaymentRoleNotice(null)
    try {
      await onSavePaymentAccountRole(role, option.accountNumber)
      setDraft(current => clearSavedDraftFields(current, user.id, { [role]: accountNumber }))
      setPaymentRoleNotice({
        type: 'success',
        text: `${setup.label} är sparat som ${paymentAccountRoleOptionLabel(option)}.`,
      })
    } catch (err: any) {
      setPaymentRoleNotice({
        type: 'error',
        text: err?.message || 'Kunde inte spara betalningskontot.',
      })
    } finally {
      rolePending.current = false
      setPaymentRoleSaving(null)
    }
  }

  async function handleClearPaymentRole(role: PaymentAccountRole) {
    if (rolePending.current || roleAvailability(role, true).disabled) return
    const setup = paymentRoleSetups.find(candidate => candidate.role === role)
    let ticket
    try { ticket = requireProfileContext() } catch { setPaymentRoleNotice({ type: 'error', text: 'Företagsprofilen behöver verifieras innan betalningskontot kan rensas.' }); return }
    const ok = await confirmation.ask({ title: `Rensa ${setup?.label.toLowerCase() ?? 'betalningskontot'}`,
      description: 'Flöden som behöver kontot kommer att stoppas tills du väljer ett nytt. Befintlig bokföring ändras inte.',
      details: `Nuvarande konto: ${setup?.accountNumber ?? 'saknas'}`, confirmLabel: 'Rensa betalningskontot' })
    if (!ok || !confirmation.isCurrent() || !isCurrentProfileContext(ticket) || ticket.userId !== user.id || rolePending.current || roleAvailability(role, true).disabled) return
    rolePending.current = true

    setPaymentRoleSaving(role)
    setPaymentRoleNotice(null)
    try {
      await onClearPaymentAccountRole(role)
      setDraft(current => clearSavedDraftFields(current, user.id, { [role]: paymentRoleDrafts[role] }))
      setPaymentRoleNotice({
        type: 'success',
        text: `${setup?.label ?? 'Betalningskontot'} är rensat.`,
      })
    } catch (err: any) {
      setPaymentRoleNotice({
        type: 'error',
        text: err?.message || 'Kunde inte rensa betalningskontot.',
      })
    } finally {
      rolePending.current = false
      setPaymentRoleSaving(null)
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault()
    if (!passwordAction.begin(e.currentTarget as HTMLFormElement)) return
    setPasswordNotice(null)

    setPasswordSaving(true)
    try {
      const result = await onUpdatePassword(newPassword)
      if (result.success) {
        setPasswordNotice({ type: 'success', text: '✓ Lösenordet är uppdaterat.' })
        setDraft(current => clearSavedDraftFields(current, user.id, { newPassword, confirmPassword }))
      } else {
        setPasswordNotice({ type: 'error', text: result.error })
      }
    } finally {
      setPasswordSaving(false)
      passwordAction.end()
    }
  }

  async function handlePortal() {
    setPortalNotice(null)
    setPortalLoading(true)
    try {
      // Skickar inte längre userId i body - servern hämtar och verifierar
      // identiteten själv ur access-token (se /api/portal).
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        setPortalNotice('Din session har gått ut. Ladda om sidan och försök igen.')
        setPortalLoading(false)
        return
      }

      const res = await fetch('/api/portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
      })
      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        setPortalNotice('Kunde inte öppna kundportalen: ' + (data.error || 'Okänt fel'))
      }
    } catch (err: any) {
      setPortalNotice('Fel: ' + err.message)
    } finally {
      setPortalLoading(false)
    }
  }

  const subscriptionKey = (profile?.subscription_type || 'free') as 'free' | 'trial' | 'paid' | 'admin'

  const subscriptionLabel = {
    free: 'Gratisplan',
    trial: 'Testperiod (14 dagar)',
    paid: 'Premium',
    admin: 'Administratör'
  }[subscriptionKey] ?? 'Gratisplan'

  const subscriptionColor = {
    free: 'text-gray-500 bg-gray-50 border-gray-200',
    trial: 'text-amber-700 bg-amber-50 border-amber-200',
    paid: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    admin: 'text-purple-700 bg-purple-50 border-purple-200'
  }[subscriptionKey] ?? 'text-gray-500 bg-gray-50 border-gray-200'

  const profileLabelClass = 'block text-xs font-extrabold text-gray-700'
  const profileHelpClass = 'mt-1 text-[12px] font-semibold leading-relaxed text-gray-600'
  const profileFieldClass = 'space-y-2'
  const profileControlClass = 'w-full bg-gray-50 rounded-xl px-4 py-3 text-sm font-medium outline-none border border-gray-200 focus:border-emerald-300 focus:bg-white transition-colors'
  const profileSectionHeadingClass = 'text-sm font-black text-gray-700'
  const profileGroupCardClass = 'rounded-2xl border border-gray-200 bg-gray-50/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5'

  return (
    <><ConfirmationDialog controller={confirmation} /><div className="profile-proposal max-w-7xl mx-auto space-y-6">
      {(hasChanges || paymentRolesChanged || newPassword || confirmPassword) && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-900">Osparade ändringar i Profil. De finns kvar när du byter sida under den här inloggningen. Bokföringen använder bara sparade inställningar.</p>}

      {/* Kontoinformation */}
      <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-8">
        <h2 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-6">Kontoinformation</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">E-postadress</label>
            <p className="text-sm font-bold text-gray-700 bg-gray-50 rounded-xl px-4 py-3">{user?.email || 'Ingen e-post'}</p>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">Prenumerationsplan</label>
            <span className={`inline-block text-xs font-black uppercase tracking-wider px-3 py-1.5 rounded-full border ${subscriptionColor}`}>
              {subscriptionLabel}
            </span>
            {profile?.subscription_end && (
              <p className="text-[10px] text-gray-400 font-bold mt-1">
                {profile.subscription_type === 'trial' ? 'Testperiod slutar' : 'Förnyas'}: {new Date(profile.subscription_end).toLocaleDateString('sv-SE')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Företagsinformation */}
      <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-8">
        <div className="mb-8">
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-600">Företagsinformation</h2>
          <p className="mt-2 text-[12px] font-semibold leading-relaxed text-gray-500">
            Används i SIE-exporten, rapporter och företagets momsprofil.
          </p>
        </div>

        <form {...profileAction.formProps} onSubmit={handleSave} className="space-y-5">
          <section className={`${profileGroupCardClass} space-y-4`}>
            <h3 className={profileSectionHeadingClass}>Företagsuppgifter</h3>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className={profileFieldClass}>
                <label htmlFor="company-name" className={profileLabelClass}>Företagsnamn</label>
                <input
                  id="company-name"
                  type="text"
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  placeholder="Företagets namn"
                  className={profileControlClass}
                />
              </div>

              <div className={profileFieldClass}>
                <label htmlFor="org-nr" className={profileLabelClass}>Organisationsnummer</label>
                <input
                  id="org-nr"
                  type="text"
                  value={orgNr}
                  onChange={e => setOrgNr(e.target.value)}
                  placeholder="556000-0000"
                  className={profileControlClass}
                />
              </div>

              <div className={profileFieldClass}>
                <label htmlFor="vat-number" className={profileLabelClass}>VAT-nummer</label>
                <input
                  id="vat-number"
                  type="text"
                  value={vatNumber}
                  onChange={e => setVatNumber(e.target.value)}
                  placeholder="SE + 12 siffror"
                  aria-describedby="vat-number-help"
                  className={profileControlClass}
                />
                <p id="vat-number-help" className="text-[11px] font-semibold leading-relaxed text-gray-500">
                  Svenskt format: SE + 12 siffror.
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className={`${profileGroupCardClass} space-y-4`}>
              <h3 className={profileSectionHeadingClass}>Momsregistrering</h3>

              <div className={profileFieldClass}>
                <label htmlFor="vat-status" className={profileLabelClass}>Momsregistrering</label>
                <p className={profileHelpClass}>Välj det som gäller för företaget hos Skatteverket.</p>
                <select
                  id="vat-status"
                  value={vatStatus}
                  onChange={e => {
                    const value = e.target.value as 'registered' | 'not_registered' | 'unknown'
                    setVatStatus(value)
                    if (value !== 'registered') {
                      setVatPeriodType('')
                      setVatManagementFrom('')
                      if (foreignPurchaseReporting === 'required') {
                        setForeignPurchaseReporting('unknown')
                      }
                    }
                  }}
                  className={profileControlClass}
                >
                  <option value="unknown">Inte angivet ännu</option>
                  <option value="registered">Ja, företaget är momsregistrerat</option>
                  <option value="not_registered">Nej, företaget är inte momsregistrerat</option>
                </select>
              </div>

              {vatStatus === 'registered' && (
                <>
                  <div className={profileFieldClass}>
                    <label htmlFor="vat-period-type" className={profileLabelClass}>Hur ofta redovisar företaget moms?</label>
                    <p className={profileHelpClass}>Välj den redovisningsperiod som företaget är registrerat för hos Skatteverket.</p>
                    <select
                      id="vat-period-type"
                      value={vatPeriodType}
                      onChange={e => setVatPeriodType(e.target.value as 'month' | 'quarter' | 'year' | '')}
                      className={profileControlClass}
                    >
                      <option value="">Välj redovisningsperiod</option>
                      <option value="month">Varje månad</option>
                      <option value="quarter">Varje kvartal</option>
                      <option value="year">En gång per år</option>
                    </select>
                  </div>

                  <div data-vat-start className={profileFieldClass}>
                    <label htmlFor="vat-management-from" className={profileLabelClass}>SoloLedger hanterar momsperioder från</label>
                    <p className={profileHelpClass}>Från detta datum får SoloLedger skapa och guida nya momsperioder. Importerad historik ändras inte.</p>
                    <SwedishDateInput
                      id="vat-management-from"
                      required
                      value={vatManagementFrom}
                      onChange={setVatManagementFrom}
                      className={profileControlClass}
                    />
                  </div>
                </>
              )}

              {vatStatus === 'not_registered' && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
                  <p className="text-[11px] font-bold leading-relaxed text-blue-700">Företaget är markerat som inte momsregistrerat. Sparade momsuppgifter används redan i stödda bokföringsflöden. Kontrollera också svensk försäljningsbehandling och avdragsrätt nedan; de är separata uppgifter.</p>
                </div>
              )}

              {vatStatus === 'unknown' && (
                <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3">
                  <p className="text-[11px] font-bold leading-relaxed text-amber-700">SoloLedger vet ännu inte företagets momsstatus. Kontrollera registreringen hos Skatteverket och spara rätt uppgifter. Saknade eller osäkra uppgifter kan stoppa berörda momsflöden; SoloLedger gissar inte.</p>
                </div>
              )}
            </section>

            <section className={`${profileGroupCardClass} space-y-4`}>
              <h3 className={profileSectionHeadingClass}>Momsbehandling</h3>

              <div className={profileFieldClass}>
                <label htmlFor="domestic-sales-vat-treatment" className={profileLabelClass}>Inhemsk försäljning och moms</label>
                <p className={profileHelpClass}>Välj hur företagets svenska försäljning normalt ska bedömas. Detta är en företagsfaktauppgift och bokar inga transaktioner.</p>
                <select
                  id="domestic-sales-vat-treatment"
                  value={domesticSalesVatTreatment}
                  onChange={e => setDomesticSalesVatTreatment(e.target.value as DomesticSalesVatTreatment)}
                  className={profileControlClass}
                >
                  <option value="unknown">Inte angivet ännu</option>
                  <option value="taxable">Vanlig momspliktig försäljning</option>
                  <option value="small_business_exempt">Momsbefriad enligt småföretagarregeln</option>
                  <option value="exempt_other">Annan momsbefriad försäljning</option>
                  <option value="mixed">Blandad försäljning</option>
                </select>
              </div>

              <div className={profileFieldClass}>
                <label htmlFor="foreign-purchase-reporting" className={profileLabelClass}>Utländska inköp i momsdeklarationen</label>
                <p className={profileHelpClass}>Ange bara om företaget enligt Skatteverket ska redovisa stödda utländska inköp, till exempel EU-tjänster med omvänd beskattning.</p>
                <select
                  id="foreign-purchase-reporting"
                  value={foreignPurchaseReporting}
                  onChange={e => setForeignPurchaseReporting(e.target.value as ForeignPurchaseReporting)}
                  className={profileControlClass}
                >
                  <option value="unknown">Inte angivet ännu</option>
                  <option value="required" disabled={vatStatus !== 'registered'}>Ja, ska redovisas</option>
                  <option value="not_required">Nej, ska inte redovisas</option>
                </select>
                {vatStatus !== 'registered' && (
                  <p className="text-[11px] font-bold leading-relaxed text-gray-600">
                    Deklarationspliktiga utländska inköp kräver att momsregistrering är angiven.
                  </p>
                )}
              </div>

              <div className={profileFieldClass}>
                <label htmlFor="default-deduction-entitlement" className={profileLabelClass}>Normal avdragsrätt för ingående moms</label>
                <p className={profileHelpClass}>Den sparade uppgiften används som utgångspunkt i stödda inköpsflöden. Granska avdragsrätten för det enskilda inköpet. Momsregistrering innebär inte automatiskt full avdragsrätt.</p>
                <select
                  id="default-deduction-entitlement"
                  value={defaultDeductionEntitlement}
                  onChange={e => setDefaultDeductionEntitlement(e.target.value as PersistedDefaultDeductionEntitlement)}
                  className={profileControlClass}
                >
                  <option value="unknown">Inte angivet ännu</option>
                  <option value="full">Full avdragsrätt</option>
                  <option value="none">Ingen avdragsrätt</option>
                </select>
              </div>
            </section>
          </div>

          <button
            type="submit"
            disabled={profileAction.state.disabled} aria-busy={profileAction.state.busy} aria-describedby="profile-reason"
            className={`sl-action w-full rounded-xl py-3 text-xs font-black uppercase tracking-widest transition-all shadow-sm disabled:cursor-not-allowed ${
              hasChanges
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50'
                : 'bg-gray-100 text-gray-400 shadow-none'
            }`}
          >
            {saving
              ? 'Sparar...'
              : hasChanges
                  ? 'Spara ändringar'
                  : 'Inga ändringar att spara'}
          </button>
          <ActionReason state={profileAction.state} id="profile-reason" />
          {profileNotice && <ResultNotice kind={profileNotice.type} message={profileNotice.text} eventKey={profileNotice} />}
        </form>
      </div>

      {/* Betalningskonton */}
      <div id="betalningskonton" className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6">
          <div>
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-400">Betalningskonton</h2>
            <p className="text-[10px] text-gray-400 font-bold mt-2 max-w-2xl">
              Välj vilka konton SoloLedger ska använda när betalningar görs från företaget eller med privata pengar. 1930 och 2018 är rekommendationer - du väljer själv vilka konton som ska användas.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void onRefreshPaymentAccountRoles()}
            disabled={paymentAccountRolesLoading}
            className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-4 text-[10px] font-black uppercase tracking-wider text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-50"
          >
            Uppdatera
          </button>
        </div>

        {paymentRoleNotice && <ResultNotice kind={paymentRoleNotice.type} message={paymentRoleNotice.text} eventKey={paymentRoleNotice} />}

        {paymentAccountRolesError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[11px] font-bold text-red-600">
            {paymentAccountRolesError}
          </div>
        )}

        {kontoplanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[11px] font-bold text-red-600">
            {kontoplanError}
          </div>
        )}

        {paymentAccountRolesLoading || !paymentAccountRolesLoaded || kontoplanLoading || (!kontoplanLoaded && !kontoplanError) ? (
          <p className="text-[11px] font-bold text-gray-400">Laddar betalningskonton...</p>
        ) : kontoplanError ? (
          <p className="text-[11px] font-bold text-gray-400">
            Kontoplanen behöver laddas innan betalningskonton kan kontrolleras.
          </p>
        ) : (
          <div className="payment-role-grid grid grid-cols-1 gap-4 lg:grid-cols-2">
            {paymentRoleSetups.map(setup => {
              const savingThisRole = paymentRoleSaving === setup.role
              const selected = paymentRoleDrafts[setup.role]
              const saveRoleState = roleAvailability(setup.role)
              const clearRoleState = roleAvailability(setup.role, true)
              const sharedRoleReason = clearRoleState.reason === saveRoleState.reason

              return (
                <div key={setup.role} className="payment-role-card rounded-2xl border border-gray-100 bg-gray-50 px-4 py-4">
                  <div className="payment-role-content flex flex-col gap-3">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                        {setup.label}
                      </p>
                      <p className="mt-1 text-[11px] font-bold text-gray-600">
                        {setup.purpose}
                      </p>
                      <p className="mt-2 text-[10px] font-bold text-gray-400">
                        Rekommendation: {setup.recommendation.accountNumber} ({setup.recommendation.label}).
                      </p>
                    </div>

                    <div className="payment-role-status"><div className={`rounded-xl border px-3 py-2 text-[10px] font-bold ${
                      setup.status === 'configured'
                        ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                        : 'border-amber-100 bg-amber-50 text-amber-700'
                    }`}>
                      {paymentAccountRoleSetupSummary(setup)}
                      {setup.validationMessage && (
                        <span className="block mt-1">{setup.validationMessage}</span>
                      )}
                    </div>

                    {kontoplanLoaded && !kontoplanLoading && !kontoplanError && !setup.recommendedOption && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-[10px] font-bold text-blue-700">
                        Rekommenderat konto {setup.recommendation.accountNumber} finns inte som giltigt val i din nuvarande kontoplan. Välj ett annat giltigt konto, eller lägg först till kontot i Kontoplan.
                      </div>
                    )}

                    </div>
                    <div className="payment-role-choice">
                      <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">
                        Välj konto
                      </label>
                      <select aria-label={`Välj konto för ${setup.label.toLowerCase()}`}
                        value={selected}
                        onChange={e => {
                          setPaymentRoleDraft(setup.role, e.target.value)
                          setPaymentRoleNotice(null)
                        }}
                        disabled={paymentAccountRolesLoading || kontoplanLoading || savingThisRole}
                        className="w-full bg-white rounded-xl px-4 py-3 text-sm font-medium outline-none border border-transparent focus:border-emerald-300 transition-colors disabled:text-gray-300"
                      >
                        <option value="">
                          {setup.options.length === 0
                            ? 'Inga giltiga konton i kontoplanen'
                            : 'Välj konto'}
                        </option>
                        {setup.options.map(option => (
                          <option key={option.accountNumber} value={option.accountNumber}>
                            {paymentAccountRoleOptionLabel(option)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="payment-role-actions space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => void handleSavePaymentRole(setup.role)}
                        disabled={saveRoleState.disabled} aria-busy={saveRoleState.busy} aria-describedby={setup.role+'-save-reason'}
                        className="sl-action h-10 flex-1 rounded-xl bg-emerald-600 px-4 text-[10px] font-black uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-400"
                      >
                        {savingThisRole ? 'Sparar...' : 'Spara valt konto'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleClearPaymentRole(setup.role)}
                        disabled={clearRoleState.disabled} aria-busy={clearRoleState.busy} aria-describedby={setup.role+(sharedRoleReason ? '-save-reason' : '-clear-reason')}
                        className="sl-action h-10 rounded-xl border border-gray-200 bg-white px-4 text-[10px] font-black uppercase tracking-wider text-gray-500 transition-colors hover:bg-gray-100 disabled:opacity-40"
                      >
                        Rensa
                      </button>
                    </div>
                    <ActionReason state={saveRoleState} id={setup.role+'-save-reason'} />
                    {!sharedRoleReason && <ActionReason state={clearRoleState} id={setup.role+'-clear-reason'} />}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {taxSettings}

      {/* SIE-importhistorik */}
      <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xs font-black uppercase tracking-widest text-gray-400">SIE-importer</h2>
            <p className="text-[10px] text-gray-400 font-bold mt-1">Historik över SIE-filer som importerats till ditt konto.</p>
          </div>
          {!sieImportsLoading && sieImports.length > 0 && (
            <span className="shrink-0 text-[10px] font-black text-gray-500 bg-gray-100 rounded-full px-2.5 py-1">
              {sieImports.length} {sieImports.length === 1 ? 'import' : 'importer'}
            </span>
          )}
        </div>

        <SieUndoReviewFeedback controller={sieUndo} onRun={finishSieUndo} />
        {sieUndoNotice && <div ref={sieUndoNoticeRef} tabIndex={-1}><ResultNotice kind="warning" message={sieUndoNotice.text} /></div>}

        {sieImportsLoading ? (
          <p className="text-[11px] text-gray-400 font-bold">Laddar importhistorik...</p>
        ) : sieImportsError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[11px] font-bold text-red-600">
            {sieImportsError}
          </div>
        ) : sieImports.length === 0 ? (
          <div className="rounded-xl bg-gray-50 px-4 py-4">
            <p className="text-[11px] font-bold text-gray-500">Inga SIE-filer har importerats ännu.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sieImports.map((item) => (
              <div key={item.id} className="rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-gray-700 truncate" title={item.filename}>
                      {item.filename || 'SIE-fil'}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[10px] font-bold text-gray-400">
                      <span>Räkenskapsår: {item.fiscal_year ?? '—'}</span>
                      <span>{item.imported_count ?? item.verification_count ?? 0} {(item.imported_count ?? item.verification_count ?? 0) === 1 ? 'verifikation' : 'verifikationer'}</span>
                      {item.completed_at && (
                        <span>Importerad {new Date(item.completed_at).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' })}</span>
                      )}
                      {item.status === 'undone' && item.undone_at && (
                        <span>Ångrad {new Date(item.undone_at).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' })}</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 self-start sm:self-auto">
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                      item.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : item.status === 'undone'
                          ? 'bg-gray-100 text-gray-600 border-gray-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {item.status === 'completed' ? 'Importerad' : item.status === 'undone' ? 'Ångrad' : item.status}
                    </span>

                    {item.status === 'completed' && (
                      <SieImportUndoAction
                        key={user.id + ':' + item.id}
                        filename={item.filename || 'SIE-fil'}
                        disabled={sieUndo.busy || sieUndo.blocked}
                        onReview={() => handleUndoSieImport(item)}
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="text-[10px] text-gray-400 font-bold mt-4">
          En ångrad import ligger kvar i historiken. SoloLedger skapar automatiska rättelseverifikationer i stället för att radera bokföring.
        </p>
      </div>

      {/* Byt lösenord */}
      <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-8">
        <h2 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-6">Byt lösenord</h2>

        {passwordNotice && <ResultNotice kind={passwordNotice.type} message={passwordNotice.text} eventKey={passwordNotice} />}

        <form {...passwordAction.formProps} onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1" htmlFor="profile-new-password">Nytt lösenord</label>
            <input
              type="password" id="profile-new-password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="Minst 6 tecken"
              className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm font-medium outline-none border border-transparent focus:border-emerald-300 transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1" htmlFor="profile-confirm-password">Bekräfta nytt lösenord</label>
            <input
              type="password" id="profile-confirm-password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Upprepa lösenordet"
              className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm font-medium outline-none border border-transparent focus:border-emerald-300 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={passwordAction.state.disabled} aria-busy={passwordAction.state.busy} aria-describedby="profile-password-reason"
            className="sl-action w-full bg-gray-800 hover:bg-gray-900 text-white rounded-xl py-3 text-xs font-black uppercase tracking-widest transition-all shadow-sm disabled:opacity-50"
          >
            {passwordSaving ? 'Uppdaterar...' : 'Byt lösenord'}
          </button>
          <ActionReason state={passwordAction.state} id="profile-password-reason" />
        </form>
      </div>

      {/* Prenumerationshantering */}
      {(profile?.subscription_type === 'trial' || profile?.subscription_type === 'paid') && (
        <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-5 sm:p-8">
          <h2 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-2">Hantera prenumeration</h2>
          <p className="text-[10px] text-gray-400 font-bold mb-6">Avsluta, byt betalmetod eller se fakturahistorik via Stripes säkra kundportal.</p>

          <button
            onClick={handlePortal}
            disabled={portalLoading}
            className="w-full sm:w-auto bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl px-6 py-3 text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50"
          >
            {portalLoading ? 'Öppnar...' : 'Hantera prenumeration →'}
          </button>
          {portalNotice && <ResultNotice kind="error" message={portalNotice} />}
        </div>
      )}

    </div></>
  )
}
