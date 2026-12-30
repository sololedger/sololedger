export function formatStatusRegistrationTime(value: string) {
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(Date.parse(value))) return 'Registreringstiden kan inte visas'
  return new Intl.DateTimeFormat('sv-SE', { dateStyle: 'long', timeStyle: 'long' }).format(new Date(value))
}

export function StatusRegistrationTime({ value }: { value: string }) {
  return <time dateTime={value}>{formatStatusRegistrationTime(value)} (lokal tid)</time>
}

export function StatusEventDetails({ eventId, registeredAt }: { eventId: string | null; registeredAt?: string }) {
  return <details className="mt-2 text-sm text-slate-600">
    <summary className="cursor-pointer font-semibold">Tekniska detaljer</summary>
    <dl className="mt-2 space-y-2 break-all">
      <div><dt className="font-semibold">Händelse-ID</dt><dd>{eventId ?? 'Saknas'}</dd></div>
      {registeredAt && <div><dt className="font-semibold">Ursprunglig tidsstämpel</dt><dd>{registeredAt}</dd></div>}
    </dl>
  </details>
}
