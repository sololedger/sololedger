'use client'
import { actionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'
import { useId } from 'react'

interface Props {
  name: string
  hidden: boolean | undefined
  disabled: boolean
  onToggle: () => void
}

export default function CategoryVisibilityControl({ name, hidden, disabled, onToggle }: Props) {
  const reasonId = useId()
  const state = actionAvailability({ busy: disabled, busyReason: 'Sparar kategorins synlighet…', blockedReason: typeof hidden !== 'boolean' ? 'Synligheten kunde inte läsas. Läs in kontoplanen igen.' : null })
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="font-semibold text-gray-700" title="Synlighet vid ny bokföring">{hidden === true ? 'Dold' : hidden === false ? 'Visad' : 'Synlighet kunde inte läsas'}</span>
      <button type="button" onClick={() => { if (!state.disabled) onToggle() }} disabled={state.disabled} aria-busy={state.busy} aria-describedby={reasonId}
        aria-label={hidden ? 'Visa igen: ' + name : 'Dölj vid ny bokföring: ' + name}
        className="sl-action rounded-lg border px-3 py-2 font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">
        {hidden ? 'Visa igen' : 'Dölj'}
      </button>
      <ActionReason state={state} id={reasonId} />
    </div>
  )
}
