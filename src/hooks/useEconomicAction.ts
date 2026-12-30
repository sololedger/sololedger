'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createEconomicAction } from '@/lib/economicAction'

export function useEconomicAction() {
  const [action] = useState(() => createEconomicAction(() => {}))
  const state = useSyncExternalStore(action.subscribe, () => action.current, () => action.current)
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (action.current.busy) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => { window.removeEventListener('beforeunload', beforeUnload) }
  }, [action])
  return { action, state }
}
