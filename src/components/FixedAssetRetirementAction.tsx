'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { formatIsoDateSv } from '@/lib/dateUi'

interface FixedAssetRetirementActionProps {
  assetName: string
  retirementDate: string
  disabled: boolean
  disabledReasonId?: string
  onConfirm: () => Promise<void>
}

// Confirmation only. The existing handler/service remains responsible for the
// register operation and all original server-side ownership/year/status checks.
export default function FixedAssetRetirementAction({
  assetName, retirementDate, disabled, disabledReasonId, onConfirm,
}: FixedAssetRetirementActionProps) {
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
    const dialog = dialogRef.current
    const trigger = triggerRef.current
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
    try {
      await onConfirm()
    } finally {
      inFlight.current = false
      if (active.current) {
        setSubmitting(false)
        setOpen(false)
      }
    }
  }

  return <>
    <button
      ref={triggerRef}
      type="button"
      title="Ändrar bara registerstatus. Ingen försäljning, kreditnota eller bokföringsrättelse skapas."
      aria-describedby={disabled ? disabledReasonId : undefined}
      onClick={() => { if (!disabled) setOpen(true) }}
      disabled={disabled}
      className="rounded-lg border border-gray-200 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-gray-500 hover:bg-gray-50 disabled:cursor-not-allowed disabled:bg-gray-100"
    >Inte längre i bruk</button>
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      className="asset-retirement-dialog"
      onCancel={event => { event.preventDefault(); cancel() }}
      onClose={() => { if (!inFlight.current) setOpen(false) }}
      onKeyDown={event => {
        if (event.key !== 'Tab') return
        const first = cancelRef.current
        const last = confirmRef.current
        if (!first || !last) return
        if (first.disabled && last.disabled) {
          event.preventDefault()
        } else if (event.shiftKey && document.activeElement === first && !last.disabled) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last && !first.disabled) {
          event.preventDefault()
          first.focus()
        }
      }}
    >
      <h2 id={`${id}-title`}>Markera som inte längre i bruk?</h2>
      <div id={`${id}-description`}>
        <dl className="asset-retirement-target">
          <div><dt>Inventarie</dt><dd>{assetName}</dd></div>
          <div><dt>Avslutsdatum</dt><dd>{formatIsoDateSv(retirementDate)}</dd></div>
        </dl>
        <p>Markeringen ändrar bara registerstatus.</p>
        <ul>
          <li>Befintlig bokföring, moms och bokförda avskrivningar ändras inte.</li>
          <li>Utrustningen kan inte längre kopplas till framtida paketköp.</li>
          <li>Markeringen kan inte ångras i appen idag.</li>
        </ul>
      </div>
      {submitting && <p role="status">Utrustningens status sparas. Vänta tills det är klart. Stängning avbryter inte en redan skickad åtgärd.</p>}
      {disabled && !submitting && <p role="status">Åtgärden är spärrad. Avbryt och kontrollera årslås och pågående åtgärder.</p>}
      <div className="asset-retirement-buttons">
        <button ref={cancelRef} type="button" disabled={submitting} onClick={cancel} className="asset-retirement-cancel">Avbryt</button>
        <button ref={confirmRef} type="button" disabled={disabled || submitting} onClick={() => void confirm()} className="asset-retirement-confirm">{submitting ? 'Bekräftar…' : 'Bekräfta'}</button>
      </div>
    </dialog>
  </>
}
