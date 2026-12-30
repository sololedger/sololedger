'use client'
import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { formatIsoDateSv } from '@/lib/dateUi'
import { buildSieOpeningReview } from '@/lib/sieOpeningReview'
import type { SieParseResult } from '@/lib/sieParser'
const money = (n: number) => n.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
export default function SieOpeningBalanceReview({ parsed }: { parsed: SieParseResult }) {
  const review = buildSieOpeningReview(parsed)
  if (!review) return <p className="text-sm text-slate-600">Ingen ingående balans finns i filen. Ingen extra IB-verifikation skapas.</p>
  return <section aria-label="Ingående balans" className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
    <h3 className="font-bold">Ingående balans · {formatIsoDateSv(review.date)}</h3>
    <p className="mt-1 text-slate-600">En extra teknisk verifikation utöver {parsed.verificationCount} importerade verifikationer. Startbalansen är inte en ny kostnad eller försäljning. Inga pengar flyttas.</p>
    <table className="mt-3 w-full table-fixed"><thead><tr className="border-b text-xs text-slate-500"><th className="w-[44%] py-2 text-left">Konto</th><th className="text-right">Debet</th><th className="text-right">Kredit</th></tr></thead><tbody>{review.rows.map((r, i) => <tr key={i} className="border-b border-slate-100 align-top"><td className="py-2 pr-2"><span className="font-semibold">{r.account_number}</span><span className="block break-words text-xs text-slate-600">{parsed.accounts.find(a => a.number === r.account_number)?.name ?? (BAS_ACCOUNT_HELP[r.account_number] ? BAS_ACCOUNT_HELP[r.account_number] + ' · kontohjälp' : 'Kontonamn saknas')}</span>{r.bridge && <span className="mt-1 block text-xs font-semibold text-emerald-800">Tillagd bryggrad från #RES −1</span>}</td><td className="py-2 text-right tabular-nums [overflow-wrap:anywhere]">{r.debit ? money(r.debit) : '—'}</td><td className="py-2 text-right tabular-nums [overflow-wrap:anywhere]">{r.credit ? money(r.credit) : '—'}</td></tr>)}</tbody><tfoot><tr className="font-bold"><th className="py-2 text-left">Summa</th><td className="py-2 text-right [overflow-wrap:anywhere]">{money(review.debit)}</td><td className="py-2 text-right [overflow-wrap:anywhere]">{money(review.credit)}</td></tr></tfoot></table>
    <p className="mt-2 text-xs text-slate-600">IB före brygga: {money(review.sourceSum)}. Föregående års resultat (#RES −1): {money(review.previousResult)}. {review.bridge ? '2019-raden balanserar ingående balans och är inte årets nya resultat.' : 'Ingen bryggrad behövs eftersom ingående balans redan balanserar.'}</p>
  </section>
}
