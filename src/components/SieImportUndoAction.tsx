'use client'

import { useEffect, useId, useRef, useState } from 'react'

// Confirmation for this one economic action, not a generic dialog replacement.
// The existing handler/RPC retains all ownership, year, VAT and correction checks.
export default function SieImportUndoAction({ filename, verificationCount, disabled, onConfirm }: {
  filename: string
  verificationCount: number
  disabled: boolean
  onConfirm: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inFlight = useRef(false)
  const active = useRef(true)
  const id = useId()

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  useEffect(() => {
    if (!open || !dialogRef.current) return
    const dialog = dialogRef.current, trigger = triggerRef.current
    dialog.showModal()
    cancelRef.current?.focus()
    return () => {
      dialog.close()
      if (trigger?.isConnected) trigger.focus()
    }
  }, [open])

  function cancel() {
    if (!inFlight.current) setOpen(false)
  }

  async function confirm() {
    if (!active.current || !open || disabled || inFlight.current) return
    inFlight.current = true
    setSubmitting(true)
    try { await onConfirm() } finally {
      inFlight.current = false
      if (active.current) { setSubmitting(false); setOpen(false) }
    }
  }

  return <>
    <button ref={triggerRef} type="button" disabled={disabled}
      onClick={() => { if (!disabled) setOpen(true) }}
      className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
      Ångra import
    </button>
    <dialog ref={dialogRef} className="sie-undo-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
      onCancel={event => { event.preventDefault(); cancel() }}
      onClose={() => { if (!inFlight.current) setOpen(false) }}
      onKeyDown={event => {
        if (event.key !== 'Tab') return
        const first = cancelRef.current, last = confirmRef.current
        if (!first || !last) return
        if (first.disabled && last.disabled) event.preventDefault()
        else if (event.shiftKey && document.activeElement === first && !last.disabled) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last && !first.disabled) { event.preventDefault(); first.focus() }
      }}>
      <h2 id={`${id}-title`}>Ångra SIE-import?</h2>
      <div id={`${id}-description`}>
        <p className="undo-target">Fil: {filename}</p>
        <ul>
          <li>{verificationCount} {verificationCount === 1 ? 'importerad verifikation' : 'importerade verifikationer'} rättas med {verificationCount === 1 ? 'en ny rättelseverifikation' : 'nya rättelseverifikationer'} (KORRVER).</li>
          <li>Originalverifikationerna ligger kvar. Ingen bokföringshistorik raderas.</li>
          <li>Rättelserna ändrar bokföringen och kan påverka dina rapporter.</li>
          <li>För moms krävs att original och rättelse hör till samma verifierade öppna momsperiod. Historiska momsperioder kräver separat hantering.</li>
          <li>Ångringen stoppas om året är låst, om omvänd moms är osäker eller om tidigare rättelser finns.</li>
        </ul>
      </div>
      {submitting && <p role="status">Ångringen behandlas. Vänta på resultatet.</p>}
      {disabled && !submitting && <p role="status">Åtgärden är spärrad medan en annan ångring pågår.</p>}
      <div className="sie-undo-buttons">
        <button ref={cancelRef} type="button" disabled={submitting} onClick={cancel}>Avbryt</button>
        <button ref={confirmRef} type="button" disabled={submitting || disabled} onClick={() => void confirm()}>{submitting ? 'Ångrar…' : 'Ångra import'}</button>
      </div>
    </dialog>
  </>
}
