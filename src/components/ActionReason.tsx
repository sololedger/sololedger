import type { ActionAvailability } from '@/lib/actionAvailability'
export default function ActionReason({ state, id }: { state: ActionAvailability; id: string }) {
  return state.disabled && state.reason ? <p id={id} className="sl-action-reason" role="status">{state.reason}</p> : null
}
