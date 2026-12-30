import { normalizeAdminDeleteDryRunCounts, ADMIN_DELETE_DRY_RUN_COUNT_KEYS, type AdminDeleteDryRunCounts } from './adminDeleteDryRun'

export const ADMIN_DELETE_PROTOCOL = 'admin-delete-v1'
export type AdminDeleteState = 'previewed' | 'rejected' | 'expired' | 'reserved' | 'executing' | 'needs_review' | 'succeeded'
export interface AdminDeleteOperation {
  operationId: string; userId: string; email: string; actorId: string; revision: string
  state: AdminDeleteState; counts: AdminDeleteDryRunCounts; hasStripeSubscription: boolean
  expiresAt: string; phase: number; pendingStep: string | null
}
const states: AdminDeleteState[] = ['previewed','rejected','expired','reserved','executing','needs_review','succeeded']
export function readAdminDeleteOperation(value: unknown): AdminDeleteOperation {
  if (!value || typeof value !== 'object') throw Error('Serverns raderingsstatus kunde inte verifieras.')
  const o = value as Record<string, unknown>
  if (o.protocol !== ADMIN_DELETE_PROTOCOL || !['operationId','userId','email','actorId','revision','expiresAt'].every(k => typeof o[k] === 'string' && o[k]) ||
      !states.includes(o.state as AdminDeleteState) || !Number.isFinite(Date.parse(o.expiresAt as string)) ||
      typeof o.hasStripeSubscription !== 'boolean' || !Number.isInteger(o.phase) || Number(o.phase)<0 || Number(o.phase)>6 ||
      (o.state === 'succeeded' && o.phase !== 6) ||
      (o.pendingStep !== null && typeof o.pendingStep !== 'string')) throw Error('Serverns raderingsstatus kunde inte verifieras.')
  return { ...o, counts: normalizeAdminDeleteDryRunCounts(o.counts) } as unknown as AdminDeleteOperation
}
export function adminDeleteCanConfirm(o: AdminDeleteOperation, actor: string, now = Date.now()): boolean {
  return o.state === 'previewed' && o.actorId === actor && Date.parse(o.expiresAt) > now && ADMIN_DELETE_DRY_RUN_COUNT_KEYS.every(k => o.counts[k] !== null)
}
export function adminDeleteStatusText(o: AdminDeleteOperation): string {
  if (o.state === 'succeeded') return 'Raderingen är bekräftad som slutförd.'
  if (o.state === 'previewed') return 'Granska uppgifterna innan du bekräftar.'
  if (o.state === 'expired') return 'Granskningen har gått ut. Begär en ny förhandsvisning.'
  if (o.state === 'rejected') return 'Underlaget har ändrats. Ingen radering startades. Begär en ny förhandsvisning.'
  if (o.state === 'needs_review') return 'Utfallet är oklart eller delvis genomfört. Ett nytt raderingsförsök är spärrat. Kräver separat kontroll.'
  return 'Raderingen är reserverad eller pågår. Ett nytt försök är spärrat. Vid avbrott kan utfallet vara oklart; läs status utan att starta om.'
}
