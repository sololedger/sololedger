'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import ConfirmationDialog from './ConfirmationDialog'
import ResultNotice from './ResultNotice'
import { StatusEventDetails, StatusRegistrationTime } from './FixedAssetStatusPresentation'
import { useConfirmation } from '@/hooks/useConfirmation'
import { useFixedAssetStatus } from '@/hooks/useFixedAssetStatus'
import { assetStatusDate, assetStatusRequest, assetStatusSucceeded, type AssetStatusContext } from '@/lib/fixedAssetStatus'
import { getAssetStatusContext } from '@/lib/fixedAssetStatusService'
import { exactCorrectionJson } from '@/lib/correctionReview'
import { requireProfileContext } from '@/lib/profileContext'

const button = 'sl-action min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800'
export default function FixedAssetStatusPanel({ owner, assetId, year, disabled, onChanged }: {
  owner: string; assetId: string | null; year: number; disabled: boolean; onChanged: () => Promise<unknown>
}) {
  const status = useFixedAssetStatus(owner)
  const [view, setView] = useState<{ scope: string; context: AssetStatusContext } | null>(null)
  const [reason, setReason] = useState(''), [date, setDate] = useState(`${year}-12-31`)
  const [error, setError] = useState<string | null>(null), [refreshError, setRefreshError] = useState(false), [loading, setLoading] = useState(false)
  const active = useRef(true), sequence = useRef(0), pending = useRef(false)
  const scope = JSON.stringify([owner, assetId, year, disabled, date, reason, view?.context])
  const latestScope = useRef(scope)
  const confirmation = useConfirmation(scope)
  const targetScope = JSON.stringify([owner, assetId, year])
  const target = useRef(targetScope)
  useLayoutEffect(() => { latestScope.current = scope; target.current = targetScope }, [scope, targetScope])
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  async function load() {
    if (!assetId) return
    const ticket = requireProfileContext(), captured = targetScope, seq = ++sequence.current
    setLoading(true)
    try {
      const context = await getAssetStatusContext(owner, assetId); requireProfileContext(ticket)
      if (active.current && target.current === captured && seq === sequence.current) { setView({ scope: captured, context }); setError(null) }
    } catch (e) { if (active.current && target.current === captured && seq === sequence.current) { setView(null); setError(e instanceof Error ? e.message : 'Historiken kunde inte läsas.') } }
    finally { if (active.current && seq === sequence.current) setLoading(false) }
  }
  useEffect(() => {
    const timer = window.setTimeout(() => { setView(null); setReason(''); setDate(`${year}-12-31`); setError(null); if (assetId) void load() }, 0)
    return () => window.clearTimeout(timer)
    // Reset and re-read after selecting another asset/year; never reuse an old review.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetScope])
  const context = view?.scope === targetScope ? view.context : null
  const attempt = status.attempt, succeeded = assetStatusSucceeded(attempt), unknown = !!attempt && !succeeded
  const busy = status.busy || loading
  const blockedReason = disabled ? 'En annan inventarieåtgärd pågår eller året är låst.' : !status.ready ? status.error || 'Kontrollerar sparade statusförsök…' : unknown ? 'Kontrollera det sparade försöket innan du gör en ny statusändring.' : !context ? 'Läs aktuell status och historik först.' : !context.allowed ? context.reason || 'Statusändringen är spärrad.' : !reason.trim() ? 'Ange en orsak.' : reason.trim().length > 500 ? 'Orsaken får innehålla högst 500 tecken.' : !assetStatusDate(date) || !date.startsWith(`${year}-`) || date < context.earliest_date ? 'Välj ett datum i valt år, tidigast föregående statushändelse.' : null
  async function finish(request?: ReturnType<typeof assetStatusRequest>, replay = false) {
    const ticket = requireProfileContext()
    const a = await status.run(request, replay); requireProfileContext(ticket)
    if (!active.current) return
    if (a && assetStatusSucceeded(a)) {
      setReason('')
      try { await onChanged(); requireProfileContext(ticket); if (active.current) { setRefreshError(false); await load() } }
      catch { if (active.current) setRefreshError(true) }
    }
  }
  async function review() {
    if (pending.current || busy || blockedReason || !context || !assetId) return
    const ticket = requireProfileContext(), captured = targetScope, capturedScope = scope, plan = structuredClone(context), chosenDate = date, chosenReason = reason.trim()
    pending.current = true; setError(null)
    try {
      const reactivate = plan.basis.asset.status === 'retired'
      const accepted = await confirmation.ask({ title: reactivate ? 'Återaktivera utrustningen?' : 'Markera som inte längre i bruk?',
        confirmLabel: reactivate ? 'Återaktivera utrustningen' : 'Bekräfta avslut', description: 'Endast registerstatus ändras. Ingen ny bokföring skapas.',
        details: <dl className="space-y-2"><div><dt className="font-semibold">Inventarie</dt><dd>{plan.basis.asset.name}</dd></div>
          <div><dt className="font-semibold">Aktuell statushändelse</dt><dd>{plan.earliest_date}</dd></div>
          <div><dt className="sr-only">Spårbarhet</dt><dd><StatusEventDetails eventId={plan.cycle_id} registeredAt={plan.basis.events.find(e => e.id === plan.cycle_id)?.created_at} /></dd></div>
          <div><dt className="font-semibold">Datum och orsak</dt><dd>{chosenDate} · {chosenReason}</dd></div>
          {reactivate && <><div><dt className="font-semibold">Avslutsorsak</dt><dd>{String((plan.basis.events.find(e => e.id === plan.cycle_id)?.audit_snapshot.request as { reason?: string } | undefined)?.reason ?? plan.basis.events.find(e => e.id === plan.cycle_id)?.audit_snapshot.reason ?? 'Ingen tidigare orsak angiven')}</dd></div>
            <p>Utrustningen förblir direkt kostnadsförd och blir åter valbar vid framtida paketköp enligt befintliga regler. Eventuell omklassning granskas och bokförs separat då.</p></>}
          {!reactivate && <p>Utrustningen kan inte väljas som tidigare del i framtida paketköp medan den är avslutad.</p>}</dl> })
      requireProfileContext(ticket)
      if (!accepted || !active.current || target.current !== captured || latestScope.current !== capturedScope) return
      const current = await getAssetStatusContext(owner, assetId); requireProfileContext(ticket)
      if (!active.current || target.current !== captured || latestScope.current !== capturedScope) return
      if (!exactCorrectionJson(current, plan)) { setView({ scope: captured, context: current }); throw new Error('Underlaget har ändrats. Granska aktuell historik på nytt.') }
      await finish(assetStatusRequest(current, chosenDate, chosenReason, crypto.randomUUID()))
    } catch (e) { try { requireProfileContext(ticket); if (active.current && target.current === captured) setError(e instanceof Error ? e.message : 'Statusförsöket behöver kontrolleras.') } catch { /* different profile */ } }
    finally { pending.current = false }
  }
  async function recover(replay = false) {
    if (pending.current || busy) return
    pending.current = true
    try { await finish(undefined, replay) } catch (e) { if (active.current) setError(e instanceof Error ? e.message : 'Försöket kunde inte kontrolleras.') }
    finally { pending.current = false }
  }
  if (!assetId && !attempt && !status.error) return null
  return <section id="fixed-asset-status" aria-label="Inventariens status och historik" className="my-5 rounded-xl border border-slate-200 bg-white p-4 text-left text-sm text-slate-800">
    <h3 className="text-lg font-bold">Status och historik</h3>
    <ConfirmationDialog controller={confirmation} />
    {attempt && <ResultNotice kind={status.busy ? 'pending' : succeeded ? refreshError ? 'warning' : 'success' : 'warning'} receipt={succeeded}
      eventKey={attempt.request.request_key} message={status.busy ? 'Utrustningens status kontrolleras eller sparas. Stängning avbryter inte ett skickat anrop.' : succeeded ? (attempt.request.operation === 'reactivate' ? 'Utrustningen är åter i bruk och fortsatt direkt kostnadsförd. Ingen ny bokföring har skapats.' : 'Utrustningen är markerad som inte längre i bruk. Bokföringen är oförändrad.') + (refreshError ? ' Visningen kunde inte uppdateras; kvittot finns kvar.' : '') : 'Vi kunde inte bekräfta om statusen ändrades. Kontrollera samma sparade försök innan du försöker igen.'}>
      {succeeded ? <div className="mt-2"><p>{attempt.request.date} · {attempt.request.reason}</p><StatusEventDetails eventId={String((attempt.receipt as { event_id: string }).event_id)} /></div> : <div className="mt-3 flex flex-wrap gap-2"><button className={button} disabled={busy} onClick={() => void recover()}>Kontrollera sparat försök</button><button className={button} disabled={busy} onClick={() => void recover(true)}>Skicka exakt samma försök igen</button></div>}
    </ResultNotice>}
    {(error || status.error) && <ResultNotice kind="error" message={error || status.error!} />}
    {loading && <p role="status">Läser status och historik…</p>}
    {context && <><h4 className="mt-4 font-semibold">{context.basis.asset.name}</h4>
      <p className="mt-1">{context.basis.asset.status === 'retired' ? 'Avslutad' : context.basis.asset.status === 'expensed' ? 'Direkt kostnadsförd – i bruk' : 'Aktiverad tillgång'}</p>
      <details className="my-3" open><summary className="cursor-pointer font-semibold">Bevarad historik</summary><ol className="mt-2 space-y-3 break-words">{[...context.basis.events].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(e => <li key={e.id} className="rounded-lg bg-slate-50 p-3"><p className="font-semibold">{e.event_type === 'reactivation' ? 'Åter i bruk' : e.event_type === 'retirement' ? 'Inte längre i bruk' : e.event_type === 'acquisition' ? 'Anskaffning' : e.event_type} · {e.event_date}</p>
        <p>{String((e.audit_snapshot.request as { reason?: string } | undefined)?.reason ?? e.audit_snapshot.reason ?? '')}</p><p className="mt-1 text-sm text-slate-600">Registrerad <StatusRegistrationTime value={e.created_at} /></p><StatusEventDetails eventId={e.id} registeredAt={e.created_at} /></li>)}</ol></details>
      <div className="grid gap-3 sm:grid-cols-2"><label>Åtgärdsdatum<input className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 p-2" type="date" min={context.earliest_date} max={`${year}-12-31`} value={date} disabled={busy} onChange={e => setDate(e.target.value)} /></label>
        <label>Orsak (obligatorisk)<input className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 p-2" required maxLength={500} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></label></div>
      <button className={button + ' mt-3'} disabled={busy || !!blockedReason} aria-describedby="asset-status-reason" onClick={() => void review()}>{context.basis.asset.status === 'retired' ? 'Granska återaktivering' : 'Granska avslut'}</button>
      {(blockedReason || busy) && <p id="asset-status-reason" role="status" className="mt-2 text-amber-900">{busy ? 'En statusåtgärd pågår. Vänta tills den är klar.' : blockedReason}</p>}</>}
    {assetId && <button className={button + ' mt-3'} disabled={busy} onClick={() => void load()}>Läs status och historik igen</button>}
  </section>
}
