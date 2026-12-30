'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { CustomerInvoiceReviewBody } from './CustomerInvoiceReview'
import type { ReviewedReceivablesDraft } from '@/lib/customerInvoiceReview'

const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'

export default function CustomerInvoiceBatchReview({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: ReviewedReceivablesDraft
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
      <h2 id={id + '-title'} tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">Granska kundfordringar</h2>
      <p id={id + '-intro'} className="mt-2 text-sm text-slate-600">Kontrollera exakt vilka fakturor som ingår. Varje faktura bokförs individuellt med egen verifikation. Vid avvikelse eller osäkert resultat stoppas listan; redan bekräftade bokningar behålls.</p>
    </header>
    <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50 p-4 text-sm sm:grid-cols-3">
      <div><dt>Antal fakturor</dt><dd className="mt-1 font-bold">{r.items.length}</dd></div>
      <div><dt>Kundfordran totalt</dt><dd className="mt-1 font-bold">{money(r.totals.gross)}</dd></div>
      <div><dt>Försäljning totalt</dt><dd className="mt-1 font-bold">{money(r.totals.net)}</dd></div>
      <div><dt>Moms totalt</dt><dd className="mt-1 font-bold">{money(r.totals.vat)}</dd></div>
      <div><dt>Debet totalt</dt><dd className="mt-1 font-bold">{money(r.totals.debit)}</dd></div>
      <div><dt>Kredit totalt</dt><dd className="mt-1 font-bold">{money(r.totals.credit)}</dd></div>
    </dl>
    {r.items.map((item,index)=><section key={String(item.invoice.id)} aria-label={'Faktura '+item.invoice.invoice_number} className="mt-6 border-t border-slate-200 pt-4"><h3 className="text-lg font-bold">{index+1}. {item.invoice.invoice_number} · {item.invoice.customer_name}</h3><CustomerInvoiceReviewBody review={item}/></section>)}

    <footer className="sticky -bottom-4 mt-4 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pb-1 pt-4 sm:static sm:flex-row sm:justify-end">
      <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Åtgärden pågår…' : 'Bekräfta och bokför fakturorna'}</button>
    </footer>
  </dialog>
}
