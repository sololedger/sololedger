'use client'
import { useEffect, useRef, useState } from 'react'
import { requireProfileContext } from '@/lib/profileContext'
import { bookPurchaseBookingAttempt, closePurchaseBookingAttempt } from '@/lib/accountingService'
import { assertNoLegacyPurchase, readPurchaseBookingAttempt, runPurchaseBookingAttempt,
  type PurchaseBookingAttempt, type PurchaseBookingKind } from '@/lib/purchaseBookingAttempt'

type Snapshot = { owner: string; ready: boolean; pending: PurchaseBookingAttempt | null; error: string | null }

export function usePurchaseBookingAttempt(owner: string | undefined, profileReady = true) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const alive = useRef(false)
  function isCurrent() {
    try { return alive.current && profileReady && !!owner && requireProfileContext().userId === owner }
    catch { return false }
  }
  function refresh() {
    if (!isCurrent() || !owner) return
    try {
      if (!navigator.locks) throw new Error('Webbläsaren saknar stöd för säker återupptagning. Använd en uppdaterad webbläsare.')
      assertNoLegacyPurchase(window.localStorage, window.sessionStorage)
      const pending = readPurchaseBookingAttempt(window.localStorage, owner)
      if (isCurrent()) setSnapshot({ owner, ready: true, pending, error: null })
    } catch (error) {
      if (isCurrent()) setSnapshot({ owner, ready: false, pending: null,
        error: error instanceof Error ? error.message : 'Köpförsökets lagring kunde inte kontrolleras. Inga nya köp kan bokföras.' })
    }
  }
  function notify() {
    window.dispatchEvent(new Event('sololedger-purchase-attempt-changed'))
  }
  useEffect(() => {
    alive.current = true
    let disposed = false
    void Promise.resolve().then(() => { if (!disposed) refresh() })
    const changed = () => refresh()
    window.addEventListener('storage', changed)
    window.addEventListener('sololedger-purchase-attempt-changed', changed)
    return () => {
      disposed = true; alive.current = false
      window.removeEventListener('storage', changed)
      window.removeEventListener('sololedger-purchase-attempt-changed', changed)
    }
    // Each event rechecks the verified profile and reads this owner's current marker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, profileReady])

  async function run(kind: PurchaseBookingKind, recover: boolean, create: () => Promise<PurchaseBookingAttempt>, onDispatch: () => void, close = false) {
    const ticket = requireProfileContext()
    if (!owner || ticket.userId !== owner || !isCurrent()) throw new Error('Inloggningen har ändrats. Läs in profilen igen.')
    const assertOwner = () => { if (!alive.current || requireProfileContext(ticket).userId !== owner) throw new Error('Inloggningen har ändrats. Återuppta försöket när rätt användare är inloggad.') }
    try {
      return await runPurchaseBookingAttempt({ owner, kind, recover, storage: window.localStorage,
        sessionStorage: window.sessionStorage, locks: navigator.locks, assertOwner, create,
        submit: close ? closePurchaseBookingAttempt : bookPurchaseBookingAttempt, onSaved: notify, onDispatch })
    } finally { notify() }
  }
  const visible = profileReady && snapshot?.owner === owner && owner ? snapshot : null
  return { ready: visible?.ready ?? false, pending: visible?.pending ?? null,
    error: visible?.error ?? null, run, refresh, isCurrent }
}
