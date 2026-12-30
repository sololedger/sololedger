'use client'
import { actionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'
import type { PurchaseBookingAttempt } from '@/lib/purchaseBookingAttempt'

export default function PurchaseBookingRecovery({ pending, error, ready, busy, onResume, onRefresh, onClose }: {
  pending: PurchaseBookingAttempt | null; error: string | null; ready: boolean; busy: boolean
  onResume: () => void; onRefresh: () => void
  onClose?: () => void
}) {
  const state = actionAvailability({ busy, busyReason: 'Kontrollen av det sparade försöket pågår. Vänta tills den är klar.' })
  if (error) return <div role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
    <p>{error}</p><button type="button" disabled={state.disabled} aria-busy={state.busy} onClick={() => { if (!state.disabled) onRefresh() }} className="sl-action mt-2 min-h-11 font-bold underline">Kontrollera lagringen igen</button><ActionReason state={state} id="purchase-storage-reason" />
  </div>
  if (!ready) return <p role="status" className="mb-3 text-sm">Kontrollerar sparade köpförsök. Vänta tills kontrollen är klar.</p>
  if (!pending) return null
  return <div role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
    <p className="font-bold">{pending.kind === 'foreign' ? 'Ett utlandsköp behöver bekräftas' : 'Ett inventarieköp behöver bekräftas'}</p>
    <p>{String(pending.payload.description)} · {String(pending.payload.date)}</p>
    <p>Återuppta samma sparade försök. En redan genomförd bokning skapas inte igen. Nya köp är spärrade tills resultatet är bekräftat.</p>
    <button type="button" disabled={busy} onClick={() => { if (!state.disabled) onResume() }} className="mt-3 min-h-11 rounded-xl bg-emerald-700 px-4 py-2 font-bold text-white disabled:opacity-50">Återuppta samma köpförsök</button>
    <ActionReason state={state} id="purchase-recovery-reason" />
    {onClose && <><p className="mt-3">Du kan också kontrollera resultatet och avsluta försöket. Ett redan bokfört köp behålls och visas med sitt kvitto.</p>
      <button type="button" disabled={busy} onClick={() => { if (!state.disabled) onClose() }} className="mt-2 min-h-11 font-bold underline">Kontrollera och avsluta köpförsöket</button></>}
  </div>
}
