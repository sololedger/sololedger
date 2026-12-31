'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { ReviewedCustomerInvoiceDraft } from '@/lib/customerInvoiceReview'

const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
const accountName = (number: string) => BAS_ACCOUNT_HELP[number] ?? 'Kontonamn saknas i kontohjälpen'

export default function CustomerInvoiceReview({ draft, busy: requestedBusy, onBack, onConfirm }: {
  draft: ReviewedCustomerInvoiceDraft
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
  const creating = r.action === 'create_customer_invoice_atomic'
  const undo = r.action === 'undo_customer_invoice_payment_atomic'
  const receivable = r.action === 'book_customer_invoice_year_end_receivable_atomic'
  const title = creating ? 'Granska faktura' : undo ? 'Granska återföring' : receivable ? 'Granska kundfordran' : 'Granska betalning'
  const confirmLabel = creating ? 'Bekräfta och registrera' : undo ? 'Bekräfta och ångra betalning' : 'Bekräfta och bokför'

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
    <CustomerInvoiceReviewBody review={r} file={draft.file} />
    <footer className="sticky -bottom-4 mt-4 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pb-1 pt-4 sm:static sm:flex-row sm:justify-end">
      <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Åtgärden pågår…' : confirmLabel}</button>
    </footer>
  </dialog>
}

export function CustomerInvoiceReviewBody({review:r,file=null}:{review:import('@/lib/customerInvoiceReview').CustomerInvoiceReview;file?:File|null}){
 const creating=r.action==='create_customer_invoice_atomic',undo=r.action==='undo_customer_invoice_payment_atomic',settlement=r.action==='settle_customer_invoice_receivable_atomic',receivable=r.action==='book_customer_invoice_year_end_receivable_atomic',i=r.invoice
 return <>
    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      {[['Fakturanummer',i.invoice_number],['Kund',i.customer_name],['Fakturadatum',formatIsoDateSv(i.invoice_date)],['Prestationsdatum',formatIsoDateSv(i.service_date)],['Förfallodatum',formatIsoDateSv(i.due_date)],['Momsstatus',i.vat_treatment==='unknown'?'Moms oklar':i.vat_treatment==='exempt'?'Momsfri / ej moms':i.vat_rate+' %'],['Bilaga',(creating ? file?.name : null) ?? (i.attachment_url?'Sparat fakturaunderlag':'Ingen bilaga')],...(!creating?[['Bokföringsdatum',formatIsoDateSv(r.date!)] , ...(receivable ? [['Bokslutsår',String(r.input.p_fiscal_year)]] : [])]:[])].map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd></div>)}
    </dl>
    <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50 p-4 text-sm sm:grid-cols-3">
      <div><dt className="text-slate-500">Fakturabelopp</dt><dd className="mt-1 font-bold tabular-nums">{money(i.gross_amount)}</dd></div>
      <div><dt className="text-slate-500">Netto på fakturan</dt><dd className="mt-1 font-semibold tabular-nums">{i.net_amount===null?'Okänt':money(i.net_amount)}</dd></div>
      <div><dt className="text-slate-500">Moms på fakturan</dt><dd className="mt-1 font-semibold tabular-nums">{i.vat_amount===null?'Okänd':money(i.vat_amount)}</dd></div>
    </dl>
    <section className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950" aria-label="Ekonomisk påverkan">
      <h3 className="font-bold">Ekonomisk påverkan</h3>
      <p className="mt-2">{creating?'Ingen bokföring skapas. Fakturan sparas som obetald i fakturaregistret. Ingen intäkt, moms eller kundfordran bokförs nu.':undo?'Originalverifikationen VER-'+r.original_ver_nr+' bevaras. En korrigerande bokning vänder originalets kontering och fakturan blir obetald igen. Det här registrerar ingen faktisk återbetalning till kunden.':receivable?'Kundfordran på 1510 ökar med hela fakturabeloppet. Försäljning och eventuell utgående moms bokförs vid bokslut. Ingen betalning har kommit in och bankkontot påverkas inte. Fakturan förblir obetald. När kunden senare betalar regleras kundfordran utan ny intäkt eller moms.':settlement?'Bankkontot ökar och den redan bokförda kundfordran på 1510 minskar med fakturabeloppet. Ingen ny intäkt eller moms bokförs.':'Bankkontot ökar med hela fakturabeloppet. Försäljning och eventuell utgående moms bokförs på betalningsdatumet.'}</p>
      {undo&&<p className="mt-2">{r.journal_rows.some(row=>row.account_number==='1510')?'Kundfordran återställs och bankkontot minskar. Ingen intäkt eller moms återförs.':'Bankkontot minskar. Ursprunglig försäljning och eventuell utgående moms återförs på korrigeringsdatumet.'}</p>}
    </section>
    {!creating&&<><h3 className="mt-6 font-bold">{undo?'Korrigerande kontering':'Så bokförs det'}</h3>
    <table className="mt-2 w-full table-fixed text-sm">
      <caption className="sr-only">Serverns beräknade journalrader och totalsummor</caption>
      <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500"><th className="w-1/2 py-2 font-medium">Konto</th><th className="py-2 text-right font-medium">Debet</th><th className="py-2 text-right font-medium">Kredit</th></tr></thead>
      <tbody>{r.journal_rows.map((row, index) => <tr key={index} className="border-b border-slate-100 align-top">
        <td className="py-3 pr-2"><span className="font-semibold tabular-nums">{row.account_number}</span><span className="mt-0.5 block break-words text-xs text-slate-500">{accountName(row.account_number)}</span></td>
        <td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.debit === 0 ? '—' : money(row.debit)}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.credit === 0 ? '—' : money(row.credit)}</td>
      </tr>)}</tbody>
      <tfoot><tr className="font-bold"><th className="py-3 text-left">Summa</th><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_debit)}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(r.total_credit)}</td></tr></tfoot>
    </table></> }
  </>
}
