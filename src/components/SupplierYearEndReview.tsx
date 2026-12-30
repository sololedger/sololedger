'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { ReviewedSupplierDraft } from '@/lib/supplierYearEndReview'

const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function SupplierYearEndReview({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: ReviewedSupplierDraft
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
  const title = r.action==='book'?'Granska bokslutsskuld':r.action==='pay'?'Granska betalning':r.action==='undo_payment'?'Granska betalningsångring':'Granska makulering'
  const confirmLabel = r.action==='book'?'Bekräfta och bokför bokslutsskuld':r.action==='pay'?'Bekräfta och bokför betalning':r.action==='undo_payment'?'Bekräfta och ångra betalning':'Bekräfta och makulera skuld'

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
      <p id={id + '-intro'} className="mt-2 text-sm text-slate-600">Kontrollera fakturauppgifterna och vad som händer när du bekräftar.</p>
    </header>
    <SupplierYearEndReviewBody draft={draft} />
    <footer className="sticky -bottom-4 mt-4 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pb-1 pt-4 sm:static sm:flex-row sm:justify-end">
      <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Åtgärden pågår…' : confirmLabel}</button>
    </footer>
  </dialog>
}

export function SupplierYearEndReviewBody({draft}:{draft:ReviewedSupplierDraft}) {
  const {server:r}=draft,i=r.invoice,reverse=r.action==='undo_payment'||r.action==='cancel'
  const details=[['Leverantör',i.supplier_name],['Organisationsnummer',i.supplier_identity],['Fakturanummer',i.invoice_number],['Fakturadatum',formatIsoDateSv(i.invoice_date)],['Mottagningsdatum',formatIsoDateSv(i.received_date)],['Bokslutsår',String(i.fiscal_year)],['Bokföringsdatum',formatIsoDateSv(r.date)],['Momssats',i.vat_rate+' %'],['Momsavdrag',i.deduction==='full'?'Fullt momsavdrag':'Inget momsavdrag'],['Bilaga',r.action==='book'?draft.file?.name??'Valt fakturaunderlag':'Sparat fakturaunderlag'],...(r.action==='pay'?[['Betalningskonto','1930 · Företagskonto']]:[]),...(reverse?[['Originalverifikation','VER-'+r.original_ver_nr],['Orsak',String(r.input.reason)]]:[])]
  return <>
    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">{details.map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}</dl>
    <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50 p-4 text-sm sm:grid-cols-3">
      {[['Fakturabelopp',i.gross_amount],['Moms på fakturan',i.invoice_vat],['Avdragsgill moms',i.deductible_vat]].map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 font-bold tabular-nums">{money(Number(value))} kr</dd></div>)}
    </dl>
    <section className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950" aria-label="Ekonomisk påverkan"><h3 className="font-bold">Ekonomisk påverkan</h3>
      <p className="mt-2">{r.action==='book'?'Kostnad, eventuell avdragsgill moms och leverantörsskuld bokförs den 31 december. Fakturan är fortfarande obetald. Bankkontot påverkas inte.':r.action==='pay'?'Leverantörsskulden på 2440 minskar och företagskontot 1930 minskar med hela fakturabeloppet. Ingen ny kostnad eller moms bokförs.':r.action==='undo_payment'?'Originalverifikationen VER-'+r.original_ver_nr+' bevaras. En korrigerande bokning på betalningens ursprungsdatum vänder originalets kontering. Skulden återställs som obetald och det bokförda banksaldot återställs. Det här flyttar inga pengar på banken.':'Originalverifikationen VER-'+r.original_ver_nr+' bevaras. En korrigerande bokning på bokslutsbokningens ursprungsdatum vänder originalets kostnad, eventuell avdragsgill moms och leverantörsskuld. Inga pengar flyttas och ingen historik raderas.'}</p>
    </section>
    <h3 className="mt-6 font-bold">{reverse?'Korrigerande kontering':'Så bokförs det'}</h3>
    <table className="mt-2 w-full table-fixed text-sm"><caption className="sr-only">Serverns beräknade journalrader och totalsummor</caption>
      <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500"><th className="w-1/2 py-2 font-medium">Konto</th><th className="py-2 text-right font-medium">Debet</th><th className="py-2 text-right font-medium">Kredit</th></tr></thead>
      <tbody>{r.journal_rows.map((row,index)=><tr key={index} className="border-b border-slate-100 align-top"><td className="py-3 pr-2"><span className="font-semibold tabular-nums">{row.account_number}</span><span className="mt-0.5 block break-words text-xs text-slate-500">{row.account_name}</span></td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.debit===0?'—':money(row.debit)+' kr'}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.credit===0?'—':money(row.credit)+' kr'}</td></tr>)}</tbody>
      <tfoot><tr className="font-bold"><th className="py-3 text-left">Summa</th><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_debit)} kr</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_credit)} kr</td></tr></tfoot>
    </table>
  </>
}
