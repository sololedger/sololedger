import { requireProfileContext } from './profileContext'
import { verifiedProfileRpc } from './profileWriteGuard'
import { parseAssetStatusContext, type AssetStatusAttempt } from './fixedAssetStatus'

export async function getAssetStatusContext(owner: string, assetId: string) {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket); if (owner !== userId) throw new Error('Profilen har ändrats.')
  const { data, error } = await rpc('get_fixed_asset_status_context', { p_asset_id: assetId })
  requireProfileContext(ticket)
  if (error) throw new Error('Status och historik kunde inte hämtas. Försök läsa igen.')
  return parseAssetStatusContext(data, owner, assetId)
}
export async function sendAssetStatus(a: AssetStatusAttempt, check: boolean) {
  const ticket = requireProfileContext(), { userId, rpc } = await verifiedProfileRpc()
  requireProfileContext(ticket); if (a.owner !== userId) throw new Error('Profilen har ändrats.')
  const name = check ? 'get_fixed_asset_status_receipt' : a.request.operation === 'reactivate' ? 'reactivate_fixed_asset_atomic' : 'retire_fixed_asset_checked'
  const { data, error } = await rpc(name, { p_payload: a.request })
  requireProfileContext(ticket)
  return error ? null : data
}
