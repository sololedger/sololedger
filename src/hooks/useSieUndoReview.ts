'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isCurrentProfileContext, requireProfileContext, type ProfileTicket } from '@/lib/profileContext'
import { useProfileContextReady } from './useProfileContextReady'
import { previewSieUndo, readSieUndo, runSieUndo, type SieUndoAttempt, type SieUndoPlan } from '@/lib/sieUndoReview'
export function useSieUndoReview(owner: string | undefined) {
  const profileReady = useProfileContextReady()
  const [snapshot, setSnapshot] = useState<{ owner: string; attempt: SieUndoAttempt | null; error: string | null } | null>(null)
  const [draft, setDraft] = useState<{ ticket: ProfileTicket; plan: SieUndoPlan; returnFocus: HTMLElement | null } | null>(null)
  const [failure, setFailure] = useState<{ owner: string; text: string } | null>(null)
  const [flight, setFlight] = useState<object | null>(null), [direct, setDirect] = useState<{ ticket: ProfileTicket; attempt: SieUndoAttempt } | null>(null)
  const alive = useRef(false), currentOwner = useRef(owner), pending = useRef(false)
  useLayoutEffect(() => { currentOwner.current = owner }, [owner])
  function refresh() {
    if (!profileReady || !owner || !alive.current) return
    try { if (requireProfileContext().userId !== owner || !navigator.locks) throw new Error('Profil eller webbläsarstöd behöver kontrolleras.'); setSnapshot({ owner, attempt: readSieUndo(localStorage, owner), error: null }) }
    catch (e) { setSnapshot({ owner, attempt: null, error: e instanceof Error ? e.message : 'Lagringen kunde inte läsas.' }) }
  }
  useEffect(() => {
    alive.current = true; let disposed = false
    void Promise.resolve().then(() => { if (!disposed) refresh() })
    const listener = () => refresh(); window.addEventListener('storage', listener); window.addEventListener('sololedger-sie-undo', listener)
    return () => { alive.current = false; disposed = true; window.removeEventListener('storage', listener); window.removeEventListener('sololedger-sie-undo', listener) }
    // The listener must capture this exact owner, never migrate saved attempts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, profileReady])
  const close = () => setDraft(null)
  const changed = () => window.dispatchEvent(new Event('sololedger-sie-undo'))
  const visible = snapshot?.owner === owner ? snapshot : null
  let review: typeof draft = null
  let attempt = visible?.attempt ?? null
  if (draft && isCurrentProfileContext(draft.ticket) && draft.ticket.userId === owner) review = draft
  try { const t = requireProfileContext(); if (direct?.ticket === t && direct.attempt.id === attempt?.id && direct.attempt.outcome.kind !== 'unknown') attempt = direct.attempt } catch { /* profile unavailable */ }
  const blocked = !profileReady || !visible || !!visible.error || visible.attempt?.outcome.kind === 'unknown'
  async function start(batch: string) {
    if (!owner || blocked || pending.current) return
    const ticket = requireProfileContext(), trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    pending.current = true; const f = {}; setFlight(f); setFailure(null)
    try { const plan = await previewSieUndo(batch, owner); requireProfileContext(ticket); if (alive.current && currentOwner.current === owner) setDraft({ ticket, plan, returnFocus: trigger }) }
    catch (e) { try { requireProfileContext(ticket); if (alive.current && currentOwner.current === owner) setFailure({ owner, text: e instanceof Error ? e.message : 'Granskningen kunde inte hämtas.' }) } catch { /* changed owner */ } }
    finally { pending.current = false; setFlight(current => current === f ? null : current) }
  }
  async function run(plan?: SieUndoPlan) {
    if (!owner || pending.current) return null
    const ticket = requireProfileContext()
    if (plan && (!review || review.ticket !== ticket || review.plan !== plan || blocked)) return null
    const assertOwner = () => { if (!alive.current || currentOwner.current !== owner || requireProfileContext(ticket).userId !== owner) throw new Error('Inloggningen har ändrats.') }
    pending.current = true; const f = {}; setFlight(f); setFailure(null)
    try { const a = await runSieUndo({ owner, storage: localStorage, locks: navigator.locks, assertOwner, plan, changed }); assertOwner(); setDirect({ ticket, attempt: a }); close(); return a }
    catch (e) { try { assertOwner(); setFailure({ owner, text: e instanceof Error ? e.message : 'Försöket kunde inte kontrolleras.' }) } catch { /* changed owner */ } return null }
    finally { pending.current = false; setFlight(current => current === f ? null : current); changed() }
  }
  return { review, attempt, blocked, busy: !!flight, error: visible?.error ?? (failure && failure.owner === owner ? failure.text : null), close, start, run, refresh }
}
