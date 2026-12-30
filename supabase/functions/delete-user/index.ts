import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Stripe from 'https://esm.sh/stripe@14?target=denonext'
import { handleAdminDelete } from './protocol.ts'

Deno.serve(async (request: Request) => {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!url || !serviceKey || !anonKey) return new Response('Server configuration saknas', { status: 503 })
  const admin = createClient(url, serviceKey)
  async function paths(target: string): Promise<string[]> {
    const result: string[] = []
    async function walk(prefix: string) {
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await admin.storage.from('attachments').list(prefix, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } })
        if (error || !Array.isArray(data)) throw Error('ADMIN_DELETE_STORAGE_LIST_UNCONFIRMED')
        for (const item of data) {
          if (!item.name || item.name.includes('/') || item.name === '.' || item.name === '..') throw Error('ADMIN_DELETE_STORAGE_INVALID_PATH')
          const path = `${prefix}/${item.name}`
          if (item.id) result.push(path)
          else await walk(path)
        }
        if (data.length < 100) break
      }
    }
    await walk(target)
    return result
  }
  return handleAdminDelete(request, {
    authenticate: async req => {
      const authorization = req.headers.get('Authorization')
      if (!authorization) return null
      const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
      const { data: { user }, error } = await userClient.auth.getUser()
      if (error || !user) return null
      const { data: profile, error: roleError } = await admin.from('profiles').select('role').eq('id', user.id).single()
      return !roleError && profile?.role === 'admin' ? { id: user.id } : null
    },
    rpc: async (name, args) => {
      const { data, error } = await admin.rpc(name, args)
      if (error) throw Error(error.message)
      return data
    },
    cancelSubscription: async id => {
      const secret = Deno.env.get('STRIPE_SECRET_KEY')
      if (!secret) throw Error('ADMIN_DELETE_STRIPE_UNAVAILABLE')
      const stripe = new Stripe(secret, { apiVersion: '2023-10-16' as any })
      try {
        const result = await stripe.subscriptions.cancel(id)
        if (result.id !== id || result.status !== 'canceled') throw Error('ADMIN_DELETE_STRIPE_UNCONFIRMED')
      } catch (error: any) {
        if (error?.code !== 'resource_missing') throw error
      }
    },
    clearStorage: async target => {
      const found = await paths(target)
      for (let i = 0; i < found.length; i += 100) {
        const { error } = await admin.storage.from('attachments').remove(found.slice(i, i + 100))
        if (error) throw Error('ADMIN_DELETE_STORAGE_UNCONFIRMED')
      }
      if ((await paths(target)).length !== 0) throw Error('ADMIN_DELETE_STORAGE_RESIDUAL')
    },
    deleteAuth: async target => {
      const { error } = await admin.auth.admin.deleteUser(target)
      if (error) throw Error('ADMIN_DELETE_AUTH_UNCONFIRMED')
      const { data, error: checkError } = await admin.auth.admin.getUserById(target)
      if (data?.user || !checkError || checkError.status !== 404) throw Error('ADMIN_DELETE_AUTH_RESIDUAL')
    },
    randomId: () => crypto.randomUUID(),
  })
})
