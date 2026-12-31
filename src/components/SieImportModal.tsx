'use client'
import { economicActionMessages } from '@/lib/economicAction'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEconomicAction } from '@/hooks/useEconomicAction'
import ResultNotice from './ResultNotice'
import EconomicActionNotice from './EconomicActionNotice'
import { useState, useRef, useCallback, useEffect } from 'react'
import SieOpeningBalanceReview from './SieOpeningBalanceReview'
import SieVerificationReview from './SieVerificationReview'
import SieImportDialogFrame from './SieImportDialogFrame'
import { decodeSieBuffer, parseSieFile, MAX_SIE_FILE_BYTES } from '@/lib/sieParser'
import type { SieParseResult } from '@/lib/sieParser'
import { collectSieNeChartReviews } from '@/lib/neChartReview'
import { importSieBatch, SieImportError } from '@/lib/sieImport'
import type { ImportSieBatchResult } from '@/lib/sieImport'
import { canCreateTransactions, getFreeTransactionUsage } from '@/lib/subscriptionLimits'

interface SieImportModalProps {
  isOpen: boolean
  onClose: () => void
  refreshData: () => void | Promise<void>
  userId: string
  profile: {
    subscription_type: string
    subscription_end: string | null
  } | null
  onLimitReached: () => void
  onUsageChanged: () => void | Promise<void>
}

type Step = 'select' | 'parsing' | 'preview' | 'importing' | 'done'

export default function SieImportModal({
  isOpen,
  onClose,
  refreshData,
  userId,
  profile,
  onLimitReached,
  onUsageChanged
}: SieImportModalProps) {
  
  const { action, state: actionState } = useEconomicAction()
  const profileReady = useProfileContextReady()
  const [step, setStep] = useState<Step>('select')
  const [isDragging, setIsDragging] = useState(false)
  const [filename, setFilename] = useState<string>('')
  const [originalFile, setOriginalFile] = useState<File | null>(null)
  const [encoding, setEncoding] = useState<string>('')
  const [decodeWarnings, setDecodeWarnings] = useState<string[]>([])
  const [parseResult, setParseResult] = useState<SieParseResult | null>(null)
  const [importResult, setImportResult] = useState<ImportSieBatchResult | null>(null)
  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null)
  const [importErrorIsInfo, setImportErrorIsInfo] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const active = useRef(true)
  const generation = useRef(0)
  useEffect(() => {
    active.current = true
    return () => { active.current = false; generation.current += 1 }
  }, [userId])
  const importPending = useRef(false)
  const reset = () => {
    generation.current += 1
    setStep('select')
    setFilename('')
    setOriginalFile(null)
    setEncoding('')
    setDecodeWarnings([])
    setParseResult(null)
    setImportResult(null)
    setImportErrorMessage(null)
    setImportErrorIsInfo(false)
  }

  const handleClose = () => {
    if (importPending.current) return
    reset()
    onClose()
  }

  const handleFile = useCallback(async (file: File) => {
    if (importPending.current || !active.current) return
    const request = ++generation.current
    setFilename(file.name)
    setOriginalFile(null)
    setStep('parsing')
    try {
      if (file.size > MAX_SIE_FILE_BYTES) throw new Error('Filen får vara högst 4 MB.')
      const buffer = await file.arrayBuffer()
      if (!active.current || request !== generation.current) return
      const decoded = decodeSieBuffer(buffer)
      const result = parseSieFile(decoded.content, { strictImport: true })
      setEncoding(decoded.encoding)
      setDecodeWarnings(decoded.warnings.length ? ['Filens teckenkodning behöver kontrolleras.'] : [])
      setOriginalFile(file)
      setParseResult(result)
      setStep('preview')
    } catch (err) {
      if (!active.current || request !== generation.current) return
      setImportErrorMessage(
        'Filen kunde inte läsas: ' + (err instanceof Error ? err.message : 'okänt fel.')
      )
      setImportErrorIsInfo(false)
      setStep('done')
    }
  }, [])

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  const handleImport = async () => {
    if (!profileReady) return
    if (!active.current || !parseResult || !originalFile || parseResult.errors.length > 0) return
    const request = generation.current
    if (importPending.current) return
    if (!action.begin(economicActionMessages.sieImport)) return
    importPending.current = true
    setStep('importing')
    setImportErrorMessage(null)
    setImportErrorIsInfo(false)

    try {
      // Gratisgränsen gäller totalt över alla år.
      // Varje #VER i SIE-filen räknas som en riktig verifikation.
      // #IB räknas inte, eftersom den skapas separat som teknisk ingående balans.
      const currentUsage = await getFreeTransactionUsage(userId)
      if (!active.current || request !== generation.current) return
      const allowed = canCreateTransactions(
        profile ?? { subscription_type: 'free', subscription_end: null },
        currentUsage,
        parseResult.verificationCount
      )

      if (!allowed) {
        importPending.current = false
        reset()
        onLimitReached()
        return
      }

      action.sent()
      const result = await importSieBatch(originalFile, userId)
      if (!active.current || request !== generation.current) return
      action.confirm(`Importen är klar. ${result.importedCount} verifikationer importerades.`)
      setImportResult(result)
      await action.refresh(refreshData)
      if (!active.current || request !== generation.current) return
      await action.refresh(async () => { await onUsageChanged() })
      if (!active.current || request !== generation.current) return
      setStep('done')
    } catch (err) {
      if (!active.current || request !== generation.current) return
      action.fail(err instanceof SieImportError && ['VALIDATION_FAILED', 'ALREADY_IMPORTED', 'OPENING_BALANCE_EXISTS', 'OPENING_BALANCE_CONFLICT'].includes(err.code))
      if (err instanceof SieImportError) {
        setImportErrorMessage(action.current.kind === 'rejected' ? err.message : action.current.message)
        setImportErrorIsInfo(err.code === 'ALREADY_IMPORTED')
      } else {
        setImportErrorMessage(
          action.current.message
        )
        setImportErrorIsInfo(false)
      }
      setStep('preview')
    } finally { importPending.current = false; action.end() }
  }

  const hasBlockingErrors = (parseResult?.errors.length ?? 0) > 0
  const neChartReviews = parseResult ? collectSieNeChartReviews(parseResult) : []
  const hasPersonnelAccounts = !!parseResult && [...parseResult.openingBalances, ...parseResult.verifications.flatMap(v => v.transactions)].some(r => /^7[0-6]\d{2}$/.test(r.accountNumber))
  const receiptWarnings = [
    ...decodeWarnings, ...(parseResult?.warnings ?? []),
    ...neChartReviews.map(row => `NE-fördelningen behöver granskas: konto ${row.accountNumber}. ${row.reason}`),
    ...(hasPersonnelAccounts ? ['Underlaget innehåller personalrelaterade konton. Historiken bevaras, men SoloLedger bedömer inte deras skattebehandling. Deklarationsunderlaget behöver granskas separat.'] : []),
  ]

  if (!isOpen) return null

  return (
    <SieImportDialogFrame busy={step === 'importing'} onCancel={handleClose}>
      <div className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[85vh] overflow-y-auto bg-white rounded-t-[2rem] sm:rounded-[2rem] shadow-xl border border-gray-100">

        {!importResult && actionState.kind !== 'succeeded' && (step === 'importing' || (step === 'preview' && importErrorMessage)) && <EconomicActionNotice state={actionState} />}
        {/* ── HEADER ── */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-gray-100 p-6 sm:p-8 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wide text-sky-500">SIE-import</p>
            <h2 className="text-xl font-black text-gray-800">Importera bokföring</h2>
          </div>
          <button
            disabled={step === 'importing'}
            onClick={handleClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-300 hover:text-gray-600 hover:bg-gray-50 transition-colors text-lg font-bold"
            aria-label="Stäng"
          >
            ✕
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <ol className="sie-steps" aria-label="Importsteg">{['Välj fil','Granska','Importerar','Kvitto'].map((label,i)=><li key={label} aria-current={i === (step === 'select' || step === 'parsing' ? 0 : step === 'preview' ? 1 : step === 'importing' ? 2 : 3) ? 'step' : undefined}>{i+1}. {label}</li>)}</ol>

          {/* ── STEG 1: VÄLJ FIL ── */}
          {step === 'select' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".se,.sie"
                onChange={handleFileInputChange}
                className="hidden"
              />
            <button
              type="button"
              aria-label="Välj SIE-fil"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`w-full rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-sky-400 bg-sky-50'
                  : 'border-gray-200 hover:border-sky-300 hover:bg-gray-50'
              }`}
            >
              <span className="block text-3xl mb-3" aria-hidden="true">📄</span><span className="choose-file block font-semibold">Välj SIE-fil</span>
              <span className="block font-bold text-gray-700 mb-1">
                Släpp din SIE-fil här eller använd Välj SIE-fil
              </span>
              <span className="block text-sm text-gray-400">
                Stöder .se och .sie-filer (SIE Typ 4)
              </span>
            </button>
            </>
          )}

          {/* ── PARSAR ── */}
          {step === 'parsing' && (
            <div className="py-16 text-center">
              <div className="w-8 h-8 mx-auto mb-4 border-[3px] border-sky-200 border-t-sky-500 rounded-full animate-spin" />
              <p className="font-bold text-gray-500">Läser {filename}...</p>
            </div>
          )}

          {/* ── STEG 2: FÖRHANDSGRANSKNING ── */}
          {step === 'preview' && parseResult && (
            <div className="space-y-6">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wide text-gray-400 mb-1">Fil</p>
                <p className="font-bold text-gray-700">{filename}</p>
              </div>

              {/* Statgrid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <StatCard label="Företag" value={parseResult.companyName ?? '–'} />
                <StatCard label="Org.nr" value={parseResult.orgNr ?? '–'} />
                <StatCard label="Räkenskapsår" value={parseResult.year ? String(parseResult.year) : '–'} />
                <StatCard label="Verifikationer" value={String(parseResult.verificationCount)} />
                <StatCard label="Konton" value={String(parseResult.accountCount)} />
                <StatCard label="Kodning" value={encoding.toUpperCase()} />
              </div>

              {parseResult.errors.length === 0 && <SieOpeningBalanceReview parsed={parseResult} />}
              {parseResult.errors.length === 0 && <SieVerificationReview parsed={parseResult} />}
              {hasPersonnelAccounts && <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Underlaget innehåller personalrelaterade konton. Historiken bevaras, men SoloLedger bedömer inte deras skattebehandling. Deklarationsunderlaget behöver granskas separat.</p>}
              {/* Fel (blockerande) */}
              {parseResult.errors.length > 0 && (
                <MessageList
                  tone="error"
                  title={`${parseResult.errors.length} fel hittades – importen är blockerad`}
                  items={parseResult.errors}
                />
              )}

              {/* Varningar (icke-blockerande) */}
              {(parseResult.warnings.length > 0 || decodeWarnings.length > 0) && (
                <MessageList
                  tone="warning"
                  title={`${parseResult.warnings.length + decodeWarnings.length} varningar`}
                  items={[...decodeWarnings, ...parseResult.warnings]}
                />
              )}

              {neChartReviews.length > 0 && (
                <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 break-words">
                  <p className="font-bold">NE-fördelningen behöver granskas efter import</p>
                  <p className="mt-2">Filen använder konton som kan ha olika betydelse i BAS K1 och vanlig BAS. Kontonummer, kontonamn eller en momssats på 0 % räcker inte för att säkert avgöra rätt NE-ruta.</p>
                  <ul className="my-2 list-disc space-y-2 pl-5">
                    {neChartReviews.map(row => <li key={row.accountNumber}><span className="font-bold">Konto {row.accountNumber}: </span>{row.reason}</li>)}
                  </ul>
                  <p>Importen ändrar inte konton eller belopp för att lösa detta. Granska fördelningen mellan NE-rutorna före deklaration.</p>
                </div>
              )}

              {parseResult.errors.length === 0 && parseResult.warnings.length === 0 && decodeWarnings.length === 0 && neChartReviews.length === 0 && !hasPersonnelAccounts && (
                <p className="text-sm text-emerald-600 font-bold">
                  ✓ Filen ser bra ut — inga fel eller varningar.
                </p>
              )}

              {/* Info/redan-importerad-meddelande om ett tidigare försök stötte på det */}
              {importErrorMessage && (
                <MessageList
                  tone={importErrorIsInfo ? 'info' : 'error'}
                  title={importErrorIsInfo ? 'Redan importerad' : 'Importbesked'}
                  items={[importErrorMessage]}
                />
              )}

              {importErrorMessage && !importErrorIsInfo && <p className="text-sm text-slate-700" role="status">Vid oklart importutfall: kontrollera importhistoriken i Profil innan ett nytt försök. Använd samma oförändrade originalfil. Importera inte en ändrad kopia för att försöka igen.</p>}
              <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-slate-100 bg-white py-3 sm:flex-row">
                <button
                  onClick={reset}
                  className="flex-1 h-12 rounded-2xl bg-gray-50 hover:bg-gray-100 text-gray-500 font-black text-sm transition-colors"
                >
                  Välj annan fil
                </button>
                <button
                  onClick={handleImport}
                  disabled={hasBlockingErrors || !profileReady}
                  title={hasBlockingErrors ? 'Åtgärda felen i källfilen och försök igen' : undefined}
                  className={`flex-1 h-12 rounded-2xl font-black text-sm transition-colors ${
                    hasBlockingErrors
                      ? 'bg-gray-100 text-gray-300 cursor-not-allowed'
                      : 'bg-sky-500 hover:bg-sky-600 text-white'
                  }`}
                >
                  Importera {parseResult.verificationCount} {parseResult.verificationCount === 1 ? 'verifikation' : 'verifikationer'}
                </button>
              </div>
            </div>
          )}

          {/* ── STEG 3: IMPORTERAR ── */}
          {step === 'importing' && (
            <div className="py-16 text-center">
              <div className="w-8 h-8 mx-auto mb-4 border-[3px] border-sky-200 border-t-sky-500 rounded-full animate-spin" />
              <p className="font-bold text-gray-500">Importerar bokföring...</p>
              <p className="text-xs text-gray-400 mt-1">Vänta på kvittot. Stängning är spärrad medan importen behandlas; ett anrop kan inte avbrytas här.</p>
            </div>
          )}

          {/* ── RESULTAT ── */}
          {step === 'done' && (
            <div className="space-y-6">
              {importResult ? (
                <>
                  <div data-sie-import-receipt>
                    <ResultNotice kind={actionState.kind === 'refresh_failed' ? 'warning' : receiptWarnings.length ? 'info' : 'success'} receipt busy={actionState.busy}
                      message={`Importen är klar. ${importResult.importedCount} av ${importResult.verificationCount} verifikationer importerade.${importResult.openingBalanceImported ? ' Dessutom skapades en extra teknisk verifikation för ingående balans (IB).' : ''}${actionState.kind === 'refresh_failed' ? ' Visningen kunde inte uppdateras. Läs in uppgifterna igen. Du behöver inte importera filen igen.' : ''}`} />
                  </div>
                  {receiptWarnings.length > 0 && <MessageList tone="warning" title="Kontroller efter import" items={receiptWarnings} />}
                  <button
                    onClick={handleClose}
                    className="w-full h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm transition-colors"
                  >
                    Stäng
                  </button>
                </>
              ) : (
                <>
                  <MessageList
                    tone="error"
                    title="Filen kunde inte importeras"
                    items={[importErrorMessage ?? 'Ett okänt fel uppstod.']}
                  />
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={reset}
                      className="flex-1 h-12 rounded-2xl bg-gray-50 hover:bg-gray-100 text-gray-500 font-black text-sm transition-colors"
                    >
                      Försök igen
                    </button>
                    <button
                      onClick={handleClose}
                      className="flex-1 h-12 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-sm transition-colors"
                    >
                      Stäng
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      </div>
    </SieImportDialogFrame>
  )
}

// ── Delkomponenter ──────────────────────────────────────────

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-gray-50 border border-gray-100 p-4">
      <p className="text-[9px] font-black uppercase tracking-wide text-gray-400 mb-0.5">{label}</p>
      <p className="font-bold text-gray-700 text-sm truncate">{value}</p>
    </div>
  )
}

function MessageList({
  tone,
  title,
  items,
}: {
  tone: 'error' | 'warning' | 'info'
  title: string
  items: string[]
}) {
  const styles = {
    error: 'bg-red-50 border-red-100 text-red-500',
    warning: 'bg-amber-50 border-amber-100 text-amber-600',
    info: 'bg-sky-50 border-sky-100 text-sky-600',
  }[tone]

  return (
    <div className={`rounded-2xl border p-4 ${styles}`}>
      <p className="text-[10px] font-black uppercase tracking-wide mb-2">{title}</p>
      <ul className="space-y-1 max-h-40 overflow-y-auto text-xs font-medium pr-1">
        {items.map((item, i) => (
          <li key={i} className="leading-snug">• {item}</li>
        ))}
      </ul>
    </div>
  )
}
