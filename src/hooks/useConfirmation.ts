'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export interface ConfirmationOptions {
  title: string
  description: ReactNode
  confirmLabel: string
  details?: ReactNode
  danger?: boolean
  returnFocus?: HTMLElement | null
}
export interface ConfirmationRequest extends ConfirmationOptions {
  scope: unknown
  returnFocus: HTMLElement | null
}
// Presentation reservation only: no queue, persistence, RPC or retry policy.
let reservation: object | null = null

export function useConfirmation(scope: unknown) {
  const [view, setView] = useState<{ scope: unknown; request: ConfirmationRequest | null }>({ scope, request: null })
  if (!Object.is(view.scope, scope)) setView({ scope, request: null })
  const live = useRef(scope)
  const mounted = useRef(false)
  const pending = useRef<{ request: ConfirmationRequest; resolve: (accepted: boolean) => void } | null>(null)

  useLayoutEffect(() => {
    live.current = scope
    const previous = pending.current
    if (previous && !Object.is(previous.request.scope, scope)) {
      pending.current = null
      if (reservation === previous.request) reservation = null
      previous.resolve(false)
    }
  }, [scope])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const previous = pending.current
      pending.current = null
      if (previous) { if (reservation === previous.request) reservation = null; previous.resolve(false) }
    }
  }, [])

  const ask = useCallback((options: ConfirmationOptions): Promise<boolean> => {
    if (!mounted.current || pending.current || reservation || !Object.is(live.current, scope) || document.querySelector('dialog[open]')) return Promise.resolve(false)
    const request = { ...options, scope, returnFocus: options.returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null) }
    reservation = request
    return new Promise(resolve => {
      pending.current = { request, resolve }
      setView({ scope, request })
    })
  }, [scope])
  const decide = useCallback((request: ConfirmationRequest, accepted: boolean) => {
    const previous = pending.current
    if (!previous || previous.request !== request) return
    pending.current = null
    if (reservation === request) reservation = null
    setView({ scope: live.current, request: null })
    previous.resolve(accepted && mounted.current && Object.is(request.scope, live.current))
  }, [])
  const isCurrent = useCallback(() => mounted.current && Object.is(live.current, scope), [scope])
  return { request: Object.is(view.scope, scope) ? view.request : null, ask, decide, isCurrent }
}

export type ConfirmationController = ReturnType<typeof useConfirmation>
