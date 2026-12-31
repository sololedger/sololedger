'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isCurrentProfileContext, requireProfileContext, type ProfileTicket } from '@/lib/profileContext'
import { useProfileContextReady } from './useProfileContextReady'
import { exactCorrectionJson } from '@/lib/correctionReview'
import { annualDepreciationOutcome, previewAnnualDepreciation, readAnnualDepreciation, runAnnualDepreciation, type AnnualDepreciationAttempt, type AnnualDepreciationPlan } from '@/lib/annualDepreciationReview'

export function useAnnualDepreciationReview(owner: string, year: number, scope: string) {
  const profileReady = useProfileContextReady()
  const [snapshot, setSnapshot] = useState<{ owner: string; attempt: AnnualDepreciationAttempt | null; error: string | null } | null>(null)
  const [draft, setDraft] = useState<{ ticket: ProfileTicket; scope: string; plan: AnnualDepreciationPlan; returnFocus: HTMLElement | null } | null>(null)
  const [failure, setFailure] = useState<{ owner: string; ticket: ProfileTicket; text: string } | null>(null)
  const [flight, setFlight] = useState<object | null>(null), [direct, setDirect] = useState<{ ticket: ProfileTicket; attempt: AnnualDepreciationAttempt } | null>(null)
  const alive = useRef(false), current = useRef({ owner, scope }), pending = useRef(false)
  useLayoutEffect(() => { current.current = { owner, scope } }, [owner, scope])
  function refresh() {
    if (!profileReady || !alive.current) return
    try { if (requireProfileContext().userId !== owner || !navigator.locks) throw new Error('Profil eller webbläsarstöd behöver kontrolleras.'); setSnapshot({ owner, attempt: readAnnualDepreciation(localStorage, owner), error: null }) }
    catch (e) { setSnapshot({ owner, attempt: null, error: e instanceof Error ? e.message : 'Lagringen kunde inte läsas.' }) }
  }
  const changed = () => window.dispatchEvent(new Event('sololedger-annual-depreciation'))
  useEffect(() => {
    alive.current = true; let disposed = false
    void Promise.resolve().then(() => { if (!disposed) refresh() })
    const listener = () => refresh(); window.addEventListener('storage', listener); window.addEventListener('sololedger-annual-depreciation', listener)
    return () => { alive.current = false; disposed = true; window.removeEventListener('storage', listener); window.removeEventListener('sololedger-annual-depreciation', listener) }
    // Capture this owner; never migrate a stored request across profiles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, profileReady])
  const visible = snapshot?.owner === owner ? snapshot : null
  let review: typeof draft = null, attempt = visible?.attempt ?? null
  if (draft && isCurrentProfileContext(draft.ticket) && draft.ticket.userId === owner && draft.scope === scope) review = draft
  try { const t = requireProfileContext(); if (draft?.ticket === t && t.userId === owner && draft.scope === scope) review = draft; if (direct?.ticket === t && t.userId === owner && annualDepreciationOutcome(direct.attempt).kind === 'succeeded' && exactCorrectionJson(direct.attempt.request, attempt?.request)) attempt = direct.attempt } catch { /* profile unavailable */ }
  const blocked = !profileReady || !visible || !!visible.error || (!!visible.attempt && annualDepreciationOutcome(visible.attempt).kind === 'unknown')
  async function start() {
    if (blocked || pending.current) return
    const ticket = requireProfileContext(), trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    pending.current = true; const f = {}; setFlight(f); setFailure(null)
    try { const plan = await previewAnnualDepreciation(owner, year); requireProfileContext(ticket); if (alive.current && current.current.owner === owner && current.current.scope === scope) setDraft({ ticket, scope, plan, returnFocus: trigger }) }
    catch (e) { try { requireProfileContext(ticket); if (alive.current && current.current.owner === owner && current.current.scope === scope) setFailure({ owner, ticket, text: e instanceof Error ? e.message : 'Granskningen kunde inte hämtas.' }) } catch { /* changed owner */ } }
    finally { pending.current = false; setFlight(c => c === f ? null : c) }
  }
  async function run(plan?: AnnualDepreciationPlan, replay = false) {
    if (pending.current) return null
    const ticket = requireProfileContext()
    if (plan && (!review || review.ticket !== ticket || review.plan !== plan || blocked || current.current.scope !== scope)) return null
    const assertOwner = () => { if (!alive.current || current.current.owner !== owner || requireProfileContext(ticket).userId !== owner) throw new Error('Inloggningen har ändrats.') }
    pending.current = true; const f = {}; setFlight(f); setFailure(null)
    try { const a = await runAnnualDepreciation({ owner, storage: localStorage, locks: navigator.locks, assertOwner, plan, replay, changed }); assertOwner(); setDirect({ ticket, attempt: a }); setDraft(null); return a }
    catch (e) { try { assertOwner(); setFailure({ owner, ticket, text: e instanceof Error ? e.message : 'Försöket kunde inte kontrolleras.' }) } catch { /* changed owner */ } return null }
    finally { pending.current = false; setFlight(c => c === f ? null : c); changed() }
  }
  let failureText: string | null = null
  try { if (failure?.owner === owner && failure.ticket === requireProfileContext()) failureText = failure.text } catch { /* changed generation */ }
  return { review, attempt, blocked, busy: !!flight, error: visible?.error ?? failureText, close: () => { if (!pending.current) setDraft(null) }, start, run, refresh }
}
