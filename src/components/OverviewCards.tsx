'use client'
import OverviewDetailDialog from './OverviewDetailDialog'
import { useState, type ReactNode } from 'react'
import { vatNetPresentation } from '@/lib/vatNetPresentation'
import { DashboardData } from '@/lib/calculations'
import { buildBankAccountHistory, type BankHistoryEntry } from '@/lib/bankAccountHistory'

interface OverviewTransaction {
  id: string
  description: string
  date: string
  is_correction?: boolean | null
  corrects_ver_nr?: number | null
  source?: string | null
}

interface OverviewJournalEntry {
  account_number: string
  debit: number | string | null
  credit: number | string | null
  ver_nr?: number | null
}

export interface OverviewCardsProps {
  withdrawal?: ReactNode
  data: DashboardData
  taxRate: number | null
  onOpenTaxSettings?: () => void
  selectedYear: number
  transactions: OverviewTransaction[]
  journalMap: Record<string, OverviewJournalEntry[] | undefined>
  setActiveModal: (modal: null | 'bank' | 'skatt' | 'moms' | 'resultat') => void
  activeModal: null | 'bank' | 'skatt' | 'moms' | 'resultat'
}

export default function OverviewCards({
  data,
  withdrawal,
  taxRate,
  onOpenTaxSettings,
  selectedYear,
  transactions,
  journalMap,
  setActiveModal,
  activeModal,
}: OverviewCardsProps) {
  const [showBankCorrections, setShowBankCorrections] = useState(false)
  const [detailTrigger, setDetailTrigger] = useState<HTMLButtonElement | null>(null)
  const detailTitles = { bank: 'Bank (1930)', skatt: `Skatteexempel · ${selectedYear}`, moms: 'Momsberäkning', resultat: 'Resultaträkning' }
  function openDetails(kind: NonNullable<OverviewCardsProps['activeModal']>, trigger: HTMLButtonElement) {
    setDetailTrigger(trigger)
    setActiveModal(kind)
  }
  const bankHistory = buildBankAccountHistory({ transactions, journalMap })
  const bankEntries = showBankCorrections ? bankHistory.entries : bankHistory.defaultEntries
  const vatPresentation = vatNetPresentation(data.momsNetto)
  const bankPeriodEnd = `${selectedYear}-12-31`

  // Presentation only; never change signed accounting values.
  const money = (value: number) => (value === 0 ? 0 : value).toLocaleString('sv-SE')

  function bankEntryLabel(entry: BankHistoryEntry) {
    if (entry.kind === 'correction') return 'Bokföringsrättelse'
    if (entry.kind === 'neutralized_original') return 'Rättad verifikation'
    if (entry.kind === 'uncertain_correction') return 'Rättelse – visas för kontroll'
    return entry.sourceLabel
  }

  return (
    <>
      {/* ── ÖVERSIKTSKORT ─────────────────────────────────────────── */}
      <div className="sl-section-shell border rounded-2xl p-4 sm:p-5 bg-white mb-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-700">Översikt</h2>
          {onOpenTaxSettings && <button type="button" onClick={onOpenTaxSettings}
            className="min-h-11 rounded text-xs font-semibold text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-700">
            Skatteinställningar i Profil
          </button>}
        </div>

        <div className="grid grid-cols-2 max-[359px]:grid-cols-1 xl:grid-cols-5 gap-3 [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-emerald-700">

          {/* Bank */}
          <button
            type="button" aria-haspopup="dialog" aria-expanded={activeModal === 'bank'}
            onClick={event => openDetails('bank', event.currentTarget)}
            className="group flex min-w-0 flex-col items-start p-4 rounded-xl border border-slate-200 bg-white hover:border-emerald-200 hover:shadow-md transition-all text-left"
          >
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Bank · 1930
            </p>

            <p className={`text-xl font-black tabular-nums ${data.bankSaldo >= 0 ? 'text-emerald-600' : 'text-red-700'}`}>
              {money(data.bankSaldo)} kr
            </p>

            <p className="text-xs text-emerald-700 font-bold mt-auto pt-3 underline underline-offset-4">
              Visa historik ↗
            </p>
          </button>

          {/* Skatt */}
          <button
            type="button" aria-haspopup="dialog" aria-expanded={activeModal === 'skatt'}
            onClick={event => openDetails('skatt', event.currentTarget)}
            className="group flex min-w-0 flex-col items-start p-4 rounded-xl border border-slate-200 bg-white hover:border-orange-200 hover:shadow-md transition-all text-left min-w-0"
          >
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Skatt{taxRate !== null && ` · ${taxRate}%`}
            </p>

            <p className="text-xl font-black tabular-nums text-orange-800">
              {data.resultReviewRequired ? 'Osäkert underlag' : taxRate === null ? 'Underlag saknas' : `${data.skattReserv === 0 ? '' : '−'}${money(data.skattReserv)} kr`}
            </p>
            {data.taxReviewRequired && <p className="text-xs text-amber-800">Preliminärt – skatteunderlaget behöver granskas</p>}

            <p className="text-xs text-orange-800 font-bold mt-auto pt-3 underline underline-offset-4">
              Visa beräkning ↗
            </p>
          </button>

          {/* Moms */}
          <button
            type="button" aria-haspopup="dialog" aria-expanded={activeModal === 'moms'}
            onClick={event => openDetails('moms', event.currentTarget)}
            className="group flex min-w-0 flex-col items-start p-4 rounded-xl border border-slate-200 bg-white hover:border-green-200 hover:shadow-md transition-all text-left"
          >
            <p className="text-xs font-semibold text-slate-600 mb-2">
              {data.momsManualReviewRequired ? 'Moms' : vatPresentation.label}
            </p>

            {data.momsManualReviewRequired ? (
              <p className="text-lg font-black text-amber-600 leading-tight">
                Kontroll krävs
              </p>
            ) : (
              <p className={`text-xl font-black tabular-nums ${vatPresentation.tone}`}>
                {vatPresentation.amount.toLocaleString('sv-SE')} kr
              </p>
            )}

            <p className="text-xs text-emerald-700 font-bold mt-auto pt-3 underline underline-offset-4">
              Visa detaljer ↗
            </p>
          </button>

          {/* Resultat */}
          <button
            type="button" aria-haspopup="dialog" aria-expanded={activeModal === 'resultat'}
            onClick={event => openDetails('resultat', event.currentTarget)}
            className="group flex min-w-0 flex-col items-start p-4 rounded-xl border border-slate-200 bg-white hover:border-gray-300 hover:shadow-md transition-all text-left"
          >
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Resultat
            </p>

            <p className={`text-xl font-black tabular-nums ${data.bokfortResultat >= 0 ? 'text-emerald-600' : 'text-red-700'}`}>
              {data.resultReviewRequired ? 'Osäkert underlag' : money(data.bokfortResultat) + ' kr'}
            </p>

            <p className="text-xs text-slate-600 font-bold mt-auto pt-3 underline underline-offset-4">
              Visa resultaträkning ↗
            </p>
          </button>

          <div className="col-span-2 max-[359px]:col-span-1 xl:col-span-1 min-w-0 flex">
            {withdrawal ?? <p role="status">{data.taxReviewRequired ? 'Skatteunderlaget behöver granskas i NE-bilagan' : data.momsManualReviewRequired ? 'Moms behöver kontrolleras' : 'Viktig uppgift saknas. Ladda uttagsunderlaget.'}</p>}
          </div>

        </div>
      </div>

      {/* ── MODALER ──────────────────────────────────────────────────── */}
      {activeModal && (
        <OverviewDetailDialog key={activeModal} title={detailTitles[activeModal]} year={selectedYear} returnFocus={detailTrigger} onClose={() => setActiveModal(null)}>
            {/* ── BANK-MODAL ── */}
            {activeModal === 'bank' && (
              <>
                <p className="text-[10px] text-gray-400 uppercase font-black mb-6">
                  Bokförda bankrader · inte bankverifierat kontoutdrag
                </p>

                {bankHistory.openingBalanceCount > 0 && (
                  <div className="mb-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black uppercase text-emerald-700">
                          Ingående balans
                        </p>
                        <p className="text-[10px] font-bold text-emerald-700/70 mt-0.5">
                          Från importerad bokföringshistorik
                        </p>
                      </div>
                      <span className={`font-black tabular-nums ${bankHistory.openingBalanceAmount >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                        {bankHistory.openingBalanceAmount >= 0 ? '+' : ''}
                        {bankHistory.openingBalanceAmount.toLocaleString('sv-SE')} kr
                      </span>
                    </div>
                  </div>
                )}

                {bankHistory.correctionEntries.length > 0 && (
                  <button
                    type="button"
                    aria-pressed={showBankCorrections}
                    onClick={() => setShowBankCorrections(prev => !prev)}
                    className="mb-3 min-h-11 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-gray-500 hover:border-amber-200 hover:text-amber-600 transition-colors"
                  >
                    {showBankCorrections ? 'Dölj bokföringsrättelser' : `Visa bokföringsrättelser (${bankHistory.correctionEntries.length})`}
                  </button>
                )}

                <div tabIndex={0} role="region" aria-label="Bokförda bankrader" className="space-y-2 max-h-[40vh] overflow-y-auto pr-2 focus-visible:outline-2 focus-visible:outline-emerald-700">
                  {bankEntries.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/70 px-4 py-5 text-center">
                      <p className="text-xs font-black uppercase text-gray-500">
                        Inga bokförda bankrader att visa
                      </p>
                      {bankHistory.correctionEntries.length > 0 && !showBankCorrections && (
                        <p className="text-[10px] font-bold text-gray-400 mt-1">
                          Det finns bara interna bokföringsrättelser i perioden.
                        </p>
                      )}
                    </div>
                  ) : (
                    bankEntries.map(entry => (
                      <div
                        key={entry.id}
                        className={`rounded-2xl px-4 py-3 transition-all ${
                          entry.isInternalAdjustment
                            ? 'border border-amber-100 bg-amber-50/60'
                            : entry.direction === 'in'
                            ? 'bg-emerald-50/55 hover:bg-emerald-50'
                            : 'bg-gray-50/70 hover:bg-gray-100/70'
                        }`}
                      >
                        <div className="flex flex-wrap justify-between items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <p className={`font-bold text-sm break-words ${
                              entry.isInternalAdjustment ? 'text-amber-700' : 'text-gray-700'
                            }`}>
                              {entry.description}
                            </p>

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-wide text-gray-400">
                              <span>{entry.date}</span>
                              <span>VER-{entry.verNr ?? '-'}</span>
                              <span className={entry.source === 'sie_import' ? 'text-blue-500' : entry.source === 'customer_invoice' ? 'text-emerald-600' : entry.isInternalAdjustment ? 'text-amber-600' : ''}>
                                {bankEntryLabel(entry)}
                              </span>
                            </div>
                          </div>

                          <div className="text-right">
                            <p className={`font-black text-sm tabular-nums ${
                              entry.isInternalAdjustment
                                ? 'text-amber-600'
                                : entry.amount >= 0
                                ? 'text-emerald-600'
                                : 'text-red-700'
                            }`}>
                              {entry.amount >= 0 ? '+' : ''}
                              {entry.amount.toLocaleString('sv-SE')} kr
                            </p>
                            <p className="text-[10px] font-black uppercase text-gray-300 mt-0.5">
                              {entry.amount >= 0 ? 'In' : 'Ut'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-6 pt-4 border-t-2 border-gray-100 flex flex-wrap justify-between items-center gap-2 font-black uppercase tracking-tighter">
                  <span className="text-[11px] text-gray-500">
                    Bokfört saldo per {bankPeriodEnd}
                  </span>

                  <span className={`text-xl font-black ${data.bankSaldo >= 0 ? 'text-emerald-600' : 'text-red-700'}`}>
                    {money(data.bankSaldo)} kr
                  </span>
                </div>
              </>
            )}

            {/* ── SKATT-MODAL ── */}
            {activeModal === 'skatt' && (
              <>
                <p className="text-[10px] text-gray-400 uppercase font-black mb-6">
                  Årets skatteexempel använder samma årsprocent som Säkert uttag. Uttagskortet räknar flera år och tar även hänsyn till sparade skattebeslut och skattekontot.
                </p>

                <div className="space-y-3">
                  {data.taxReviewRequired && <p role="alert" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">Skatteberäkningen är preliminär. Granska kontona i NE-bilagan innan du använder beloppet som grund för uttag.</p>}
                  <div className="flex flex-wrap justify-between items-center gap-2 bg-gray-50 rounded-2xl px-5 py-3">
                    <span className="text-xs font-black text-gray-500 uppercase">
                      Bokförda intäkter
                    </span>
                    <span className="font-black text-emerald-600">
                      {data.resultReviewRequired ? 'Osäkert underlag' : '+' + money(data.intakter) + ' kr'}
                    </span>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-2 bg-gray-50 rounded-2xl px-5 py-3">
                    <span className="text-xs font-black text-gray-500 uppercase">
                      Bokförda kostnader
                    </span>
                    <span className="font-black text-red-700">
                      {data.resultReviewRequired ? 'Osäkert underlag' : (data.kostnader === 0 ? '' : '−') + money(data.kostnader) + ' kr'}
                    </span>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-2 bg-gray-50 rounded-2xl px-5 py-3">
                    <span className="text-xs font-black text-gray-500 uppercase">
                      Bokfört resultat
                    </span>
                    <span className={`font-black ${data.bokfortResultat >= 0 ? 'text-gray-700' : 'text-red-700'}`}>
                      {data.resultReviewRequired ? 'Osäkert underlag' : money(data.bokfortResultat) + ' kr'}
                    </span>
                  </div>

                  {data.ejAvdragsgillt !== 0 && (
                    <div className="flex flex-wrap justify-between items-center gap-2 bg-orange-50 rounded-2xl px-5 py-3">
                      <span className="text-xs font-black text-orange-800 uppercase">
                        Ej avdragsgilla (R13)
                      </span>
                      <span className="font-black text-orange-800">
                        {!data.resultReviewRequired && data.ejAvdragsgillt > 0 ? '+' : ''}{data.resultReviewRequired ? 'Osäkert underlag' : data.ejAvdragsgillt.toLocaleString('sv-SE') + ' kr'}
                      </span>
                    </div>
                  )}

                  {(data.skattefriaIntakter ?? 0) !== 0 && (
                    <div className="flex flex-wrap justify-between items-center gap-2 bg-orange-50 rounded-2xl px-5 py-3">
                      <span className="text-xs font-black text-orange-800 uppercase">Skattefria intäkter (R14)</span>
                      <span className="font-black text-orange-800">{data.resultReviewRequired ? 'Osäkert underlag' : (-(data.skattefriaIntakter ?? 0)).toLocaleString('sv-SE') + ' kr'}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap justify-between items-center gap-2 bg-orange-50 rounded-2xl px-5 py-3 border border-orange-200">
                    <span className="text-xs font-black text-orange-600 uppercase">
                      Skattemässigt resultat
                    </span>
                    <span className="font-black text-orange-600">
                      {data.resultReviewRequired ? 'Osäkert underlag' : data.skattemassigVinst.toLocaleString('sv-SE') + ' kr'}
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t-2 border-gray-100 flex flex-wrap justify-between items-center gap-2">
                  <span className="text-xs font-black uppercase text-gray-400">
                    {taxRate === null ? 'Årsprocenten kunde inte hämtas' : `${data.resultReviewRequired ? 'Osäkert underlag' : data.skattemassigVinst.toLocaleString('sv-SE') + ' kr'} × ${taxRate}%`}
                  </span>

                  <span className="text-2xl font-black text-orange-800">
                    {data.resultReviewRequired ? 'Osäkert underlag' : taxRate === null ? 'Underlag saknas' : `${data.skattReserv === 0 ? '' : '−'}${money(data.skattReserv)} kr`}
                  </span>
                </div>
              </>
            )}

            {/* ── MOMS-MODAL ── */}
            {activeModal === 'moms' && (
              <>
                <p className="text-[10px] text-gray-400 uppercase font-black mb-6">
                  Hur momsen beräknas
                </p>

                {data.momsManualReviewRequired && (
                  <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
                    <p className="text-xs font-black uppercase text-amber-700">
                      Manuell kontroll krävs
                    </p>
                    <p className="text-xs text-amber-700 font-bold mt-1">
                      {data.momsManualReviewMessage ?? 'Perioden innehåller moms som inte kan tolkas säkert automatiskt.'}
                    </p>
                  </div>
                )}

                <div className={`space-y-3 ${data.momsManualReviewRequired ? 'opacity-55' : ''}`}>
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 bg-red-50 rounded-2xl px-5 py-3">
                    <div>
                      <p className="text-xs font-black text-red-600 uppercase">
                        Utgående moms
                      </p>
                      <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                        Moms som ska redovisas
                      </p>
                    </div>

                    <span className="font-black text-red-700">
                      +{data.utgaendeMoms.toLocaleString('sv-SE')} kr
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 bg-emerald-50 rounded-2xl px-5 py-3">
                    <div>
                      <p className="text-xs font-black text-emerald-600 uppercase">
                        Avdragsgill ingående moms
                      </p>
                      <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                        Moms som dras av
                      </p>
                    </div>

                    <span className="font-black text-emerald-600">
                      {data.ingaendeMoms === 0 ? '' : '−'}{money(data.ingaendeMoms)} kr
                    </span>
                  </div>
                </div>

                {Boolean(data.momsAvrundning) && <p className="mt-3 text-xs text-gray-500">Bokförd öresavrundning från momsavslut: {data.momsAvrundning?.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr. Momsnettot inkluderar denna skillnad.</p>}
                <div className="mt-6 pt-4 border-t-2 border-gray-100 flex flex-wrap justify-between items-center gap-2">
                  <span className="text-xs font-black uppercase text-gray-400">
                    {data.momsManualReviewRequired ? 'Moms att betala eller få tillbaka' : vatPresentation.label}
                  </span>

                  {data.momsManualReviewRequired ? (
                    <span className="text-xl font-black text-amber-600">
                      Kontroll krävs
                    </span>
                  ) : (
                    <span className={`text-2xl font-black ${vatPresentation.tone}`}>
                      {vatPresentation.amount.toLocaleString('sv-SE')} kr
                    </span>
                  )}
                </div>
              </>
            )}

            {/* ── RESULTAT-MODAL ── */}
            {activeModal === 'resultat' && (
              <>
                <p className="text-[10px] text-gray-400 uppercase font-black mb-6">
                  Översikt av intäkter och kostnader
                </p>

                <div className="space-y-3">
                  <div className="flex flex-wrap justify-between items-center gap-2 bg-emerald-50 rounded-2xl px-5 py-3 border border-emerald-100">
                    <span className="text-xs font-black text-emerald-700 uppercase">
                      Bokförda intäkter
                    </span>
                    <span className="font-black text-emerald-700">
                      {data.resultReviewRequired ? 'Osäkert underlag' : '+' + money(data.intakter) + ' kr'}
                    </span>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-2 bg-rose-50 rounded-2xl px-5 py-3 border border-rose-100">
                    <span className="text-xs font-black text-rose-700 uppercase">
                      Bokförda kostnader
                    </span>
                    <span className="font-black text-rose-700">
                      {data.resultReviewRequired ? 'Osäkert underlag' : (data.kostnader === 0 ? '' : '−') + money(data.kostnader) + ' kr'}
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t-2 border-gray-100 flex flex-wrap justify-between items-center gap-2">
                  <span className="text-xs font-black uppercase text-gray-400">
                    Bokfört resultat
                  </span>

                  <span className={`text-2xl font-black ${data.bokfortResultat >= 0 ? 'text-emerald-600' : 'text-red-700'}`}>
                    {data.resultReviewRequired ? 'Osäkert underlag' : money(data.bokfortResultat) + ' kr'}
                  </span>
                </div>
              </>
            )}

        </OverviewDetailDialog>
      )}
    </>
  )
}
