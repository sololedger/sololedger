'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { formActionReason } from '@/lib/actionAvailability'
import { actionAvailability, type ActionConditions } from '@/lib/actionAvailability'

// Reuse native validity and the module's existing validator for display and submit.
export function useActionForm(id: string, conditions: ActionConditions & { observeAutofill?: boolean; formValidationReason?: (form: HTMLFormElement) => string | null }) {
  const forms = useActionForms(conditions.formValidationReason, conditions.observeAutofill)
  const pending = useRef(false)
  const [running, setRunning] = useState(false)
  const state = actionAvailability({ ...conditions, busy: conditions.busy || running,
    validationReason: forms.reason(id) || conditions.validationReason })
  return {
    state,
    formProps: { ref: forms.connect, 'data-action-id': id, onInputCapture: forms.observe, onChangeCapture: forms.observe },
    begin(form: HTMLFormElement) {
      if (pending.current || actionAvailability({ ...conditions, validationReason: formActionReason(form) || conditions.formValidationReason?.(form) || conditions.validationReason }).disabled) return false
      pending.current = true
      setRunning(true)
      return true
    },
    end() { pending.current = false; setRunning(false) },
  }
}

// Multiple native forms can share one observer (e.g. supplier invoice rows).
// No business validation is reproduced here; visible date-input validity is read.
export function useActionForms(validate?: (form: HTMLFormElement) => string | null, observeAutofill = false) {
  const root = useRef<HTMLElement | null>(null)
  const frame = useRef<number | null>(null)
  const [reasons, setReasons] = useState<Record<string, string | null>>({})
  const refresh = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      frame.current = null
      const element = root.current
      if (!element) return
      const forms = element instanceof HTMLFormElement ? [element] : Array.from(element.querySelectorAll<HTMLFormElement>('form[data-action-id]'))
      const next = Object.fromEntries(forms.map(form => [form.dataset.actionId!, formActionReason(form) || validate?.(form) || null]))
      setReasons(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next)
    })
  }, [validate])
  useEffect(() => {
    refresh()
    return () => { if (frame.current !== null) cancelAnimationFrame(frame.current) }
  })
  // Password managers may change native values without input/change events.
  // Only the signed-out auth form opts in; submit still checks native validity.
  useEffect(() => {
    if (!observeAutofill) return
    const timer = window.setInterval(refresh, 500)
    return () => window.clearInterval(timer)
  }, [observeAutofill, refresh])
  return { connect: useCallback((element: HTMLElement | null) => { root.current = element }, []), observe: refresh,
    reason: (id: string) => id in reasons ? reasons[id] : 'Kontrollerar uppgifterna…' }
}
