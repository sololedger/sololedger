import { exactCorrectionJson, validCorrectionPackage, type CorrectionReviewPlan } from './correctionReview'
import { verifiedProfileRpc } from './profileWriteGuard'
import { requireProfileContext } from './profileContext'
import type { BookingStorage } from './standardBookingAttempt'
export interface SieUndoPlan {
  contract: 'sie-undo-review-v1'; version: 1; user_id: string; import_batch_id: string
  batch: { id: string; filename: string; imported_count: number; status: string }
  bookings: (CorrectionReviewPlan['bookings'][number] & { opening_balance: boolean; original_journal: { id: string; date: string; account_number: string; debit: number; credit: number; description: string | null }[] })[]
  context: Omit<CorrectionReviewPlan['context'], 'chain' | 'journal'>
}
export interface SieUndoOutcome { kind: 'unknown' | 'succeeded' | 'rejected'; message: string; undoneAt?: string }
export interface SieUndoAttempt { version: 1; userId: string; id: string; plan: SieUndoPlan; outcome: SieUndoOutcome }
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v))
export const sieUndoKey = (u: string) => 'sololedger.sieUndo.v1.' + u
export const sieUndoRequest = (p: SieUndoPlan) => ({ import_batch_id: p.import_batch_id, review_version: 1, expected_review: p })
export const unknownSieUndo = (): SieUndoOutcome => ({ kind: 'unknown', message: 'Ångringens resultat är okänt. Kontrollera och avsluta samma sparade försök innan du fortsätter. Skicka inte åtgärden igen.' })
const invalid = () => new Error('SIE-försökets lagring eller underlag kunde inte verifieras. Inga nya ångringar skickas.')
export function parseSieUndoPlan(value: unknown, owner: string, batch: string): SieUndoPlan {
  const p = value as SieUndoPlan
  if (!p || p.contract !== 'sie-undo-review-v1' || p.version !== 1 || p.user_id !== owner || p.import_batch_id !== batch || !uuid(batch) || !p.batch || p.batch.id !== batch || typeof p.batch.filename !== 'string' || p.batch.status !== 'completed' || !Array.isArray(p.bookings) || !p.bookings.length || !p.context || !['ne', 'corrections', 'years', 'periods'].every(k => Array.isArray(p.context[k as keyof typeof p.context])) ||
    p.bookings.some(b => !b.original || !uuid(b.original.id) || !date(b.original.date) || !date(b.date) || typeof b.original.description !== 'string' || typeof b.opening_balance !== 'boolean' || !Array.isArray(b.original_journal) || b.original_journal.length !== b.rows?.length || b.original_journal.some(r => !uuid(r.id) || !date(r.date) || typeof r.account_number !== 'string' || !Number.isFinite(r.debit) || !Number.isFinite(r.credit)) || !Number.isSafeInteger(b.original_ver) || b.original_ver <= 0 || !Number.isFinite(b.debit) || !Number.isFinite(b.credit) || !Array.isArray(b.rows) || !b.rows.length || b.rows.some(r => !uuid(r.original_row_id) || typeof r.account_number !== 'string' || !r.account_number || !Number.isFinite(r.debit) || !Number.isFinite(r.credit) || typeof r.description !== 'string')) || new Set(p.bookings.map(b => b.original.id)).size !== p.bookings.length || new Set(p.bookings.map(b => b.original_ver)).size !== p.bookings.length) throw invalid()
  return p
}
export async function previewSieUndo(batch: string, owner: string) {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket)
  if (userId !== owner) throw invalid()
  const { data, error } = await rpc('preview_sie_undo_review', { p_import_batch_id: batch })
  requireProfileContext(ticket)
  if (error) throw new Error(error.message || 'Ångringen kunde inte granskas. Ingen åtgärd har skickats.')
  return parseSieUndoPlan(data, owner, batch)
}
export function parseSieUndoReceipt(data: unknown, a: SieUndoAttempt): SieUndoOutcome {
  if (!data || typeof data !== 'object') return unknownSieUndo()
  const d = data as Record<string, unknown>, p = a.plan
  if (d.review_contract !== 'sie-undo-review-v1' || d.attempt_user !== a.userId || d.attempt_key !== a.id || d.attempt_closed !== true || !exactCorrectionJson(d.attempt_request, sieUndoRequest(p))) return unknownSieUndo()
  if (d.success === false && d.outcome === 'rejected' && typeof d.message === 'string' && d.message) return { kind: 'rejected', message: d.message }
  if (d.success !== true || d.outcome !== 'succeeded' || d.status !== 'undone' || d.import_batch_id !== p.import_batch_id || d.filename !== p.batch.filename || d.correction_count !== p.bookings.length || typeof d.undone_at !== 'string' || !Number.isFinite(Date.parse(d.undone_at)) || !validCorrectionPackage(d.package, p) || (d.package as {transaction_id: string; ver_nr: number}[]).some(x => p.bookings.some(b => b.original.id === x.transaction_id || b.original_ver === x.ver_nr))) return unknownSieUndo()
  const rows = d.package as { ver_nr: number; corrects_ver_nr: number }[]
  return { kind: 'succeeded', undoneAt: d.undone_at, message: `Importen är ångrad. ${rows.length} rättelseverifikationer skapades. ` + rows.map(x => `VER-${x.ver_nr} rättar VER-${x.corrects_ver_nr}`).join('. ') + '. Originalhistoriken är bevarad.' }
}
export async function sendSieUndo(a: SieUndoAttempt, resolve: boolean): Promise<SieUndoOutcome> {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket)
  if (a.userId !== userId) throw invalid()
  const { data, error } = await rpc(resolve ? 'resolve_sie_undo_review' : 'confirm_sie_undo_review', { p_import_batch_id: a.plan.import_batch_id, p_key: a.id, p_review_version: 1, p_expected_review: a.plan })
  requireProfileContext(ticket)
  return error ? unknownSieUndo() : parseSieUndoReceipt(data, a)
}
export function readSieUndo(storage: BookingStorage, owner: string): SieUndoAttempt | null {
  try {
    const raw = storage.getItem(sieUndoKey(owner)); if (raw === null) return null
    const a = JSON.parse(raw) as SieUndoAttempt
    if (a.version !== 1 || a.userId !== owner || !uuid(a.id) || !a.outcome || !['unknown', 'succeeded', 'rejected'].includes(a.outcome.kind) || typeof a.outcome.message !== 'string' || !a.outcome.message) throw invalid()
    parseSieUndoPlan(a.plan, owner, a.plan?.import_batch_id)
    return a
  } catch { throw invalid() }
}
export async function runSieUndo(o: { owner: string; storage: BookingStorage; locks: LockManager; assertOwner: () => void; plan?: SieUndoPlan; changed: () => void; send?: typeof sendSieUndo }) {
  if (!o.locks) throw invalid()
  return o.locks.request(sieUndoKey(o.owner), { ifAvailable: true }, async lock => {
    if (!lock) throw new Error('En SIE-ångring behandlas redan i en annan flik.')
    o.assertOwner()
    const previous = readSieUndo(o.storage, o.owner)
    if (o.plan && previous?.outcome.kind === 'unknown') throw new Error('Kontrollera och avsluta det sparade SIE-försöket först.')
    if (!o.plan && !previous) throw invalid()
    if (!o.plan && previous?.outcome.kind !== 'unknown') return previous!
    const a: SieUndoAttempt = o.plan ? { version: 1, userId: o.owner, id: crypto.randomUUID(), plan: structuredClone(parseSieUndoPlan(o.plan, o.owner, o.plan.import_batch_id)), outcome: unknownSieUndo() } : previous!
    const save = () => { const raw = JSON.stringify(a); o.storage.setItem(sieUndoKey(o.owner), raw); if (o.storage.getItem(sieUndoKey(o.owner)) !== raw) throw invalid() }
    if (o.plan) { save(); o.changed(); o.assertOwner() }
    try { a.outcome = await (o.send ?? sendSieUndo)(a, !o.plan) } catch { a.outcome = unknownSieUndo() }
    o.assertOwner()
    try { save() } catch { a.outcome = { ...a.outcome, message: a.outcome.message + ' Beskedet kunde inte sparas. Kontrollera samma försök efter omladdning; skicka inte åtgärden igen.' } }
    o.changed(); return a
  })
}
