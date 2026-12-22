'use client'

import { useEffect, useRef } from 'react'
import Paywall from './Paywall'

// Uses the approved Admin/SIE focus pattern; checkout remains in SubscribeButton.
export default function PremiumQuotaDialog({ user, onClose }: {
  user: { id: string }
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    dialog.querySelector<HTMLButtonElement>('[data-safe-close]')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  return <dialog
    ref={dialogRef}
    className="sl-quota-dialog"
    aria-labelledby="sl-quota-title"
    aria-describedby="sl-quota-consequences"
    tabIndex={-1}
    onCancel={event => { event.preventDefault(); onClose() }}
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
  >
    <header>
      <div>
        <p className="sl-quota-eyebrow">Gratisplan · 15 / 15 verifikationer</p>
        <h2 id="sl-quota-title">Gratisgränsen är nådd</h2>
      </div>
      <button type="button" data-safe-close className="sl-quota-close" onClick={onClose} aria-label="Stäng kvotinformation">Stäng</button>
    </header>
    <div id="sl-quota-consequences" className="sl-quota-content">
      <Paywall feature="Obegränsat antal transaktioner" user={user} />
    </div>
  </dialog>
}
