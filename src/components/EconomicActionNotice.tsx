import { ECONOMIC_ACTION_CLOSING_COPY, type EconomicActionState } from '@/lib/economicAction'
import ResultNotice, { resultNeedsAttention } from './ResultNotice'

export default function EconomicActionNotice({ state, id, detail }: { state: EconomicActionState; id?: string; detail?: string }) {
  if (state.kind === 'idle') return null
  const kind = state.kind === 'succeeded' ? resultNeedsAttention(detail ?? '') ? 'warning' : 'success' : state.kind === 'rejected' ? 'error'
    : state.kind === 'unknown' || state.kind === 'refresh_failed' ? 'warning' : 'pending'
  return <div data-economic-state={state.kind}>
    <ResultNotice id={id} kind={kind} message={state.message} receipt={state.kind === 'succeeded'} busy={state.busy}>
    {detail && detail !== state.message && !state.message.includes(detail) && <p className="mt-2">{detail}</p>}
    {state.busy && <p className="mt-2">{state.kind === 'succeeded'
      ? 'Uppdaterar visningen. Vänta tills det är klart.'
      : ECONOMIC_ACTION_CLOSING_COPY}</p>}
    </ResultNotice>
  </div>
}
