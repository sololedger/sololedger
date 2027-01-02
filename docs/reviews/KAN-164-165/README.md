# KAN-164/165 – lokal implementation

Produktmål och prioriteringar: [AGENTS.md](../../../AGENTS.md), KAN-156 och
[integritetsreglerna](../../PRODUCT-INTEGRITY.md). Jessikas enkla, korrekta och
spårbara bokföring först. Arbetsbas `dabae2fc0f0c122175d9b08ea982f7c678096849`,
branch `codex/KAN-164-165-session-profile`. Båda Jira-ärendena är **In Progress**
(verifierad övergång 21). Lokal implementation är klar inom nedanstående gränser;
exakt kandidatgodkännande, grindade prov och publicering återstår.

## Fel och rättning

- **157-16 reproducerat:** signOut-fel gav ändå omladdning vid arbetsbasen.
  [Förebevis](logout-before.json). Nu spärras skyddade vyer och profilens
  skrivkontext direkt. Returnerat/kastat fel, kvarvarande session, kontrollfel
  eller en sen auth-händelse ger inget lyckat utloggningsbesked/omladdning.
  En icke-hemlig stoppmarkör består över omladdning och andra flikar. Återförsök
  måste bekräfta borttagen session innan markören tas bort och sidan laddas om.
  Nekad webbläsarlagring stannar också i spärrat läge.
- **157-18 reproducerat före rättning:** namnändring i gammal vy återställde
  nyare `none` till `full`. Reproducerbart med
  `node scripts/test-kan164-165-profile.mjs --before` mot arbetsbasens komponent.
  [Förelogg](../../../coverage/kan164-165/profile-before.log).
  Nu skickas bara avsedda fält. Tidigare värden jämförs atomiskt i samma UPDATE,
  inklusive NULL. Momsfakta är en gemensam konfliktgrupp. Ett namnbyte kan därför
  bevara nyare momsval, medan motstridiga ändringar avvisas med begripligt besked.
  Första redigeringens underlag överlever profiluppdatering och intern navigation;
  konflikt behåller utkastet men uppmanar till omladdning och ny kontroll.
- **Autofill:** formuläret läser de verkliga fältvärdena vid inskickning.
  Bara auth-formuläret aktiverar kontroll var 500 ms för värden som lösenordshanterare
  fyller i utan input/change. Befintlig fältvalidering, dubbelklicksspärr och
  serverkontroll av inloggningen kvarstår. Ingen Auth-/Profilomskrivning.

## Verifiering och påverkan

**Kritisk testväg**, eftersom session/ägare och framtida momsval berörs.
[Verifieringskvitto med exakta käll-/logghashar](verification.json).

| Kontroll | Resultat |
| --- | --- |
| Fem riktade browsergrupper | PASS: normal/felaktig utloggning, återförsök, omladdning, sen profil/auth-respons, annan flik, ny inloggning, ägarbyte och spärrade skrivningar |
| Två oberoende profilvyer, gemensam syntetisk server | PASS: namn bevarar nyare momsval, momsgruppkonflikt, bevarat utkast vid refresh/remount, exakt en vinnare vid samtidig ändring av samma fält |
| Autofill utan händelser, manuell inmatning, ogiltiga fält och fel lösenord | PASS i Chromium med syntetisk Auth-transport |
| Sju avgränsade domän-/modellgrupper | PASS: avsedda fält, NULL, momsgrupp, datum-/periodpar, profilutkast, VAT-nummer, momsprofil, avdrags-/momsbeslut och handlingsvalidering |
| Typkontroll | PASS, `npm run typecheck` |
| Riktad lint jämförd med arbetsbasen | Inga nya fynd; 14 befintliga fel i page/ProfileSettings kvarstår. Ingen global lint-PASS påstås |
| Live profilstruktur, båda kända Supabase-målen | Läsande katalogkontroll: RLS/ägare, kolumnrättigheter, constraints, index och avsaknad av profiltriggers bekräftade. [Metadata utan kundrader](live-profile-schema.json) |

Nya automatiska regressioner ingår i `npm run test:session-profile`, som också
ansluts till befintlig domänsvit. Körningarna använder verkliga Home/useAuth/
ProfileSettings och relevanta hjälpfunktioner, med syntetisk transport.
Fullständiga provkommandon och loggar finns i kvittot; `run-focused.mjs` kan
återuppta endast en berörd grupp. Ett provskalsfel (kvarlämnad reproduktionsgren)
rättades och bara det berörda auth-provet kördes om. Initialt bevis bevaras lokalt.

Bokföringsytan är avgränsad: inga journaler, transaktionskällor, RPC:er,
rapportberäkningar, betalningar/fordringar, rättelser, SIE eller årslås ändras.
Sparad profil påverkar kommande moms-/avdragsbeslut. Osparade utkast används aldrig
för bokföring; befintliga profilkontextprov verifierar sparad `full`/`none` och
spärrar vid ägarbyte. Momsprofil-/beslutsproven körs separat. Ingen historik räknas
om. Serverns befintliga validering och RLS behålls. Därför görs ingen ny generell
journal-/moms-/NE-/dashboard-/årsslutstransaktion eller full systemregression här.

## Begränsningar och nästa beslut

- Verklig Chrome-autofill med sparade användaruppgifter har **inte** verifierats.
  Praktiskt acceptanssteg: öppna inloggningen med sparade Chrome-uppgifter,
  kontrollera att knappen aktiveras utan fältklick och logga in. Prova även tomma
  fält/fel lösenord. Mata aldrig in credentials i underlaget.
- Browserns server är syntetisk; detta bevisar inte hosted Auth-/PostgREST-paritet
  eller faktisk PostgreSQL-samtidighet. Ingen databas har skrivits till, lokalt
  eller hosted. Riktad Staging-acceptans ska efter separat publicerings-GO omfatta
  normal/felaktig utloggning och två profilvyer för en avsedd testidentitet.
- Ingen build, full regression, kandidataktivering, referensändring, migration,
  push, deployment, kunddataändring eller ändring av Kontrollcenter har gjorts.
- Återupptagningsuppdraget begär **V3**. Den tidigare V2-frysningen verifierades
  oförändrad efter avbrottet och bevaras lokalt som historik. Produkt-/testbytes
  och giltiga provresultat återanvänds. V3 binder även bas-/referensträd,
  referensmanifest och samtliga 104 befintliga migrationer i ordning; inga nya
  migrationer eller SQL-/Edge-ändringar ingår.
- Nästa obligatoriska integritetsbeslut är **exakt V3-manifest-GO**, lokal
  omfattning och uttryckliga UTC-start/sluttider, högst 24 timmar. Se
  [manifest](candidate-manifest.json) och [förberedelsekvitto](preparation.json).
  Ordinarie grind och kandidatgrind utan godkännande ska fortsatt neka. Därefter
  körs föreskrivna kandidatgrindade prov, kandidaten återkallas och en separat
  exakt permanent referensövergång beslutas. Ingen publiceringsrätt följer.

Fortsätt i **samma chatt** för detta integritetsbeslut och dess avgränsade prov.
Gemensam produktrelease för KAN-164/165 planeras; Jira lämnas In Progress tills
den obligatoriska verifieringsvägen är färdig. Tidigare NO-GO för verkligt
momsavslut/årslås påverkas inte av detta uppdrag.
