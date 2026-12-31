// One verified facts/identity generation per browser client. Explicit generation
// changes invalidate old work, including A -> B -> A. Suspension only blocks writes.
export type ProfileTicket = Readonly<{ userId: string | null; sequence: number }>
let current: ProfileTicket = { userId: null, sequence: 0 }
let ready = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach(listener => listener())
export const subscribeProfileContext = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const readyProfileContext = () => ready ? current : null

// Revalidation blocks every write without declaring unchanged facts obsolete.
export function suspendProfileContext(ticket: ProfileTicket): void {
  if (!isCurrentProfileContext(ticket)) return
  ready = false
  notify()
}

export function beginProfileContext(userId: string | null): ProfileTicket {
  current = { userId, sequence: current.sequence + 1 }
  ready = false
  notify()
  return current
}

export function isCurrentProfileContext(ticket: ProfileTicket): boolean {
  return ticket === current
}

export function isProfileContextReady(ticket: ProfileTicket | null): boolean {
  return !!ticket?.userId && ready && isCurrentProfileContext(ticket)
}

export function acceptProfileContext(ticket: ProfileTicket, profileId: string): boolean {
  if (!isCurrentProfileContext(ticket) || ticket.userId !== profileId) return false
  ready = true
  notify()
  return true
}

export function requireProfileContext(ticket = current): ProfileTicket {
  if (!ready || !ticket.userId || !isCurrentProfileContext(ticket)) {
    throw new Error('Företagsprofilen är inte verifierad för aktuell inloggning. Ladda profilen igen innan du sparar eller bokför.')
  }
  return ticket
}
