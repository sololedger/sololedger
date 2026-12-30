'use client'
import { actionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'
import { useState, useRef } from 'react'
import { correctionYearLabel } from '@/lib/correctionYearAttempt'
import { useCorrectionYearAttempt } from '@/hooks/useCorrectionYearAttempt'
import EconomicActionNotice from './EconomicActionNotice'
import { requireProfileContext } from '@/lib/profileContext'

export default function CorrectionYearRecovery({ controller, onResolved, warning, onWarningHandled }: { controller: ReturnType<typeof useCorrectionYearAttempt>; onResolved?: () => Promise<unknown>; warning?: string; onWarningHandled?: () => void }) {
  const checking = useRef(false)
  const [running, setRunning] = useState(false)
  const state = actionAvailability({ busy: controller.busy || running, busyReason: 'Statuskontrollen pågår. Vänta tills den är klar.', blockedReason: !controller.ready ? 'Kontrollera lagringen innan du fortsätter.' : null })
  const [failure, setFailure] = useState('')
  async function check() {
    if (checking.current || state.disabled) return
    let ticket: ReturnType<typeof requireProfileContext>
    try { ticket = requireProfileContext() } catch { return }
    checking.current = true; setRunning(true)
    setFailure('')
    try {
      const result = await controller.run()
      requireProfileContext(ticket)
      if (result.outcome.kind !== 'unknown') {
        try {
          const status = await onResolved?.()
          requireProfileContext(ticket)
          if (status && typeof status === 'object' && 'ok' in status && status.ok === false) setFailure('Försöket är avslutat, men sidan kunde inte uppdateras. Läs in uppgifterna igen.')
          else if (onResolved) onWarningHandled?.()
        } catch { requireProfileContext(ticket); setFailure('Försöket är avslutat, men sidan kunde inte uppdateras. Läs in uppgifterna igen.') }
      }
    } catch { try { requireProfileContext(ticket); setFailure('Statuskontrollen kunde inte slutföras. Kontrollera samma sparade försök igen.') } catch { /* changed user */ } }
    finally { checking.current = false; setRunning(false) }
  }
  return <section aria-label="Rättelser och årslås">
    {controller.error && <div role="alert"><p>{controller.error}</p><button className="sl-action" disabled={controller.busy || running} onClick={() => { if (!controller.busy && !running) controller.refresh() }}>Kontrollera lagringen igen</button></div>}
    {controller.attempt && <>
      <p className="font-semibold">{correctionYearLabel(controller.attempt.target)}</p>
      <EconomicActionNotice state={warning && controller.attempt.outcome.kind === 'succeeded'
        ? { kind: 'refresh_failed', message: controller.attempt.outcome.message + ' ' + warning, busy: controller.busy }
        : controller.busy && controller.attempt.outcome.kind === 'unknown'
        ? { kind: 'pending', message: 'Försöket behandlas. Vänta tills det är klart.', busy: true }
        : { ...controller.attempt.outcome, kind: controller.attempt.outcome.kind === 'resolved' ? 'rejected' : controller.attempt.outcome.kind, busy: controller.busy }} />
      {controller.attempt.outcome.kind === 'unknown' && <button type="button" className="sl-action mb-4 rounded-lg border px-4 py-2" disabled={state.disabled} aria-busy={state.busy} aria-describedby={controller.busy?undefined:'correction-recovery-reason'} onClick={() => void check()}>
        {controller.busy ? 'Kontrollerar status…' : 'Kontrollera och avsluta sparat försök'}
      </button>}
      {!controller.busy && <ActionReason state={state} id="correction-recovery-reason" />}
      {failure && <p role="alert">{failure}</p>}
    </>}
  </section>
}
