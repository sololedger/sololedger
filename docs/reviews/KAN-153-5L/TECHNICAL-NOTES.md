# KAN-153 5L – kontrakt, verifieringsgräns och återupptagning

## Identitet och godkännande

5K och 5L-GO är uppdragets gräns. [Produktmål, praktiska prov och aktuell leveransstatus](README.md), [5E](../KAN-153-5E/TECHNICAL-CONTRACT.md), [5F.1](../KAN-153-5F/5F1.md), [5H](../KAN-153-5H/TECHNICAL-NOTES.md) och [5J](../KAN-153-5J/TECHNICAL-NOTES.md) återanvänds. Inget publicerings-GO ingår.

Endast `C:/Users/Familjedator/Desktop/Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt okommitterat, inget staged. Startmaterial: `coverage/kan153-5L/start/`, 1 373 käll-/dokumentfiler samt Git-status. Ingen worktree skapad/raderad. Inget verifierat skydd mot appens automatiska worktree-rensning finns; ingen sådan funktion används här.

Enda mål: PostgreSQL 17/postgres, `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, OID `111848`. Markör: `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Varje SQL-anslutning kontrollerar identitet, markör och frånvaro av främmande server/prenumeration. Befintlig passfil används implicit av psql; innehållet läses/kopieras/hashas aldrig.

## Provförutsättningar och föreunderlag

Aktuella lokala definitioner lästes via `pg_get_functiondef()`, inklusive wrappers, ekonomisk kärna, inventariegräns och avskrivning. 142 funktioner/ACL, constraints/index/RLS/grants/triggers och ursprungliga rader i 34 publika tabeller sparades. Inga hosted definitioner eller verkliga kunddata lästes.

Den disponibla databasen saknade regelrader i `tax_rule_parameters`. Servern avvisade därför det första grupp-fixtureköpet innan produktändring. Två exakta befintliga regelrader för 2025/2026 från `20261007160000_kan36_fixed_assets.sql` lades till som lokala provförutsättningar, utan att någon befintlig rad ändrades. Hela migrationen kördes inte om. Separat före/efterkvitto: `coverage/kan153-5L/rule-fixture-ac36c292-155d-41b2-9929-4c8b18dbb46b/rules.json`. `seed-kan153-5l-rules.mjs` kräver tom tabell och ska inte omköras. En ny bevarandebas togs efter dessa två nya rader och före produktimplementation. Misslyckade tidiga kohorter och underlag bevaras.

37 ekonomiska före-fall etablerades och reproducerades före installation. Alla bokningar i referensverktyget rollbackas; nya syntetiska fixturekohorter bevaras. Fallen omfattar 0/6/12/25 procent, fullt/inget avdrag, båda betalningsroller, gränsbelopp 29 599,99/29 600/29 600,01, kort livslängd, aktivering, grupper/omklassning, liten avrundning samt förväntade avslag.

## Serverkontrakt

Ny migration `supabase/migrations/20261224120220_kan153_fixed_asset_review.sql`, skapad via officiella CLI, SHA256 `be32e9ced95f9490e53764bc4c5c13e64060a930bf8a2e20300eeb0d53ecd285`. DDL rollback-validerad och installerad endast i 5D. Lokal SQL-installation, ingen hosted release eller ny verifiering av hosted migrationshistorik. Förberedelse-/installationsverktyg får inte omköras på migrerad DB.

- `preview_fixed_asset_acquisition(jsonb)` är STABLE/SECURITY DEFINER, kräver `auth.uid()` genom den privata planen och avvisar försöks-/granskningsfält. Den är skrivfri: inga försök, nummer, grupper, inventarier, journaler eller filer skapas och inga bokningslås tas.
- Privat STABLE/SECURITY INVOKER `fixed_asset_acquisition_plan_v1(jsonb)` återanvänder den exakt inspekterade kärnans prewrite-validering och beräkningar. Lås och grupp-INSERT ersätts av läsning; en planerad ny grupp har ingen reserverad UUID. Befintlig ekonomisk legacyväg behålls. Vid granskad skrivning jämförs planen före ekonomiska skrivningar; den gamla kärnans validering behålls dessutom och journalraderna skrivs från serverplanen. Ingen ny generell bokningsmotor.
- `fixed-asset-review-v1` binder exakt input, normaliserade uppgifter, profil, betalningsroll/konto/kontoplanens namn, regler/regelversion, årslås, momsperioder, relevanta avskrivningskörningar, befintlig grupp och alla berörda tidigare inventariers fullständiga fakta/audit. Inköpsjournal och eventuell separat omklassningsjournal har datum, ägare, beskrivningar och totalsummor. Resultat-/inventarievärdesförändring anges separat.
- Behåll `kan62-rule-contract-v1` och dess gamla förväntade gruppvärde, medlemmar och omklassningsbelopp. Fullt/inget avdrag, strikt gräns exklusive fakturamoms, ej avdragsgill moms i bokfört värde, korttidsundantag, beständiga grupper och alla gamla spärrar är oförändrade.
- Ny klient skickar `review_version:1` och hela `expected_review` tillsammans med befintligt payload och en nyckel som skapas först efter uttrycklig bekräftelse. Okänd/ofullständig version får ingen legacyfallback. Verkligt äldre underlag/replay behåller tidigare kontrakt.
- Befintlig årsgräns → inventariegräns → ägar-/nyckellås/kvitto behålls. Profilskyddet behålls. Granskad kärna tar dessutom befintlig inventarieårsgräns, profil-/roll-/kontoplanlås, momsmånad, matchande periodrader, årets inventarier och grupper samt regelraden. Planen läses om efter låsväntan och jämförs exakt före grupp-INSERT och nummer. Befintlig inventariegräns serialiserar stödda köp/avskrivningsvägar; radlås skyddar även relevanta samtidiga statusändringar. Inga andra skrivvägars låsordning ändras. READ COMMITTED-skyddet består.
- Ett befintligt exakt nativekvitto vinner före ny ekonomisk validering. Framgångskvittot och bokföringen är atomiska i `fixed_asset_acquisition_idempotency`; full request och kontrakt/ägare/nyckel/typ återges. `asset_closed` i befintlig privat kvittotabell används för bundet terminalt avslag efter full ekonomisk rollback under kvarhållet nyckellås. Sena anrop kan inte återöppna en avslutad nyckel.
- Transportfel, deadlock, serialiserings-/låsfel och felbundna svar frigör aldrig försöket. Ny granskning kräver ett avslutat tidigare försök. Befintliga close- och kvittotriggers är orörda. Stateless jämförelse bevisar samma underlag, inte att en människa faktiskt läst vyn. Förlorad klientlagring/nyckel återskapas inte.

Inga nya tabeller, transaktionskällor, CHECK-villkor eller raderingsdomäner. Befintlig `delete_user_data_atomic` hanterar båda kvittotabellerna och inventariedomänen; rollback-prov verifierar detta. Gamla funktions-ACL och samtliga constraints/index/RLS/tabellgrants/triggers är oförändrade. PUBLIC/anon saknar EXECUTE på preview, endast authenticated/service_role får direkt appåtkomst. Privata planen saknar PUBLIC/anon/authenticated/service_role-EXECUTE. KAN-145-indragningarna bevaras.

## Klient och presentation

Tre nya moduler: `fixedAssetBookingReview.ts`, `useFixedAssetBookingReview.ts`, `FixedAssetBookingReview.tsx`. Tre befintliga produktfiler ändras: FixedAssetsPanel, accountingService och purchaseBookingAttempt. Inga nya beroenden eller låsfilsändringar.

Den godkända blå dialogen/knappplaceringen, mobilrullning och tangentbords-/återgångsfokus från 5F.1–5J återanvänds. Inköp och eventuell omklassning visas i skilda sektioner och journaler. 1220 får presentationsnamnet Inventarier, som redan används i produktens kategori. Formulär, gruppval, profil/ägare/år/regel-/registerkontext och profilgeneration binds; sena svar kan inte godkänna ändrade uppgifter. Tillbaka/Escape bevarar allt. Ingen bilagefunktion tillförs.

Bekräftelsen återanvänder ordinarie `usePurchaseBookingAttempt`, fliklås, verifierad token och beständig återhämtning. Sparade granskade inventarieförsök kräver komplett känt kontrakt och exakt bundet svar före lokal frigivning. Äldre sparade försök får inga injicerade granskningsfält. Okända kontrakt eller osäkra svar raderas/nedgraderas inte. Befintliga köp-, avskrivnings-, avsluts- och omläsningshandlers är bevarade utom det avgränsade nya granskningssteget.

## Integration och återanvända bevis

Källor `fixed_asset` och `fixed_asset_reclassification` behålls. Journal, register, belopp, momsavdrag och saldon är identiska mot föreunderlaget. Befintliga moms-/NE-/resultat-/balans-/dashboardmoduler återanvänds. Riktade oberoende kontroller täcker moms ruta 48, NE R6/B4 och dashboardens kostnad mot faktiska journalsaldon. Dashboardens övriga momsparametrar i referensverktyget är syntetiska indata; det är inte ett nytt helhetsprov av den hosted dashboarden. Företagsbetalning/egen insättning verifieras via faktisk journal. Ingen kundfordran/reskontra eller ny betalningskälla tillkommer.

Generisk rättelse av inventariesystemverifikationer är redan spärrad; samma avslag legacy/granskad verifieras för fyra avdrags-/betalningskombinationer. Årslås, faktisk årsavskrivning, spärr mot senare aktivering/omklassning och fortsatt tillåtet säkert direktavdrag har riktade prov. Ingen rättelse-, avskrivnings- eller återaktiveringsregel utökas. SIE-kod och dess journal-/källunderlag är orörda; full SIE-exportkedja/årsslutskedja körs inte här. Återaktivering ligger kvar i etapp 8.

Före framtida Staging/Production: separat exakt kandidat, migrations-/publicerings-GO och representativ kontroll av journal, momsrapport, NE, dashboard, betalningssida och befintligt rättelse-/årslås-/avskrivningsbeteende. Ingen publiceringsberedskap eller hosted paritet påstås.

## Bevis och senaste körningar

Alla sökvägar under `coverage/kan153-5L/` om inget annat anges:

| Kontroll | Bevis |
|---|---|
| Aktuella lokala definitioner/ACL/katalog och bevarandebas efter två regel-fixturer | `prepare-0771fe51-adf6-4dd3-abf6-518e2de0ed86/` |
| 37 före-referenser / reproducerade före migration | `reference-39cbf10d-3ea3-4236-a0b0-af9cecb7603c/baseline.json` / `reference-4d78d642-c21d-4002-8d5e-af331f24a8db/baseline.json` |
| DDL rollback / lokal installation | `ddl-rollback-cbfd49d0-59b1-438f-bcc4-ed9c4ad15a4b/result.json` / `install-c5a019f3-2ef1-470c-bb78-07aa8277c95e/result.json` |
| 37/37 exakt identiska legacyutfall efter migration | `reference-b9a18c57-9a84-489a-be81-20dd01ed230b/baseline.json` |
| 27 skrivfria planer och granskad ekonomisk paritet; 13 ändringar/manipulationer; andra journalens rollback; replay/close/isolation/grants/radering; 11 verkliga låsväntningar | `review-69084b02-9d6e-4f01-99b9-b80956b64933/result.json`, `plans.json`, `races.json` |
| Fyra rättelse-/årslåskombinationer, befintlig grupp inklusive ändrat namn med samma belopp, faktisk årsavskrivning och fortsatt säkert direktavdrag; katalogparitet | `integration-004f0ef3-fd07-4e3c-83d5-933136d853f9/result.json` |
| Sju nya kontrakts-/modellgrupper, slutlig typ-/transportkontroll | `contract-49d0d16f-25ab-4811-a6f5-b423ab6bbdd6/result.json` |
| Elva browsergrupper 1440/390: form/Tillbaka, dubbelklick, köp/aktivering/omklassning, läsning utan sidoeffekt, ändringar/sena svar, saknad/felaktig preview, beständigt profilavslag, förlorat svar/omladdning, tangentbord/användarbyte | `browser-7aecd865-73ba-4009-914b-bd8d1e806f1d/result.json` |
| Fem kompletterande browsergrupper: faktisk legacy/replay, två flikar, användarbyte under väntande skrivsvar med ursprunglig återhämtning samt slutliga verkliga gruppbokningar 1440/390 | `recovery-browser-709b9193-062f-400b-b496-0a0198250700/result.json` |
| Slutlig TypeScript exit 0 och riktad lint utan ökade anmärkningar; nya moduler rena | `check-ba791b96-7eea-4996-b46c-86565a71dd74/result.json` |
| Tidigare källor/migrationer och ursprungliga rader i 34 publika tabeller bevarade; samtliga sidhandlers identiska | `preservation-614c59ab-49d7-4d8d-b50d-2b8e09ffc653/result.json` |
| Serverad HTML exakt mot sparad artefakt och ombyggnad från slutliga produktkällor; migrations-/källhashar | `final-07a15da7-1c83-4f7f-9495-3cf0bd30aa52/result.json` |

15 befintliga köpmodellgrupper och sju 5J-kontraktsgrupper PASS efter ändringen: `coverage/kan153-3D/domain-2026-12-24T12-20-08.439Z/` och `coverage/kan153-5J/contract-6ac62211-25da-4a01-8adc-9619cb014ea7/result.json`. Tidigare godkända 5E–5J-prov återanvänds när respektive produktkälla/migration är byteidentisk; ingen dubbelräkning som nya körningar.

Tidiga provverktygsfel: Windows-sökväg vid första startkopian, relativ import i ny fixtureskript, flyttalsrest i JavaScript-journalsumma (ändrat till ören). Kompletterande användarbytesprov släppte först svaret innan React hade bytt verifierad profil; väntvillkoret rättades till faktiskt klart profilbyte. Ingen SQL-ekonomisk avvikelse eller försvagat skydd konstaterades. Tidiga bevis/kohorter/artefakter bevaras.

## Start och återupptagning

Slutlig server kör på [http://127.0.0.1:3175/](http://127.0.0.1:3175/), artefakt `coverage/kan153-5L/preview-413f7a10-d5d2-4edf-a145-61403df6b285/`. Slutliga desktop-/mobilbilder och journaler är granskade utan överlapp; detta ersätter inte produktägarens visuella acceptans. Produktkoden är densamma som i slutliga prov/ombyggnad. Ingen ny produktändring efter dessa kontroller.

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5L_GO='asset-review-implementation'
node scripts/preview-asset-review.mjs
```

Endast loopback `127.0.0.1:3175`, kontrollerad Host/Origin/nonce, serverns kända syntetiska ägare och uttrycklig RPC-/tabellista. Preview-start installerar inga migrationer. Skrivande årsavskrivning/avslut av inventarier erbjuds inte som tillåtna RPC:er i denna provvy; deras befintliga produktpresentation ändras inte. Serverns förklaring anger syntetiska gränser.

Ingen full Next-/Supabase-installation i preview, hosted Auth/PostgREST/Storage HTTP, verkliga bilagebytes, hosted rollparitet, OS/servercrash eller full projektregression/build verifieras. Inga credentials i bevis. Inga äldre kohorter/databaser/artefakter återställda eller raderade. Vid serverfel: behåll kvitton och kontrakt, stoppa nya åtgärder och använd granskad framåträttning; ingen destruktiv nedmigration eller borttagning av historiska försök.

Officiell [funktionsdokumentation](https://supabase.com/docs/guides/database/functions) och [changelog](https://supabase.com/changelog.md) lästes enligt Supabase-skillen; inga nya API-/paketändringar behövdes. Lokala Next-formguiden lästes. Ingen ny Server Action eller autentiseringsväg införs.

Ingen verklig kunddata, Staging/Production, delad roll/lösenord/serverinställning, commit/push/deployment eller Jira-ändring. Admin-provflaggan inte aktiverad; KAN-127 fortsatt pausat. Produktägarens visuella godkännande och separat GO krävs för nästa steg.
