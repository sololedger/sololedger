'use client'

import { useCallback, useRef, useState } from 'react'
import { parseSvDateToIso } from '@/lib/dateUi'

// Moms-only observer. The shared input keeps its existing behavior on other pages.
// Read the visible text as well as native validity and the committed calendar value.
// A handler also calls checkValidity synchronously, so a pending frame or a forced
// click cannot submit an earlier date hidden behind empty/invalid text.
export function useVatDateField() {
  const element = useRef<HTMLDivElement | null>(null)
  const [valid, setValid] = useState(false)

  const checkValidity = useCallback((expectedDate?: string) => {
    const text = element.current?.querySelector<HTMLInputElement>('input[type="text"]')
    const calendar = element.current?.querySelector<HTMLInputElement>('input[type="date"]')
    return Boolean(
      text && calendar && text.value.trim() && text.validity.valid &&
      parseSvDateToIso(text.value) === calendar.value &&
      (expectedDate === undefined || calendar.value === expectedDate)
    )
  }, [])

  const refresh = useCallback(() => {
    const mounted = element.current
    requestAnimationFrame(() => {
      if (mounted?.isConnected && element.current === mounted) {
        setValid(checkValidity())
      }
    })
  }, [checkValidity])

  const ref = useCallback((node: HTMLDivElement | null) => {
    element.current = node
    if (node) refresh()
  }, [refresh])

  return {
    valid,
    checkValidity,
    bindings: { ref, onInputCapture: refresh, onChangeCapture: refresh, onBlurCapture: refresh },
  }
}
