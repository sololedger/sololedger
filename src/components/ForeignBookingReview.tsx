'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { VAT_V2_SUPPLIER_COUNTRIES } from '@/lib/vatTransactionPreflight'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { ReviewedForeignDraft } from '@/lib/foreignBookingReview'

const countryLabel = (code: string) => VAT_V2_SUPPLIER_COUNTRIES.find(c => c.code === code)?.label ?? code
const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
// Presentation names for the three fixed accounts already used by the EU-service plan.
const foreignAccountNames: Record<string, string> = {
  '4535': 'Inköp av tjänster från annat EU-land, 25 %',
  '2614': 'Utgående moms, omvänd skattskyldighet, 25 %',
  '2645': 'Beräknad ingående moms på förvärv från utlandet',
}
const accountName = (number: string) => foreignAccountNames[number] ?? BAS_ACCOUNT_HELP[number] ?? 'Kontonamn saknas i kontohjälpen'

export default function ForeignBookingReview({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: ReviewedForeignDraft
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
  const payment = r.normalized.payment_account_number
  const facts = r.normalized.business_facts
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
      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Kontrollera innan du bokför</p>
      <h2 id={id + '-title'} tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">Granska utlandsköp</h2>
      <p id={id + '-intro'} className="mt-2 text-sm text-slate-600">Inget är bokfört ännu. Kontrollera uppgifterna och hur bokningen kommer att se ut.</p>
    </header>
    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">Datum</dt><dd className="mt-1 font-semibold">{formatIsoDateSv(r.normalized.date)}</dd></div>
      <div><dt className="text-slate-500">Kategori</dt><dd className="mt-1 break-words font-semibold">EU-tjänst · Konto 4535</dd></div>
      <div className="sm:col-span-2"><dt className="text-slate-500">Beskrivning</dt><dd className="mt-1 break-words font-semibold">{r.normalized.description}</dd></div>
      <div><dt className="text-slate-500">Betalningskonto</dt><dd className="mt-1 break-words">{payment} · {accountName(payment)}</dd></div>
      <div><dt className="text-slate-500">Bilaga</dt><dd className="mt-1 break-words">{draft.file?.name ?? (r.normalized.file_url ? 'Bevarad bilaga från tidigare försök' : 'Ingen bilaga vald')}</dd></div>
    </dl>
    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">Leverantörsland</dt><dd className="mt-1 font-semibold">{countryLabel(String(facts.supplierCountry))}</dd></div>
      <div><dt className="text-slate-500">Typ av inköp</dt><dd className="mt-1 font-semibold">{facts.purchaseClassification === 'software_subscription_service' ? 'Programvara eller prenumeration som tjänst' : 'Annan tjänst'}</dd></div>
    </dl>
    <p className="mt-3 text-sm text-slate-500">Kategorin beskriver inköpet. Kontona bestäms av det befintliga flödet för EU-tjänster, inte av den vanliga kategoriväljaren.</p>
    <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-blue-50 p-4 text-sm sm:grid-cols-3">
      <div><dt className="text-slate-600">Leverantörens fakturabelopp</dt><dd className="mt-1 font-bold tabular-nums">{money(r.amounts.invoice_amount)}</dd></div>
      <div><dt className="text-slate-600">Beräknad svensk moms · 25 %</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.output_vat)}</dd></div>
      <div><dt className="text-slate-600">Momsavdrag · {r.amounts.deduction === 'full' ? 'fullt' : 'inget'}</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.deductible_vat)}</dd></div>
      <div><dt className="text-slate-600">Faktisk bokförd kostnad</dt><dd className="mt-1 font-bold tabular-nums">{money(r.amounts.cost)}</dd></div>
      <div><dt className="text-slate-600">Ökad moms att betala</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.vat_due)}</dd></div>
    </dl>
    <p className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-relaxed text-blue-900">
      Leverantören har inte debiterat moms. Vid omvänd moms redovisar du själv {money(r.amounts.output_vat)} i svensk utgående moms. Den betalas inte till leverantören.
      {' '}{r.amounts.deduction === 'full' ? 'Med fullt momsavdrag dras samma moms av, så momseffekten blir noll.' : 'Utan momsavdrag blir den beräknade momsen en extra kostnad och ökar momsen att betala.'}
      {' '}Kostnaden {money(r.amounts.cost)} minskar resultatet för {r.normalized.date.slice(0, 4)}.
      {' '}{r.normalized.payment_account_role === 'owner_private_payment' ? 'Betalningen är privat och bokförs som egen insättning. Företagskontot påverkas inte.' : 'Företagets betalningskonto minskar med leverantörens fakturabelopp.'}
    </p>
    <h3 className="mt-6 font-bold">Så bokförs utlandsköpet</h3>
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
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800">{busy ? 'Bokföring pågår…' : 'Bekräfta och bokför'}</button>
    </footer>
  </dialog>
}

