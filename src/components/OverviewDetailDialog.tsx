'use client'

import { useId, type ReactNode } from 'react'
import SieImportDialogFrame from './SieImportDialogFrame'

export default function OverviewDetailDialog({ title, year, returnFocus, onClose, children }: {
  title: string; year: number; returnFocus: HTMLElement | null; onClose: () => void; children: ReactNode
}) {
  const id = useId()
  return <SieImportDialogFrame busy={false} onCancel={onClose} labelledBy={id + '-title'} describedBy={id + '-intro'}
    initialFocus="[data-detail-close]" returnFocus={returnFocus}
    focusableSelector="button:not(:disabled), summary, a[href], [tabindex='0']"
    className="m-auto w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:w-[calc(100%-2rem)]">
    <div className="flex max-h-[92dvh] flex-col sm:max-h-[88dvh]">
      <header className="shrink-0 border-b border-slate-100 px-4 py-4 sm:px-6">
        <p className="text-xs font-semibold text-emerald-700">Ekonomiöversikt · {year}</p>
        <h2 id={id + '-title'} className="mt-1 text-xl font-bold sm:text-2xl">{title}</h2>
        <p id={id + '-intro'} className="sr-only">Detaljer för {year}. Visningen ändrar inga uppgifter.</p>
      </header>
      <div data-overview-content tabIndex={0} role="region" aria-label="Detaljinnehåll"
        className="sl-overview-detail min-h-0 overflow-y-auto px-4 py-4 text-sm leading-relaxed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-700 sm:px-6">
        {children}
      </div>
      <footer className="flex shrink-0 justify-end border-t border-slate-100 bg-white px-4 py-3 sm:px-6">
        <button data-detail-close type="button" onClick={onClose} className="sl-action min-h-11 w-full rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-700 sm:w-auto">Stäng</button>
      </footer>
    </div>
  </SieImportDialogFrame>
}
