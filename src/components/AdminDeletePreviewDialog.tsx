'use client'

import { useEffect, useRef, type ReactNode } from 'react'

// Specific to Admin deletion. The parent owns the synchronous operation guard;
// dismissing a dialog cannot cancel an already submitted server operation.
export default function AdminDeletePreviewDialog({ children, busy, onCancel }: {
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
    dialog.querySelector<HTMLButtonElement>('[data-safe-cancel]')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  useEffect(() => {
    if (busy) dialogRef.current?.focus({ preventScroll: true })
    else dialogRef.current?.querySelector<HTMLButtonElement>('[data-safe-cancel]')?.focus({ preventScroll: true })
  }, [busy])

  return <dialog
    ref={dialogRef}
    className="admin-preview-dialog"
    aria-labelledby="admin-preview-title"
    aria-describedby={busy ? 'admin-preview-consequences admin-deletion-pending' : 'admin-preview-consequences'}
    tabIndex={-1}
    onCancel={event => { event.preventDefault(); onCancel() }}
    onKeyDown={event => {
      if (event.key !== 'Tab') return
      const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), summary, a[href], input:not(:disabled)'
      ) ?? [])].filter(node => node.tabIndex >= 0 && node.getClientRects().length)
      const first = items[0], last = items[items.length - 1]
      if (!first) { event.preventDefault(); dialogRef.current?.focus({ preventScroll: true }) }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }}
  >{children}</dialog>
}
