'use client'

import { useEffect, useRef, type ReactNode } from 'react'

// The original SIE defaults remain unchanged. Other confirmations reuse this
// approved modal/focus frame; callers still own all operation guards.
export default function SieImportDialogFrame({ children, busy, onCancel, className = 'sie-proposal', label = 'Importera bokföring', labelledBy, describedBy, initialFocus = 'button:not(:disabled)', returnFocus, focusableSelector = 'button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), summary, a[href]' }: {
  children: ReactNode
  busy: boolean
  onCancel: () => void
  className?: string
  label?: string
  labelledBy?: string
  describedBy?: string
  initialFocus?: string
  returnFocus?: HTMLElement | null
  focusableSelector?: string
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    dialog.showModal()
    dialog.querySelector<HTMLElement>(initialFocus)?.focus()
    return () => {
      dialog.close()
      const restore = () => {
        if (returnFocus && document.querySelector('dialog[open]')) return
        if (previous?.isConnected && !previous.matches(':disabled')) previous.focus()
      }
      restore()
      // New confirmations may release a caller's pending guard just after
      // closing. Retry once after that render; original SIE defaults do not.
      if (returnFocus && previous?.matches(':disabled')) requestAnimationFrame(restore)
    }
  }, [initialFocus, returnFocus])

  return <dialog
    ref={dialogRef}
    className={className}
    aria-label={labelledBy ? undefined : label}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    aria-busy={busy}
    tabIndex={-1}
    onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const nodes = [...(dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? [])].filter(node => node.getClientRects().length && node.tabIndex >= 0)
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (!first) {
        event.preventDefault()
        dialogRef.current?.focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }}
  >{children}</dialog>
}
