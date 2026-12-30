'use client'

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Only presentation ownership: no operation state, storage, retries or callbacks.
let activeToast: { id: string; target: Element } | null = null
const subscribers = new Set<() => void>()
const subscribe = (listener: () => void) => { subscribers.add(listener); return () => { subscribers.delete(listener) } }
function showToast(toast: typeof activeToast) { activeToast = toast; subscribers.forEach(listener => listener()) }

export type ResultNoticeKind = 'success' | 'error' | 'warning' | 'pending' | 'info'

// Conservatively retain known mixed success/instruction messages. This never
// classifies the accounting outcome; the existing flow remains authoritative.
export function resultNeedsAttention(message: string) {
  return /kunde inte|okänt|osäkert|osäkra|listan stoppades|ännu inte behandlade|återuppta samma/i.test(message)
}

function SuccessToast({ message, eventKey }: { message: string; eventKey: unknown }) {
  const id = useId()
  const anchor = useRef<HTMLSpanElement>(null)
  const active = useSyncExternalStore(subscribe, () => activeToast, () => null)
  useEffect(() => {
    showToast({ id, target: anchor.current?.closest('dialog') ?? document.body })
    const timer = window.setTimeout(() => { if (activeToast?.id === id) showToast(null) }, 5000)
    return () => { window.clearTimeout(timer); if (activeToast?.id === id) showToast(null) }
  }, [id, message, eventKey])
  return <><span ref={anchor} hidden />{active?.id === id && createPortal(
    <div className="sl-result-toast" role="status" aria-live="polite" aria-atomic="true" data-result-toast>
      <span aria-hidden="true" className="sl-result-icon">✓</span><span>{message}</span>
    </div>, active.target)}</>
}

export default function ResultNotice({ kind, message, receipt = false, busy = false, id, children, eventKey = message }: {
  kind: ResultNoticeKind; message: string; receipt?: boolean; busy?: boolean; id?: string; children?: ReactNode; eventKey?: unknown
}) {
  const tone = kind === 'success' && resultNeedsAttention(message) ? 'warning' : kind
  const success = tone === 'success'
  const persistent = !success || receipt || busy || children
  return <>
    {success && !busy && <SuccessToast message={receipt ? 'Klart – kvittot finns vid åtgärden.' : message.replace(/^[✓✅]\s*/, '')} eventKey={eventKey} />}
    {persistent && <div id={id} className={`sl-result-notice sl-result-${tone}`} data-result-kind={tone}
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'} aria-atomic="true">
      <span aria-hidden="true" className="sl-result-icon">{success ? '✓' : tone === 'error' ? '!' : tone === 'warning' ? '△' : tone === 'pending' ? '…' : 'i'}</span>
      <div className="min-w-0">{receipt && success && <p className="mb-1 font-semibold">Kvitto</p>}<p className="whitespace-pre-line">{message}</p>{children}</div>
    </div>}
  </>
}
