'use client'
import { useId } from 'react'
import type { ActionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'

export default function HistoryActions({ booked, edit, correction, onEdit, onCorrect, variant = 'row' }: {
  booked: boolean; edit?: ActionAvailability; correction?: ActionAvailability; onEdit: () => void; onCorrect: () => void; variant?: 'icon' | 'row' | 'link'
}) {
  const id = useId()
  const sharedReason = edit?.disabled && correction?.disabled && edit.reason === correction.reason
  const editLabel = booked ? 'Hantera bilaga' : 'Redigera'
  const editClass = variant === 'icon' ? 'w-11 h-11 inline-flex items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-50 hover:text-emerald-600 transition-all'
    : variant === 'link' ? 'text-emerald-700 underline' : 'flex-1 h-10 rounded-xl bg-gray-50 text-gray-500 hover:bg-emerald-50 hover:text-emerald-600 font-black text-xs uppercase tracking-wide transition-colors'
  const correctionClass = variant === 'icon' ? 'w-11 h-11 inline-flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50 hover:text-red-500 transition-all font-bold'
    : variant === 'link' ? 'text-red-700 underline' : 'flex-1 h-10 rounded-xl bg-gray-50 text-gray-500 hover:bg-red-50 hover:text-red-500 font-black text-xs uppercase tracking-wide transition-colors'
  return <div className={variant === 'row' ? 'pt-3 border-t border-gray-100' : variant === 'link' ? 'mt-3 text-xs font-bold' : undefined}><div className="flex flex-wrap gap-2">
    {edit && <button type="button" className={`sl-action ${editClass}`} disabled={edit.disabled} aria-busy={edit.busy} aria-label={editLabel}
      aria-describedby={edit.disabled ? id + '-edit' : undefined} onClick={() => { if (!edit.disabled) onEdit() }}>{variant === 'icon' ? '✎' : variant === 'link' ? editLabel : `✎ ${editLabel}`}</button>}
    {correction && <button type="button" className={`sl-action ${correctionClass}`} disabled={correction.disabled} aria-busy={correction.busy} aria-label="Korrigera"
      aria-describedby={correction.disabled ? id + (sharedReason ? '-edit' : '-correction') : undefined} onClick={() => { if (!correction.disabled) onCorrect() }}>{variant === 'icon' ? '✕' : variant === 'link' ? 'Korrigera' : '✕ Korrigera'}</button>}
  </div>{edit && <ActionReason id={id + '-edit'} state={edit} />}{correction && !sharedReason && <ActionReason id={id + '-correction'} state={correction} />}</div>
}
