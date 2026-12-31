'use client'

import { useId } from 'react'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import SieImportDialogFrame from './SieImportDialogFrame'
import type { ConfirmationController, ConfirmationRequest } from '@/hooks/useConfirmation'

export default function ConfirmationDialog({ controller }: { controller: ConfirmationController }) {
  if (!controller.request) return null
  return <ConfirmationContent request={controller.request} decide={controller.decide} />
}

function ConfirmationContent({ request, decide }: { request: ConfirmationRequest; decide: ConfirmationController['decide'] }) {
  const id = useId()
  const profileReady = useProfileContextReady()
  return <SieImportDialogFrame busy={false} onCancel={() => decide(request, false)} labelledBy={id + '-title'} describedBy={id + '-description'}
    initialFocus="[data-safe-cancel]" returnFocus={request.returnFocus}
    className="m-auto w-[calc(100%-1rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/40 sm:w-[calc(100%-2rem)]">
    <div className="flex max-h-[92dvh] flex-col sm:max-h-[88dvh]">
      <header className="shrink-0 border-b border-slate-100 px-4 py-4 sm:px-6">
        <p className="text-xs font-semibold text-emerald-700">Kontrollera innan du bekräftar</p>
        <h2 id={id + '-title'} className="mt-1 text-xl font-bold sm:text-2xl">{request.title}</h2>
      </header>
      <div className="min-h-0 overflow-y-auto px-4 py-4 text-sm leading-relaxed sm:px-6">
        <div id={id + '-description'} className="whitespace-pre-line">{request.description}</div>
        {request.details && <div className="mt-4 break-words rounded-xl border border-slate-200 bg-slate-50 p-4">{request.details}</div>}
      </div>
      <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
        <button data-safe-cancel type="button" onClick={() => decide(request, false)} className="sl-action min-h-11 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">Avbryt</button>
        <button type="button" disabled={!profileReady} onClick={() => { if (profileReady) decide(request, true) }} className={'sl-action min-h-11 rounded-xl px-5 py-3 text-sm font-semibold text-white ' + (request.danger ? 'bg-red-700 hover:bg-red-800' : 'bg-emerald-700 hover:bg-emerald-800')}>{request.confirmLabel}</button>
      </footer>
    </div>
  </SieImportDialogFrame>
}
