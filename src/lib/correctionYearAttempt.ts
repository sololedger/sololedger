import { correctionReviewRequest, exactCorrectionJson, parseCorrectionReview, validCorrectionPackage, type CorrectionReviewPlan } from './correctionReview'
import type { BookingStorage } from './standardBookingAttempt'

export type CorrectionYearTarget = { kind: 'correction'; transactionId: string; verNr: number } | { kind: 'yearLock'; year: number }
export type CorrectionYearOutcome = { kind: 'succeeded' | 'rejected' | 'unknown' | 'resolved'; message: string; correctionBlocked?: boolean }
export type CorrectionYearAttempt = { version: 1 | 2 | 3; review?: CorrectionReviewPlan; userId: string; id: string; target: CorrectionYearTarget; outcome: CorrectionYearOutcome }
export const correctionYearKey = (owner: string) => `sololedger.correctionYear.v1.${owner}`
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
export const correctionYearLabel = (t: CorrectionYearTarget) => t.kind === 'correction' ? `Rättelse av VER-${t.verNr}` : `Årslås ${t.year}`
const invalid = () => new Error('Försökets lagring kunde inte kontrolleras. Inga nya rättelser eller årslås kan skickas. Kontakta support.')
function validate(a: CorrectionYearAttempt, owner: string) {
  const t = a?.target
  if (![1, 2, 3].includes(a?.version) || a.userId !== owner || !uuid.test(owner) || !uuid.test(a.id) || !t ||
      !(t.kind === 'correction' ? uuid.test(t.transactionId) && Number.isSafeInteger(t.verNr) && t.verNr > 0
        : t.kind === 'yearLock' && Number.isInteger(t.year) && t.year >= 1900 && t.year <= 9999) ||
      !a.outcome || !['succeeded', 'rejected', 'unknown', 'resolved'].includes(a.outcome.kind) ||
      typeof a.outcome.message !== 'string' || !a.outcome.message) throw invalid()
  if (a.version === 3) {
    if (t.kind !== 'correction' || !a.review) throw invalid()
    parseCorrectionReview(a.review, owner, t)
  }
}
export function readCorrectionYearAttempt(storage: BookingStorage, owner: string): CorrectionYearAttempt | null {
  try {
    const raw = storage.getItem(correctionYearKey(owner))
    if (raw === null) return null
    const a = JSON.parse(raw) as CorrectionYearAttempt
    validate(a, owner)
    return a
  } catch { throw invalid() }
}
function save(storage: BookingStorage, a: CorrectionYearAttempt) {
  validate(a, a.userId)
  const raw = JSON.stringify(a)
  try {
    storage.setItem(correctionYearKey(a.userId), raw)
    if (storage.getItem(correctionYearKey(a.userId)) !== raw) throw invalid()
  } catch { throw invalid() }
}
export function uncertainCorrectionYear(target: CorrectionYearTarget, observation = ''): CorrectionYearOutcome {
  return { kind: 'unknown', message: `${correctionYearLabel(target)}: Resultatet av just försöket är fortfarande okänt. ${observation} Kontrollera och avsluta det sparade försöket innan du fortsätter. Skicka inte åtgärden igen.` }
}

function exactJson(a: unknown, b: unknown): boolean {
  const normalize = (v: unknown): unknown => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, normalize(x)])) : v
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b))
}
export function parseCorrectionYearReceipt(data: unknown, a: CorrectionYearAttempt): CorrectionYearOutcome {
  const unknown = () => uncertainCorrectionYear(a.target)
  if (!data || typeof data !== 'object') return unknown()
  const d = data as Record<string, unknown>, t = a.target
  if (d.attempt_protocol !== 'kan153-correction-year-v2' || d.attempt_user !== a.userId || d.attempt_key !== a.id ||
      d.attempt_action !== t.kind || !exactJson(d.attempt_target, t) || d.attempt_closed !== true || d.attempt_legacy !== (a.version === 1)) return unknown()
  if (a.version === 3) {
    if (!a.review || d.review_contract !== 'correction-review-v1' || !exactCorrectionJson(d.attempt_request, correctionReviewRequest(t, a.review))) return unknown()
    if (d.success === true) {
      if (d.outcome !== 'succeeded') return unknown()
      if (!validCorrectionPackage(d.package, a.review)) return unknown()
      const p = d.package as {transaction_id: string; ver_nr: number; corrects_ver_nr: number; date: string}[]
      const main = p.find(x => x.corrects_ver_nr === (t.kind === 'correction' ? t.verNr : -1))
      const reversal = p.find(x => x !== main)
      if (!main || d.corrects_ver_nr !== main.corrects_ver_nr || d.transaction_id !== main.transaction_id || d.ver_nr !== main.ver_nr || (reversal ? d.reversal_correction_transaction_id !== reversal.transaction_id || d.reversal_correction_ver_nr !== reversal.ver_nr : d.reversal_correction_transaction_id != null || d.reversal_correction_ver_nr != null)) return unknown()
      return { kind: 'succeeded', message: 'Rättelsen är bokförd. ' + p.map(x => `VER-${x.ver_nr} rättar VER-${x.corrects_ver_nr}`).join('. ') + '. Originalhistoriken är bevarad.' }
    }
  }
  if (a.version === 1) {
    if (d.success !== false || d.outcome !== 'legacy_closed' || !['effect_present', 'effect_absent', 'review_required'].includes(String(d.legacy_state)) || typeof d.message !== 'string' || !d.message) return unknown()
    // Closed is distinct from success/rejection of the historical write.
    return { kind: 'resolved', message: `${correctionYearLabel(t)}: ${d.message}` }
  }
  if (d.success === false && d.outcome === 'rejected' && typeof d.message === 'string' && d.message) {
    return { kind: 'rejected', message: d.message, correctionBlocked: t.kind === 'correction' && typeof d.details === 'string' && d.details.startsWith('KAN124_') }
  }
  if (d.success !== true || d.outcome !== 'succeeded') return unknown()
  if (t.kind === 'correction' && d.corrects_ver_nr === t.verNr && typeof d.transaction_id === 'string' && uuid.test(d.transaction_id) && Number.isSafeInteger(d.ver_nr) && Number(d.ver_nr) > 0) {
    return { kind: 'succeeded', message: `Rättelsen är bokförd. VER-${d.ver_nr} rättar VER-${t.verNr}.` }
  }
  if (t.kind === 'yearLock' && d.year === t.year && typeof d.closed_at === 'string' && Number.isFinite(Date.parse(d.closed_at))) return { kind: 'succeeded', message: `År ${t.year} är låst.` }
  return unknown()
}

// Dedicated scoped protocol. Recovery resolves/closes the same server key;
// it never dispatches an economic action, including for historical v1 markers.
export async function runCorrectionYearAttempt(options: {
  owner: string; storage: BookingStorage; locks: LockManager; assertOwner: () => void;
  target?: CorrectionYearTarget; review?: CorrectionReviewPlan; recover?: boolean;
  submit: (a: CorrectionYearAttempt) => Promise<CorrectionYearOutcome>;
  inspect: (a: CorrectionYearAttempt) => Promise<CorrectionYearOutcome>;
  changed: () => void; onDispatch: () => void;
}): Promise<CorrectionYearAttempt> {
  const o = options
  if (!o.locks) throw invalid()
  return o.locks.request(correctionYearKey(o.owner), { ifAvailable: true }, async lock => {
    if (!lock) throw new Error('En rättelse eller ett årslås behandlas redan i en annan flik.')
    o.assertOwner()
    const previous = readCorrectionYearAttempt(o.storage, o.owner)
    if (o.recover) {
      if (!previous) throw invalid()
      if (previous.outcome.kind !== 'unknown') return previous
      let outcome = uncertainCorrectionYear(previous.target)
      try { outcome = await o.inspect(previous) } catch { /* retain unknown */ }
      o.assertOwner()
      const checked = { ...previous, outcome }
      try { save(o.storage, checked) } catch {
        checked.outcome = { ...outcome, message: outcome.message + ' Resultatbeskedet kunde inte sparas. Kontrollera samma försök efter omladdning.' }
      }
      o.changed()
      return checked
    }
    if (previous?.outcome.kind === 'unknown') throw new Error('Kontrollera det sparade försöket först. En ny rättelse eller ett nytt årslås är spärrat.')
    if (!o.target) throw invalid()
    if (o.target.kind === 'correction') {
      if (!o.review) throw new Error('Granska hela rättelsepaketet innan du bekräftar.')
      parseCorrectionReview(o.review, o.owner, o.target)
    }
    const a: CorrectionYearAttempt = { version: o.target.kind === 'correction' ? 3 : 2, ...(o.review ? { review: o.review } : {}), userId: o.owner, id: crypto.randomUUID(), target: { ...o.target }, outcome: uncertainCorrectionYear(o.target) }
    // Unknown is durable BEFORE dispatch, including interruption before send.
    save(o.storage, a); o.changed(); o.assertOwner()
    o.onDispatch()
    let outcome: CorrectionYearOutcome
    try { outcome = await o.submit(a) } catch { outcome = uncertainCorrectionYear(a.target) }
    o.assertOwner()
    a.outcome = outcome
    // If persistence fails after a valid response, preserve that response in UI.
    try { save(o.storage, a) } catch {
      a.outcome = { ...outcome, message: outcome.message + ' Resultatbeskedet kunde inte sparas i webbläsaren. Skicka inte åtgärden igen; kontrollera det sparade försöket efter omladdning.' }
    }
    o.changed()
    return a
  })
}
