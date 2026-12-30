'use client'

import { useEffect, useRef, useState } from 'react'
import { requireProfileContext, type ProfileTicket } from '@/lib/profileContext'
import { readAssetStatus, runAssetStatus, type AssetStatusAttempt, type AssetStatusRequest } from '@/lib/fixedAssetStatus'
import { sendAssetStatus } from '@/lib/fixedAssetStatusService'

export function useFixedAssetStatus(owner: string) {
  const [snapshot, setSnapshot] = useState<{ ticket: ProfileTicket; attempt: AssetStatusAttempt | null; error: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const flight = useRef(false), alive = useRef(false)
  function refresh() {
    if (!alive.current) return
    try {
      const ticket = requireProfileContext(); if (ticket.userId !== owner) return
      try { if (!navigator.locks) throw new Error('Webbläsaren saknar stöd för säkra statusförsök.'); setSnapshot({ ticket, attempt: readAssetStatus(localStorage, owner), error: null }) }
      catch (e) { setSnapshot({ ticket, attempt: null, error: e instanceof Error ? e.message : 'Lagringen kunde inte läsas.' }) }
    } catch { /* profile unavailable */ }
  }
  useEffect(() => {
    alive.current = true
    const timer = window.setTimeout(refresh, 0), listener = () => refresh()
    window.addEventListener('storage', listener); window.addEventListener('sololedger-asset-status', listener)
    return () => { alive.current = false; clearTimeout(timer); window.removeEventListener('storage', listener); window.removeEventListener('sololedger-asset-status', listener) }
    // Keep stored attempts bound to their original owner/profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner])
  let visible: typeof snapshot = null
  try { if (snapshot?.ticket === requireProfileContext() && snapshot.ticket.userId === owner) visible = snapshot } catch { /* hidden */ }
  async function run(request?: AssetStatusRequest, replay = false) {
    if (flight.current) return null
    const ticket = requireProfileContext(); if (ticket.userId !== owner) return null
    const assertOwner = () => { requireProfileContext(ticket); if (!alive.current) throw new Error('Vyn har stängts.') }
    flight.current = true; setBusy(true)
    try {
      assertOwner()
      return await runAssetStatus({ owner, request, replay, storage: localStorage, locks: navigator.locks, assertOwner,
        changed: () => window.dispatchEvent(new Event('sololedger-asset-status')), send: sendAssetStatus })
    } finally { flight.current = false; if (alive.current) { setBusy(false); refresh() } }
  }
  return { attempt: visible?.attempt ?? null, ready: !!visible && !visible.error, error: visible?.error ?? null, busy, run, refresh }
}
