export interface ActionAvailability { disabled: boolean; busy: boolean; reason: string | null }
export interface ActionConditions { busy?: boolean; busyReason?: string; blockedReason?: string | null; validationReason?: string | null }
export function passwordActionReason(password: string, confirmation: string): string | null {
  if (password.length < 6) return 'Lösenordet måste vara minst 6 tecken.'
  return password !== confirmation ? 'Lösenorden matchar inte.' : null
}
// Presentation only. Existing domain validators and server boundaries remain authoritative.
export function actionAvailability({ busy = false, busyReason, blockedReason, validationReason }: ActionConditions): ActionAvailability {
  const reason = busy ? busyReason || 'Åtgärden pågår. Vänta tills den är klar.' : blockedReason || validationReason || null
  return { disabled: !!reason, busy, reason }
}
export function formActionReason(form: HTMLFormElement): string | null {
  const control = Array.from(form.elements).find((element): element is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
    (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) && element.willValidate && !element.validity.valid)
  if (!control) return null
  // Read validity without checkValidity()/reportValidity(): initial incomplete
  // forms need calm guidance, not invalid events, alerts or forced focus.
  const label = control.labels?.[0]?.cloneNode(true) as HTMLElement | undefined
  label?.querySelectorAll('input,select,textarea,button,p').forEach(element => element.remove())
  const name = (control.getAttribute('aria-label') || label?.textContent || control.name || 'uppgiften').replace(/\s+/g, ' ').trim().replace(/[:*]$/, '').toLocaleLowerCase('sv-SE')
  const shortName = name.length < 100 ? name : 'uppgiften'
  if (control.validity.customError) return control.validationMessage
  if (control instanceof HTMLInputElement && control.type === 'checkbox') return 'Bekräfta att underlaget är kontrollerat.'
  if (control instanceof HTMLInputElement && control.type === 'file') return 'Välj en fakturabilaga.'
  if ((control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) && control.validity.tooShort) return `Ange minst ${control.minLength} tecken i ${shortName}.`
  if (control instanceof HTMLInputElement && control.validity.rangeUnderflow) return `Ange ${shortName} som är minst ${control.min.replace('.', ',')}.`
  if (control instanceof HTMLInputElement && control.validity.rangeOverflow) return `Ange ${shortName} som är högst ${control.max.replace('.', ',')}.`
  if (control instanceof HTMLInputElement && control.validity.stepMismatch) return `Ange ${shortName} i steg om ${control.step.replace('.', ',')}.`
  if (control instanceof HTMLSelectElement && control.validity.valueMissing) return `Välj ${shortName}.`
  return control.validity.valueMissing ? `Fyll i ${shortName}.` : `Kontrollera ${shortName}.`
}
export function formActionAvailability(form: HTMLFormElement, conditions: ActionConditions): ActionAvailability {
  return actionAvailability({ ...conditions, validationReason: formActionReason(form) || conditions.validationReason })
}
