# KAN-153 5F – integration och lokal verifiering

## Omfattning och säkerhetsgräns

Endast nya vanliga bokningar. Ingen servermigration eller ekonomisk regeländring i 5F. `supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql` behåller SHA256 `008584dc364b71f61d442124183a76484352d461c3a4a6670f9e955ead002272`. Godkända [5E-kontraktet och serverproven](../KAN-153-5E/TECHNICAL-CONTRACT.md) återanvänds. Periodisering, utlandsköp, inventarier, fakturor, bokslut och historiska bokningar omfattas inte av det nya granskningsflödet.

Arbetet ligger okommitterat på `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Tidigare ändringar och provartefakter bevaras. Start: 387 arbetsstatusposter, 37 ändrade spårade filer. Startkopior av berörda filer: `coverage/kan153-5F/13d070d6-47bf-42d3-a96f-d5fdfb89b558/before/`. 5F ändrar fyra befintliga produktfiler, tillför tre produktmoduler och lokala provverktyg samt uppdaterar dokumentationen. Inga nya beroenden eller ändrade låsfiler.

## Produktkod

- `ordinaryBookingReview.ts`: transporttyper, strikt kontrakts-/ägar-/underlagskontroll, kanonisk jämförelse och planerad egen bilagesökväg. Ingen försöksnyckel eller uppladdning vid granskning. Belopp kommer från servern; klienten räknar inte journal, moms eller avdrag.
- `useOrdinaryBookingReview.ts`: läsande tjänsteanrop med sen-svarsspärr, användare/profilgeneration, formulär-/kategori-/profil-/årskontext och exakt File-identitet. Ändrat underlag kan inte bekräfta en äldre granskning.
- `OrdinaryBookingReview.tsx`: native dialog i befintliga emerald/slate-färger. Serverns normaliserade uppgifter och journal, BAS-namn för presentation, typanpassade momsfält, mobilrullning, tangentbordsfokus och återgångsfokus. Synkron bekräftelsespärr kompletterar sidans befintliga spärrar.
- `TransactionForm.tsx`: ny granskningsknapp för nya vanliga bokningar och separat läsväntan; filväljaren nås via tangentbord. Filval behålls vid Tillbaka; native filfält töms efter lyckad reset.
- `page.tsx`: läsning startar inte `economicAction`, bokningsförsök eller uppladdning. Bekräftelse använder befintligt Web Lock, profil-/kategori-/kvot-/årsskydd och sparar `review_version:1` + exakt `expected_review` tillsammans med befintligt försökskontrakt. Uppladdning sker först då, till granskad sökväg; aktuell kontext kontrolleras även efter uppladdning. Resultat från tidigare användare ignoreras medan det ursprungliga försöket behålls för återhämtning.
- `accountingService.ts`: `previewOrdinaryBooking` använder verifierad/pinnad profiltoken och kontrollerar profilkontext efter svar. Ingen fallback om RPC saknas.
- `standardBookingAttempt.ts`: legacy utan granskningsfält lämnas oförändrad. Sparade granskningsfält kräver känt komplett kontrakt. Felaktigt/okänt kontrakt raderas inte. Nytt avslag får avsluta försöket endast med rätt granskningskontrakt och exakt användare/nyckel/request + `attempt_closed:true`; andra svar förblir osäkra. Ingen extra dispatch eller protokollnedgradering.

## Bokföringsintegration

Journalrader, källor, metadata, kontoval, moms, NE-klassning, nummer och historik skapas av oförändrade 5E-funktioner. Resultatmotor, moms-/NE-/dashboardregler, rättelser, SIE och årslås ändras inte. Samma befintliga refresh-/kvittohantering används efter bokföring. Previewn läser verkliga verifikationer och bankbalans från SQL. Ingen ny datadomän eller raderingslivscykel tillkommer.

5E:s 47 ekonomiskt identiska fall, READ ONLY-prov, manipulationer, grants, kvittovarianter och nio verkliga låsväntningsprov återanvänds. 5F provar dessutom hela klientkedjan med verkligt SQL-journal-/kvittoutfall; det ersätter inte framtida Staging/Production-kontroll av full momsrapport, NE, dashboard och relevanta rättelse-/årsslutskedjor för exakt publiceringskandidat.

## Utförda kontroller

- `npm run typecheck`: PASS.
- `node scripts/test-kan153-5f-contract.mjs`: fem grupper PASS, `coverage/kan153-5F/model-e62a94cd-71f0-4d77-9e44-c672823846a8/result.json`. Använder sparad faktisk 5E-serverplan, ingen SQL-skrivning.
- `node scripts/test-kan153-5f-browser.mjs`: elva grupper PASS, `coverage/kan153-5F/browser-08432841-651e-4a3d-9bd7-cb1245c0239e/result.json`. Desktop 1440 och mobil 390, Enter/Tab/Shift-Tab/Escape, fokus tillbaka, hela form-/filbevarandet, redigering och ny granskning, oförändrade DB-/Storage-/nummer-/försöksräknare vid läsning, serverprofiländring med bundet avslag, återanvänd fil efter avslag, bortfall/ogiltigt granskningssvar, verklig commit följd av förlorat svar/omladdning/replay, två verkliga flikar/Web Locks, gammalt v1-kvitto, sena svar efter ändrade fält/användare och användarbyte under pågående bekräftelse. Noll browserfel/externa anrop. Viewportbilder visar att dialog och rullbar journal ryms utan horisontellt överflöd; bilder granskade.
- `node scripts/check-kan153-5f-local.mjs`: PASS, `coverage/kan153-5F/check-97f29781-c083-4393-815a-2794b068d8da/result.json`. Nya moduler utan lintanmärkning; inga ökade anmärkningar i fyra ändrade filer jämfört med 5F-start (äldre lintanmärkningar kvarstår). React-diagnostikens inbäddade radnummer normaliseras vid jämförelse. Samtliga ursprungliga 5D-rader jämförda mot sparade kontrollsummor för 34 publika tabeller, endast nya 5E/5F-kohorter undantagna. Oförändrad migration och exakt databasidentitet/markör verifierade skrivfritt.

Tidiga prov fann två fokusproblem och två fel i provvyns SQL-/skalärsvarshantering. De är rättade och kedjorna omkörda. Bekräftade bokningar behöll sitt kvitto även när provvyns omläsning misslyckades; ingen dubbelbokning konstaterades. Tidigare felbevis bevaras. Ingen full projektregression, Next-build eller hosted Auth/PostgREST/Storage-paritet påstås.

## Förhandsvisning och start

[http://127.0.0.1:3172/](http://127.0.0.1:3172/) – `scripts/preview-ordinary-review.mjs` och `scripts/ordinary-review-harness.mjs`. Aktuell vy sparad i `coverage/kan153-5F/preview-fdd8f5aa-fe0f-4e3d-8599-f0e1d40a822d/`. Harness hämtar sidans faktiska fem formulär-/bokningsfunktioner och två granskningsdeklarationer via TypeScript AST, samt använder ordinarie komponenter, hook och tjänster. Sidram, Auth, betald prenumeration och favoriter är syntetiska. Valda filer ersätts av SQL Storage-metadata; filinnehållet sparas inte. Ekonomi, granskning, bokning, journal, kvitton, nummer, bilagehistorik och årskontroll kör mot verklig lokal SQL. Det är en produktkodsvy med avgränsad adapter, inte en full Next/Supabase-installation.

Enda mål: `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, PostgreSQL17, OID `111848`. Markör: `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Guard kontrollerar identitet vid varje SQL-anslutning. Alla skrivningar gäller nya syntetiska 5F-kohorter; inga äldre kohorter återställs/raderas. Loopback Host/Origin/nonce och uttrycklig RPC-lista spärrar andra anrop. Inga nya roller/serverinställningar eller migrationer. Credentialinnehåll läses inte; befintlig PostgreSQL-klient använder passfil implicit.

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5F_GO='ordinary-review-ui'
node scripts/preview-ordinary-review.mjs
```

Starta inte en andra server på samma port. Varje omstart skapar en ny syntetisk standardkohort, bevarar äldre kohorter och sparar nytt bevis. Knappen **Öppna ett nytt syntetiskt företag** i den blå förklaringen gör samma sak utan omstart. Använd syntetiska bilagor. Praktiska teststeg finns i [kortrapporten](README.md).

## Kvarstående beslut

Produktägarens visuella acceptans och separat GO återstår. Inget Staging-/Production-, historik-, commit/push/deployment- eller Jira-arbete utfört. Admin-provflaggan inte aktiverad; KAN-127 fortsatt pausat. Ett uppdragsgodkännande, inga extra manuella godkännanden.
