# KAN-153 5R – bokslutsskuldernas granskning

**Senare status:** 5R:s fyra ekonomiska flöden och dialoger är praktiskt/visuellt godkända enligt 5R.1-GO. Identitetsknapp, dubbla framgångsbesked och det tidigare ofullständiga panelprovet är kompletterade i [5R.1](5R1.md), med uppdaterad provvy på port 3180. Bevis/begränsningar nedan beskriver den tidigare 5R-leveransen; aktuellt läge finns i 5R.1 och PROJECT_STATE.md.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitlig bokföring, moms, bokslut och deklarationsunderlag för Jessika. Osäker → SoloLedger gissar inte.

## Godkänt 5Q-kontrakt

5Q var en rent läsande analys i föregående utvecklarchatt. Pontus tillhandahöll följande godkända kontrakt i 5R. 5Q är godkänd med PASS inom läsande omfattning; detta är inte ett implementations- eller testresultat för 5R.

- Alla fyra åtgärder använder `manage_supplier_year_end_invoice` och skapar verifikation.
- Registrering bokförs 31 december: valt kostnadskonto och eventuell avdragsgill moms 2641 i debet, 2440 i kredit. Endast svenska helt obetalda kostnadsfakturor i SEK, sex befintliga kategorier, moms 0/6/12/25 %, fullt eller inget avdrag.
- Betalning av hela beloppet efter bokslutsåret: debet 2440, kredit bekräftat företagskonto 1930. Ingen ny kostnad eller moms.
- Betalningsångring spegelvänder senaste oåterförda betalning på betalningens ursprungsdatum. Makulering gäller endast obetald skuld och spegelvänder bokslutsbokningen på ursprungsdatumet. Båda kräver orsak och bevarar originalverifikationen.
- Befintliga ägar-/RLS-, årsgräns-, försöksnyckel-, faktura-, dubblett- och balansskydd bevaras. Årslås gäller åtgärdsdatum; momsperiodslås gäller registrering/makulering.
- Skrivfri serverplan och atomisk bekräftelse använder samma delade beräkningsunderlag. Hela planen jämförs efter relevanta lås och före nummer/skrivning.
- Grön 5N/5P-dialog med leverantör/fakturauppgifter, bilaga, datum/bokslutsår, belopp/moms/avdrag, ekonomisk påverkan och namngivna journalrader. Återföringar visar original-VER, orsak och spegelkontering. Tillbaka bevarar formulär, orsak och fil. Uppladdning först efter bekräftelse.
- Exakt kommando sparas före sändning under fliklås med användarbindning och återhämtning. Osäkra svar behåller försöket. Äldre försök/kvitton fungerar enligt sitt ursprungliga kontrakt. Nya försök kräver granskning, beständigt terminalt avslut och skydd mot sen sändning.
- Riktade prov: skrivfrihet, ekonomisk före/efterparitet, ändrat underlag/profil, lås/samtidighet, dubbletter/rollback, förlorat svar/omladdning, äldre försök och sammanhängande årsskifte med journal, moms, NE, dashboard och uttagsunderlag. Återanvänd giltiga äldre bevis.

## Verifierat startläge

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, inget staged. Tidigare okommitterade ändringar och bevis bevaras. Läsande identitetskontroll PASS: `sololedger_kan153_5d_20261223_9eb8acbc`, 127.0.0.1:5432, OID 111848, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions.

157 aktuella funktioner med `pg_get_functiondef()`/ACL samt constraints/index/RLS/tabellgrants/triggers och tidigare rader i 34 publika tabeller sparade läsande under `coverage/kan153-5R/prepare-a9988d2e-1234-49be-8cde-47348c6b14e9/`.

## Lokal leverans och praktiskt prov

**[Öppna sammanhängande provvy, port 3179](http://127.0.0.1:3179/)**. Slutlig produktartefakt: `coverage/kan153-5R/preview-ec647cc0-56f2-4183-9f94-70f890cc20c1/`. Produktens panel, dialog, hook, tjänst, beständiga försök och faktisk isolerad PostgreSQL används. Auth och sidram är syntetiska. Bilagor representeras av Storage-metadata; inga filbytes skickas till någon tjänst. Övrig bilagehantering är spärrad i provadaptern. Tidigare 5N-/5P-servrar, provdata och artefakter bevaras.

1. Välj **Nytt tomt provföretag**. Ange valfri syntetisk leverantör, organisationsnummer `5561234567`, fakturanummer, fakturadatum `10/12/2025` och mottagningsdatum `15/12/2025`. Välj Kontorsmaterial, `1250` kr, 25 %, moms `250` kr, fullt avdrag och en syntetisk PDF/bild. Bekräfta kontrollrutan.
2. **Granska bokslutsskuld**: kontrollera 31/12/2025, debet 6110 1 000 kr och 2641 250 kr, kredit 2440 1 250 kr. Prova **Tillbaka**; fält och fil ska finnas kvar. Granska igen och **Bekräfta och bokför bokslutsskuld**.
3. Ange betalningsdatum `15/01/2026`. **Granska betalning** visar debet 2440/kredit 1930, 1 250 kr, och förklarar att ingen ny kostnad eller moms bokförs. Bekräfta betalningen.
4. Öppna **Rätta en felbokning**, ange en orsak och välj **Granska betalningsångring**. Kontrollera original-VER, datum 15/01/2026 och spegelkontering. Bekräfta. Skulden blir obetald igen.
5. Ange orsak och **Granska makulering**. Kontrollera originalets boksluts-VER, datum 31/12/2025, omvänd kostnad/moms/skuld och att originalet bevaras. Bekräfta. Fyra separata verifikationer finns under **Bokförda provverifikationer**. Prova Tillbaka även vid betalning och återföringar.

## Implementation och säkerhetsgräns

Föreslagna migrationsfiler, skapade med officiella Supabase CLI men endast DDL-körda i den identifierade lokala provdatabasen:

- `20261227173022_kan153_supplier_review.sql`: fyra nya funktioner. Privat STABLE `supplier_year_end_facts_v1` delar samtliga ekonomiska regler, belopp och journalrader mellan läsplan och privat skrivkärna. Privat `supplier_year_end_review_plan_v1`, publik STABLE/SECURITY DEFINER `preview_supplier_year_end_review` samt privat `supplier_year_end_execute_v1`. Befintlig publik `manage_supplier_year_end_invoice(jsonb)` behåller signatur och gamla ACL.
- `20261227175040_kan153_supplier_review_event_binding.sql`: liten separat komplettering av planens händelsebindning; inga ekonomiska regler eller lås ändras. Se storleksprovet nedan.

Preview är skrivfri och skapar inga nummer, reservationer, kvitton, uppladdningar eller försök. Planen binder exakt input, normaliserad/hela befintliga fakturan, ekonomiska profilfakta, årslås, företagskontoroll, samtliga händelser/transaktioner/journalrader, bilagehistorik och relevanta momsperioder. För en ny faktura granskas den planerade egna bilagesökvägen; faktisk Storage-existens kontrolleras först vid bekräftelsen efter uppladdning. Ingen ny klientberäkning av kostnad/moms/kontering.

Bekräftelsen behåller årsgräns → ägar-/nyckellås. Tidigare exakt kvitto eller legacyhändelse återges före ny validering. Dubblettidentitet, faktura, händelser, transaktioner/journal, bilagehistorik, profil, företagskontoroll och relevanta momsperioder skyddas före omräkning och exakt planjämförelse, före nummer/skrivning. Hela ekonomiska skrivningen rollbackas före ett terminalt avslag; nyckellåset behålls utanför deltransaktionen. Framgång och exakt bundet kvitto sparas atomiskt. Gamla ogranskade payloads/händelsekvitton behåller sitt kontrakt. Ingen granskningsgaranti påstås för äldre klienter som fortfarande använder legacyvägen.

Befintlig privat `standard_booking_idempotency` återanvänds med `booking_kind=supplier_year_end`. Endast dess två befintliga CHECK-villkor utökas för den nya typen och exakt bundna terminala avslag; inga nya tabeller, bokföringskällor eller raderingsområden och inga ändringar i befintliga RLS/grants/index/triggers. Gamla villkor bibehålls. Tre privata hjälpare saknar PUBLIC/anon/authenticated/service_role-EXECUTE; bara den nya publika läs-API:n får avsedda appgrants. Användarraderingens befintliga gräns omfattar kvittona; rollback-provet styrker noll DB-rester utan att återuppta KAN-127.

`SupplierYearEndReview`/`useSupplierYearEndReview` återanvänder grön 5F.1/5N-dialog, 24/20 px rubrik/vikt 700, footer och fokus. Tillbaka bevarar native formulär/fil/orsak. Ägar-, profilgenerations-, formulär-/fil-/år-/registerbindning stoppar sena granskningar. Försöksnyckel och exakt kommando sparas först vid uttrycklig bekräftelse, under fliklås och före uppladdning/RPC. Uppladdaren måste returnera exakt granskad sökväg. Fliklåset använder `ifAvailable`: en andra bekräftelse köas inte till senare sändning. Osäkra/obundna svar behåller försöket. Endast exakt verifierat framgångskvitto eller terminalt avslag frigör nya försök under samma lås. Äldre sparade försök återupptas utan injicerade fält; nya ogranskade försök nekas före transport och före beständig lagring i panelen.

## Verifiering och bevisgränser

Alla sökvägar nedan ligger under `coverage/kan153-5R/`.

| Kontroll | Verifierat underlag |
|---|---|
| Föredefinitioner/katalog/34 tabellers tidigare rader | `prepare-a9988d2e-1234-49be-8cde-47348c6b14e9/` |
| Första DDL rollback/install | `ddl-rollback-bf8c646e-7ec3-4190-b4ca-6873a10f4cd7/`, `install-cabfa5af-0272-42c3-afa2-fce577317889/` |
| Åtta ekonomiska referenser, fyra momssatser/fullt-inget avdrag, alla fyra åtgärder | Före `reference-07eaa4c9-9dd3-45fc-8ec0-3270b3704977/`, efter första migration `reference-4f208fa5-51f1-4604-abaa-959adbf81d13/`, efter båda `reference-ea97f661-2c0a-411e-b799-e7de7bbcccba/`. Exakt lika journaler/belopp/datum/metadata/status/VER, rollbackade körningar. |
| 31 riktade servergrupper | Första `review-949be4b5-fb34-4c0c-bc6b-fbf7220a974b/`. Skrivfrihet, granskad journalparitet, samtliga momsfall, avgränsning, års-/momslås, senare öppet betalningsår, profiländring, ägarisolering, dubbletter, terminal/rebound/sen legacybegäran, privat ACL och sent journal-/händelsefel med ekonomisk/nummer-rollback. Slutlig omkörning efter händelsebindningen länkas i leveransnoteringen. |
| Nio verkliga låsväntningar | `concurrency-a4b21b43-e76b-4cd4-a4c2-b039b1c6d0ff/`: samma/olika nycklar, profil, bankroll, momsperiod, år, faktura, journal och betalning mot makulering. Låsväntan observerad i `pg_stat_activity`. Låskoden oförändrad av händelsekompletteringen. |
| Sammanhängande 2025→2026 | `integration-a971462d-7006-4a7d-8e61-06e28e6da1cb/`: fyra steg med faktisk SQL, journal/saldon, moms ruta 48, NE R6/B15, dashboardkostnad/bank samt faktisk `get_withdrawal_context`, full leverantörsbevisgrind och `buildWithdrawalAssessment.knownOther`. Registrering: kostnad 1 000, moms 250, skuld 1 250; betalning 2026: ingen ny kostnad/moms, bank −1 250 och skuld 0; ångring återställer bank/skuld; makulering nollar bokslutseffekten och bevarar original. |
| Klientkontrakt och regression | `contract-f8f3b768-1720-425b-a2f5-c1902e8e9b8e/`: fyra åtgärdsgrupper, exakt framgång/avslag, felbindningar, ogranskat nytt försök, oförändrad legacyrequest och felaktiga planer. Syntetiska verkliga SQL-planer sparade i `tests/fixtures/supplierYearEndReview.json`; kontraktsprovet ingår via befintligt serviceprov i `test:supplier-year-end`. |
| Browser | `browser-78389bc0-f711-4d8b-b206-5521ce130df1/`: 17 grupper. Alla fyra åtgärder på 1440/390, skrivfrihet, Tillbaka/formulär/fil/orsak/fokus, verkliga SQL-bokningar, terminalt profilavslag, fyra förlorade svar med omladdning/exakt återhämtning utan dubbelbokning, sent preview efter ägarbyte, lagringsfel före upload/RPC, äldre sparat försök och två verkliga flikar utan andra sändning. Inga browserfel eller externa anrop. |
| Slutartefakt | `final-browser-5284a7b6-786d-4bf6-8caf-0ac9853ceba2/`: fyra grupper, faktisk 24/20 px/vikt 700, topp/journal/footer på dator/mobil, tangentbordsfokus och sent committat svar efter ägarbyte utan förorenad ny vy. Bilder visuellt granskade. Kompletteringen av serverplanens händelsebindning ändrar inte UI-koden/artefakten. |
| Raderingslivscykel | `lifecycle-ebf3291f-3df7-4377-827f-12eb4bf33309/`: faktisk DB-radering i rollback ger noll kvarvarande skuld/händelse/försökskvitto/transaktion/journal och exakt återställda syntetiska rader efter rollback. Ingen Auth-/Storage-/Edge-/adminradering. |
| Storlek och fullständig bindning | Före `size-before-dacb527e-c744-4b81-8e80-bdd213682779/`: nio rollbackade steg ökade planen från 2 229 till 1 187 368 byte genom rekursiva tidigare `expected_review`. Separat migration rollback-verifierad/installerad i `event-binding-97c8fa7c-59dd-4fca-9a87-40d0c9835d6f/`. Efter `size-ed0c0265-27c8-4a56-8afa-96028c166533/`: 2 229→19 421 byte, cirka 2 KB per ytterligare händelse. Hela ursprungliga eventpayloaden bevaras i DB och binds med SHA256 av kanonisk JSONB; läsbara affärsfält ingår fortfarande direkt i planen. Manipulerad bindning ger terminalt avslag, gamla fullständiga kvitton replayas. Ingen ändrad ekonomi. |
| Befintliga riktade rapporter/uttag | 42 rapportkombinationer, 52 uttagsdomänfall, 13 uttagstransportfall och serviceprov med 1 001 fakturor/exakta antal PASS i 5R. Oförändrade bredare 3E/5N/5P-skydd återanvänds endast inom deras dokumenterade omfattning. |
| TypeScript/lint/HTTP | `npm run typecheck` exit 0. `check-da3828e0-e507-45fc-87f8-76420974c1d4/`: samtliga fem ändrade/nya produktmoduler helt rena, HTTP 200, exakt sparad HTML och källhashar. Ingen senare TS-ändring. |
| Bevarande | Första `preservation-44ea20b3-489f-4633-a408-e3538dd724f2/`: 23 425 tidigare filer, tidigare rader i 34 publika tabeller, samtliga 157 tidigare ACL och orelaterade definitioner samt andra constraints/index/RLS/tabellgrants/triggers bevarade. Slutkontroll efter dokumentation länkas nedan. |

**Kvarstående testbegränsning:** det äldre bredare `test-supplier-year-end-panel.mjs` fick uppdaterade kontraktsmocks/knapptexter/profilkontext, men slutfördes inte. Bundlad Chromium saknas; en avgränsad körning med befintlig Chrome stannade på den äldre ospecificerade `role=status`-selektorn som nu träffar både filnamn och den redan befintliga tillgänglighetsförklaringen. Stoppet konstaterade inget produktfel. Ingen ytterligare bred testfelsökning genomfördes. De nya 17+4 riktade produkt-/SQL-browsergrupperna ovan är gröna. Detta ska inte beskrivas som fullständig befintlig panelsvit eller full projektregression.

Tidiga provverktyg behövde korrigera en JS-loopvariabel, undvika binär flyttalsartefakt i syntetiskt grossbelopp, returnera exakt antal i provadaptern och använda befintlig datumetikett. Uttagsservern nekar framtida värderingsdatum; den sammanhängande kedjan använder därför 2025→2026 och aktuellt SQL-datum, utan att försvaga servergränsen. Katalogjämförelsen sorterar oordnade metadataresultat efter ALTER TABLE. Avbrutna bevis/provkohorter bevaras. Tvåflikstestet fångade köad andra bekräftelse: befintligt DB-dubblettskydd stoppade extra bokning, varefter klientlåset förbättrades till direkt avslag och det riktade provet gick grönt. Ingen ekonomisk avvikelse eller försvagat tidigare serverskydd har observerats.

Ingen full regression/build, hosted Auth/PostgREST/Storage HTTP-paritet, full skatte-/SIE-/årslåsproduktkedja eller server-/OS-/strömcrash verifieras här. Ingen Staging/Production, commit, push, deployment, Jira eller worktree-/roll-/lösenords-/serverinställningsändring. Adminflaggan orörd/inte aktiverad; KAN-127 pausat. **Invänta visuellt godkännande och separat GO.**

## Återstart

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5R_GO='supplier-review-implementation'
node scripts/preview-supplier-review.mjs
```

Starta inte en andra server på samma port. Installations-/förberedelseverktyg får inte omköras på den redan migrerade databasen. Inga tidigare migrationer har omkörts. Ny serveromgång skapar nya syntetiska kohorter; gamla DB-rader och artefakter raderas/resetas inte. Den öppna omgångens URL/kohort behövs vid återhämtning av dess browserförsök. Förlorad klientlagring återskapas aldrig genom gissning.

Slutlig omkörning efter händelsebindningen: `review-fe007c6c-4ea7-4a6c-acec-716c88450c74/` (**31/31 PASS**) och `final-browser-cfd5db45-c0ce-4599-a16c-0063456cac76/` (**4/4 PASS**). Tidigare 17 browsergrupper, nio samtidighetsgrupper och fyra integrationssteg återanvänds där produkt-/lås-/ekonomikod är oförändrad.

Slutlig bevarandekontroll: `preservation-f1b58bc2-5b95-4352-a9b2-8fc3243b937e/`, PASS. Slutlig lint-/HTTP-/källbindning: `check-18e1c19c-ba10-40c8-beaf-c58ebaf732dc/`, PASS. Leveranskvitto `delivery-c4e4dbfa-1d5e-4b3a-9c19-35e812a05e24/result.json` binder aktuella produkt-/provtransport-/båda migrationshashar och exakta lokala funktionsdefinitioner till serverad artefakt, oförändrad branch/HEAD och uttryckliga bevisgränser. Allt okommitterat och inget staged.
