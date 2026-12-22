'use client'

import { useEffect, useRef, type ReactNode } from 'react'

// SIE presentation only. The caller owns the pending-operation guard.
export default function SieImportDialogFrame({ children, busy, onCancel }: {
  children: ReactNode
  busy: boolean
  onCancel: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    dialog.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    return () => {
      dialog.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  return <dialog
    ref={dialogRef}
    className="sie-proposal"
    aria-label="Importera bokföring"
    aria-busy={busy}
    tabIndex={-1}
    onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const nodes = [...(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), summary, a[href]'
      ) ?? [])].filter(node => node.getClientRects().length && node.tabIndex >= 0)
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
