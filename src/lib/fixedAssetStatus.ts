import type { BookingStorage } from './standardBookingAttempt'
import { exactCorrectionJson } from './correctionReview'

export type AssetStatusOperation = 'retire' | 'reactivate'
export interface AssetStatusEvent {
  id: string; user_id: string; asset_id: string; event_type: string; event_date: string; created_at: string
  audit_snapshot: Record<string, unknown>
}
export interface AssetStatusBasis {
  asset: { id: string; user_id: string; name: string; status: string; retired_at: string | null; [key: string]: unknown }
  events: AssetStatusEvent[]
}
export interface AssetStatusContext {
  contract: 'fixed-asset-status-context-v1'; user_id: string; asset_id: string; cycle_id: string | null
  earliest_date: string; allowed: boolean; reason: string | null; basis: AssetStatusBasis
}
export interface AssetStatusRequest {
  contract: 'fixed-asset-status-v1'; operation: AssetStatusOperation; request_key: string; asset_id: string
  expected_cycle: string; date: string; reason: string; expected_basis: AssetStatusBasis
}
export interface AssetStatusAttempt { version: 1; owner: string; request: AssetStatusRequest; receipt: unknown }
export const assetStatusKey = (owner: string) => 'sololedger:fixed-asset-status:v1:' + owner
const invalid = () => new Error('Inventariens statusunderlag kunde inte verifieras. Kontrollera det sparade försöket.')
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)
export const assetStatusDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
function validBasis(b: AssetStatusBasis, owner: string, id: string) {
  return b && b.asset?.id === id && b.asset.user_id === owner && typeof b.asset.name === 'string' && Array.isArray(b.events) &&
    b.events.every(e => uuid(e.id) && e.user_id === owner && e.asset_id === id && typeof e.event_type === 'string' && assetStatusDate(e.event_date) && e.audit_snapshot && typeof e.audit_snapshot === 'object')
}
export function parseAssetStatusContext(value: unknown, owner: string, id: string): AssetStatusContext {
  const c = value as AssetStatusContext
  if (!c || c.contract !== 'fixed-asset-status-context-v1' || c.user_id !== owner || c.asset_id !== id ||
    typeof c.allowed !== 'boolean' || (c.allowed && !uuid(c.cycle_id)) || !assetStatusDate(c.earliest_date) || !validBasis(c.basis, owner, id)) throw invalid()
  return c
}
export function validateAssetStatusRequest(r: AssetStatusRequest, owner: string) {
  if (!r || Object.keys(r).sort().join(',') !== 'asset_id,contract,date,expected_basis,expected_cycle,operation,reason,request_key' ||
    r.contract !== 'fixed-asset-status-v1' || !['retire', 'reactivate'].includes(r.operation) || !uuid(r.request_key) || !uuid(r.asset_id) ||
    !uuid(r.expected_cycle) || !assetStatusDate(r.date) || typeof r.reason !== 'string' || r.reason !== r.reason.trim() || !r.reason || r.reason.length > 500 || !validBasis(r.expected_basis, owner, r.asset_id)) throw invalid()
  return r
}
export function assetStatusRequest(c: AssetStatusContext, date: string, reason: string, key: string): AssetStatusRequest {
  parseAssetStatusContext(c, c.user_id, c.asset_id)
  if (!c.allowed || !c.cycle_id || date < c.earliest_date || !['expensed', 'retired'].includes(c.basis.asset.status)) throw invalid()
  return validateAssetStatusRequest({ contract: 'fixed-asset-status-v1', operation: c.basis.asset.status === 'retired' ? 'reactivate' : 'retire',
    request_key: key, asset_id: c.asset_id, expected_cycle: c.cycle_id, date, reason: reason.trim(), expected_basis: structuredClone(c.basis) }, c.user_id)
}
export function assetStatusSucceeded(a: AssetStatusAttempt | null) {
  if (!a) return false
  const r = a.receipt as Record<string, unknown> | null
  return !!r && r.contract === 'fixed-asset-status-receipt-v1' && r.found === true && r.success === true && r.user_id === a.owner &&
    uuid(r.event_id) && r.asset_id === a.request.asset_id && r.status === (a.request.operation === 'reactivate' ? 'expensed' : 'retired') &&
    r.journalEffect === 'none' && exactCorrectionJson(r.request, a.request)
}
export function readAssetStatus(storage: BookingStorage, owner: string): AssetStatusAttempt | null {
  try {
    const raw = storage.getItem(assetStatusKey(owner)); if (raw === null) return null
    const a = JSON.parse(raw) as AssetStatusAttempt
    if (!a || a.version !== 1 || a.owner !== owner || !Object.hasOwn(a, 'receipt')) throw invalid()
    validateAssetStatusRequest(a.request, owner); return a
  } catch { throw invalid() }
}
export type AssetStatusSend = (a: AssetStatusAttempt, check: boolean) => Promise<unknown>
export async function runAssetStatus(o: { owner: string; storage: BookingStorage; locks: LockManager; assertOwner: () => void;
  changed: () => void; send: AssetStatusSend; request?: AssetStatusRequest; replay?: boolean }) {
  if (!o.locks) throw invalid()
  return o.locks.request(assetStatusKey(o.owner), { ifAvailable: true }, async lock => {
    if (!lock) throw new Error('En statusåtgärd behandlas i en annan flik.')
    o.assertOwner()
    const previous = readAssetStatus(o.storage, o.owner)
    if (o.request && previous && !assetStatusSucceeded(previous)) throw new Error('Kontrollera det sparade statusförsöket först.')
    if (!o.request && !previous) throw invalid()
    if (!o.request && assetStatusSucceeded(previous)) return previous!
    const a: AssetStatusAttempt = o.request ? { version: 1, owner: o.owner, request: structuredClone(validateAssetStatusRequest(o.request, o.owner)), receipt: null } : previous!
    const save = () => { const raw = JSON.stringify(a); o.storage.setItem(assetStatusKey(o.owner), raw); if (o.storage.getItem(assetStatusKey(o.owner)) !== raw) throw invalid() }
    save(); o.changed(); o.assertOwner()
    try { a.receipt = await o.send(a, !o.request && !o.replay); o.assertOwner() } catch { a.receipt = null }
    // The pretransport record is retained if storing a receipt fails.
    try { save() } catch { o.changed(); throw new Error('Kvittot kunde inte sparas. Kontrollera samma sparade försök; gör ingen ny statusändring.') }
    o.changed(); o.assertOwner(); return a
  })
}
