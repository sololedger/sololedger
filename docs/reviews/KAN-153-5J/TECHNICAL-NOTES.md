# KAN-153 5J – verifierat lokalt foreign-review-v1

5I:s tekniska kontrakt och 5J-GO är uppdragets gräns. [Produktmål, slutstatus och praktiska prov](README.md), [5E-kontraktet](../KAN-153-5E/TECHNICAL-CONTRACT.md), [5F.1-referensen](../KAN-153-5F/5F1.md) och [5H](../KAN-153-5H/TECHNICAL-NOTES.md) återanvänds. 5H:s praktiska acceptans är godkänd enligt aktuellt GO, även om äldre bevisdokument fortfarande har väntetext.

## Identitet och bevarande

Endast `C:/Users/Familjedator/Desktop/Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt fortsatt okommitterat; inget staged. Startkopior/status finns i `coverage/kan153-5J/start/` (567 avgränsade käll-/dokumentfiler). Ingen worktree har skapats eller tagits bort.

Enda DB-mål: PostgreSQL 17/postgres, `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, OID `111848`. Markör: `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Varje SQL-anslutning kontrollerar identitet, markör och frånvaro av främmande server/prenumeration. Nya syntetiska 5J-kohorter bevaras; ingen äldre kohort/databas återställd eller raderad. Inga credentialinnehåll har lästs, kopierats eller hashats; PostgreSQL-klienten använder etablerad passfil implicit.

Före ändring lästes aktuella lokalt installerade definitioner med `pg_get_functiondef()`, ACL, constraints, index, RLS/grants och triggers. 139 funktioners definitioner/ACL och 34 publika tabellers ursprungliga rader är bevarade i underlaget. Hosted definitioner har inte nyinspekterats; ingen hosted paritet påstås.

## API och server

Ny migration `supabase/migrations/20261224110914_kan153_foreign_booking_review.sql`, skapad via officiella CLI. SHA256 `ec5d104a292bea790ed831d61b900275bb62c468debaa2bd71b98fd89805df94`. DDL först rollback-validerad, därefter installerad endast i 5D. Förberedelse-/installationsverktyg får inte omköras på den migrerade databasen. Det här är lokal SQL-installation, inte en hosted CLI-release eller ny verifiering av hosted migrationshistorik.

- `preview_foreign_booking(jsonb)` är STABLE/SECURITY DEFINER, kräver `auth.uid()` och ger ingen möjlighet att välja annan ägare. Underlaget är befintlig foreign-payload utan `idempotency_key`, `review_version`, `expected_review`. Dessa fält nekas vid preview.
- Privat `foreign_booking_context_v1(jsonb)` är STABLE/SECURITY INVOKER och läser enbart ägarens relevanta profil, betalningsroll/konto, tillhörande kontoplansrader/namn, årsgräns och datumets egna SoloLedger-momsperioders identitet/status. Privat `foreign_booking_plan_v1(jsonb,jsonb)` är IMMUTABLE/SECURITY INVOKER. Den befintliga EU-tjänstvalideringen/avrundningen och auditsnapshot-uttrycket är hämtade från exakt inspekterad ekonomisk kärna. Inga nya skatteregler införs.
- `foreign-review-v1` innehåller version 1, exakt input, normaliserat datum/beskrivning/bilagereferens, betalningsroll och faktiskt konto, fullständiga `business_facts`, kontext, serverbelopp för faktura/moms/avdrag/kostnad/nettomoms, journalrader med datum/ägare/beskrivning, totalsummor och oförändrad auditplan.
- Ingen granskning tar bokningslås, skriver rader, reserverar försök/nummer eller laddar upp en fil. En planerad egen bilagesökväg är tillåten före uppladdning. KAN-128 kontrollerar faktisk objektförekomst/ägande och skapar historik först vid bokföring.
- Bekräftelsen skickar befintlig payload plus `review_version:1` och hela `expected_review` som JSON-objekt. Ny klient kräver korrekt kontrakt. Ingen automatisk fallback när granskning saknas/har okänd version. Servern behåller separat legacy-väg för verkligt äldre anrop utan granskningsfält.
- Befintlig årsgräns → ägar-/nyckellås och kvittokontroll → profil → betalningsroll/kontoplansrader → momsmånad → relevanta periodrader. Profillåset blockerar stödda periodgeneratorers nya rader. Kontexten läses om efter låsväntan och hela planen jämförs exakt före nummer. Även samma belopp med ändrade fakta/namn/periodidentitet kräver ny granskning. READ COMMITTED-skyddet kvarstår.
- Befintlig ekonomisk kärna delar den rena planen med preview för granskade skrivningar. Journal och audit skrivs från serverplanen. Den gamla ekonomiska vägen och dess replay för underlag utan granskningsfält är kvar. Endast två tidigare funktioner ändras: publik `book_vat_v2_eu_service_reverse_charge_atomic` och dess privata `_unchecked_kan55`-kärna.
- Ett granskat framgångskvitto sparas atomiskt i befintlig `vat_v2_booking_idempotency`. `request_canonical._review_request` binder **hela ursprungliga anropet**, inklusive fullständiga `business_facts` och granskningsobjekt. Svaret binder användare, nyckel, typ och request samt `review_contract`. Replay av ett sådant försök kräver exakt matchning och sker före ny profil-/låskontroll.
- Beständiga terminala avslag använder befintlig `foreign_closed` i privat `standard_booking_idempotency`, efter full ekonomisk rollback medan ursprungliga års-/nyckellås hålls. Svaret innehåller `success:false`, `confirmed_rejection:true`, `outcome:rejected`, `attempt_closed:true`, `review_required:true`, granskningskontrakt och exakt användar-/nyckel-/typ-/requestbindning. En avslutad nyckel kan aldrig börja bokföra senare.
- Okänd/ofullständig version ger hårt fel utan nedgradering; samma försök kan avslutas via befintlig låst avslutsfunktion. Nätfel, deadlock, serialiserings-/låsfel och obundna svar är aldrig bevis på avslag. Klienten behåller då samma sparade försök.
- `close_purchase_attempt_kan153`, kvittotriggern och äldre kvittovarianter är oförändrade. Ett befintligt framgångskvitto vinner avslut. Äldre framgångskvittons tidigare kanoniska jämförelse, inklusive deras begränsning kring `business_facts`, bevaras; de får inte retroaktivt en granskningsgaranti. Ett nytt granskat kvitto kan inte återanvändas genom att granskningsfälten tas bort.

Ingen ny tabell, CHECK, transaktionskälla eller datalivscykel. Constraints, index, policies, tabellgrants och triggers är identiska med föreunderlaget. Alla tidigare funktions-ACL är identiska. PUBLIC/anon saknar EXECUTE på preview; endast authenticated/service_role får direkt appåtkomst. Privata hjälpare saknar PUBLIC/anon/authenticated/service_role-EXECUTE. KAN-145-indragningarna är orörda. Befintliga raderings-/räknarvägar för de två kvittotabellerna återanvänds; atomisk radering provades med rollback och lämnade inga kvitton kvar i provtransaktionen.

Stateless planjämförelse bevisar överensstämmelse/aktuella förutsättningar, inte att en människa faktiskt läst vyn. Idempotens är fortsatt knuten till samma nyckel. Tappad klientlagring/nyckel kan inte återskapas.

## Klient och presentation

Tre nya produktmoduler: `foreignBookingReview.ts`, `useForeignBookingReview.ts`, `ForeignBookingReview.tsx`. Små ändringar i page, TransactionForm, accountingService och purchaseBookingAttempt. Ingen ny generell bokningsmotor eller nya beroenden.

`buildVatV2TransactionPreflight`, `decideVatTreatment`, `buildVatJournalPlan`, `buildVatAuditSnapshot` och `buildForeignPurchasePayload` är oförändrade. De ger samma tillåtna klientunderlag. Granskningens ekonomiska presentation kommer från SQL. Den nya vägen beräknar inte journal/moms/kostnad på klienten. Ingen stödd inköpstyp, valuta, momssats eller avdragsvariant utökas: samma programvara/prenumeration eller annan EU-tjänst, utan leverantörsmoms, 25 %, fullt/inget avdrag.

Hooken binder ägare, profilgeneration/ekonomiska profiluppgifter, formulär-/år-/flikkontext, betalningsroller, utlandsfakta och exakt File-identitet; ändring eller sent svar ogiltigförklarar granskningen. Tillbaka/Escape bevarar allt. Formuläret återställs först efter faktiskt bekräftat köp. Synkron dubbelaktiveringsspärr, Web Locks, profil-/tokenkontroll, kvot- och årsskydd samt befintlig beständig köpförsöksmodell används vid bekräftelsen.

Filuppladdning sker först efter bekräftelse till granskad sökväg; aktuell kontext kontrolleras även efteråt. En lyckad uppladdning kan återanvändas vid ny granskning efter avslag med samma File. Ingen filradering tillkommer. Äldre sparade försök återupptas utan injicerade fält; felaktiga/okända sparade kontrakt raderas eller nedgraderas inte. Nya framgångssvar måste dessutom matcha hela försöksbindningen innan lokal markör frigörs. Felbundet svar lämnar utfallet osäkert.

Dialoglayout, mobilrullning, tangentbords-/återgångsfokus och knappplacering återanvänder 5F.1–5H med blå identitet. Leverantörens fakturabelopp skiljs från beräknad svensk moms; fullt/inget avdrag, nettomoms, bokförd kostnad, resultat och företagets betalning/egen insättning förklaras. Kontona är flödets fasta konton, inte den vanliga kategoriväljarens. Tre lokala presentationsnamn kompletterar kontohjälpens saknade 4535/2614/2645; ingen kontoregel ändras.

## Ekonomisk integrationsyta

Journal, datum, beskrivningar, källa `vat_v2`, auditdata, betalningskonto, transaktionsbelopp, verifikationsnummer och bilagehistorik jämförs exakt mot föreunderlaget. Befintliga moduler för momsrapport, NE/resultat/balans och dashboard används i referensen. Momsfält 21/30/48 och kostnad/NE R5 kontrolleras även mot oberoende beloppsförväntningar. Fullt avdrag: kostnad = fakturabelopp; inget avdrag: kostnad = fakturabelopp + beräknad moms. Betalning från företagskonto respektive privat konto provas.

Inga fakturor, kundfordringar, betalnings-/reskontrakällor eller nya årsskiftesflöden tillkommer. Befintlig generisk rättelse av VAT V2 är **redan spärrad**. Samma avslag jämfördes uttryckligen för legacy och granskad bokning; spärren och årslåsskyddet behålls. Ingen ny rättelse-/SIE-/årsbokslutsfunktion införs. SIE-koden och dess källunderlag är orörda. Full SIE-exportkedja/årsslutskedja eller hosted rapportvy har inte nykörts. Före framtida Staging/Production krävs separat exakt kandidat och en representativ kontroll av journal, moms, NE, dashboard, betalningssida och befintligt rättelse-/årslåsbeteende.

## Exakta bevis

Allt under `coverage/kan153-5J/` om inte annat anges:

| Kontroll | Bevis |
|---|---|
| Identitet, aktuella definitioner/ACL/katalog och ursprungliga data | `prepare-2359082f-684d-41bc-8c24-a8d6dc6ad2e3/` |
| 37 ekonomiska före-fall; bokningarna rollback, kohorterna bevarade | `reference-1cba856a-21ea-4c82-959e-b0dfedc5a4ec/baseline.json` |
| 37/37 reproducerade före migration | `reference-d638da40-1519-4923-97c5-a7e4c1ea3d91/baseline.json` |
| DDL rollback / lokal installation, identitet och migrationshash | `ddl-rollback-a88f4c17-7755-4051-94b4-aceb377ea225/result.json` / `install-39b6378d-0f2a-44cb-8d45-364601161b87/result.json` |
| 37/37 exakt identiska ekonomiska legacyutfall efter migration, inklusive rapporter | `reference-3f74c6ae-32e8-40de-b2c8-980a92deac1a/baseline.json` |
| 37 READ ONLY-fall utan ändrade rader/fysiska sekvenser/Auth/Storage; 28 granskade planer med journal-/audit-/historikparitet; 19 ändringar/manipulationer; nio verkliga låsväntningar; kvitto/replay/close/rollback/isolation/ACL/raderingsgräns | `review-c8037609-1fb4-4a7c-a4aa-53b58c3be4b9/result.json` och delbevis |
| Fyra avdrags-/betalningskombinationer med oförändrad rättelsespärr/årslås; oförändrade constraints/index/policies/grants/triggers | `integration-fac21bf4-4cc9-4545-a8ca-ff30b8b92bf3/result.json` |
| Sju modell-/transportgrupper med faktisk SQL-plan/svar, fasta rapportförväntningar och fem felbundna framgångssvar | `contract-c3a02206-fc93-459d-8ef7-bc4c490a90a4/result.json` |
| Åtta browsergrupper, 1440/390: fullt/inget avdrag, fil/fält/Tillbaka, dubbelklick, tangentbord, ändrad profil, inga versionsfallbacks, förlorat svar/omladdning, två flikar, sena svar/användarbyte | `browser-af9335a6-1d01-4b4c-a682-f961547be2cb/result.json` |
| Tre kompletterande browsergrupper: verklig legacy-replay, ändrade utlandsfält under väntande preview, användarbyte under väntande skrivsvar med ursprunglig återhämtning | `recovery-browser-222d44ea-470d-4157-b791-5161eea41924/result.json` |
| Slutlig serverad HTML exakt mot artefakt, namngivna konton, två faktiska bokningar/fullt+inget avdrag | `final-5cb5b52f-4374-4578-8a57-27ae148218e4/result.json` |
| Slutlig lint utan nya anmärkningar; tre nya moduler rena | `check-2be53f85-ca9a-4a6b-ae29-a05c8e806e87/result.json` |
| Föregående källor/migrationer bevarade, endast fyra befintliga produktfiler ändrade, icke-utländska sidhandlers identiska och gamla rader i 34 tabeller oförändrade | `preservation-dcf79895-a5a1-42a9-8af7-09a6de02210c/result.json` (inklusive två avgränsade handoffdokument) |

37 referensfall = 27 möjliga bokningar och tio avslag. 28 skrivfria planer inkluderar saknad bilaga, som avvisas atomiskt först vid skrivningen. De 19 ändringsfallen kompletteras av okänd/ofullständig versions hårda avslag och explicit säkert avslut. Nio verkliga låsväntningar omfattar samma nyckel, profil, betalningsroll, kontonamn, stängd momsperiod, årslås, bekräftelse som håller profilen, nytillkommen period och avslut före sen bokning.

`npm run typecheck` PASS. Befintliga 15 köpförsöksmodellgrupper PASS (`coverage/kan153-3D/domain-2026-12-24T11-22-23.698Z/`), fem 5H-kontraktsgrupper PASS (`coverage/kan153-5H/contract-11a6c711-278e-4f0a-8a3f-a0b2db42d005/result.json`). Tidigare godkända breda prov återanvänds, inte dubbelräknade som nya. Ingen full regression/build.

Tidiga provförväntningar rättades: JSON:s normalisering av negativ nolla; sortering av två separata 4535-rader; redan befintlig spärr mot generisk VAT V2-rättelse; previewns faktiska aria-namn/privata betalningsknapp; provlogg som ackumulerades mellan syntetiska företag; bevarandeverifierarens yttre HomeSession-container som naturligt innehåller de ändrade barnfunktionerna. Ett saknat React-import rättades före godkänd TypeScript. Granskade bilder visade saknade kontonamn i gamla hjälpen; de tre fasta presentationsnamnen tillfördes och slutvyn provades. Ingen ekonomisk avvikelse eller försvagat skydd konstaterades. Alla tidiga bevis/kohorter bevaras.

## Provvy och återupptagning

[http://127.0.0.1:3174/](http://127.0.0.1:3174/), slutlig artefakt `preview-eb091112-98d5-4db6-92a9-fd35d199742d/`. Verkliga produktkomponenter/hook/service, AST-hämtade sidhandlers och faktisk isolerad SQL. Auth, prenumeration, favoriter och omgivande sidram är syntetiska; Storage har metadata/RLS men inga bilagebytes/HTTP-paritet. Endast loopback Host/Origin/nonce, kända syntetiska ägare och uttrycklig foreign/close/protokoll-RPC-lista. Serverstart utför inga migrationer. Tidigare 5F/5H-previewkällor och artefakter är bevarade.

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5J_GO='foreign-review-implementation'
node scripts/preview-foreign-review.mjs
```

Starta inte en andra server på samma port. Varje omstart skapar en ny syntetisk kohort och en ny artefakt; tidigare SQL-kohorter/filer bevaras. Knappen för nytt syntetiskt företag gör samma sak utan omstart. Kör inte förberedelse-/installationsverktyg igen. Referensverktygets `--compare <baseline>` återanvänder bevarade kohorter; utan argument skapas nya. Alla writes kräver samma exakta målidentitet. Återupptagning kräver uppdragets godkända lokala omfattning; inget här är hosted publicerings-GO.

Begränsningar: ingen full Next-/Supabase-installation i preview, hosted Auth/PostgREST/Storage HTTP, verkliga bilagebytes, hosted rollparitet, OS/servercrash eller full projektregression/build verifieras. Befintlig generic VAT V2-rättelse saknar stöd och förblir spärrad. Vid framtida serverfel: behåll kvitton/kontrakt, stoppa nya åtgärder och använd granskad framåträttning; ingen destruktiv nedmigration eller borttagning av historiska försök.

Officiella [Supabase-funktionsdokumentationen](https://supabase.com/docs/guides/database/functions) och [changelog](https://supabase.com/changelog.md) lästes enligt skillen. Inga relevanta nya API-/paketändringar behövdes. Lokala Next-formguiden lästes; ingen ny Server Action eller autentiseringsväg införs.

Ingen Staging/Production, verklig kunddata, delad roll/lösenord/serverinställning, commit/push/deployment eller Jira-ändring. Admin-provflaggan inte aktiverad och KAN-127 fortsatt pausat. Nästa beslut: produktägarens visuella acceptans och separat GO.
