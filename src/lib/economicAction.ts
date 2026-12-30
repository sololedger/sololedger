export type EconomicActionState = {
  kind: 'idle' | 'pending' | 'succeeded' | 'rejected' | 'unknown' | 'refresh_failed'
  message: string
  busy: boolean
}

export const ECONOMIC_ACTION_CLOSING_COPY = 'Att stänga vyn avbryter inte en redan skickad åtgärd. Kontrollera resultatet innan du försöker igen.'
export const ECONOMIC_ACTION_UNKNOWN_COPY = 'Vi kunde inte bekräfta om åtgärden genomfördes. Kontrollera resultatet innan du försöker igen.'

function messages(done: string, pending: string, rejected: string, uncertain: string, check: string, noRepeat: string) {
  return { done, pending, rejected, unknown: `Vi kunde inte bekräfta om ${uncertain}. ${check}`, noRepeat }
}

// Text only. Each entry describes an actual action, not the name of its screen.
export const economicActionMessages = {
  booking: messages('Bokföringen är klar.', 'Bokföring pågår. Vänta tills den är klar.',
    'Bokföringen genomfördes inte.', 'bokföringen genomfördes',
    'Kontrollera dina transaktioner. Återuppta samma sparade försök för att kontrollera resultatet.', 'Du behöver inte bokföra igen.'),
  foreignPurchase: messages('Utlandsköpet är bokfört.', 'Utlandsköpet bokförs. Vänta tills det är klart.',
    'Utlandsköpet bokfördes inte.', 'utlandsköpet bokfördes',
    'Kontrollera dina transaktioner innan du försöker igen.', 'Du behöver inte bokföra köpet igen.'),
  transactionEdit: messages('Ändringen är sparad.', 'Ändringen sparas. Vänta tills den är klar.',
    'Ändringen sparades inte.', 'ändringen sparades',
    'Kontrollera transaktionen innan du försöker igen.', 'Du behöver inte spara ändringen igen.'),
  correction: messages('Rättelsen är bokförd.', 'Rättelsen bokförs. Vänta tills den är klar.',
    'Rättelsen bokfördes inte.', 'rättelsen bokfördes',
    'Kontrollera dina transaktioner innan du försöker igen.', 'Du behöver inte göra rättelsen igen.'),
  yearLock: messages('Året är låst.', 'Året låses. Vänta tills det är klart.',
    'Året låstes inte.', 'året låstes',
    'Kontrollera årslåset innan du försöker igen.', 'Du behöver inte låsa året igen.'),
  invoiceCreate: messages('Fakturan är registrerad. Ingen bokföring har skapats.', 'Fakturan registreras. Vänta tills det är klart.',
    'Fakturan registrerades inte.', 'fakturan registrerades',
    'Kontrollera fakturalistan innan du försöker igen.', 'Du behöver inte registrera fakturan igen.'),
  invoiceEdit: messages('Fakturan är uppdaterad.', 'Fakturan uppdateras. Vänta tills det är klart.',
    'Fakturan uppdaterades inte.', 'fakturan uppdaterades',
    'Kontrollera fakturan innan du försöker igen.', 'Du behöver inte spara ändringen igen.'),
  invoiceReceivable: messages('Kundfordran är bokförd.', 'Kundfordran bokförs. Vänta tills det är klart.',
    'Kundfordran bokfördes inte.', 'kundfordran bokfördes',
    'Kontrollera fakturan och dina transaktioner innan du försöker igen.', 'Du behöver inte bokföra kundfordran igen.'),
  invoiceReceivables: messages('Kundfordringarna är bokförda.', 'Kundfordringarna bokförs. Vänta tills det är klart.',
    'Kundfordringarna bokfördes inte.', 'den senaste kundfordran bokfördes',
    'Kontrollera fakturorna och dina transaktioner innan du försöker igen.', 'Du behöver inte bokföra kundfordringarna igen.'),
  invoicePayment: messages('Betalningen är registrerad.', 'Betalningen registreras. Vänta tills det är klart.',
    'Betalningen registrerades inte.', 'betalningen registrerades',
    'Kontrollera fakturan och dina transaktioner innan du försöker igen.', 'Du behöver inte registrera betalningen igen.'),
  invoicePaymentUndo: messages('Betalningen är ångrad. Fakturan är obetald igen.', 'Betalningen återförs. Vänta tills det är klart.',
    'Betalningen ångrades inte.', 'betalningen ångrades',
    'Kontrollera fakturan och dina transaktioner innan du försöker igen.', 'Du behöver inte ångra betalningen igen.'),
  sieImport: messages('Importen är klar.', 'Filen importeras. Vänta tills det är klart.',
    'Filen importerades inte.', 'filen importerades',
    'Kontrollera importhistoriken innan du försöker igen.', 'Du behöver inte importera filen igen.'),
  sieUndo: messages('Importen är ångrad.', 'Importen ångras. Vänta tills det är klart.',
    'Importen ångrades inte.', 'importen ångrades',
    'Kontrollera importhistoriken och dina transaktioner innan du försöker igen.', 'Du behöver inte ångra importen igen.'),
  assetPurchase: messages('Inventarieköpet är bokfört.', 'Inventarieköpet bokförs. Vänta tills det är klart.',
    'Inventarieköpet bokfördes inte.', 'inventarieköpet bokfördes',
    'Kontrollera inventarieregistret och dina transaktioner innan du försöker igen.', 'Du behöver inte bokföra köpet igen.'),
  assetDepreciation: messages('Årsavskrivningen är bokförd.', 'Årsavskrivningen bokförs. Vänta tills det är klart.',
    'Årsavskrivningen bokfördes inte.', 'årsavskrivningen bokfördes',
    'Kontrollera inventarieregistret och dina transaktioner innan du försöker igen.', 'Du behöver inte bokföra avskrivningen igen.'),
  assetRetire: messages('Utrustningen är markerad som inte längre i bruk. Bokföringen är oförändrad.', 'Utrustningens status sparas. Vänta tills det är klart.',
    'Utrustningens status ändrades inte.', 'utrustningens status ändrades',
    'Kontrollera inventarieregistret innan du försöker igen.', 'Du behöver inte ändra statusen igen.'),
  vatSettlement: messages('Momshändelsen är registrerad.', 'Momshändelsen registreras. Vänta tills det är klart.',
    'Momshändelsen registrerades inte.', 'momshändelsen registrerades',
    'Kontrollera momsperioden och dina transaktioner innan du försöker igen.', 'Du behöver inte registrera momshändelsen igen.'),
  taxAccountMovement: messages('Överföringen är registrerad.', 'Överföringen registreras. Vänta tills det är klart.',
    'Överföringen registrerades inte.', 'överföringen registrerades',
    'Kontrollera momsperioden och dina transaktioner innan du försöker igen.', 'Du behöver inte registrera överföringen igen.'),
  vatClose: messages('Momsperioden är stängd.', 'Momsperioden stängs. Vänta tills det är klart.',
    'Momsperioden stängdes inte.', 'momsperioden stängdes',
    'Kontrollera momsperioden innan du försöker igen.', 'Du behöver inte stänga momsperioden igen.'),
  vatDeclare: messages('Momsperioden är markerad som deklarerad. Ingen deklaration har skickats från SoloLedger.', 'Deklarationsuppgiften sparas. Vänta tills det är klart.',
    'Momsperioden markerades inte som deklarerad.', 'momsperioden markerades som deklarerad',
    'Kontrollera momsperioden innan du försöker igen.', 'Du behöver inte markera perioden som deklarerad igen.'),
  vatPeriods: messages('Momsperioderna är skapade. Ingen bokföring eller deklaration har skapats.', 'Momsperioderna skapas. Vänta tills det är klart.',
    'Momsperioderna skapades inte.', 'momsperioderna skapades',
    'Kontrollera periodstatus innan du försöker igen.', 'Du behöver inte skapa perioderna igen.'),
  supplierBook: messages('Bokslutsskulden är bokförd.', 'Bokslutsskulden bokförs. Vänta tills det är klart.',
    'Bokslutsskulden bokfördes inte.', 'bokslutsskulden bokfördes',
    'Kontrollera skulden. Återuppta samma sparade försök för att kontrollera resultatet.', 'Du behöver inte bokföra skulden igen.'),
  supplierPay: messages('Betalningen av skulden är bokförd.', 'Betalningen av skulden bokförs. Vänta tills det är klart.',
    'Betalningen av skulden bokfördes inte.', 'betalningen av skulden bokfördes',
    'Kontrollera skulden. Återuppta samma sparade försök för att kontrollera resultatet.', 'Du behöver inte bokföra betalningen igen.'),
  supplierUndoPayment: messages('Betalningen av skulden är återförd.', 'Betalningen av skulden återförs. Vänta tills det är klart.',
    'Betalningen av skulden återfördes inte.', 'betalningen av skulden återfördes',
    'Kontrollera skulden och dina transaktioner. Återuppta samma sparade försök för att kontrollera resultatet.', 'Du behöver inte återföra betalningen igen.'),
  supplierCancelDebt: messages('Bokslutsskulden är återförd.', 'Bokslutsskulden återförs. Vänta tills det är klart.',
    'Bokslutsskulden återfördes inte.', 'bokslutsskulden återfördes',
    'Kontrollera skulden och dina transaktioner. Återuppta samma sparade försök för att kontrollera resultatet.', 'Du behöver inte återföra skulden igen.'),
}
type EconomicActionMessages = ReturnType<typeof messages>
const defaultMessages = messages('Åtgärden är klar.', 'Åtgärden pågår. Vänta tills den är klar.',
  'Åtgärden genomfördes inte.', 'åtgärden genomfördes', 'Kontrollera resultatet innan du försöker igen.', 'Du behöver inte göra om åtgärden.')

// Presentation and same-component exclusion only. No retry, key or RPC policy.
export function createEconomicAction(publish: (state: EconomicActionState) => void) {
  const listeners = new Set<() => void>()
  let state: EconomicActionState = { kind: 'idle', message: '', busy: false }
  let sent = false
  let confirmed = false
  let receipt = ''
  let wording = defaultMessages
  const update = (patch: Partial<EconomicActionState>) => {
    state = { ...state, ...patch }
    publish(state)
    listeners.forEach(listener => listener())
  }
  return {
    get current() { return state },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    begin(message: string | EconomicActionMessages) {
      if (state.busy) return false
      sent = false; confirmed = false; receipt = ''
      wording = typeof message === 'string' ? defaultMessages : message
      update({ kind: 'pending', message: typeof message === 'string' ? message : message.pending, busy: true })
      return true
    },
    sent() { sent = true },
    confirm(message: string) {
      confirmed = true; receipt = message
      update({ kind: 'succeeded', message })
    },
    displayFailed() {
      if (confirmed) update({ kind: 'refresh_failed', message: receipt + ' Sidan kunde inte uppdateras. Ladda om uppgifterna. ' + wording.noRepeat })
    },
    fail(confirmedRejection = false, confirmedProgress = '') {
      if (confirmed) this.displayFailed()
      else if (!sent || confirmedRejection) update({ kind: 'rejected', message: sent
        ? wording.rejected
        : wording.rejected + ' Kontrollera uppgifterna innan du fortsätter.' })
      else update({ kind: 'unknown', message: confirmedProgress + wording.unknown })
    },
    end() {
      if (state.kind === 'pending') this.fail()
      update({ busy: false })
    },
    async refresh(read: () => unknown | Promise<unknown>) {
      try {
        const result = await read()
        if (result === false || (result && typeof result === 'object' && 'ok' in result && result.ok === false)) {
          this.displayFailed(); return false
        }
        return true
      } catch { this.displayFailed(); return false }
    },
  }
}
