import { actionAvailability, type ActionAvailability } from './actionAvailability'
import type { CorrectionHistoryState } from '@/components/TransactionCorrectionHistory'

// UI-only narrowing. Never changes amounts or grants write access; the server
// remains authoritative, including when a correction belongs to another year.
export function correctionHistoryAvailability(base: ActionAvailability, history?: CorrectionHistoryState): ActionAvailability {
  if (base.disabled || !history) return base
  if (history.status === 'loading') return actionAvailability({ busy: true, busyReason: 'Kontrollerar rättelsehistoriken. Vänta tills kontrollen är klar.' })
  if (history.status === 'error') return actionAvailability({ blockedReason: 'Rättelsehistoriken kunde inte verifieras. Läs in historiken igen.' })
  return history.links.length > 0
    ? actionAvailability({ blockedReason: `Redan rättad genom ${history.links.map(link => `VER-${link.verNr}`).join(', ')}. Originalet bevaras i historiken.` })
    : base
}
