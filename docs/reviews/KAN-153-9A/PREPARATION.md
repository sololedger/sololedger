# Tekniskt beredningsunderlag – inga genomförandebeslut

Läs [9A-rapporten](README.md) först. Detta är underlag till kommande separata GO, inte nya verifieringsresultat eller en exekveringsinstruktion. Etapp 1–8 är slutgodkända inom tidigare lokalt verifierad omfattning enligt projektledaren. Historiska väntetexter/bevis ändras inte retroaktivt. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller.

## Inventering och avgränsning

Aktiv checkout `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Git läst lokalt; inget fetch/push. 47 spårade modifierade filer och 684 ospårade filer före 9A-dokumenten, inget staged. Inventeringen avser skillnaden mot denna HEAD, inte hela äldre commitkedjor. Inget i fillistan är automatiskt godkänt att inkludera i en commit.

| Underlag | Omfattning/metod |
|---|---|
| [inventory.csv](inventory.csv) | Alla 731 befintliga ändrade/ospårade filer; Git-status, kategori, storlek. Rå SHA256 för produkt, SQL och teststöd; dokument-/bevisfiler inventeras som metadata. Äldre KAN-152-underlag markeras för bevarande. |
| [migrations.csv](migrations.csv) | Alla 20 nya KAN-153-migrationer, versionsordning, råhash, identifierade förutsättningar och bokstavliga funktionsförbildskontroller. Förutsättningskolumnen är inte en fullständig SQL-beroendegraf. |
| [evidence-directories.csv](evidence-directories.csv) | Metadata för 657 befintliga underkataloger till `coverage/kan153*`, inklusive filantal/storlek. Ingen rensning, kopiering eller hemlighetsläsning. Inte en full inventering av alla äldre ignorerade KAN-152-/andra projektbevis. |
| [evidence-references.csv](evidence-references.csv) | 99 bokstavliga coverage/test-results-referenser ur 18 verifierings-JSON-filer. Alla fanns vid inventeringen; existens är inte kontroll av samtliga assertions eller aktuella källbindningar. |
| [latest-source-bindings.csv](latest-source-bindings.csv) | Alla 16 sourceBindings från 8C.1:s `verification.json` motsvarar dagens råbytes. Äldre etapphashar är historiska; godkända efterföljande ändringar får inte tolkas som nya fel. |
| [inventory-context.json](inventory-context.json) | Tid, branch/HEAD, startantal och avgränsningar. Ingen kandidatfil och inget godkännanderegister. |

De 100 produktfilerna omfattar `src`, två Edge-filer och `package.json`. De 292 stödfilerna omfattar även preview-, prepare-, install-, seed- och reparationsverktyg: deras närvaro är aldrig körningstillstånd. `package-lock.json` är inte ändrad. Inga borttagna/omdöpta spårade filer observerades. Ingen worktree hanteras; verifierat skydd mot appens automatiska rensning saknas fortsatt. Miljö-/Auth-/pgpassfiler inventeras inte till någon innehålls- eller hashlista.

Jira KAN-153 lästes: Task, High, To Do, utan tilldelad person. Beskrivningen återger den ursprungliga läsande etappen och är inte uppdaterad till lokalt leveransläge. Detta är en dokumenterad statusskillnad; dagens uttryckliga GO styr uppdraget. Jira ändrades inte.

## Återanvändbara bevis och faktiska gränser

| Bevis | Användning i slutverifieringen |
|---|---|
| [2D](../KAN-153-2D/README.md), [2D.1](../KAN-153-2D1/README.md) | Admin DB-/Edge-/browserkontrakt, verkligt committad konkurrens, avbrutna anslutningar och beständig status. 2D:s äldre konkurrensbegränsning kompletteras av 2D.1; ska inte beställas om som oprövad. Externa tjänster simulerade; ingen PostgreSQL-/OS-/strömcrash eller hosted helkedja. |
| [3E](../KAN-153-3E/README.md), [3F.1](../KAN-153-3F1/README.md) | Exakt bundna kvitton, terminala avslag/avslut, äldre försök, sena anrop, isolation och lås. Förlorad browserlagring/nyckel kan inte återskapas; äldre obundna försök får inte gissas fram. |
| [5D](../KAN-153-5D/README.md) och 5E–5W:s rapporter | Ekonomiska före/efterreferenser, granskningsplaner, verkliga låsväntningar, rapport-/årsskiftes-/raderingslivscykelprov inom respektive dokumenterad omfattning. Slutliga 5U.3/5V.3/5W-bevis kompletterar tidigare delversioner. |
| [7B](../KAN-153-7B/TECHNICAL-NOTES.md), [7C](../KAN-153-7C/TECHNICAL-NOTES.md), [7D](../KAN-153-7D/TECHNICAL-NOTES.md) | Resultatbesked, bekräftelser, oförändrade skrivargument och detaljdialoger. Godkända presentationsändringar kräver riktad testsamordning, ingen allmän omprövning av ekonomin. |
| [8C](../KAN-153-8C/IMPLEMENTATION-NOTES.md), [8C.1](../KAN-153-8C1/VERIFICATION-NOTES.md) | Statuscykler, återaktivering utan bokföring, ACL/lås, samtidighet, kvittoåterhämtning och svensk lokal tid/fullständiga ID. 8C.1 är skrivfri presentation ovanpå 8C:s funktionella bevis. |

Ingen sammanräkning av alla delgrupper till en ny total-PASS: flera är återanvända eller överlappande. Full gemensam regression/Next-build återstår. Lokala SQL-prov använder syntetisk Auth/SDK/sidram och huvudsakligen Storage-metadata utan faktiska filbytes. Hosted Auth/PostgREST/Storage, Deno/CDN-distribution, full skatte-/uttags-/SIE-/årsslutskedja och crashprov är inte generellt verifierade. Uttagsunderlag med saknade täckningsfakta ska fortsätta neka rekommendation; det är inte ett nytt påvisat fel. Stripe Checkout/portal/webhooks är tidigare accepterad begränsning. KAN-126:s fulla appåterställning och oberoende reservåtkomst är fortfarande oprövade. Historiska lintfynd betyder att full lint-PASS inte får påstås.

## Konkret testuppföljning inför 9C

| Fil/fixture | Belagt hinder och minsta framtida anpassning |
|---|---|
| `scripts/test-economic-action.mjs` | 7B körde 25 textgrupper, därefter importfel: esbuild transform + data-URL löser inte nya relativa granskningsimporter i `standardBookingAttempt`. Bygg faktisk modul med korrekt lokal importupplösning och bibehållen syntetisk transportgräns; behåll verkliga handlerassertions. |
| `scripts/test-economic-action-invoice-browser.mjs` | Äldre servicemock saknar `getCustomerInvoiceReviewReceipt`, `previewCustomerInvoiceReview`, `previewCustomerInvoiceReceivables`. Lägg korrekta syntetiska plan-/kvittokontrakt och uppdatera äldre direktbetalningsselektorer till godkänt granskningssteg. Behåll väntan, dubbelklick, förlorat svar och efterföljande läsfel. |
| `scripts/test-invoice-result-copy.mjs`, `tests/fixtures/actionRemaining.mjs` | Samma saknade exporter via äldre invoiceService. Registrering/redigering ska fortsatt sakna VER; faktisk bokföring ska behålla det även efter återhämtning. Anpassa granskningssteg utan att ta bort assertions. |
| `scripts/test-result-notices.mjs`, `tests/fixtures/resultNoticeContracts.json` | Fryst före-7B-referens motsvarar inte fem uttryckligen ändrade föräldrar i 7C, och 7D ändrade därefter innehåll i page/fakturapanel. Granska exakt delta mot `confirmationWrites.json`, 7C:s skrivpayloadbevis och 7D:s bevarandebevis. Bevara originalreferensen separat; ingen allmän hashuppdatering eller bypass. Vilka senare kontraktuttryck som faktiskt ändrats fastställs före ändring. |
| Äldre skuldpanel-/profilbreddprov | **Löst:** [5R.1](../KAN-153-5R/5R1.md) har 40/40 breda panelgrupper; [5V.3](../KAN-153-5V/5V3-FINAL-COMPLETION.md) har hela profil-/SIE-provet PASS. Återanvänd dessa versioner. Chromium-/statusselektor-/profilknappsproblemen är inte kvarstående produktfel. |

Övriga äldre fixtures genomgår bara riktad kompatibilitetsbedömning när ett konkret import-/kontraktsfel uppstår. Inga gamla DB-installations-/prepare-/seed-/reparationsverktyg omkörs. Nya tester skriver unika artefaktkataloger, bevarar äldre fixtures och får inte utlösa nätverk/verklig bokföring genom en saknad mock.

## Migrationer och versionskompatibilitet

Installationsordningen är de 20 exakta versionerna i [migrations.csv](migrations.csv), efter verifierade redan installerade förutsättningar. KAN-128:s bilagehistorik, befintliga faktura-/inventarie-/moms-/årsgränser och KAN-145:s rättighetsskydd måste finnas. Notera särskilt 3E → 3F.1; ordinary → periodized → foreign → asset; invoice → receivable; supplier → event-binding; VAT → native-receipt-guard; correction → source-guard → SIE-undo → aliases; asset-status → profile-context. Årsavskrivningssteget ligger före statusstegen i versionsordningen. Alla mellanliggande patchar ingår; inte enbart den senaste filen per flöde.

**Gemensam installation är en kvarstående verifieringslucka:** `coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/setup.json` anger `adminProtocolInstalled:false`. Adminprotokollet provades separat i 2D.1:s DB. Ingen slutsats om alla 20 migrationers samverkan kan dras av att de senare 19 fungerar i 5D-kedjan. Befintlig 5D-DB får inte retroaktivt byggas om/resetas. 9C måste namnge en uttryckligen godkänd isolerad metod/mål för gemensam installationskontroll; skapande av annan DB är inte förhandsgodkänt. Kontrollera även officiell migrationsversionsregistrering, inte bara att SQL-definitioner finns.

Inför respektive hosted mål: läs aktuell migrationsledger, `pg_get_functiondef`, constraints, index, triggers, RLS/grants och effektiv EXECUTE inklusive PUBLIC/rollarv; jämför med varje stegs förväntade förbild. KAN-145:s tre metadatafunktioners skydd och KAN-122/124:s migrationslås bevaras. Produktions-/Staginghistorikens daterade KAN-146-avvikelser får inte döljas med `--include-all`, repair eller återspelning av historiska/baselinefiler. Vid drift/förbildsavvikelse stoppas planen och skillnaden utreds före ett nytt exakt GO. Dessa mål har inte anslutits i 9A.

Nya klientskrivningar kräver den nya serverkedjan. Gamla fakturaklienter utan nyckel nekas av nya RPC:er; informera om omladdning och bevara gamla lokala försök. Gamla 3D-köp och rättelse-/årslåsversioner har avgränsad kompatibilitet enligt 3E/3F.1/5U; det är inte generell rätt att rulla tillbaka klienten. Gamla inventarieavslut nekas efter återaktivering. Nytt Adminprotokoll nekar legacyanrop. Kartlägg gamla flikar/in-flight-anrop före migrering; frontendunderhåll ensamt stoppar inte Edge-/webhookvägar.

## KAN-124, manifest och slutregression

Nuvarande fasta referens är produktcommit `74af580db7f8367848c71a8c220d64c52e65fc0c`, 358 basfiler enligt [PRODUCT-INTEGRITY](../../PRODUCT-INTEGRITY.md). Kontrollkod/register är oförändrade och registret lästes som `{}`. Koden tillåter kandidatändringar i src/config, men **inte supabase/SQL/Edge**. Därför kan inget giltigt heltäckande KAN-153-v2-manifest skapas med dagens metod. Detta är ett processberoende, inte ett skäl att utesluta serverändringarna eller sänka kontrollen.

9B ska förbereda och få separat godkänt en avgränsad integritetsmetod som binder hela SQL-/Edge-diffen, bibehåller fasta baser och alla migrationslås och provar okända/saknade/ändrade filer, manipulerad bas, radslut, återkallande och utgångna godkännanden. Ingen automatisk permanent referens eller undantagslista. Vilken kontrolländring som behövs är inte beslutad här.

Efter 9C:s godkända testanpassningar fryser 9D.1 exakta produkt-/server-/SQL-/konfigurationsbytes och hela supportinventeringen (även oförändrade kontroll-/test-/fixturfiler), exakt arbetsbas/fast integritetsbas, före-/efterhashar, migrationsordning och beviskopplingar. Bevara råbytes före eventuell Git-radslutsnormalisering; varje förändring kräver ny granskning. 9A:s inventeringsfiler ersätter inte detta manifest.

9D.2 kräver uttryckligt GO för manifesthash, konkret körplan/mål och godkännandefönster högst 24 timmar; ingen automatisk förnyelse. Verifiera bundna bytes före/efter, kör ordinarie säker regression inklusive KAN-124/NE-UX/KAN-141 via den godkända metoden, TypeScript, build och nödvändiga riktade kontroller på fryst slutkandidat. Full lint och kända oförändrade anmärkningar redovisas sanningsenligt. DB-/writeprov har eget exakt miljö-/operationsgodkännande; paketnamnet ”säker regression” ersätter inte genomgång av vilka processer/anslutningar den faktiskt startar. Återkalla kandidatgodkännandet vid avslut/stopp och visa avslag. Delprov redovisas en gång med giltig versionsbindning; tidigare lokala bevis återanvänds där inga relevanta bytes ändrats.

Slutkedjans minimala bokföringschecklista, inför både Staging och Production: representativa granskade köp/fakturor/fordran/betalning, moms, rättelse/SIE/avskrivning och status där berört; kontrollera journal, momsperiod/rapport, NE/resultat/balans, dashboard/uttagsgrind, fakturastatus/årsskifte, lås och relevant återhämtning. I Staging används bara separat godkända syntetiska användare/data. I Production återanvänds godkända Stagingbevis och görs läsande kontroll av exakt leverans/identifierat underlag; ingen ny bokföring, radering, årslåsning eller deklarationsmarkering utan särskilt GO. Skrivfria presentationsändringar motiverar inte egna nya ekonomiska helkedjor.

## Publicering och återställning per miljö

| Grind | Staging | Production |
|---|---|---|
| Före GO | Exakt commit-/migrations-/Edge-kandidat, lokala resultat och återstående gränser; verifiera Supabase `fzxqiqenqjzhlyxxpvhg`, Vercel Preview/branch staging/projekt/team enligt AGENTS. | Pontus Stagingacceptans, exakt godkänt commitset och full kompatibilitetsbedömning; verifiera Supabase `wbaxmuvudpnkvuliicuy` och main/Production. |
| Återställningspunkt | Läs och spara exakta tidigare klient-/Edge-versioner och relevanta DB-definitioner/ACL/ledger; bevara syntetiska data/bevis. Ingen reset. | Samma, plus verifierad aktuell backup, komponenter/ålder/återställningsåtkomst. Den gamla backupkvittensen från KAN-152 är inte aktuell driftgaranti; KAN-126:s praktiska begränsningar måste vara kända vid beslut. |
| Säker installationsordning | Separat godkänd och **verifierad** server-ingresspärr/dränering för gamla delete-user-körningar; exakt CLI-migrationskedja med Admin false; nytt Edge-protokoll; ny klient. Planen är stoppad tills en faktisk fungerande ingress-/dräneringsmekanism visats. | Samma ordning efter separat exakt DB-/Edge-/push/deploy-GO. Gamla Edge-körningar får inte påverka Stripe/Storage före nekad gammal RPC. Flagga false i nya DB-funktionen stoppar inte redan startad gammal Edge-kod. |
| Git/deploy | Bara staging push efter GO. READY på rätt SHA; etablerad aliashelper inom stående aliasmandat, jämför alla alias före/efter. Rätt faktisk klient, Stagingdata och fonter utan testmock. | Bara main, fast-forward till exakt accepterad kandidat; ingen force-push. Verifiera Production-SHA, miljö, faktisk klient och kort skrivfri smoke. Synkronisera staging/main enligt separat godkänt releaseinnehåll. |
| Acceptans | Hosted Auth/RPC/RLS/privata bilagor/Edge och integrationschecklista med separat godkända syntetiska prov; Pontus accepterar. Adminverkställighet fortsatt av. | Ingen automatiserad kunddataskrivning; ovanstående läsande releasekontroll och explicit acceptans. Adminverkställighet fortsatt av. |
| Avbrott/återställning | Stoppa berörda skrivvägar och behåll operationer/kvitton. Vid misslyckad SQL-transaktion: styrk rollback/ledger, gör inte automatisk omkörning. Vid delvis installerad kedja: rapportera exakt sista version, använd separat godkänd framåträttning. | Samma. Enbart verifierat kompatibel äldre klient/Edge får återställas. Aldrig gammal oskyddad Adminväg, blind down-migration eller dataradering. Ny historik/kvittotyper/reaktiveringar kan göra äldre kod olämplig. DB-/Auth-/Storage-restore kräver nytt avgränsat beslut; återinför inte gamla ekonomiska underlag ovanpå nya. |

**Adminaktivering är en separat leveransgrind per miljö:** installation av tabeller/Edge/klient ger ingen rätt att sätta `admin_deletion_settings.enabled=true`. Verifiera mål, flagga false, gamla exekveringars dränering, 33 räknare, behörigheter, drift-/statushantering och kvarstående KAN-127-risker först. KAN-153 saknar skrivfrysning över alla tjänster, kompensation och säker automatisk återupptagning. Storage kan påverkas före senare DB-avslag; samtidiga externa ändringar är inte uteslutna. Därför är 9H ingen tidsbokad aktivering: separat riskbeslut och exakt miljö-/operations-GO måste finnas, annars förblir funktionen av. KAN-127 återupptas inte genom denna plan. Redan reserverade/oklara operationer kan inte anses stoppade enbart av flagga false; ingress/dränering/status måste bevaras, aldrig automatisk upplåsning eller purge.

## Föreslagna nästa beslut

| Etapp | Separat GO ska ange | Leverans innan nästa grind |
|---|---|---|
| 9B | Integritetsförfarandets exakta ändrings-/provomfattning; ingen referensövergång | Granskningsbar metod för SQL/Edge, oförsvagade skydd och mekanismbevis |
| 9C | Namngivna testanpassningar och exakt godkänd isolerad miljö/operation för migrationssamverkan | Reparerade fixtures utan försvagade assertions; kompatibilitets- och samverkansbevis; inga gamla fixtures resetade |
| 9D.1 | Frysning och framtagning av fullständigt kandidatmanifest | Exakt manifesthash, kontrollkod och körplan för Pontus granskning; inget självutfärdat godkännande |
| 9D.2 | Exakt hash, högst 24 timmar och namngiven slutregression/mål | Fryst slutkandidats gröna relevanta kontroller eller tydligt stopp; återkallat godkännande |
| 9E | Exakta lokala commitfiler och separat permanent referensövergång | Verifierat Git-träd/radslut, bevarade skydd/migrationslås och positiva/negativa prov; inget push |
| 9F | Exakt Staging migration/Edge/push/deploy, ingress/dränering och syntetiska prov | Verifierad stagingalias/SHA/DB/klient och Pontus acceptans; Admin false |
| 9G | Exakt accepterad Production release, DB/Edge-operationer och återställningsberedskap | Verifierad Productionleverans/skrivfri smoke; Admin false |
| 9H | Separat Admin-riskbeslut samt mål och aktivering/prov; ingen automatisk koppling till 9G | Antingen fortsatt avstängt eller uttryckligen accepterad separat aktivering per miljö; KAN-127 förblir pausat utan eget GO |

Ingen etapp ovan har startats. 9A ändrar endast dokumentation. Inga testskript, installationer, DB-anslutningar, commits, pushar, deploymenter eller Jira-mutationer har gjorts. Adminflaggan har inte lästs på nytt eller ändrats.
