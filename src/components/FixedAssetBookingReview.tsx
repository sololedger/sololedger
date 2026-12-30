'use client'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEffect, useId, useRef } from 'react'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { formatIsoDateSv } from '@/lib/dateUi'
import type { ReviewedFixedAssetDraft } from '@/lib/fixedAssetBookingReview'
const money = (value: number) => value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
const accountName = (number: string) => number === '1220' ? 'Inventarier' : BAS_ACCOUNT_HELP[number] ?? 'Kontonamn saknas i kontohjälpen'
const decisionLabel = (value: string) => value === 'capitalized' ? 'Aktivering – inventarie' : value === 'immediate_expense_short_life' ? 'Direkt kostnad – högst tre års livslängd' : 'Direkt kostnad – mindre värde'
export default function FixedAssetBookingReview({ draft, busy: requestedBusy, onBack, onConfirm }: {
 draft: ReviewedFixedAssetDraft; busy: boolean; onBack: () => void; onConfirm: () => Promise<void>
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
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Kontrollera innan du bokför</p>
      <h2 id={id + '-title'} tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">Granska inventarieköp</h2>
      <p id={id + '-intro'} className="mt-2 text-sm text-slate-600">Inget är bokfört ännu. Kontrollera det nya inköpet och eventuell omklassning av tidigare delar.</p>
    </header>
    <section aria-label="Det nya inköpet" className="mt-5">
    <h3 className="font-bold">Det nya inköpet</h3>
    <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">Inventarie</dt><dd className="mt-1 break-words font-semibold">{r.normalized.description}</dd></div>
      <div><dt className="text-slate-500">Inköpsdatum · Sverige</dt><dd className="mt-1 font-semibold">{formatIsoDateSv(r.normalized.date)}</dd></div>
      <div><dt className="text-slate-500">Betalningskonto</dt><dd className="mt-1">{r.normalized.payment_account_number} · {accountName(r.normalized.payment_account_number)}</dd></div>
      <div><dt className="text-slate-500">Bilaga</dt><dd className="mt-1">Ingen bilaga</dd></div>
      <div><dt className="text-slate-500">Bokföringssätt</dt><dd className="mt-1 font-semibold">{decisionLabel(r.normalized.decision_type)}</dd></div>
      <div><dt className="text-slate-500">Ekonomisk livslängd</dt><dd className="mt-1">{r.normalized.useful_life_answer === 'max_three_years' ? 'Högst tre år' : r.normalized.useful_life_answer ? 'Mer än tre år eller okänd' : 'Inte angiven – mindre värde'}</dd></div>
    </dl>
    <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-emerald-50 p-4 text-sm sm:grid-cols-3">
      <div><dt className="text-slate-600">Belopp inklusive moms</dt><dd className="mt-1 font-bold tabular-nums">{money(r.amounts.gross)}</dd></div>
      <div><dt className="text-slate-600">Exklusive fakturamoms</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.taxable_base)}</dd></div>
      <div><dt className="text-slate-600">Fakturamoms · {String(r.input.vat_rate)} %</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.supplier_vat)}</dd></div>
      <div><dt className="text-slate-600">Momsavdrag · {r.input.vat_deduction_entitlement === 'full' ? 'fullt' : 'inget'}</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.deductible_vat)}</dd></div>
      <div><dt className="text-slate-600">Ej avdragsgill moms</dt><dd className="mt-1 font-semibold tabular-nums">{money(r.amounts.non_deductible_vat)}</dd></div>
      <div><dt className="text-slate-600">{r.normalized.decision_type === 'capitalized' ? 'Nytt inventarievärde' : 'Ny kostnad'}</dt><dd className="mt-1 font-bold tabular-nums">{money(r.normalized.decision_type === 'capitalized' ? r.amounts.capitalized : r.amounts.expensed)}</dd></div>
    </dl></section>
    <section aria-label="Gruppens bedömningsunderlag" className="mt-5 rounded-xl border border-slate-200 p-4 text-sm">
      <h3 className="font-bold">{r.group.connection_assessment === 'connected' ? 'Inventariegrupp · ' + r.group.name : 'Fristående inventarie'}</h3>
      {r.context.group && <p className="mt-2">Befintlig grupp i registret: <strong>{r.context.group.name}</strong>. Gruppnamnet ovan används i inköpsunderlaget; registrets gruppnamn behålls.</p>}
      <p className="mt-2">Bedömningsvärde exklusive fakturamoms: <strong>{money(r.group.threshold_basis)}</strong>. Gräns för mindre värde: under {money(r.group.half_price_base_amount)}.</p>
      {r.group.planned_basis !== null && <p className="mt-2">Angivet känt samlat gruppvärde: {money(r.group.planned_basis)}.</p>}
      <p className="mt-2 text-slate-600">Ej avdragsgill moms ingår i kostnaden eller inventarievärdet. Bekräftade korttidsinventarier behåller sitt direktavdrag och räknas inte med i gruppens bedömningsvärde.</p>
      {r.group.prior_assets.length > 0 ? <><h4 className="mt-3 font-semibold">Berörda tidigare inventarier</h4><ul className="mt-2 space-y-3">{r.group.prior_assets.map(asset => <li key={asset.id} className="border-t border-slate-100 pt-2"><p className="break-words font-semibold">{asset.name} · {formatIsoDateSv(asset.acquisition_date)}</p><p className="mt-1 text-slate-600">Exklusive fakturamoms: {money(asset.taxable_base_amount)}. {r.amounts.reclassification > 0 && asset.decision_type === 'immediate_expense_small_value' && asset.status === 'expensed' ? 'Omklassas till inventarie: ' + money(asset.expensed_amount) + '.' : decisionLabel(asset.decision_type) + ' behålls.'}</p><p className="mt-1 text-slate-600">{r.group.id && asset.acquisition_group_id === r.group.id ? 'Ingår redan i gruppen och behåller medlemskapet.' : 'Kopplas till gruppen vid bokföringen.'}</p>{typeof asset.audit_snapshot?.facts?.plannedGroupBasisAmount === 'number' && <p className="mt-1 text-slate-600">Tidigare känt planerat gruppvärde: {money(asset.audit_snapshot.facts.plannedGroupBasisAmount)}.</p>}</li>)}</ul></> : <p className="mt-2 text-slate-600">Inga tidigare inventarier berörs.{r.group.connection_assessment === 'connected' ? ' En ny grupp skapas vid bokföringen.' : ''}</p>}
    </section>
    {r.amounts.reclassification > 0 && <section aria-label="Omklassning av tidigare inköp" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><h3 className="font-bold">Omklassning av tidigare inköp</h3><p className="mt-2">{money(r.amounts.reclassification)} flyttas från tidigare kostnad till inventarievärde i en separat verifikation. Tidigare kostnader minskar och årets resultat ökar med samma belopp. Originalköpens bokföring bevaras.</p><p className="mt-2 font-semibold">Det innebär ingen ny betalning och ingen ny moms.</p></section>}
    <section aria-label="Ekonomisk påverkan" className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-900">
      <h3 className="font-bold">Ekonomisk påverkan</h3>
      <p className="mt-2">{r.normalized.payment_account_role === 'owner_private_payment' ? 'Privat betalning bokförs som egen insättning. Företagskontot påverkas inte.' : 'Företagets betalningskonto minskar med ' + money(r.amounts.gross) + '.'}</p>
      <p className="mt-2">Resultatet för {r.normalized.date.slice(0, 4)} {r.amounts.result_change < 0 ? 'minskar med ' + money(-r.amounts.result_change) : r.amounts.result_change > 0 ? 'ökar med ' + money(r.amounts.result_change) : 'påverkas inte av denna bokning'}.{r.amounts.asset_value_change > 0 ? ' Inventarievärdet ökar med ' + money(r.amounts.asset_value_change) + '.' : ''}</p>
      {r.amounts.asset_value_change > 0 && <p className="mt-2">Årsavskrivning hanteras separat vid bokslut och ingår inte i denna bekräftelse.</p>}
    </section>
    {r.journals.map((journal, index) => <section key={journal.kind} aria-label={journal.kind === 'acquisition' ? 'Inköpets konteringar' : 'Omklassningens konteringar'} className="mt-6">
      <h3 className="font-bold">{index + 1}. {journal.kind === 'acquisition' ? 'Det nya inköpets konteringar' : 'Separat omklassning av tidigare inköp'}</h3>
      <p className="mt-1 text-sm text-slate-500">Bokföringsdatum: {formatIsoDateSv(journal.date)}</p>
    <table className="mt-2 w-full table-fixed text-sm">
      <caption className="sr-only">Serverns beräknade journalrader och totalsummor</caption>
      <thead><tr className="border-b border-slate-200 text-left text-xs text-slate-500"><th className="w-1/2 py-2 font-medium">Konto</th><th className="py-2 text-right font-medium">Debet</th><th className="py-2 text-right font-medium">Kredit</th></tr></thead>
      <tbody>{journal.rows.map((row, index) => <tr key={index} className="border-b border-slate-100 align-top">
        <td className="py-3 pr-2"><span className="font-semibold tabular-nums">{row.account_number}</span><span className="mt-0.5 block break-words text-xs text-slate-500">{accountName(row.account_number)}</span></td>
        <td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.debit === 0 ? '—' : money(row.debit)}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{row.credit === 0 ? '—' : money(row.credit)}</td>
      </tr>)}</tbody>
      <tfoot><tr className="font-bold"><th className="py-3 text-left">Summa</th><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(journal.total_debit)}</td><td className="py-3 text-right tabular-nums [overflow-wrap:anywhere]">{money(journal.total_credit)}</td></tr></tfoot>
    </table>
    </section>)}
    <footer className="sticky -bottom-4 mt-4 flex flex-col-reverse gap-3 border-t border-slate-100 bg-white pb-1 pt-4 sm:static sm:flex-row sm:justify-end">
      <button type="button" disabled={busy} onClick={back} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Tillbaka</button>
      <button type="button" disabled={!profileReady || (busy)} aria-busy={busy} onClick={() => void confirm()} className="sl-action min-h-11 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800">{busy ? 'Bokföring pågår…' : 'Bekräfta och bokför'}</button>
    </footer>
  </dialog>
}

