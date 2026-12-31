'use client'
import { useSyncExternalStore } from 'react'
import { readyProfileContext, subscribeProfileContext } from '@/lib/profileContext'

export function useProfileContextReady() {
  return useSyncExternalStore(subscribeProfileContext, readyProfileContext, () => null) !== null
}
