'use client'
import { useState } from 'react'

// Presentation scope only. Current write permission is always checked separately.
export function useLastVerifiedValue<T>(value: T, ready: boolean): T {
  const [previous, setPrevious] = useState(() => value)
  if (ready && !Object.is(previous, value)) setPrevious(() => value)
  return ready ? value : previous
}
