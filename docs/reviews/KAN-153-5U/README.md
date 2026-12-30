# KAN-153 5U.2 – lokal granskning av rättelser

**Senare status 5U.3:** 5U.2:s ekonomiska flöden/konteringar/datum/historik/besked är praktiskt godkända. Dialogen har komprimerats och rättelseknappens status kompletterats. [Aktuell rapport, provvy 3185 och bevis](5U3-VISUAL-COMPLETION.md). Tidigare 5U.2-underlag nedan bevaras; ingen omprövning av godkänd ekonomi.


**PASS inom riktad lokal syntetisk omfattning. Invänta Pontus visuella godkännande och separat GO.** [5U.1-kontraktet](5U1-TECHNICAL-CONTRACT.md) är godkänt som implementationsunderlag. 5R och 5T är slutgodkända enligt aktuellt GO och har inte omprövats. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

## Praktiskt prov

**[Öppna slutlig lokal provvy, port 3184](http://127.0.0.1:3184/)**. Slutlig artefakt: `coverage/kan153-5U/preview-b66be1c1-dd3c-4e89-bc89-d14c08f1dc28/`. HTML och aktuella produktkällor är bundna med sparade avtryck. Verkligt: produktens fyra sidhandlers, dialog, hooks, tokenkontroll, beständiga försök/återhämtning och isolerad SQL. Syntetiskt: Auth, företag, transportadapter och omgivande sidram. Inga externa anrop, filuppladdningar eller verkliga kunduppgifter.

1. Välj **Nytt prov: vanlig rättelse**, sedan **Granska rättelse**. Originalet är VER-1, 31/12/2025: kostnad 5420 och företagskonto 1930, 1 000 kr. Rättelsen visar debet 1930/kredit 5420, 1 000 kr, på det senare av serverns dagens datum och originaldatumet. Kontrollera namn, rader, totalsummor och påverkan per år. Det äldre årets historik ska vara kvar.
2. Välj **Tillbaka**. Ingen rättelse har skapats. Granska igen och välj **Bekräfta och bokför rättelse**. Ny VER-2 ska synas, originalet bevaras och framgångsbeskedet identifierar båda.
3. Välj **Nytt prov: periodiserad rättelse**. Original VER-1 ligger 31/12/2025, vändning VER-2 ligger 01/01/2027. Granskningen visar **två** rättelser: huvudrättelsen debet 1930/kredit 1790 på serverns beräknade datum och vändningsrättelsen debet 1790/kredit 5420 på **01/01/2027**, vardera 1 000 kr. Kontrollera separata totalsummor och årspåverkan; prova Tillbaka även här.
4. Bekräfta paketet. Fyra verifikationer ska finnas sammanlagt. Beskedet anger VER-3 som rättar VER-1 och VER-4 som rättar VER-2. Ingen fysisk betalning har gjorts; kontosaldon har ändrats genom bokföring. Prova gärna mobilbredd och bläddra genom hela dialogen.

Vid serverdatum 27/12/2026 blir huvudrättelsens datum 27/12/2026. Datumet är inte hårdkodat. Nya provföretag skapar nya syntetiska kohorter; tidigare provdata och vyerna på 3182/3183 bevaras.

## Implementerat kontrakt

Två nya migrationer, skapade med officiella Supabase CLI och endast installerade i befintlig godkänd isolerad databas:

- `20261227223312_kan153_correction_review.sql`: åtta nya funktioner, fem bindningsvakter och bibehållen publik rättelsewrapper. `preview_correction_review(jsonb)` ger skrivfri STABLE serverplan. Privat `correction_facts_v1` återanvänder inspekterade ekonomiska kontroller; `correction_review_plan_v1` används både för granskning och efter låsen. `correction_execute_v1` bevarar ekonomiska grenar, datum, beskrivningar, metadata och nativa lås. Samma serverplan bestämmer de faktiskt skrivna journalraderna. Legacywrappern behåller signatur och ACL.
- `20261227224243_kan153_correction_preview_source_guard.sql`: liten komplettering av den nya planen så att skyddade systemkällor avvisas redan vid skrivfri granskning. Den befintliga skrivvakten ligger kvar. Den första installerade migrationsfilen har inte skrivits om efter installation.

Planen innehåller hela huvud-/vändningspaketet, originalens UUID/VER/datum/beskrivning/metadata, journalrader, rättelsekedja, relevanta NE-klassningar, direkta rättelser och relevanta moms-/årsfakta. Frånvaro av vändning/klassning/rättelse är också bindande. Tvetydiga vändningskandidater stoppas; inget nytt reparationsflöde införs. Ingen ny tabell, bokföringskälla eller generell bokningsmotor.

Granskad bekräftelse tar den **befintliga årsgränsen exklusivt först**, därefter befintligt användar-/nyckellås. Detta serialiserar den korta bekräftelsen mot samma företags bokföringsskrivningar; preview tar inga sådana lås. Den befintliga rättelsekärnans moms-/rad-/periodlås och kontroller ligger kvar. Hela planen beräknas om med färskt snapshot efter relevanta lås och jämförs exakt före första verifikationsnummer och INSERT.

Fem privata BEFORE-radvakter på `transactions`, `journal_entries`, `ne_sales_classifications`, `vat_periods` och `closed_years` tar delad årsgräns för INSERT/UPDATE/DELETE, även båda ägarna vid ägarbyte. Därmed omfattas nya rader, gruppmedlemmar, klassningar, perioder och frånvarofakta. Vakten använder **icke väntande** låsförsök: konkurrerande mutation efter exklusiv gräns avvisas med `40001`, eller hindras redan av befintligt radlås. Den tar inte ett väntande lås efter månads-/radlås. Pågående tidigare skrivare håller sin delade gräns till commit; bekräftelsen väntar och läser sedan om. Alla berörda officiella skrivarvägar behöver inte varsin ny låskod. Vanliga ekonomiska regler och låsordningen ändras inte.

`confirm_correction_review` och `resolve_correction_review` återanvänder privat `standard_booking_idempotency` med **correction_year**, samma nyckelnamnrymd, privata reservation, `authorized_ver_nrs`, legacyfence och uppskjutna terminalkontroll från 3F.1. Inga kvitto-CHECK, RLS, tabellgrants eller index ändras. Exakt tidigare kvitto vinner före ny planvalidering. Hela paketets transaction-ID/VER/originalkoppling/datum binds till framgångskvittot. Kontrollerat avslag sparas först efter full ekonomisk rollback, under fortsatt nyckellås. Deadlock, serialisering, transportfel och obundna svar är inte terminala avslag.

Nya klienträttelser använder försöksversion **3**, med hela planen beständigt sparad före sändning. Version 1/2 och årslås behåller gamla server-/återhämtningskontrakt utan retroaktiv granskning. Återhämtning sänder aldrig ekonomin igen. Nyckeln kan avslutas utan verkan, varpå sena anrop endast får avslutsbeskedet. Ett saknat/delvis/felbundet paket i svaret behåller okänt försök. Förlorad klientlagring/nyckel kan inte återskapas genom gissning.

`CorrectionReviewDialog` återanvänder godkänd grön dialog, rubrikstorlek, fokus, tangentbord och footer. `useCorrectionReview` binder sena svar och fel till ägare, profilgeneration och år-/transaktions-/journalkontext. `useCorrectionYearAttempt` behåller avvisande Web Lock, verifierad profil/token, lagringsspärr och global uteslutning av osäkra rättelser/årslås. KAN-124:s befintliga stoppdialog och momsrapporthänvisning bevaras. Årspresentationen använder befintlig ren resultatmotor och serverns journalrader; osäker deklarationsklassning ger en granskningsnotice.

## Verifierat underlag

Samtliga nedanstående kataloger ligger under `coverage/kan153-5U/`, om annat inte anges. Provdatabasen är fortsatt `sololedger_kan153_5d_20261223_9eb8acbc`, **127.0.0.1:5432**, OID **111848**, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Exakt identitet och frånvaro av främmande server/subscription kontrolleras per anslutning.

| Kontroll | Bevis och gräns |
|---|---|
| Föredefinitioner, katalog och tidigare data | `prepare-6a7504f3-ee57-47b7-8cf0-8421851a63b1/`: 175 funktioner med pg_get_functiondef/ACL, katalog och tidigare rader i 34 publika tabeller. 23 186 tidigare käll-/bevisfiler inventerade, credential-/authfiler undantagna. |
| Ekonomiska före/efterreferenser | Före `reference-082802f1-ede9-4eb1-a9a8-a1478017ea34/`, efter `reference-ebf21963-6369-47bc-ba62-efc2fd95024a/`: fem exakt lika utfall för vanlig rättelse, periodisering, framtida datum, moms och försäljning, samma fixturer och rollbackade jämförelser. Datum, beskrivningar, metadata, journal, saldon och NE-basis ingår. |
| DDL/installation | `ddl-rollback-1de39989-cfe9-4302-9bfb-4279953900fd/`, `install-2ebf6c67-4378-487d-b8d6-08bc84c0540e/`, `source-guard-331fcff3-a10d-4723-8c04-8786a9d5c77f/`. Endast isolerad lokal installation; officiell hosted migrationshistorik/publicering återstår. |
| 27 servergrupper | `review-4aaabbd3-8649-4adf-9a8c-4883005eea66/`: skrivfrihet, hela paketet/exakta rader/datum, tolv ändrade bindningsfakta, replay/exakt återhämtning, avslut före sen sändning, requestkonflikt, ägarisolering, sent fel i andra journalen med full rollback, KAN-124 closed/declared, låst vändningsår, källspärr, legacyfence/ny reservation samt effektiva grants. |
| 14 samtidighetsfall | `concurrency-c3ff0887-6267-4032-a999-28f73ccc63e9/`: åtta verkliga låsväntningar observerade i pg_stat_activity; samma/olika nycklar, journaländring/-tillägg, ny vändning, NE-tillägg, ny period och kedjefakta. Sex omvända ordningar visar att skrivaren inte kan ändra paketet medan rättelsen håller gränsen. Befintligt radlås eller `40001` hindrar mutationen. |
| Fem integrations-/livscykelgrupper | `integration-10be0560-ec4b-4b0e-b547-bef856913efd/`: faktisk journal, momsaggregation, NE, års-/kumulativa saldon, dashboard och get_withdrawal_context/bedömning för vanlig rättelse, periodisering, moms och ärvd försäljningsklassning. Rättelser över år ändrar inte det äldre årets journal. Framtida vändningskostnad neutraliseras på eget datum. Faktura-/skuldstatus och källor oförändrade. Atomisk application-data-radering rollbackas, ger noll kvarvarande journal/transaktion/kvitto och återställer provdata. Ingen admin/Auth/Storage-radering. |
| Befintligt serverårslås | `legacy-year-68fde1c1-99fa-4ed9-9a81-16b04ae5d977/`: faktiskt version 2-årslås och exakt återhämtningsreplay efter de nya vakterna. |
| 28 nya modellkontroller | `contract-ff3be653-4260-49ab-bbfd-09ea57df6910/`: strikt plan/hela paketet, felaktiga bindingsfält/VER/datum/request, terminalt avslag, ogranskat försök, beständig förlust och befintlig resultatklassning. Kopplat till befintlig regression genom `test:correction-year` → `test:correction-review`. |
| 54/19 befintliga modell-/browsergrupper | `coverage/kan153-3F1/model-2026-12-27T22-55-12.684Z/` och `coverage/kan153-3F1/browser-2026-12-27T22-48-36.455Z/`. Lifecycle-fixturen ger ett uttryckligt syntetiskt granskat underlag till nya rättelser; den verifierar inte ekonomisk preview. Äldre version 1/2, årslås, token/ägare, beständighet och återhämtning ingår fortsatt. Den riktiga preview/dialogen provas separat mot SQL. |
| Nio SQL-browsergrupper | `browser-d62e602c-1dec-4298-bb60-a1081554c450/`: vanlig/periodiserad på 1440/390 px, skrivfri preview, Tillbaka/fokus, hela paketet, verklig commit, förlorat svar/omladdning för båda, lagringsfel, sent ägarbyte och två flikar utan köad sändning. Inga browserfel/externa anrop. |
| Sex slutliga browsergrupper | `final-browser-96e9b27b-24c2-4d3a-aea4-56e2f0066d58/`: exakt slutlig artefakt/källor på 3184, vanliga/periodiserade rader/årspåverkan och commit, ändrat original med terminalt avslag, saknat paket i verkligt committat svar som förblir okänt tills exakt återhämtning, tappad begäran före SQL med säkert avslut och bevarad framgång efter läsfel. Även färdigt previewfel döljs efter ägarbyte. Bilder på dator/mobil visuellt granskade; Pontus acceptans återstår. |
| Befintlig KAN-124-dialog | 36 offlinefall PASS i `test-results/kan125-1798411949557/`. Momsorsaker, dator/mobil/320 px, tangentbord/fokus, rapporthänvisning och ingen omsändning. Fixturen isolerar äldre service-/stoppdialogkontrakt; SQL-granskningen täcks ovan. |
| TypeScript/lint | `npm run typecheck` PASS. `lint-final.json`: de sex nya/ändrade produktmodulerna utanför den stora sidfilen är lint-rena. Ingen full projektlint, full regression eller build påstås. |
| Bevarande | Första fulla jämförelsen `preservation-5d962fce-f59c-4a81-a9d3-6e5e9a2836e5/`: tidigare data/23 186 inventerade filer bevarade utom uttryckligt ändringsscope; samtliga 175 äldre ACL identiska, endast originalets rättelsewrapper ändrad bland äldre funktioner. Alla constraints/index/RLS/tabellgrants och äldre triggers oförändrade; fem nya vakter. Slutligt leveranskvitto länkas nedan. |

Tidiga provverktyg behövde rätta ett reserverat SQL-alias, NE-fixturens tillåtna basis, deklarerad periods obligatoriska timestamp och lifecycle-provets RPC-signatur/roll. Låsprovet skilde på befintligt radlås och den nya icke väntande vakten. Browserverktyget behövde nollställa en gammal simulerad release-callback mellan kohorter och använda rätt konfigurerad väntetid. Alla tidiga kohorter/artefakter bevaras. Slutliga berörda grupper är gröna; ofullständiga tidigare körningar räknas inte som fullständiga provresultat.

## Leveransgränser och återstart

Slutlig bevarandejämförelse: `preservation-ab73d230-f4a9-4bd9-bfdf-8a4b02bcb5f3/`, PASS. [Maskinläsbart leveranskvitto](verification.json) pekar på slutlig HTTP-/käll-/SQL-/Gitbindning och de exakta provresultaten. Det är en lokal verifieringsleverans, inte ett publicerat eller visuellt slutgodkänt kandidatbeslut.

Uttagsunderlaget har fortsatt ofullständiga täckningsfakta och ger **ingen uttagsrekommendation**; ingen full skatte-/uttagskedja påstås. Inga nya skatte-/personalbedömningar, ingen utökad rättelsefunktionalitet eller generell bokningsmotor. SIE-/årsavskrivnings-/årsstängningsproduktkedjan, hosted Auth/PostgREST/Storage-paritet, full regression/build och OS-/servercrash är inte verifierade här. Ny exklusiv bekräftelsegräns kan tillfälligt få en samtidig skrivare för samma ägare att behöva försöka igen; det är ett avsiktligt skydd för granskat underlag.

Ingen Staging/Production, verklig kunddata, commit, push, publicering, Jira eller worktreehantering. Adminflaggan orörd/inte aktiverad, **KAN-127 pausat**. Befintliga bevis och provmiljöer bevaras. Branch/HEAD oförändrade; allt okommitterat och inget staged. Produktägarens visuella acceptans och separat GO krävs för nästa steg.

Servern på 3184 kör redan. Starta inte en andra process på samma port. Installations-/förberedelseverktyg får inte omköras på den redan migrerade databasen. Vid godkänd senare återstart används:

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5U_GO='correction-review-implementation'
$env:SOLOLEDGER_CORRECTION_PREVIEW_PORT='3184'
node scripts/preview-correction-review.mjs
```

Databasidentiteten måste fortsatt matcha. Befintlig passfil används endast av PostgreSQL-klienten; dess innehåll läses/kopieras/hashas aldrig. Inga credentials ligger i bevis. Metodstöd: [Supabase databasfunktioner](https://supabase.com/docs/guides/database/functions); [changelog](https://supabase.com/changelog.md) kontrollerad före implementation, inga relevanta nya API-brott identifierade för denna SQL/RPC-ändring.
