'use client'
import { useId, type MouseEvent } from 'react'
import type { ActionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'

// Same text-link presentation as the approved 4B.3 action; owners keep their reset logic.
export default function ClearDraftAction({ state, showReason, onClear }: {
  state: ActionAvailability; showReason: boolean; onClear: (event: MouseEvent<HTMLButtonElement>) => void
}) {
  const reasonId = useId()
  const explanation = showReason ? state.reason : null
  return <div className="mt-1 flex flex-col items-end">
    <button type="button" onClick={onClear} disabled={state.disabled}
      aria-describedby={state.disabled && explanation ? reasonId : undefined}
      className="sl-clear-draft inline-flex min-h-9 items-center justify-center gap-1.5 self-end whitespace-nowrap rounded text-xs font-medium text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:text-slate-600">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" fill="none" className="size-3.5 shrink-0" stroke="currentColor" strokeWidth="1.5">
        <path d="M3 6a5 5 0 1 1 0 4M3 2v4h4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>Rensa formulär</span>
    </button>
    <ActionReason id={reasonId} state={{ ...state, reason: explanation }} />
  </div>
}
