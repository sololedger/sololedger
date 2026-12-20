'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import OverviewCards, { type OverviewCardsProps } from './OverviewCards'
import { WithdrawalCardContent, useWithdrawalDate } from './WithdrawalCard'
import { useWithdrawal } from '@/hooks/useWithdrawal'
import { withdrawalAnnualRate } from '@/lib/withdrawalAssessment'
import { calculateDashboard, type DashboardBalances } from '@/lib/calculations'
import type { MomsBreakdown } from '@/lib/accountingService'
import type { ResultClosingReview } from '@/lib/resultClosingReview'
import ResultClosingNotice from './ResultClosingNotice'
import WithdrawalPage from './WithdrawalPage'

type Props = Omit<OverviewCardsProps, 'data' | 'taxRate' | 'withdrawal'> & {
  taxControlTarget: HTMLElement | null
  taxSettingsOnly?: boolean
  taxYears?: number[]
  resultClosingReview?: ResultClosingReview
  owner: string; refreshKey: unknown; balances: DashboardBalances; bankSaldo: number; momsBreakdown: MomsBreakdown
  onOpenVat?: () => void; onOpenNe?: () => void
  historySession?: number | null
  onOpenWithdrawal?: () => void
  onBackFromWithdrawal?: () => void
}

export default function DashboardOverview(props: Props) {
  const asOf = useWithdrawalDate()
  return <DashboardSession key={`${props.owner}:${asOf}`} {...props} asOf={asOf} />
}

function DashboardSession({ owner, historySession = null, refreshKey, balances, bankSaldo, momsBreakdown, onOpenVat, onOpenNe, onOpenWithdrawal, onBackFromWithdrawal, taxControlTarget, taxSettingsOnly = false, taxYears = [], resultClosingReview, asOf, ...cards }: Props & { asOf: string }) {
  // One read/save lifecycle for both cards: conflicts and failed reads mask both.
  const model = useWithdrawal(owner, asOf, refreshKey)
  const loaded = model.data
  // Choosing an income year in Profile must not switch the bookkeeping/report year.
  const [taxYear, setTaxYear] = useState<number | null>(null)
  const editorYear = taxYear ?? cards.selectedYear
  const [notice, setNotice] = useState<{ year: number; text: string } | null>(null)
  const restoreFocus = useRef(false)
  const focusWithdrawalEntry = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !restoreFocus.current) return
    restoreFocus.current = false
    button.focus()
  }, [])
  if (onBackFromWithdrawal) return <WithdrawalPage owner={owner} historySession={historySession} model={model} asOf={asOf} onBack={() => { restoreFocus.current = true; onBackFromWithdrawal() }} onOpenVat={onOpenVat} onOpenNe={onOpenNe} />
  const rate = loaded ? withdrawalAnnualRate(loaded.assessment.facts, cards.selectedYear) : null
  const data = calculateDashboard(balances, rate ?? 0, momsBreakdown, resultClosingReview)
  data.bankSaldo = bankSaldo
  const editorRate = loaded ? withdrawalAnnualRate(loaded.assessment.facts, editorYear) : null
  const income = loaded?.assessment.facts.find(f => f.key === `income:${editorYear}`)?.value
  const persisted = loaded?.assessment.facts.some(f => (f.key === `rate:${editorYear}` || f.key === `income:${editorYear}`) && typeof f.value.rate === 'number') ?? false
  const final = income?.finalOre !== null && income?.finalOre !== undefined
  const years = [...new Set([Number(asOf.slice(0, 4)), cards.selectedYear, editorYear, ...taxYears,
    ...(loaded?.assessment.facts ?? []).flatMap(fact => /^(rate|income):\d{4}$/.test(fact.key) ? [Number(fact.key.split(':')[1])] : []),
  ])].sort((a, b) => b - a)
  return <>
    {!taxSettingsOnly && <ResultClosingNotice review={resultClosingReview} />}
    {taxControlTarget && createPortal(<>
      <label className="mb-4 flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-700">
        Inkomstår
        <select value={editorYear} onChange={event => setTaxYear(Number(event.target.value))}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 focus-visible:outline-2 focus-visible:outline-emerald-700">
          {years.map(year => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      {loaded && editorRate !== null ? <AnnualRateEditor key={`${editorYear}:${loaded.snapshot.revision?.id ?? 'default'}:${loaded.snapshot.signature}`}
      model={model} year={editorYear} asOf={asOf} rate={editorRate} final={final} persisted={persisted}
      notice={notice?.year === editorYear ? notice.text : ''} onNotice={text => setNotice({ year: editorYear, text })} />
        : model.error ? <div role="alert" className="text-sm text-red-800"><p>{model.error}</p><button type="button" className="min-h-11 rounded underline focus-visible:outline-2 focus-visible:outline-emerald-700" onClick={() => void model.reload()}>Försök igen</button></div>
        : <p role="status" className="text-sm text-slate-600">Årsprocenten visas när uttagsunderlaget har laddats.</p>}
    </>, taxControlTarget)}
    {!taxSettingsOnly && <OverviewCards {...cards} data={data} taxRate={rate}
    withdrawal={<WithdrawalCardContent model={model} asOf={asOf} annualRateInCard onOpenVat={onOpenVat} onOpenNe={onOpenNe} onOpenPage={onOpenWithdrawal} pageButtonRef={focusWithdrawalEntry} />} />}
  </>
}

export function TaxSettingsSection({ onTarget, onOpenWithdrawal, focusRequest = 0, onFocusComplete }: {
  onTarget: (target: HTMLDivElement | null) => void
  onOpenWithdrawal?: () => void
  focusRequest?: number
  onFocusComplete?: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!focusRequest || !heading.current) return
    // Let the existing editor portal mount before calculating the scroll position.
    const frame = requestAnimationFrame(() => {
      if (!heading.current) return
      heading.current.focus({ preventScroll: true })
      heading.current.closest('section')?.scrollIntoView({ block: 'start' })
      onFocusComplete?.()
    })
    return () => cancelAnimationFrame(frame)
  }, [focusRequest, onFocusComplete])
  return <section aria-label="Skatteinställningar" className="scroll-mt-6 rounded-[2rem] border border-gray-100 bg-white p-5 shadow-sm sm:p-8">
    <h2 ref={heading} tabIndex={-1} className="mb-6 rounded text-sm font-black uppercase tracking-widest text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">Skatteinställningar</h2>
    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
      Din uppskattade procent för skatt och egenavgifter används i årets skatteexempel och i Säkert uttag.
      Det är en uppskattning, inte en beräkning av din faktiska skatt.
    </p>
    <div ref={onTarget} className="mt-4" />
    <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
      Spara ändrar bara valt års procent och skapar en ny version av uttagsunderlaget. Andra års inställningar och tidigare versioner behålls.
      Inga bokföringsposter eller uppgifter hos Skatteverket ändras.
    </p>
    {onOpenWithdrawal && <button type="button" onClick={onOpenWithdrawal}
      className="mt-2 min-h-11 rounded text-sm font-semibold text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700">
      Visa uttagsbedömning och historik
    </button>}
  </section>
}

function AnnualRateEditor({ model, year, asOf, rate, final, persisted, notice, onNotice }: {
  model: ReturnType<typeof useWithdrawal>; year: number; asOf: string; rate: number; final: boolean; persisted: boolean; notice: string; onNotice: (text: string) => void
}) {
  const [draft, setDraft] = useState(rate)
  const dirty = draft !== rate
  const supportedYear = Number.isInteger(year) && year >= 1900 && year <= Number(asOf.slice(0, 4))
  async function save() {
    const loaded = model.data
    if (!loaded || (!dirty && persisted) || !supportedYear) return
    onNotice('')
    try {
      const key = `rate:${year}`
      await model.save([...loaded.assessment.facts.filter(f => f.key !== key), { key, value: { rate: draft } }])
    } catch (e) { onNotice(e instanceof Error ? e.message : 'Årsprocenten kunde inte sparas.') }
  }
  return <div className="max-w-full">
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <label className="flex min-w-0 flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-slate-700">Skatt och egenavgifter</span>
        <input aria-label={`Uppskattad skatt och egenavgifter för ${year}`} className="min-h-11 w-36 accent-emerald-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700" type="range" min={25} max={55} step={1} value={draft}
          disabled={model.saving || !supportedYear} onChange={e => { setDraft(Number(e.target.value)); onNotice('') }} />
        <span className="text-sm font-semibold text-emerald-800 tabular-nums whitespace-nowrap" title={`Årsprocent för ${year}`}>{persisted ? `Sparad: ${rate} %` : `Ej sparad: ${rate} %`}</span>
      </label>
      {(dirty || !persisted || model.saving) && <button type="button" className="min-h-11 rounded-lg bg-emerald-700 text-white px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
        disabled={(!dirty && persisted) || model.saving || !supportedYear} onClick={() => void save()} aria-label={`Spara årsprocent för ${year}`}>
        {model.saving ? 'Sparar…' : 'Spara'}
      </button>}
    </div>
    <p className="mt-2 text-sm text-slate-600">Reglaget är ett utkast tills du väljer Spara. Beräkningarna använder den sparade procentsatsen, eller standardprocenten om ingen är sparad.</p>
    {!persisted && <p className="text-xs text-slate-600 mt-1 max-w-sm">Standardprocent: {rate} % (inte sparad)</p>}
    {dirty && <p className="text-xs text-amber-800 mt-1 max-w-sm" role="status">Osparad ändring: {draft} %. Beloppen använder fortfarande {rate} %.</p>}
    {final && <p className="text-xs mt-1 max-w-sm">Slutlig skatt finns för {year}. Procenten gäller bara skatteexemplet; Säkert uttag använder det sparade slutliga nettobeskedet.</p>}
    {!supportedYear && <p className="text-xs mt-1 max-w-sm">Årsprocent kan sparas till och med innevarande inkomstår.</p>}
    {notice && <p className="text-xs text-red-800 mt-1 max-w-sm" role="alert">{notice}</p>}
  </div>
}
