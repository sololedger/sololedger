'use client'
import { actionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'
import { useState, useRef } from 'react'
import type { NeSalesClassificationSummary } from '@/lib/neSalesClassification'
import type { ResultWarning } from '@/lib/resultEngine'
import type { NeAccountCoverage } from '@/lib/neAccountCoverage'
import type { NeTaxReview } from '@/lib/neTaxAdjustments'
import { getNeChartReviewReason } from '@/lib/neChartReview'
import NEUnderlagReview from './NEUnderlagReview'
import NEAccountTable from './NEAccountTable'
import NEDeclarationGuide from './NEDeclarationGuide'
import ResultClosingNotice from './ResultClosingNotice'
import { resultClosingMessage, type ResultClosingReview } from '@/lib/resultClosingReview'

interface NEData {
  resultClosingReview?: ResultClosingReview;
  equityReviewRequired?: boolean;
  accountCoverage?: NeAccountCoverage[];
  warnings?: ResultWarning[];
  taxReviews?: NeTaxReview[];
  unresolvedResultEffect?: number;
  neSalesClassification?: NeSalesClassificationSummary;
  R1: number;
  R2: number;
  R3: number;
  R4: number;
  R5: number;
  R6: number;
  R7: number;
  R8: number;
  R9: number;
  R10: number;
  R11: number;
  R12: number;
  R13: number;
  R14: number;
  R15: number;
  R16: number;
  R17: number;
  IB_kapital: number;
  insattningar: number;
  uttag: number;
  bank: number;
  B10_total: number;
  B1: number;
  B2: number;
  B3: number;
  B4: number;
  B5: number;
  B6: number;
  B7: number;
  B8: number;
  B9: number;
  B13: number;
  B14: number;
  B15: number;
  B16: number;
  B13_forutbetalda: number;
  unclassifiedNegativeBankBalance?: number;
  negativeBankBalances?: {
    accountNumber: string;
    balance: number;
    amount: number;
  }[];
}

interface NEBilagaProps {
  userId?: string;
  companyName?: string | null;
  onOpenYearEnd?: (openDetails: number[]) => void;
  initialGuideOpenDetails?: readonly number[];
  neData: NEData | null;
  selectedYear: number;
  isYearLocked: boolean;
  externalYearCloseBlockReason?: string | null;
  onLockYear: () => Promise<void>;
}

function fmt(value: number | undefined | null): string {
  const n = value ?? 0
  const abs = Math.abs(n)
  const formatted = abs.toLocaleString('sv-SE')
  if (n < 0) return `−${formatted} kr`
  return `${formatted} kr`
}

function Tooltip({ text }: { text: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <span className="relative inline-flex items-center ml-1">
      <button
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        onFocus={() => setVisible(true)}
        onBlur={() => setVisible(false)}
        className="w-4 h-4 rounded-full bg-gray-200 text-gray-500 text-[9px] font-black flex items-center justify-center hover:bg-emerald-100 hover:text-emerald-600 transition-colors focus:outline-none"
        aria-label="Info"
        type="button"
      >
        ?
      </button>
      {visible && (
        <span className="absolute z-50 left-6 top-1/2 -translate-y-1/2 w-64 bg-gray-900 text-white text-[10px] font-medium leading-relaxed px-3 py-2 rounded-xl shadow-xl pointer-events-none">
          {text}
          <span className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1.5 border-4 border-transparent border-r-gray-900" />
        </span>
      )}
    </span>
  )
}

export default function NEBilaga({
  userId,
  companyName,
  onOpenYearEnd,
  initialGuideOpenDetails,
  neData,
  selectedYear,
  isYearLocked,
  externalYearCloseBlockReason,
  onLockYear,
}: NEBilagaProps) {
  const lockPending = useRef(false)
  const [locking, setLocking] = useState(false)
  const [showAllNERows, setShowAllNERows] = useState(false)
  if (!neData) return <div className="p-12 text-gray-400 italic">Hämtar data från huvudboken...</div>

  const warnings = neData.warnings ?? []
  const taxReviews = neData.taxReviews ?? []
  const accountCoverage = neData.accountCoverage ?? []
  const accountsToReview = accountCoverage.filter(row => row.status === 'review')
  const hasChartConflicts = accountsToReview.some(row => getNeChartReviewReason(row.accountNumber) !== null)
  const R17 = neData.R17 ?? 0
  const r17Color = R17 < 0 ? 'text-red-500' : 'text-gray-800'
  const r17Bg = 'bg-gray-50 border-gray-200'

  // Balanskontroll ska alltid köras, även om bankkontot är 0 eller negativt.
  // Ett negativt banksaldo är fortfarande en del av balansräkningen och får
  // inte dölja en faktisk obalans.
  const tillgangar =
    (neData.B1 ?? 0) + (neData.B2 ?? 0) + (neData.B3 ?? 0) + (neData.B4 ?? 0) +
    (neData.B5 ?? 0) + (neData.B6 ?? 0) + (neData.B7 ?? 0) + (neData.B8 ?? 0) +
    (neData.B9 ?? 0)

  const kapitalOchSkulder =
    (neData.B10_total ?? 0) + (neData.B13 ?? 0) + (neData.B14 ?? 0) +
    (neData.B15 ?? 0) + (neData.B16 ?? 0)

  // Full NE-balanskontroll: B1-B9 = B10 + B13-B16.
  const balansDiff = Math.round((tillgangar - kapitalOchSkulder) * 100) / 100
  const negativeBankBalances = neData.negativeBankBalances ?? []
  const unclassifiedNegativeBankBalance = neData.unclassifiedNegativeBankBalance ?? 0
  // neBalance has already rounded these amounts to öre, as the server does.
  const hasBalanceDifference = Math.abs(balansDiff) > 0.01
  const hasUnclassifiedNegativeBank = unclassifiedNegativeBankBalance > 0
  const yearCloseBlocked =
    Boolean(neData.resultClosingReview?.blocked) ||
    hasBalanceDifference ||
    hasUnclassifiedNegativeBank ||
    Boolean(externalYearCloseBlockReason)
  const yearCloseBlockReason = neData.resultClosingReview?.blocked ? resultClosingMessage : hasUnclassifiedNegativeBank
    ? 'Stäm av negativt saldo i kassa/bank innan räkenskapsåret låses.'
    : hasBalanceDifference
      ? 'Balansdifferensen överstiger 0,01 kr. Stäm av NE-underlaget innan räkenskapsåret låses.'
      : externalYearCloseBlockReason ?? null
  const lockState = actionAvailability({ busy: locking, busyReason: 'Årslåsningen pågår…', blockedReason: yearCloseBlocked ? yearCloseBlockReason || 'Granska årsunderlaget innan året låses.' : null })
  async function lockYear() {
    if (lockPending.current || lockState.disabled || isYearLocked) return
    lockPending.current = true; setLocking(true)
    try { await onLockYear() } finally { lockPending.current = false; setLocking(false) }
  }
  // Presentation only: negative bank accounts are already listed in the combined control.
  // Keep full coverage/status and all blocking conditions unchanged.
  const separateAccountWarnings = accountsToReview.filter(row => !(hasUnclassifiedNegativeBank &&
    row.period === 'cumulative' && /^19\d{2}$/.test(row.accountNumber) &&
    negativeBankBalances.some(bank => bank.accountNumber === row.accountNumber && bank.balance === row.balance)))
  const resultFmt = (value: number | null | undefined) => neData.resultClosingReview?.blocked ? 'Osäkert underlag' : fmt(value)

  return (
    <div className="sl-ne space-y-6 max-w-7xl mx-auto animate-in fade-in duration-500">
      <div data-ne-figures-card className="bg-white p-5 sm:p-8 md:p-12 rounded-[3rem] border shadow-sm">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-black italic uppercase tracking-tighter text-emerald-600 mb-8 border-b pb-4">
          NE-bilagan
        </h2>

<p className="mb-4 text-sm text-slate-600">Bokföringsvärden · inte en färdig deklaration.</p>
        <ResultClosingNotice review={neData.resultClosingReview} />



        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
          {/* VÄNSTER KOLUMN: RESULTAT (R) */}
          <div className="space-y-0">
            <h3 className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-4 italic underline">
              Resultat (R)
            </h3>

            <div className={`${!showAllNERows && Math.abs(neData.R1 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R1 Momspliktiga intäkter</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R1)}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R2 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R2 Momsfria intäkter</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R2)}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R3 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R3 Bil- och bostadsförmån m.m.</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R3)}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R4 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R4 Ränteintäkter m.m.</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R4)}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R5 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R5 Varor, material och tjänster</span>
              <span className="whitespace-nowrap">{resultFmt(-(neData.R5 ?? 0))}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R6 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R6 Övriga externa kostnader</span>
              <span className="whitespace-nowrap">{resultFmt(-(neData.R6 ?? 0))}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R7 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span className="flex items-center flex-wrap">
                R7 Anställd personal
                <Tooltip text="SoloLedger är avsett för enskild firma utan anställda. Denna ruta ska därför normalt vara 0 kr." />
              </span>
              <span className="whitespace-nowrap">{resultFmt(-(neData.R7 ?? 0))}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R8 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R8 Räntekostnader m.m.</span>
              <span className="whitespace-nowrap">{resultFmt(-(neData.R8 ?? 0))}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R9 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R9 Avskrivningar byggnader/mark</span>
              <span className="whitespace-nowrap">{resultFmt(-(neData.R9 ?? 0))}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R10 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R10 Avskrivningar inventarier m.m.</span>
              <span className="whitespace-nowrap">{resultFmt(-(neData.R10 ?? 0))}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowAllNERows(v => !v)}
              className="w-full mt-2 mb-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-gray-500 hover:bg-gray-100 transition-colors"
            >
              {showAllNERows ? '− Dölj tomma deklarationsrutor' : '+ Visa alla deklarationsrutor'}
            </button>

            <div className="my-3 border-t-2 border-dashed border-gray-300" />

            <div className="flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-700">
              <span>R11 Bokfört resultat</span>
              <span className={`whitespace-nowrap ${neData.R11 < 0 ? 'text-red-500' : ''}`}>{resultFmt(neData.R11)}</span>
            </div>

            <div className="flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600">
              <span className="flex items-center flex-wrap">
                R12 Bokfört resultat (överfört från R11)
                <Tooltip text="R12 är samma bokförda resultat som R11 och är startpunkten för de skattemässiga justeringarna på NE-bilagans sida 2." />
              </span>
              <span className="whitespace-nowrap">{resultFmt(neData.R12)}</span>
            </div>

            <div className="flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600">
              <span className="flex items-center flex-wrap">
                R13 Ej avdragsgilla kostnader
                <Tooltip text="Återläggning av bokförda ej avdragsgilla kostnader på 6072, 6982 och 6992. Avdragsgilla delar och momsavdrag bedöms separat." />
              </span>
              <span className="whitespace-nowrap">{resultFmt(neData.R13)}</span>
            </div>

            <div className={`${!showAllNERows && Math.abs(neData.R14 ?? 0) < 0.005 ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm italic font-bold text-gray-600`}>
              <span>R14 Bokförda intäkter som inte ska tas upp</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R14)}</span>
            </div>

            <div className="flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm text-gray-700">
              <span>R15 Intäkter som inte bokförts men ska tas upp</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R15)} <span className="ml-1 text-xs font-medium text-amber-900">Inte bedömt</span></span>
            </div>

            <div className="flex flex-wrap justify-between gap-x-3 border-b pb-2 pt-2 text-sm text-gray-700">
              <span>R16 Kostnader som inte bokförts men ska dras av</span>
              <span className="whitespace-nowrap">{resultFmt(neData.R16)} <span className="ml-1 text-xs font-medium text-amber-900">Inte bedömt</span></span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-gray-600">R15/R16: SoloLedger saknar individuell bedömning och använder 0 i beräkningen. Kontrollera om du har intäkter eller avdrag utanför det bokförda resultatet. Nollan är inte ett granskat skattebelopp.</p>

            <div className={`mt-4 p-4 sm:p-6 rounded-2xl border flex flex-wrap justify-between items-center gap-3 font-black italic ${r17Bg}`}>
              <span className={`text-xs uppercase flex items-center flex-wrap ${r17Color}`}>
                R17 Sammanlagt resultat
                <Tooltip text="R17 är resultatet efter skattemässiga justeringar: R12 + R13 − R14 + R15 − R16." />
              </span>
              <span className={`text-2xl tracking-tighter whitespace-nowrap ${r17Color}`}>{resultFmt(R17)}</span>
              <p className="w-full text-sm font-normal not-italic text-gray-700">Enligt SoloLedgers beräkning. Inte automatiskt ditt slutliga deklarationsresultat; egna skatteuppgifter och fler justeringar kan återstå hos Skatteverket.</p>
            </div>
          </div>

          {/* HÖGER KOLUMN: BALANS (B) */}
          <div className="space-y-4">
            <div className="flex items-end justify-between gap-3 mb-4">
              <h3 className="text-[10px] font-black uppercase text-gray-400 tracking-widest italic underline">
                Balans (B)
              </h3>
              <span className="text-[9px] text-gray-400 font-bold italic">
                NE förenklat årsbokslut
              </span>
            </div>

            <div className="rounded-3xl border border-gray-100 overflow-hidden">
              <div className="bg-gray-50 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-gray-400">
                Tillgångar
              </div>

              {[
                ['B1', 'Immateriella anläggningstillgångar', neData.B1],
                ['B2', 'Byggnader och markanläggningar', neData.B2],
                ['B3', 'Mark och andra tillgångar som inte får skrivas av', neData.B3],
                ['B4', 'Maskiner och inventarier', neData.B4],
                ['B5', 'Övriga anläggningstillgångar', neData.B5],
                ['B6', 'Varulager', neData.B6],
                ['B7', 'Kundfordringar', neData.B7],
                ['B8', 'Övriga fordringar', neData.B8],
                ['B9', 'Kassa och bank', neData.B9],
              ].filter(([, , value]) => showAllNERows || Math.abs(Number(value ?? 0)) >= 0.005).map(([code, label, value]) => (
                <div
                  key={String(code)}
                  className="flex flex-wrap justify-between gap-x-3 border-t border-gray-100 px-4 py-2.5 text-sm italic font-bold text-gray-600"
                >
                  <span><strong className="text-gray-800">{code}</strong> {label}</span>
                  <span className="whitespace-nowrap">{fmt(Number(value ?? 0))}</span>
                </div>
              ))}

              <div className="flex flex-wrap justify-between gap-x-3 border-t-2 border-gray-200 bg-gray-50 px-4 py-2.5 text-xs font-black uppercase italic text-gray-500">
                <span>Summa tillgångar</span>
                <span className="whitespace-nowrap">{fmt(tillgangar)}</span>
              </div>
            </div>

            <div className="rounded-3xl border border-gray-100 overflow-hidden">
              <div className="bg-gray-50 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-gray-400">
                Eget kapital & skulder
              </div>

              <div className="border-t border-gray-100 p-4 bg-emerald-50/30">
                <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1 text-sm font-black italic">
                  <span className="flex items-center flex-wrap">
                    B10 Eget kapital
                    <Tooltip text="Eget kapital = kapital på 2010/2019 + ackumulerat resultat efter bokförda resultatöverföringar + egna insättningar − egna uttag/skatteavräkning. Balanskonton förs vidare automatiskt mellan år; ingen extra IB-bokning behövs." />
                  </span>
                  <span className="text-emerald-600 whitespace-nowrap">{fmt(neData.B10_total)}</span>
                </div>

                <div className="mt-3 space-y-1.5 text-[9px] font-black uppercase tracking-tighter opacity-70">
                  <div className="flex flex-wrap justify-between gap-x-3 italic">
                    <span>Kapital på 2010/2019:</span>
                    <span>{fmt(neData.IB_kapital)}</span>
                  </div>

                  <div className="flex flex-wrap justify-between gap-x-3 italic">
                    <span>Resultat efter överföringar:</span>
                    <span>{fmt((neData.B10_total ?? 0) - (neData.IB_kapital ?? 0) - (neData.insattningar ?? 0) + (neData.uttag ?? 0))}</span>
                  </div>

                  <div className="flex flex-wrap justify-between gap-x-3 text-emerald-600 italic">
                    <span>Egna insättningar (2017/2018):</span>
                    <span>+{fmt(neData.insattningar)}</span>
                  </div>

                  <div className="flex flex-wrap justify-between gap-x-3 text-orange-600 italic">
                    <span className="flex items-center flex-wrap">
                      Uttag & skatteavräkning (2012/2013)
                      <Tooltip text="Privata uttag samt ägarens skatter och avgifter minskar eget kapital." />
                    </span>
                    <span>{fmt(-(neData.uttag ?? 0))}</span>
                  </div>
                </div>
              </div>

              <div className={`${!showAllNERows ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-t border-gray-100 px-4 py-2.5 text-sm italic font-bold text-gray-300 bg-gray-50/50`}>
                <span className="flex items-center">
                  B11 Obeskattade reserver
                  <Tooltip text="B11 fylls inte i när du upprättar förenklat årsbokslut." />
                </span>
                <span>—</span>
              </div>

              <div className={`${!showAllNERows ? "hidden " : ""}flex flex-wrap justify-between gap-x-3 border-t border-gray-100 px-4 py-2.5 text-sm italic font-bold text-gray-300 bg-gray-50/50`}>
                <span className="flex items-center">
                  B12 Avsättningar
                  <Tooltip text="B12 fylls inte i när du upprättar förenklat årsbokslut." />
                </span>
                <span>—</span>
              </div>

              {[
                ['B13', 'Låneskulder', neData.B13],
                ['B14', 'Skatteskulder', neData.B14],
                ['B15', 'Leverantörsskulder', neData.B15],
                ['B16', 'Övriga skulder', neData.B16],
              ].filter(([, , value]) => showAllNERows || Math.abs(Number(value ?? 0)) >= 0.005).map(([code, label, value]) => (
                <div
                  key={String(code)}
                  className="flex flex-wrap justify-between gap-x-3 border-t border-gray-100 px-4 py-2.5 text-sm italic font-bold text-gray-600"
                >
                  <span><strong className="text-gray-800">{code}</strong> {label}</span>
                  <span className="whitespace-nowrap">{fmt(Number(value ?? 0))}</span>
                  {code === 'B14' && (
                    <p className="basis-full mt-1 text-xs leading-relaxed font-medium not-italic text-gray-600">
                      B14 visar verksamhetens bokförda skulder för skatt och moms vid årets slut.
                      Utgående moms är moms på din försäljning som ska redovisas till Skatteverket och kan därför ingå här.
                      Momsen är inte en försäljningsintäkt.
                      En bokförd momsfordran visas i B8 Övriga fordringar.
                    </p>
                  )}
                </div>
              ))}

              <div className="flex flex-wrap justify-between gap-x-3 border-t-2 border-gray-200 bg-gray-50 px-4 py-2.5 text-xs font-black uppercase italic text-gray-500">
                <span>Summa eget kapital & skulder</span>
                <span className="whitespace-nowrap">{fmt(kapitalOchSkulder)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAllNERows(v => !v)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[9px] font-black uppercase tracking-wider text-gray-500 hover:bg-gray-100 transition-colors"
            >
              {showAllNERows ? '− Dölj tomma deklarationsrutor' : '+ Visa alla deklarationsrutor'}
            </button>

            <div className={hasBalanceDifference ? 'px-4 py-2 text-xs text-gray-600' : `rounded-2xl border px-4 py-3 text-[10px] font-black uppercase italic tracking-wider ${
              accountsToReview.length > 0 ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-gray-50 border-gray-200 text-gray-700'
            }`}>
              {!hasBalanceDifference
                ? accountsToReview.length > 0 ? `Balansdifferens ${fmt(balansDiff)} — konton behöver granskas` : 'Balansräkningen balanserar – kontroll av bokförda saldon'
                : <a href="#ne-bank-balance-review" className="underline">Se bank- och balanskontrollen ovan</a>}
            </div>
          </div>
        </div>

<section aria-label="Rapportens fullständiga granskningsvarningar">        <p className="mb-5 text-sm leading-relaxed text-gray-600">Beloppen bygger på bokföringen. Kända kontokopplingar och en balanserad balansräkning betyder inte att skatteuppgifterna är granskade eller att deklarationen är färdig.</p>        {neData.equityReviewRequired && (
          <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 break-words">
            <p className="font-bold">Kontrollera bokslutsverifikationerna</p>
            <p>B10 tar hänsyn till bokförda resultatöverföringar på 8990–8999 så att eget kapital inte räknas dubbelt. R-raderna har inte räknats om. Om ett annat system också har nollställt intäkts- och kostnadskontona behöver årets resultat stämmas av mot det systemets bokslut före deklaration. SoloLedger återskapar inte saknade resultatbelopp automatiskt.</p>
          </div>
        )}

        {taxReviews.length > 0 && (
          <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 break-words">
            <p className="font-bold">Skattejusteringar behöver granskas</p>
            <p>R13, R14 och R17 är preliminära. Ingen skattejustering har gissats för följande konton.</p>
            <ul className="my-2 list-disc space-y-2 pl-5">
              {taxReviews.map(row => <li key={row.accountNumber}>Konto {row.accountNumber}, saldo {fmt(row.balance)}: {row.reason}</li>)}
            </ul>
            <p className="font-bold">Använd inte NE-underlaget för deklaration innan kontona har granskats.</p>
          </div>
        )}
        {warnings.length > 0 && (
          <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-bold">NE-underlaget är inte komplett</p>
            <p>Beloppen ingår i det bokförda resultatet, men följande konton saknar en säker NE-klassificering.</p>
            <ul className="my-2 list-disc space-y-1 pl-5">
              {warnings.map(warning => (
                <li key={warning.accountNumber + '-' + warning.code}>{warning.message} Saldo: {fmt(warning.balance)}.</li>
              ))}
            </ul>
            <p>Resultatpåverkan som ännu saknar NE-ruta: {fmt(neData.unresolvedResultEffect)}</p>
            <p className="mt-2 font-bold">Använd inte NE-underlaget för deklaration innan kontona har granskats.</p>
          </div>
        )}
        {separateAccountWarnings.length > 0 && (
          <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 break-words">
            <p className="font-bold">Konton behöver granskas före deklaration</p>
            {hasChartConflicts && (
              <p className="mt-2 font-bold">Fördelningen mellan NE-rutorna är preliminär eftersom konton kan ha olika betydelse i BAS K1 och vanlig BAS. Visade belopp är oförändrade.</p>
            )}
            <p>En balansdifferens på 0 kr bevisar inte att NE-underlaget är komplett. Konton kan saknas eller ta ut varandra när beloppen räknas ihop.</p>
            <ul className="my-2 list-disc space-y-2 pl-5">
              {separateAccountWarnings.map(row => (
                <li key={row.accountNumber}>
                  <span className="font-bold">Konto {row.accountNumber}: {fmt(row.balance)}</span>
                  {' — '}{row.reason}
                </li>
              ))}
            </ul>
            <p>Saldo visas som debet minus kredit: resultatkonton för valt år, balanskonton till årets slut.</p>
            <p className="mt-2">Varningen betyder inte alltid att bokföringen är fel. Ändra inte bokföringen enbart för att få bort varningen. Ta hjälp av en redovisningskunnig om du är osäker.</p>
            <p className="mt-2 font-bold">Använd inte NE-underlaget för deklaration innan kontona har granskats.</p>
          </div>
        )}
        {neData.accountCoverage && (
          <details className="mb-6 rounded-2xl border border-gray-200 p-4 text-sm text-gray-700 break-words">
            <summary className="cursor-pointer font-bold">Kontotäckning ({accountCoverage.length} konton med saldo)</summary>
            <p className="my-3 text-sm">Kända kopplingar visar hur SoloLedger placerar bokförda belopp. De intygar inte att kontot använts rätt eller att skattebehandlingen är granskad.</p>
            <p className="mb-3 text-sm text-gray-600">{accountsToReview.length > 0 ? accountsToReview.length+' konton behöver granskas.' : 'Inga osäkra kontokopplingar hittades. Skatteuppgifter och underlag behöver fortfarande granskas.'}</p>
            <NEAccountTable key={userId+':'+selectedYear} rows={accountCoverage} owner={userId} year={selectedYear} />
          </details>
        )}
        {(!neData.neSalesClassification || neData.neSalesClassification.reviewRequired) && (
          <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-bold">R1/R2 behöver kontrolleras före deklaration</p>
            <p>{neData.neSalesClassification?.available
              ? `För ${neData.neSalesClassification.unresolvedCount} intäktsrader på 3010 saknas ett sparat NE-beslut. Beloppen ingår i resultatet, men fördelningen mellan R1 och R2 är preliminär.`
              : 'Sparad NE-klassificering är inte tillgänglig. R1/R2 visas enligt kontokopplingen och är inte färdigverifierade.'}</p>
            <p>Äldre försäljning kräver granskat underlag. Dagens momsprofil används inte för att klassificera historiken.</p>
          </div>
        )}

        {(hasBalanceDifference || hasUnclassifiedNegativeBank) && (
          <section id="ne-bank-balance-review" role="alert" aria-label="Kontrollera bank och balans" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 break-words">
            <h3 className="font-bold">Kontrollera bank och balans</h3>
            <dl className="mt-2 divide-y divide-amber-200">
              {hasUnclassifiedNegativeBank && <div className="py-2 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-3">
                <dt className="font-semibold">Negativ kassa/bank</dt>
                <dd>
                  <p className="font-semibold">{fmt(unclassifiedNegativeBankBalance)}</p>
                  {negativeBankBalances.length > 0 && <ul className="my-1 flex flex-wrap gap-x-4 gap-y-1">{negativeBankBalances.map(row => <li key={row.accountNumber}>Konto {row.accountNumber}: {fmt(row.balance)}</li>)}</ul>}
                  <p>Stäm av saldot och underlaget för eventuell kredit eller skuld. SoloLedger flyttar inte beloppet till en skuldruta automatiskt.</p>
                </dd>
              </div>}
              {hasBalanceDifference && <div className="py-2 sm:grid sm:grid-cols-[10rem_1fr] sm:gap-3">
                <dt className="font-semibold">Balansdifferens</dt>
                <dd><p className="font-semibold">{fmt(balansDiff)}</p><p>Balansdifferensen överstiger 0,01 kr. Tillgångar stämmer inte med eget kapital och skulder. Stäm av bokföringen och NE-underlaget.</p></dd>
              </div>}
            </dl>
            <p className="mt-2">Granska före deklaration. Året kan inte låsas så länge någon av dessa kontroller visar en avvikelse.</p>
          </section>
        )}

</section>        {/* Låsningsknapp */}
        <div id="ne-year-lock" tabIndex={-1} className="mt-8 pt-6 border-t border-dashed border-gray-200 flex justify-end">
          {isYearLocked ? (
            <div className="w-full sm:w-auto flex items-center justify-center gap-2 text-amber-600 bg-amber-50 border border-amber-200 rounded-2xl px-5 py-3">
              <span>🔒</span>
              <span className="text-[10px] font-black uppercase tracking-widest text-center">
                Räkenskapsår {selectedYear} är låst
              </span>
            </div>
          ) : (
            <div className="w-full sm:w-auto">
              {yearCloseBlockReason && (
                <div className="mb-3 max-w-sm text-center text-xs text-gray-600">
                  {hasBalanceDifference || hasUnclassifiedNegativeBank
                    ? <><a href="#ne-bank-balance-review" className="underline">Årslåsning spärrad – se bank och balans ovan.</a>{externalYearCloseBlockReason && <p className="mt-2">{externalYearCloseBlockReason}</p>}</>
                    : yearCloseBlockReason}
                </div>
              )}
              <button
                onClick={lockYear}
                disabled={lockState.disabled}
                aria-disabled={lockState.disabled} aria-busy={lockState.busy} aria-describedby="ne-lock-reason"
                title={yearCloseBlockReason ?? undefined}
                className={`sl-action w-full sm:w-auto group flex items-center justify-center gap-2 rounded-2xl px-6 py-3 transition-all duration-200 shadow-md ${
                  yearCloseBlocked
                    ? 'cursor-not-allowed bg-gray-300 text-gray-500 shadow-none'
                    : 'bg-gray-800 hover:bg-red-700 text-white hover:shadow-lg'
                }`}
              >
                <span className="text-base">🔒</span>
                <span className="text-[10px] font-black uppercase tracking-widest">
                  Lås räkenskapsår {selectedYear}
                </span>
              </button>
              <ActionReason state={lockState} id="ne-lock-reason" />
            </div>
          )}
        </div>
      </div>
        <NEDeclarationGuide key={`${userId}:${selectedYear}:${companyName}`} year={selectedYear} companyName={companyName} onOpenYearEnd={onOpenYearEnd} initialOpenDetails={initialGuideOpenDetails} />
        {userId && <NEUnderlagReview key={`${userId}:${selectedYear}`} owner={userId} year={selectedYear} source={neData} />}
    </div>
  )
}
