import { verifiedProfileRpc } from './profileWriteGuard'
import { requireProfileContext } from './profileContext'
import { parseCorrectionYearReceipt, uncertainCorrectionYear, type CorrectionYearAttempt, type CorrectionYearOutcome } from './correctionYearAttempt'

async function request(a: CorrectionYearAttempt, recover: boolean): Promise<CorrectionYearOutcome> {
  const ticket = requireProfileContext()
  if (ticket.userId !== a.userId || (!recover && ![2, 3].includes(a.version))) throw new Error('Äldre försök får inte skickas om.')
  const { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket)
  if (userId !== a.userId) throw new Error('Inloggningen har ändrats.')
  const protocol = await rpc('get_correction_year_protocol_kan153')
  requireProfileContext(ticket)
  if (protocol.error || protocol.data !== 'kan153-correction-year-v2') throw new Error('Servern saknar stöd för säker återhämtning av rättelser och årslås.')
  const args = { p_key: a.id, p_action: a.target.kind, p_target: a.target }
  const reviewedArgs = { p_key: a.id, p_target: a.target, p_review_version: 1, p_expected_review: a.review }
  const { data, error } = await (a.version === 3
    ? rpc(recover ? 'resolve_correction_review' : 'confirm_correction_review', reviewedArgs)
    : recover
    ? rpc('resolve_correction_year_attempt_kan153', { ...args, p_legacy: a.version === 1 })
    : rpc('perform_correction_year_attempt_kan153', args))
  requireProfileContext(ticket)
  // Unbound SQL/transport errors never release this key.
  return error ? uncertainCorrectionYear(a.target) : parseCorrectionYearReceipt(data, a)
}
export const inspectCorrectionYearAttempt = (a: CorrectionYearAttempt) => request(a, true)
export const submitCorrectionYearAttempt = (a: CorrectionYearAttempt) => request(a, false)
