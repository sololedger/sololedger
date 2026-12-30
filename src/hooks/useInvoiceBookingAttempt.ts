'use client'
import { useEffect, useRef, useState } from 'react'
import { requireProfileContext } from '@/lib/profileContext'
import { useProfileContextReady } from './useProfileContextReady'
import { submitInvoiceBookingAttempt } from '@/lib/accountingService'
import { readInvoiceBookingAttempt, runInvoiceBookingAttempt, type InvoiceBookingAttempt } from '@/lib/invoiceBookingAttempt'

export function useInvoiceBookingAttempt(owner: string | undefined) {
  const profileReady = useProfileContextReady()
  const [snapshot, setSnapshot] = useState<{ owner: string; ready: boolean; pending: InvoiceBookingAttempt | null; error: string | null } | null>(null)
  const alive = useRef(false)
  function isCurrent() {
    try { return alive.current && !!owner && requireProfileContext().userId === owner } catch { return false }
  }
  function refresh() {
    if (!isCurrent() || !owner) return
    try {
      if (!navigator.locks) throw new Error('Webbläsaren saknar stöd för säker återupptagning. Använd en uppdaterad webbläsare.')
      const pending = readInvoiceBookingAttempt(window.localStorage, owner)
      if (isCurrent()) setSnapshot({ owner, ready: true, pending, error: null })
    } catch (error) {
      if (isCurrent()) setSnapshot({ owner, ready: false, pending: null, error: error instanceof Error ? error.message : 'Lagringen kunde inte kontrolleras.' })
    }
  }
  const notify = () => window.dispatchEvent(new Event('sololedger-invoice-attempt-changed'))
  useEffect(() => {
    alive.current = true
    let disposed = false
    void Promise.resolve().then(() => { if (!disposed) refresh() })
    const changed = () => refresh()
    window.addEventListener('storage', changed)
    window.addEventListener('sololedger-invoice-attempt-changed', changed)
    return () => { disposed = true; alive.current = false; window.removeEventListener('storage', changed); window.removeEventListener('sololedger-invoice-attempt-changed', changed) }
    // Events recheck the profile before reading only this owner's marker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, profileReady])
  async function run(recover: boolean, create: () => Promise<InvoiceBookingAttempt>, onDispatch: () => void) {
    const ticket = requireProfileContext()
    if (!owner || ticket.userId !== owner || !isCurrent()) throw new Error('Inloggningen har ändrats. Läs in profilen igen.')
    const assertOwner = () => { if (!alive.current || requireProfileContext(ticket).userId !== owner) throw new Error('Inloggningen har ändrats. Återuppta försöket med rätt användare.') }
    try {
      return await runInvoiceBookingAttempt({ owner, recover, storage: window.localStorage, locks: navigator.locks,
        assertOwner, create, onSaved: notify, onDispatch, submit: submitInvoiceBookingAttempt })
    } finally { notify() }
  }
  const visible = snapshot?.owner === owner && owner ? snapshot : null
  return { ready: profileReady && (visible?.ready ?? false), pending: visible?.pending ?? null, error: visible?.error ?? null, run, refresh, isCurrent }
}
