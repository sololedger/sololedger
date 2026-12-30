# KAN-153 8C – implementation, verifiering och bevisgränser

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsflöden för Jessika, korrekthet och spårbarhet först. Projektledaren har godkänt [8B:s kontrakt](../KAN-153-8B/TECHNICAL-CONTRACT.md) med PASS och gett uttryckligt GO för lokal implementation, riktade prov och syntetisk provvy. [Rapport/provsteg](README.md). Praktisk/visuell acceptans återstår.

## Identitet och föreunderlag

Samma checkout `C:/Users/Familjedator/Desktop/Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Inget staged och ingen commit. Ingen worktreehantering; inget verifierat skydd mot appens automatiska worktree-rensning finns. Äldre ändringar, tidigare prover, databaser och lokala filer bevaras.

Enda DB-mål: PostgreSQL 17/postgres, `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, OID `111848`, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Befintlig adapter kontrollerar identitet, markör och frånvaro av främmande server/prenumeration före varje SQL-operation; separata provsessioner använder samma identitetsvakt. Ingen credentialfil läst/kopierad/hashad. Inga verkliga användardata, hosted DB-anslutningar, installationer i andra databaser, miljöändringar eller delade rolländringar.

Före ändring lästes installerade funktioner med `pg_get_functiondef()`, ACL och relaterade katalogvillkor. Sparat underlag: `coverage/kan153-8C/prepare-39c865d9-c325-49da-a38a-209fae587c4f/preparation.json`, 194 funktioner, 34 datatabeller med äldre ägarkohorter samt 28 250 inventerade filer. Tillkommande syntetiska kohorter får nya identiteter och bevaras; inga gamla fixtures nollställs. 8A:s hosted kontroll återanvänds inom dess historiska gräns; ingen ny Staging-/Production-kontroll görs i 8C.

Next.js lokala `use-client.md` lästes före kod. Supabase-skillen användes; [ändringsloggen](https://supabase.com/changelog.md) och [funktionsguiden](https://supabase.com/docs/guides/database/functions) konsulterades. Projektets egna migrations-/godkännandegränser gäller före generella skillråd.

## Databas

Två nya CLI-skapade migrationer, bara installerade i ovanstående lokala DB:

- `20261228230316_kan153_fixed_asset_status.sql`: händelsetyp `reactivation`, versionsspecifik validering av nolleffekt/audit, två partiella unika index, åtta nya funktioner samt begränsad spärr i gamla avslutsfunktionen. DDL och första statuscykeln provades med rollback före installation. Installationskvitto `coverage/kan153-8C/install-98a38da2-4d0b-40df-9255-b1d66783a909/result.json`.
- `20261228231525_kan153_asset_status_profile_context.sql`: uttrycklig kontroll att profil finns och kompakt projektion av historiken i granskningsunderlaget. Tidigare kommandons nästlade `expected_basis` utelämnas i projektionen; originalhändelserna i DB är oförändrade och behåller hela begäran/kvittot. Detta förhindrar rekursiv tillväxt vid flera statuscykler. Definition/ACL lästes före kompletteringen; rollback-validering och installationskvitto `coverage/kan153-8C/context-amendment-29ac6317-dbb6-4a3b-a4b1-1978dba3f423/result.json`.

Installationsverktyget ska inte omköras. Inga gamla migrationer ändras. Ingen hosted migrationshistorik eller baseline körs/ändras. Den nya schemaändringen är inte publicerad eller kandidataktiverad.

`get_fixed_asset_status_context` ger ägarfiltrerat register-/historikunderlag, entydig händelsekedja, aktuell cykel och synlig spärrorsak. Endast fristående `immediate_expense_small_value`/`immediate_expense_short_life`, positiv direktkostnad, noll aktiverat värde och konsekvent `expensed`/`retired` kan ändras. Profil och årslås kontrolleras; fastställt år från anskaffningsåret spärrar. Händelsereferenser, inte enbart tidsstämplar, avgör kedjan.

`reactivate_fixed_asset_atomic` och `retire_fixed_asset_checked` använder samma privata tillämpare. Exklusiv befintlig årsgräns tas först, därefter berörda inventarieårslås, försökslås och radlås. Exakt tidigare kvitto vinner före ny status-/underlagskontroll. Annat innehåll med samma nyckel nekas. Annan nyckel för samma gamla avslut kan inte skapa eller överta den tidigare framgången. Gamla avslutsingången nekar varje inventarie som någon gång fått en återaktiveringshändelse; övrig tidigare avslutsdefinition är exakt bevarad.

Status och händelse skrivs atomiskt. Återaktivering sätter `expensed`/NULL avslutsdatum och skriver nollhändelse med orsak, aktör, tidigare avslut/status, datum/servertid, full request och kvitto. Ingen transaction, journalrad, nummerserie eller ekonomisk ändring. `get_fixed_asset_status_receipt` är skrivfri och ägar-/nyckel-/underlagsbunden. Saknad rad är aldrig bevis på att inget anrop kan lyckas senare.

Appingångarnas EXECUTE är uttryckligen begränsat till authenticated/service_role och kräver användaridentitet; PUBLIC/anon nekas. Privata hjälpare saknar klient-EXECUTE. Alla 194 äldre ACL är oförändrade; övriga gamla funktionsdefinitioner är byteidentiska. RLS, tabellgrants, triggers och övriga constraints/index är bevarade. Ingen ny tabell eller persistent raderingsdomän. Befintlig atomisk radering tar även de nya händelserna; rollback-provet styrker noll kvarvarande inventarier/händelser/journaler/transaktioner och återställd data efter rollback. Admin dry-run räknar samma befintliga domäner; inget verkligt Admin-raderingsflöde provas eller aktiveras.

## Klient och integrationsyta

`fixedAssetStatus.ts`, `fixedAssetStatusService.ts` och `useFixedAssetStatus.ts` tillför avgränsat statuskontrakt, exakt kvittovalidering, ägarbunden beständig begäran före transport, avvisande Web Lock samt verifierat/pinnat profiltoken. Andra försök kan inte startas när ett sparat försök är okänt. Omsändning är alltid uttrycklig och exakt; kvittokontroll är skrivfri. Ogiltig lagring eller transport-/serverfel frigör inte försöket. Ingen generell reset/avslutsfunktion införs. Ett förlorat eller raderat lokalt försök kan inte återskapas genom gissning.

`FixedAssetStatusPanel` använder oförändrad `useConfirmation`/`ConfirmationDialog`/`SieImportDialogFrame` samt `ResultNotice`. Orsak och uttryckligt datum anges före granskning; kontext, ägare och scope kontrolleras igen efter ja. Saknad orsak, fel datum, väntan, okänt försök och serverns spärr visas med inaktiv knapp. Avbryt/Escape ändrar inget och bevarar texten. Historik och kvitto kvarstår när toasten försvinner; sena svar visas inte hos annan profil. I `FixedAssetsPanel` tillkommer endast val/visning av statusytan och en knapp för fristående utrustning; gamla ekonomiska handlers och gruppkopplad utrustnings befintliga avslutsväg är bevarade.

Återaktivering ändrar inte momsperioder, NE/resultat/balans, dashboard, uttagsunderlag, fakturor/betalningar, bokförda avskrivningar, SIE, rättelser eller journal. Checklistans nuvarande inventarieunderlag ändras och behöver granskas om enligt befintligt mönster. Återställd utrustning får väljas i framtida paket enligt sammaårs-/datum-/regelvillkor; eventuell omklassning sker endast i ett separat granskat köp. Gamla planer där aktuell medlemsstatus ändrats nekas. En avslut-/återaktiveringscykel som lämnar samtliga ekonomiska planfakta exakt lika behöver däremot inte ändra en köpplan; ingen onödig ny regel införs. Oberörda standaloneplaner förblir giltiga.

`npm run test:asset-status` kör det nya skrivfria modellprovet och är anslutet till framtida säker regression. Ingen full regression körs i 8C enligt uttryckligt mandat. Inget beroende eller lockfil ändras.

## Verifiering

| Prov | Giltigt resultat och underlag |
|---|---|
| Server | **10 grupper PASS**, `coverage/kan153-8C/server-9ca486f9-915a-4d18-b101-52a0e754eb40/result.json`: båda direktkostnadstyper, fullt/inget avdrag, legacy, två cykler, exakt replay även efter senare status, obligatorisk orsak, manipulation/ägarisolering, flera låsta år, sen rollback, effektiva grants, orörd ekonomi, verkliga moms-/NE-/dashboardmotorer och paketets separata omklassning. |
| Samtidighet | **9 grupper PASS på slutliga definitioner**, `coverage/kan153-8C/concurrency-b68ec113-375f-4997-9843-21fb1e183aa5/result.json`: två faktiska sessioner och observerade blockeringsrelationer för samma/annan nyckel, gammalt/sent versionerat avslut, köp, avskrivning och riktigt årslås; även årslås som vinner först och oberoende ägare. |
| SIE/uttag/lång historik | **6 grupper PASS**, `coverage/kan153-8C/integration-1f3187db-96e4-41eb-af50-120ad1dfe310/result.json`: verkliga SQL-rader genom produktens SIE-export ger byteidentisk fil och oförändrad strikt parser; aktuellt serverunderlag för uttag exakt oförändrat, upprepade cykler utan rekursiv historik, saknad profil nekas. Ingen komplett skatterekommendation påstås. |
| Klientmodell | **22 kontroller PASS**, `coverage/kan153-8C/model-569e418b-ca5a-4d48-bb09-3b5ab77da751/result.json`: bundna request/kvitton, lagring före transport, lagringsfel, fliklås, ägarbyte och säker okänd-/replayhantering. |
| Produktbrowser | **6 grupper PASS**, dator 1440 och mobil 390/320: riktigt avslut/återaktivering i lokal SQL, saknad orsak, Avbryt/Enter/Escape/Tab/fokus, synlig oförändrad historia, inga nya journalrader, årslåsspärr, reload/kvittoläsning efter förlorat svar och uttryckligt identiskt återförsök. Första giltiga underlag `coverage/kan153-8C/browser-6f2db7bb-bfbc-4e8c-b94c-85812e844460/result.json`; slutlig omkörningsreferens anges i `verification.json`. Noll browserfel/externa anrop. |
| Browseråterhämtning | **4 grupper PASS**, `coverage/kan153-8C/recovery-browser-effef20a-fe2b-41b6-84d7-291fa2c161ed/result.json`: dubbelbekräftelse ger ett SQL-anrop, lokal kvotspärr ger noll transport, sent svar efter profilbyte läcker inget kvitto, ursprunglig ägare återhämtar skrivfritt. |
| Statiskt/befintligt | TypeScript PASS; fyra nya produktmoduler lint-rena, inventariepanelens lint oförändrat rent mot dess föreversion. Kvitto `coverage/kan153-8C/static-76228003-a5cf-42a9-b5a6-c161e84f76f7/result.json`. Befintliga `test-fixed-assets.ts` och `test-inventory-reports.ts` PASS. |
| Bevarande | **PASS**, `coverage/kan153-8C/preservation-849fc116-5b10-447f-99de-632cedc809cb/result.json`: 34 äldre datatabeller/ägarunderlag och 28 250 inventerade filer bevarade, med bara tillåtna aktuella kodändringar; 194 äldre ACL intakta, enda gamla funktionsändring exakt avslutsspärr, åtta nya funktioner och endast godkända katalogändringar. Dokumentationsuppdatering efter denna kontroll är separat tillåten. |

Tidiga misslyckade verktygs-/testomgångar bevaras. Första DDL-provet behövde terminera extraherad legacydefinition; första syntetiska statusprovet delade otillåtet köp-/exklusiv transaktion och rättades till separata transaktioner; ett lokalt variabelnamn korrigerades före installation. Testverktygen rättades för privata checklistbehörigheter, borttagen försöksnyckel i köp-preview, skillnaden mellan faktiskt ändrad köpplan och identiska slutfakta, tom kontolista samt ägarfiltrerad anropsräkning. De giltiga slutresultaten ovan ersätter misslyckade omgångar utan att äldre bevis tas bort. Ingen ekonomisk assertion försvagades: ändrat aktuellt medlemsunderlag nekas och identiska underlag jämförs enligt oförändrat köp-kontrakt.

## Provvy och återstående acceptans

`http://127.0.0.1:3200/`, artefakt `coverage/kan153-8C/preview-d6aa8d63-1fc6-4150-b7ee-22a152a863fe/`. HTML-hash och fulla produktkällor sparade. Verklig produktpanel, dialog, profil-/försökskod och isolerad SQL; syntetisk Auth, SDK-transport och sidram. Servern tillåter endast kända syntetiska ägare och avgränsade status-RPC:er/tabelläsningar, kräver loopback/Host/Origin/nonce och binder syntetiskt token. Övriga ekonomiska skrivflöden erbjuds inte. Ingen hosted Auth/PostgREST/Storage-/HTTP-paritet eller full skatte-/årsslutskedja/full regression/build påstås.

Startverktyg `scripts/preview-asset-status.mjs` använder samma uttryckliga 8C-/5D-GO och identitetsmanifest som provverktygen. Varje nytt prov skapar ett separat syntetiskt företag och bevarar tidigare kohort. Återanvänd befintlig server; starta inte en andra på samma port och kör inte installationsverktygen igen.

Adminflaggan är orörd/fortsatt avstängd enligt tidigare underlag, inte omverifierad eller aktiverad. KAN-127 pausat. Ingen commit, push, publicering, Staging-/Production- eller Jira-ändring. Invänta produktägarens visuella/praktiska godkännande och separat GO.
