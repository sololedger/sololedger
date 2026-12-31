'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { ReviewedOrdinaryDraft } from '@/lib/ordinaryBookingReview'

const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
const accountName = (number: string) => BAS_ACCOUNT_HELP[number] ?? 'Kontonamn saknas i kontohjälpen'

export default function OrdinaryBookingReview({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: ReviewedOrdinaryDraft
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
  const accounts = [r.context.category.debit_account, r.context.category.credit_account]
  const bank = accounts.filter(number => number.startsWith('19'))
  const payment = bank.length === 1 ? bank : [r.amounts.is_income ? accounts[0] : accounts[1]]
  const hasVat = r.amounts.vat > 0
  const expense = !r.amounts.is_income && /^[4-8]/.test(r.context.category.debit_account)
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
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Kontrollera innan du bokför</p>
      <h2 id={id + '-title'} tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">Granska bokföring</h2>
      <p id={id + '-intro'} className="mt-2 text-sm text-slate-600">Inget är bokfört ännu. Kontrollera uppgifterna och hur bokningen kommer att se ut.</p>
    </header>
    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">Datum</dt><dd className="mt-1 font-semibold">{formatIsoDateSv(r.normalized.date)}</dd></div>
      <div><dt className="text-slate-500">Kategori</dt><dd className="mt-1 break-words font-semibold">{r.context.category.name}</dd></div>
      <div className="sm:col-span-2"><dt className="text-slate-500">Beskrivning</dt><dd className="mt-1 break-words font-semibold">{r.normalized.description}</dd></div>
      <div><dt className="text-slate-500">Betalningskonto</dt><dd className="mt-1 break-words">{payment.map(number => `${number} · ${accountName(number)}`).join(' / ')}</dd></div>
      <div><dt className="text-slate-500">Bilaga</dt><dd className="mt-1 break-words">{draft.file?.name ?? (r.normalized.file_url ? 'Bevarad bilaga från tidigare försök' : 'Ingen bilaga vald')}</dd></div>
    </dl>
    <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
      <div><dt className="text-slate-500">{hasVat ? 'Brutto' : 'Belopp'}</dt><dd className="mt-1 font-bold tabular-nums">{money(r.normalized.amount)}</dd></div>
      {hasVat && <><div><dt className="text-slate-500">Netto</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.net)}</dd></div>
        <div><dt className="text-slate-500">{r.amounts.is_income ? 'Utgående moms' : 'Moms på underlaget'}</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.vat)}</dd></div></>}
      {!r.amounts.is_income && hasVat && <div><dt className="text-slate-500">Momsavdrag</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.deductible_vat)}</dd></div>}
      {!r.amounts.is_income && hasVat && r.amounts.deductible_vat < r.amounts.vat && <div className="col-span-2"><dt className="text-slate-500">{expense ? 'Bokförd kostnad inklusive moms utan avdrag' : 'Belopp på kontot inklusive moms utan avdrag'}</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.expense)}</dd></div>}
    </dl>
    {!hasVat && <p className="mt-2 text-sm text-slate-500">Ingen moms ingår i denna bokning.</p>}
    <h3 className="mt-6 font-bold">Så bokförs det</h3>
    <table className="mt-2 w-full table-fixed text-sm">
      <caption className="sr-only">Serverns beräknade journalrader och totalsummor</caption>
      <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500"><th className="w-1/2 py-2 font-medium">Konto</th><th className="py-2 text-right font-medium">Debet</th><th className="py-2 text-right font-medium">Kredit</th></tr></thead>
      <tbody>{r.journal_rows.map((row, index) => <tr key={index} className="border-b border-slate-100 align-top">
        <td className="py-3 pr-2"><span className="font-semibold tabular-nums">{row.account_number}</span><span className="mt-0.5 block break-words text-xs text-slate-500">{accountName(row.account_number)}</span></td>
        <td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.debit === 0 ? '—' : money(row.debit)}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.credit === 0 ? '—' : money(row.credit)}</td>
      </tr>)}</tbody>
      <tfoot><tr className="font-bold"><th className="py-3 text-left">Summa</th><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_debit)}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_credit)}</td></tr></tfoot>
    </table>
    <footer className="sticky -bottom-4 mt-4 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pb-1 pt-4 sm:static sm:flex-row sm:justify-end">
      <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Bokföring pågår…' : 'Bekräfta och bokför'}</button>
    </footer>
  </dialog>
}
