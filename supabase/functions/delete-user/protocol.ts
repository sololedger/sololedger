// admin-delete-v1: one execution grant, durable intents, no takeover or retry.
type Data = Record<string, unknown>
export interface AdminDeleteDependencies {
  authenticate: (request: Request) => Promise<{ id: string } | null>
  rpc: (name: string, args: Data) => Promise<unknown>
  cancelSubscription: (id: string) => Promise<void>
  clearStorage: (target: string) => Promise<void>
  deleteAuth: (target: string) => Promise<void>
  randomId: () => string
}
const protocol = 'admin-delete-v1'
const uuid = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
function object(x: unknown): Data {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw Error('ADMIN_DELETE_INVALID_RESPONSE')
  return x as Data
}
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,x-client-info,apikey,content-type', 'Content-Type': 'application/json' }
const response = (body: Data, status = 200) => new Response(JSON.stringify({ protocol, ...body }), { status, headers })

export async function handleAdminDelete(request: Request, deps: AdminDeleteDependencies): Promise<Response> {
  if (request.method === 'OPTIONS') return response({ success: true })
  if (request.method !== 'POST') return response({ success: false, code: 'METHOD_NOT_ALLOWED' }, 405)
  let actor: { id: string } | null
  try { actor = await deps.authenticate(request) } catch { actor = null }
  if (!actor) return response({ success: false, code: 'ADMIN_DELETE_FORBIDDEN' }, 403)
  let body: Data
  try { body = object(await request.json()) } catch { return response({ success: false, code: 'INVALID_JSON' }, 400) }
  if (body.protocol !== protocol || !['preview', 'confirm', 'status'].includes(String(body.action))) return response({ success: false, code: 'ADMIN_DELETE_PROTOCOL_REQUIRED' }, 426)
  const operationId = body.operationId
  if (body.action !== 'preview' && operationId !== undefined && !uuid(operationId)) return response({ success: false, code: 'INVALID_OPERATION_ID' }, 400)
  if (body.action === 'confirm' && (!uuid(operationId) || !uuid(body.targetId) || !uuid(body.revision))) return response({ success: false, code: 'INVALID_CONFIRMATION' }, 400)
  const rpc = (name: string, args: Data) => deps.rpc(name, { p_actor: actor.id, ...args })
  let granted = false
  const executor = deps.randomId()
  try {
    if (body.action === 'status') {
      const data = await rpc('admin_delete_status_v1', { p_operation: operationId ?? null })
      return response({ success: true, action: 'status', ...(operationId ? { operation: data } : { operations: data }) })
    }
    if (body.action === 'preview') {
      if (!uuid(body.targetId) || body.targetId === actor.id) return response({ success: false, code: 'ADMIN_DELETE_INVALID_TARGET' }, 400)
      const data = object(await rpc('admin_delete_preview_v1', { p_target: body.targetId }))
      if (data.code) return response({ success: false, code: data.code }, 409)
      return response({ success: true, action: 'preview', operation: data })
    }
    const claim = object(await rpc('admin_delete_claim_v1', { p_operation: operationId, p_target: body.targetId, p_revision: body.revision, p_executor: executor }))
    if (claim.execute !== true) return response({ success: true, action: 'confirm', code: claim.code, operation: claim.operation })
    granted = true
    const operation = object(claim.operation)
    if (operation.userId !== body.targetId || operation.operationId !== operationId) throw Error('ADMIN_DELETE_INVALID_RESPONSE')
    const step = async (name: string, action: () => Promise<void>) => {
      await rpc('admin_delete_step_v1', { p_operation: operationId, p_executor: executor, p_step: name, p_confirm: false })
      await action()
      await rpc('admin_delete_step_v1', { p_operation: operationId, p_executor: executor, p_step: name, p_confirm: true })
    }
    await step('stripe', async () => {
      if (claim.subscriptionId !== null) {
        if (typeof claim.subscriptionId !== 'string' || !claim.subscriptionId) throw Error('ADMIN_DELETE_INVALID_SUBSCRIPTION')
        await deps.cancelSubscription(claim.subscriptionId)
      }
    })
    await step('storage_before', () => deps.clearStorage(body.targetId as string))
    await rpc('admin_delete_database_v1', { p_operation: operationId, p_executor: executor })
    await step('database_residual', async () => {})
    await step('storage_after', () => deps.clearStorage(body.targetId as string))
    await step('auth', () => deps.deleteAuth(body.targetId as string))
    return response({ success: true, action: 'confirm', operation: await rpc('admin_delete_finish_v1', { p_operation: operationId, p_executor: executor }) })
  } catch (error) {
    if (granted) {
      // If this mark fails, reserved/executing remains a durable blocker.
      try { await rpc('admin_delete_uncertain_v1', { p_operation: operationId, p_executor: executor }) } catch { /* no release */ }
    }
    const message = error instanceof Error ? error.message : ''
    const code = granted ? 'ADMIN_DELETE_UNCONFIRMED' : message.match(/ADMIN_DELETE_[A-Z_]+/)?.[0] ?? 'ADMIN_DELETE_STATUS_REQUIRED'
    return response({ success: false, code, ...(operationId ? { operationId } : {}) }, granted ? 202 : 409)
  }
}
