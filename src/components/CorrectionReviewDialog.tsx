'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { ReviewedCorrectionDraft } from '@/hooks/useCorrectionReview'
import { correctionYearImpact } from '@/lib/correctionReview'

const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
const accountName = (number: string) => BAS_ACCOUNT_HELP[number] ?? 'Kontonamn saknas i kontohjälpen'

export default function CorrectionReviewDialog({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: ReviewedCorrectionDraft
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
  const impacts = correctionYearImpact(r)
  const needsReview = impacts.some(y => y.result.warnings.length > 0)
  return <dialog ref={dialog} aria-labelledby={id + '-title'} aria-describedby={id + '-intro'}
    onCancel={event => { event.preventDefault(); back() }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), summary')).filter(e => e.getClientRects().length > 0)
      const first = controls[0], last = controls[controls.length - 1]
      if (!first) { event.preventDefault(); event.currentTarget.querySelector('h2')?.focus(); return }
      const active = document.activeElement
      if (event.shiftKey && (active === first || !controls.some(e => e === active))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (active === last || !controls.some(e => e === active))) { event.preventDefault(); first.focus() }
    }}
    className="m-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:w-[calc(100%-2rem)]">
    <div className="flex max-h-[92dvh] flex-col">
      <header className="shrink-0 border-b border-slate-100 px-4 py-3 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Kontrollera innan du bokför</p>
        <h2 id={id + '-title'} tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">Granska rättelse</h2>
      </header>
      <div data-correction-scroll className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
        <p id={id + '-intro'} className="text-sm text-slate-600">{r.bookings.length === 2 ? 'Två nya rättelseverifikationer' : 'En ny rättelseverifikation'}. Originalhistoriken bevaras. Inga pengar flyttas.</p>
        {r.bookings.map((b, index) => <section key={b.original.id} aria-label={'Rättelsekontering ' + (index + 1)}>
          <h3 className="font-bold">{index === 0 ? 'Rättar VER-' : 'Rättar vändning VER-'}{b.original_ver}</h3>
          <p className="mt-1 break-words text-sm text-slate-600">{b.original.description}</p>
          <dl className="mt-2 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-slate-500">Originaldatum</dt><dd>{formatIsoDateSv(b.original.date)}</dd></div><div><dt className="text-xs text-slate-500">Rättelsedatum</dt><dd className="font-semibold">{formatIsoDateSv(b.date)}</dd></div></dl>
          <table className="mt-2 w-full table-fixed text-sm"><thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="w-[44%] py-2 text-left">Konto</th><th className="py-2 text-right">Debet</th><th className="py-2 text-right">Kredit</th></tr></thead>
            <tbody>{b.rows.map(row => <tr key={row.original_row_id} className="border-b border-slate-100 align-top"><td className="py-2 pr-2"><span className="font-semibold">{row.account_number}</span><span className="block break-words text-xs text-slate-600">{accountName(row.account_number)}</span></td><td className="py-2 text-right tabular-nums [overflow-wrap:anywhere]">{row.debit === 0 ? '—' : money(row.debit)}</td><td className="py-2 text-right tabular-nums [overflow-wrap:anywhere]">{row.credit === 0 ? '—' : money(row.credit)}</td></tr>)}</tbody>
            <tfoot><tr className="font-bold"><th className="py-2 text-left">Summa</th><td className="py-2 text-right tabular-nums [overflow-wrap:anywhere]">{money(b.debit)}</td><td className="py-2 text-right tabular-nums [overflow-wrap:anywhere]">{money(b.credit)}</td></tr></tfoot>
          </table>
        </section>)}
        <section className="rounded-xl bg-slate-50 p-3 text-sm" aria-label="Ekonomisk påverkan per år"><h3 className="font-bold">Ekonomisk påverkan per år</h3>
          <table className="mt-1 w-full text-sm"><thead><tr className="text-xs text-slate-500"><th className="py-1 text-left">År</th><th className="py-1 text-right">Ändrat bokfört resultat</th></tr></thead><tbody>{impacts.map(y => <tr key={y.year} className="border-t border-slate-200"><th className="py-2 text-left font-medium">{y.year}{Object.keys(y.balances).length === 0 && <span className="block text-xs font-normal text-slate-500">Ingen ny bokföring</span>}</th><td className="py-2 text-right font-semibold tabular-nums">{money(y.result.bokfortResultat)}</td></tr>)}</tbody></table>
        </section>
        {needsReview && <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Deklarationsklassningen behöver separat kontroll. Inga deklarationsbelopp uppskattas.</p>}
        {r.context.periods.length > 0 && <div className="text-xs text-slate-600"><h3 className="font-semibold">Berörda momsperioder</h3>{r.context.periods.map(p => <p key={p.id} className={p.status === 'open' ? '' : 'font-semibold text-amber-900'}>{formatIsoDateSv(p.period_start)}–{formatIsoDateSv(p.period_end)} · {p.status === 'open' ? 'Öppen' : p.status}</p>)}</div>}
        <details className="rounded-lg border border-slate-200 text-sm"><summary className="cursor-pointer rounded-lg px-3 py-2 font-semibold text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">Kontoförändringar och detaljer</summary>
          <div className="space-y-3 border-t border-slate-100 p-3 text-slate-600">
            {impacts.map(y => <section key={y.year}><h4 className="font-semibold text-slate-900">Kontoförändringar {y.year}</h4>{Object.entries(y.balances).map(([a, v]) => <p key={a} className="break-words">{a} · {accountName(a)}: ändrat debetsaldo {money(v)}.</p>)}{Object.keys(y.balances).length === 0 && <p>Originalets historik bevaras. Ingen ny journal bokförs detta år.</p>}</section>)}
            <p>Huvudrättelsen får det senare av serverns dagens datum och originaldatumet. En kopplad vändning rättas på sitt eget datum. Ett tidigare års rapport ändras inte av bokföring ett senare år.</p>
            <p>Debet ökar kontots debetsaldo och kredit minskar det. Resultat, balans och moms följer befintlig rapportklassning. Rättelsen ändrar inte i sig fakturors betalningsstatus. Osäkert deklarationsunderlag behöver granskas separat.</p>
            {r.bookings.map(b => <section key={b.original.id}><h4 className="font-semibold text-slate-900">Journaltexter · rättelse av VER-{b.original_ver}</h4>{b.rows.map(row => <p key={row.original_row_id} className="break-words">{row.account_number} · {row.description}</p>)}</section>)}
          </div>
        </details>
      </div>
      <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
        <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
        <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Bokföring pågår…' : 'Bekräfta och bokför rättelse'}</button>
      </footer>
    </div>
  </dialog>
}
