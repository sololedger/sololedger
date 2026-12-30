# Manuell läsning efter 9D.2B:s kontrollerade stopp

**Endast följande läsning behövs nu.** Windows nekade åtkomst till befintlig WFP-historik med `ERROR_ACCESS_DENIED` och kravet **Run as administrator**. Ingen administratörshöjning eller ändrad loggpolicy görs automatiskt. Ingen kandidat får aktiveras.

1. Öppna **PowerShell som administratör** via Windows och godkänn UAC-rutan själv. Skriv inte administratörslösenord i chatten.
2. Kör detta enda kommando. Det läser redan befintliga nätverkshändelser, filtrerade till det ofarliga syntetiska UDP-målet, och skriver en ny lokal bevisfil. Det slår inte på spårning och ändrar inga regler eller inställningar:

```powershell
$rapport = 'C:\Users\Familjedator\Desktop\Sololedger-NY\coverage\kan153-9D2B\86d05973-c7c7-4e24-9349-178b2904b82d\wfp-synthetic-events-admin.xml'
if (Test-Path -LiteralPath $rapport) { throw 'Rapportfilen finns redan. Bevara den och meddela resultatet; kör inte om.' }
netsh wfp show netevents file="$rapport" remoteaddr=198.51.100.1 remoteport=443 protocol=17
```

3. Meddela om kommandot lyckades och om filen skapades. Stäng därefter administratörsfönstret. Klistra inte in andra säkerhetsloggar, miljöfiler eller credentials. Filen ligger redan i projektets lokala artefaktkatalog och kan granskas där.

Historiken kan vara tom eller ha hunnit löpa ut. **Tom historik betyder inte att isoleringen är godkänd.** En händelse måste motsvara rätt probprocess/tid, destination och uttryckligt paketavslag. Ändra inte auditpolicy, brandvägg eller Windows-inställningar om kommandot misslyckas eller inget relevant avslag finns. Rapportera utfallet; eventuell tidsamordnad ny UDP-prob/audit eller annan avgränsad lösning behöver separat GO.

Ingen omstart eller globalt profilval behövdes för de redan genomförda proven: MXC och den tillfälliga kommandoproxyn kunde starta. Detta manuella steg gäller bara det återstående blockeringsbeviset. Aktivera inte någon kandidat eller kör regression manuellt.
