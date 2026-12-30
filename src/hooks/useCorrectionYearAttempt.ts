'use client'
import type { CorrectionReviewPlan } from '@/lib/correctionReview'
import { useEffect, useRef, useState } from 'react'
import { requireProfileContext, type ProfileTicket } from '@/lib/profileContext'
import { readCorrectionYearAttempt, runCorrectionYearAttempt, type CorrectionYearAttempt, type CorrectionYearTarget } from '@/lib/correctionYearAttempt'
import { inspectCorrectionYearAttempt, submitCorrectionYearAttempt } from '@/lib/correctionYearService'

type Snapshot = { owner: string; ready: boolean; attempt: CorrectionYearAttempt | null; error: string | null }
export function useCorrectionYearAttempt(owner: string | undefined, profileReady: boolean) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [directResult, setDirectResult] = useState<{ ticket: ProfileTicket; attempt: CorrectionYearAttempt } | null>(null)
  const [busyTicket, setBusyTicket] = useState<{ ticket: ProfileTicket } | null>(null)
  const alive = useRef(false)
  function isCurrent() {
    try { return alive.current && profileReady && !!owner && requireProfileContext().userId === owner }
    catch { return false }
  }
  function refresh() {
    if (!isCurrent() || !owner) return
    try {
      if (!navigator.locks) throw new Error('Webbläsaren saknar stöd för säker statuskontroll. Använd en uppdaterad webbläsare.')
      const attempt = readCorrectionYearAttempt(window.localStorage, owner)
      setSnapshot({ owner, ready: true, attempt, error: null })
    } catch (e) {
      setSnapshot({ owner, ready: false, attempt: null, error: e instanceof Error ? e.message : 'Lagringen kunde inte läsas.' })
    }
  }
  function changed() { window.dispatchEvent(new Event('sololedger-correction-year-changed')) }
  useEffect(() => {
    alive.current = true
    let disposed = false
    void Promise.resolve().then(() => { if (!disposed) refresh() })
    const listener = () => refresh()
    window.addEventListener('storage', listener)
    window.addEventListener('sololedger-correction-year-changed', listener)
    return () => {
      disposed = true; alive.current = false
      window.removeEventListener('storage', listener)
      window.removeEventListener('sololedger-correction-year-changed', listener)
    }
    // Every refresh rechecks the verified profile before reading this owner's storage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, profileReady])
  async function run(target?: CorrectionYearTarget, review?: CorrectionReviewPlan) {
    const ticket = requireProfileContext()
    if (!owner || !isCurrent() || ticket.userId !== owner) throw new Error('Inloggningen har ändrats.')
    const assertOwner = () => { if (!alive.current || requireProfileContext(ticket).userId !== owner) throw new Error('Inloggningen har ändrats.') }
    const flight = { ticket }
    setBusyTicket(flight)
    try {
      const attempt = await runCorrectionYearAttempt({ owner, storage: window.localStorage, locks: navigator.locks,
        target, review, recover: !target, assertOwner, submit: submitCorrectionYearAttempt, inspect: inspectCorrectionYearAttempt,
        changed, onDispatch: () => {} })
      assertOwner()
      setDirectResult({ ticket, attempt })
      return attempt
    } finally { setBusyTicket(current => current === flight ? null : current); changed() }
  }
  const visible = profileReady && snapshot?.owner === owner && owner ? snapshot : null
  let busy = false
  let liveResult: CorrectionYearAttempt | null = null
  try {
    const ticket = requireProfileContext()
    busy = profileReady && !!owner && busyTicket?.ticket === ticket
    if (profileReady && directResult?.ticket === ticket && directResult.attempt.id === visible?.attempt?.id &&
        directResult.attempt.outcome.kind !== 'unknown') liveResult = directResult.attempt
  } catch { /* profile unavailable */ }
  return { ready: visible?.ready ?? false, attempt: liveResult ?? visible?.attempt ?? null, error: visible?.error ?? null,
    // A direct receipt survives local persistence failure in this mounted view.
    // The durable marker still governs exclusion, including after reload.
    blocked: !visible?.ready || visible.attempt?.outcome.kind === 'unknown', busy,
    run, refresh, isCurrent }
}
