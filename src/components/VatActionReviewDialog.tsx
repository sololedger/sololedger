'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { VatReviewDraft } from '@/lib/vatActionReview'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'

const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function VatActionReviewDialog({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: VatReviewDraft
  busy: boolean
  onBack: () => void
  onConfirm: () => Promise<void>
}) {
  const profileReady = useProfileContextReady()
  const busy = requestedBusy

  const id = useId(), dialog = useRef<HTMLDialogElement>(null), confirming = useRef(false)
  const { server: r } = draft
  useEffect(() => {
    const element = dialog.current, previous = draft.returnFocus ?? document.activeElement
    element?.showModal(); element?.querySelector('h2')?.focus()
    return () => { element?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus() }
  }, [draft.returnFocus])
  const back = () => { if (!busy && !confirming.current) onBack() }
  async function confirm() {
    if (busy || confirming.current) return
    confirming.current = true
    try { await onConfirm() } finally { confirming.current = false }
  }
  const title = r.action==='close'?'Granska momsavslut':r.action==='settle'?'Granska momshändelse':'Granska överföring'
  const confirmLabel = r.action==='close'?'Bekräfta och stäng momsperiod':r.action==='settle'?'Bekräfta och bokför momshändelse':'Bekräfta och bokför överföring'

  return <dialog ref={dialog} aria-labelledby={id + '-title'} aria-describedby={id + '-intro'}
    onCancel={event => { event.preventDefault(); back() }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const first = buttons[0], last = buttons[buttons.length - 1]
      if (!first) { event.preventDefault(); event.currentTarget.querySelector('h2')?.focus(); return }
      const active = document.activeElement
      if (event.shiftKey && (active === first || !buttons.some(button => button === active))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (active === last || !buttons.some(button => button === active))) { event.preventDefault(); first.focus() }
    }}
    className="m-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:w-[calc(100%-2rem)] sm:p-7">
    <header className="border-b border-slate-100 pb-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Kontrollera innan du bekräftar</p>
      <h2 id={id + '-title'} tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">{title}</h2>
      <p id={id + '-intro'} className="mt-2 text-sm text-slate-600">Kontrollera momsperioden, datumet, beloppet och vad som händer när du bekräftar.</p>
    </header>
    <VatActionReviewDialogBody draft={draft} />
    <footer className="sticky -bottom-4 mt-4 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pb-1 pt-4 sm:static sm:flex-row sm:justify-end">
      <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Åtgärden pågår…' : confirmLabel}</button>
    </footer>
  </dialog>
}

export function VatActionReviewDialogBody({draft}:{draft:VatReviewDraft}){
 const r=draft.server,refund=r.action==='close'?r.amount<0:r.direction==='vat_credit'||String(r.direction).startsWith('tax_account_to_')
 const details=[['Momsperiod',r.period?formatIsoDateSv(r.period.start)+' – '+formatIsoDateSv(r.period.end):'Utan periodkoppling'],['Bokföringsdatum',formatIsoDateSv(r.date)],['Belopp',money(Math.abs(r.amount))+' kr'],...(r.counter_account?[['Motkonto',r.counter_account+' · '+(BAS_ACCOUNT_HELP[r.counter_account]??'Kontrollerat betalningskonto')]]:[])]
 return <><dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">{details.map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}</dl>
 {r.information&&r.period&&<dl className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-emerald-50 p-4 text-sm">{(r.action==='close'?[['Journalens momsnetto',r.information.total],['Deklarationens hela kronor',r.information.registered],['Öresavrundning',r.information.remaining]]:[['Periodens belopp',r.information.total],['Tidigare registrerat',r.information.registered],['Kvar före denna åtgärd',r.information.remaining]]).map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 font-bold tabular-nums">{money(Number(value))} kr</dd></div>)}</dl>}
 <section aria-label="Ekonomisk påverkan" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"><h3 className="font-bold">Ekonomisk påverkan</h3><p className="mt-2">{r.action==='close'?(r.transaction_created?'Periodens momskonton omförs enligt konteringen nedan. '+(r.amount===0?'Nettot är noll, men kontosaldona kräver en verklig omföringsverifikation.':refund?'Momsfordran redovisas på 2650.':'Momsskulden redovisas på 2650.'):'Momsperioden stängs utan bokföringsverifikation efter avstämning av nollsaldot. Om perioden har momsaktivitet måste hela verifikationer ha stämts av parvis. Inget verifikationsnummer används.')+' Ingen momsdeklaration skickas och inga pengar flyttas.':r.action==='settle'?(refund?'Skatteverkets kreditering bokförs: momsfordran på 2650 regleras mot 2012.':'Skatteverkets dragning bokförs: momsskulden på 2650 regleras mot 2012.')+' Ingen banköverföring, ny kostnad eller ny fakturamoms bokförs.':(refund?'Den redan inträffade överföringen från skattekontot bokförs mot det granskade motkontot.':'Den redan inträffade inbetalningen till skattekontot bokförs mot det granskade motkontot.')+' Pengaflytten är separat från momshändelsen. Ingen ny kostnad eller moms bokförs och SoloLedger genomför ingen banköverföring.'}</p>{r.action==='close'&&<p className="mt-2">Efter stängning spärras vanlig momsrelaterad bokföring i perioden enligt befintliga regler.</p>}</section>
 {r.action==='close'&&r.journal_rows.some(row=>row.account_number==='3740')&&<p className="mt-3 text-sm text-slate-600">Öresavrundningen påverkar resultatet. Kontrollera eventuell granskningsvarning i NE-rapporten innan deklarationen fylls i.</p>}
 {r.transaction_created&&<><h3 className="mt-6 font-bold">Så bokförs det</h3><table className="mt-2 w-full table-fixed text-sm"><caption className="sr-only">Serverns beräknade journalrader och totalsummor</caption><thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500"><th className="w-1/2 py-2 font-medium">Konto</th><th className="py-2 text-right font-medium">Debet</th><th className="py-2 text-right font-medium">Kredit</th></tr></thead><tbody>{r.journal_rows.map((row,index)=><tr key={index} className="border-b border-slate-100 align-top"><td className="py-3 pr-2"><span className="font-semibold tabular-nums">{row.account_number}</span><span className="mt-0.5 block break-words text-xs text-slate-500">{row.account_number==='3740'?'Öres- och kronutjämning':BAS_ACCOUNT_HELP[row.account_number]??'Kontrollerat bokföringskonto'}</span></td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.debit===0?'—':money(row.debit)+' kr'}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.credit===0?'—':money(row.credit)+' kr'}</td></tr>)}</tbody><tfoot><tr className="font-bold"><th className="py-3 text-left">Summa</th><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_debit)} kr</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_credit)} kr</td></tr></tfoot></table></>}
 </>
}
