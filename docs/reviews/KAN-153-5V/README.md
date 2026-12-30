**Senare status 5V.3:** Projektledaren har godkänt 5V.2:s ekonomiska flöden och dialogutformning inom praktiskt verifierad omfattning. Filval, importkvitto och det äldre profilbreddprovet har kompletterats. [Aktuell rapport, provvy 3190 och bevis](5V3-FINAL-COMPLETION.md). Tidigare 5V.2-underlag nedan bevaras som historiskt prov-/leveransunderlag.

# KAN-153 5V.2 – lokal SIE-granskning

**Lokal implementation enligt godkänt [5V.1-kontrakt](5V1-TECHNICAL-CONTRACT.md). Invänta produktägarens visuella godkännande och separat GO.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte. 5U.1–5U.3 är slutgodkända enligt aktuellt mandat och omprövas inte.

## Praktiskt prov

**[Öppna slutlig provvy på 3188](http://127.0.0.1:3188/)**. Välj ett nytt provföretag för varje omgång. Tidigare provföretag och vyer bevaras. Alla uppgifter är syntetiska.

1. Välj **Nytt prov: import**, **Hämta syntetisk SIE-fil**, sedan **Öppna SIE-import** och välj den hämtade filen. Kontrollera **en vanlig verifikation plus en separat teknisk IB-verifikation**. IB på 01/01/2026 visar debet 1930: 1 200, kredit 2010: 1 000, en nollrad och **tillagd 2019-bryggrad kredit 200**. Debet/kredit är vardera 1 200. Expandera importerade verifikationer: köp 10/02/2026, debet 5420/kredit 1930: 100. Prova **Välj annan fil** och stängning innan import; detta bokför inte.
2. Importera samma originalfil. Kvitto/historik visar en importerad vanlig verifikation och separat IB. Original och journalrader kan öppnas under **Bokförda original och rättelser**. Ett nytt försök med samma fil ska stoppas av befintligt dubblettskydd; dubbletten är inte ett nytt exakt framgångskvitto.
3. Välj **Granska ångring**, alternativt **Nytt prov: ångring**. Kontrollera **två** rättelseverifikationer, original-VER, datum, separata debet-/kredittotaler, spegelvänd IB inklusive 2019 samt programvaruköpet. Rättelsedatum är serverns senare av dagens datum och respektive originaldatum; inget fritt datumval tillkommer. **Avbryt** eller Escape ger ingen rättelse. Bekräfta först efter granskning: totalt fyra verifikationer, två bevarade original och två rättelser. Ångringsknappen försvinner; beskedet identifierar båda rättelselänkarna.
4. Prova mobilbredd, scroll och expanderbara originalrader/kontofakta. **Nytt prov: större paket** innehåller 20 vanliga original plus en IB; samtliga 21 rättelser kan granskas. Inga rader kapas. Åtgärdsfältet ligger utanför ångringsdialogens scroller; importens åtgärdsfält är sticky.

Fil finns även lokalt som [syntetisk-sie-2026.se](syntetisk-sie-2026.se). Vid denna verifiering var SQL-serverdatum 28/12/2026. Datumet är inte hårdkodat i produkten.

Provvyn direktanvänder produktens parser, `SieImportModal`, filtransport, `createSieImportHandler`, de två SIE-handlers som extraheras från `ProfileSettings`, granskningsdialoger, profil-/tokenkontroll, beständigt försöksflöde och faktisk isolerad PostgreSQL. Auth, transportadapter och omgivande sidram är syntetiska; abonnemanget visas som betalt. Den fulla `ProfileSettings`-komponenten har dessutom ett separat riktat presentationsprov. Inga externa webbanrop eller riktiga kunduppgifter används. Artefakt/HTML och produktkällor binds med sparade avtryck i `coverage/kan153-5V/preview-8b3e8b4f-8d4a-4145-9017-e67bdf3327b9/`.

## Implementerat kontrakt

### Import, klass B

Den strikta parsern, den kanoniska dubblettnyckeln, `buildSieImportPayload`, serverhandlern, registrerings-/import-RPC:erna, inputkvittots livslängd, företags-/årsspärrar och ekonomiska regler är oförändrade. Klienten skickar fortfarande **endast originalfilen**. Kontrollerad profilgeneration och pinnat verifierat token binder aktuell ägare; modalens nyckel byts vid profilgeneration/ägarbyte.

`sieOpeningReview` är ren presentationsmetadata för redan parsade belopp: samma befintliga IB-/RES-villkor, med decimalberäkning som motsvarar SQL NUMERIC och dess tvådecimalslagring. Den godkänner inga nya filer och producerar ingen skrivpayload. Parserns befintliga acceptans/tolerans ändras inte. `SieOpeningBalanceReview` skiljer normalantal från tekniskt IB-VER och märker tillagd brygga separat från en ursprunglig 2019-rad. `SieVerificationReview` gör alla vanliga original/raddatum, kontonamn, texter och totalsummor åtkomliga. Namn från kontohjälpen markeras i IB-vyn. Personalrelaterade konton får kontrollmeddelande utan någon ny personal-/skattebehandling.

### Ångring, klass C

Två nya migrationer skapades med officiella Supabase CLI och har **endast** installerats i den tidigare godkända isolerade 5D-databasen:

- `20261228082131_kan153_sie_undo_review.sql`: åtta avgränsade funktioner, befintlig native-wrapper och två smala utökningar av kvittotabellens CHECK. Ingen ny tabell, transaktionskälla, trigger, RLS-policy eller generell bokningsmotor.
- `20261228082406_kan153_sie_undo_plan_aliases.sql`: rättar PL/pgSQL-aliasernas namnkonflikt i den nya planfunktionen. Den första lokalt installerade migrationen skrevs inte om. Ingen ekonomisk regeländring.

`preview_sie_undo_review(uuid)` är STABLE/skrivfri. Privat fakta-/planfunktion återanvänder native-kärnans fullbatch-, journal-, KAN-71-, moms- och årskontroller. Planen omfattar samtliga original, originaljournaler, datum, NE-/rättelse-/period-/årsfakta och frånvaro, inklusive modern och befintligt definierad legacy-IB. Inga nummer, reservationer eller kvitton skapas av preview.

`confirm_sie_undo_review` tar exklusiv **befintlig årsgräns först**, sedan ägar-/försöksnyckellås. Kärnans native moms-/batch-/transaktions-/journallås och omläsningar behålls. Hela planen jämförs **inne i kärnan efter låsen, före första nummer och skrivning**. Samma privata serverradbyggare används för visad spegeljournal och faktiskt skrivna journaler. Klientens rader skrivs aldrig direkt. 5U:s fem befintliga faktavakter omfattar samtidiga tillägg/förändringar/frånvaro; batchmetadata skyddas av batchradlåset.

Originalen, `greatest(current_date, original.date)`, rättelsens raddatum, amount/type/vat, källor, batch-/VER-kopplingar, KAN-71 och momsfri årskorsning är oförändrade. Native `undo_sie_import_atomic(uuid)` behåller signatur, ACL och resultatform. Äldre ångringar får inte retroaktivt tillskrivas ett nytt försök.

Ny typ `sie_undo_review` återanvänder `standard_booking_idempotency` och gemensam ägar-/nyckelunikhet. Hela framgångspaketet och exakt request sparas atomiskt. Kontrollerat avslag sparas efter full ekonomisk rollback. Transport-/deadlock-/serialiseringsfel förblir okända. `resolve_sie_undo_review` returnerar samma kvitto eller avslutar samma nyckel utan bokföring; sen sändning kan därefter inte genomföra ekonomin. Ingen ändring av 3F.1:s äldre reservationer, terminaltrigger eller återhämtningskontrakt.

`useSieUndoReview` sparar exakt plan före sändning under avvisande Web Lock. Okänt försök spärrar ny ångring; återhämtning sänder ingen ekonomi igen. Obundet/ofullständigt svar accepteras inte. Ägarbyte maskerar sena resultat. Framgång behålls vid efterföljande lagrings-/rapportläsfel; serverns kvittobundna ångringstid visas i historiken. Grön kompakt dialog, säkert Avbryt-fokus, namngivna spegelrader, originalsamband, årspåverkan och fördjupning återanvänder godkända mönster från 5U.3. En annan fliks okända försök spärrar även en redan öppen bekräftelse.

## Ekonomiska referenser och prov

Före ändring importerades fem separata kohorter med faktisk parser och native serverimport: inget IB, balanserat IB med RES, brygga kredit, brygga debet samt ursprunglig 2019 plus separat brygga/nollrader. Native ångring kördes rollbackbundet. Efter SQL-komplettering jämfördes original, journaler, batchstatus och saldon exakt; granskad och native ångring gav samma normaliserade ekonomi.

| Bevis | Nya riktade resultat |
|---|---|
| `reference-85ec985d-a8bb-4606-aed7-346b95e98a61/result.json` → `reference-a4c1c727-6091-4d88-bf2e-bd6d87c83b65/result.json` | Fem exakt lika före-/efterreferenser. |
| `opening-6a3bd8ab-307c-47f4-9493-cb3d7e0eba74/result.json` | Elva grupper: faktisk SQL mot presentation, båda bryggriktningar, ursprunglig 2019, nollrader, 0,005-gräns, fler decimaler/avrundning och dubblett utan nya journaler/nummer. |
| `review-bacd6ffa-e058-4768-bd6c-ca3e566d41b3/result.json` | 30 grupper: skrivfri preview, full paket-/radparitet, blandade journal-/framtida datum, legacy-IB, ändrad journal/original/NE/period/batch/mängd, årslås, sista-verifikationens rollback, exakt replay/resolve, främmande ägare, native undone utan falsk attribution, KAN-71 och effektiva grants. |
| `concurrency-ee2fbf57-1bb7-4bf2-bb13-4763210e5130/result.json` | 17 faktiska tvåsessionsfall: samma/annan nyckel, native ångring, väntande ändring/tillägg av journal/original/NE/momsperiod/årslås och batchmetadata; omvänd låsordning stoppar skribenten före bindande fakta kan ändras. |
| `integration-1b4e984f-b798-454a-8d3e-ae888c2a02ce/result.json` | Tre sammanhängande ekonomi-/rapportgrupper plus rollbackbunden raderingslivscykel. Faktisk journal/års- och kumulativa saldon, moms/NE/dashboard/uttagskontext och verklig SIE-export på SQL-lästa data. |
| `contract-1524d940-eee6-459a-8bc2-b4197565f84e/result.json` | 38 modellkontroller: exakta/avvikande kvitton, lagring, Web Lock, terminal återhämtning, token-/profilgeneration och endast originalfil i transporten. `npm run test:sie-review` ingår nu i säker domänregression; hela regressionen kördes inte. |

Samtliga relativa bevis ovan ligger under `coverage/kan153-5V/`. Slutliga browser-/bevarandevägar finns i `verification.json`.

Sammaårsprovet återför IB/brygga och rörelser till noll i kumulativ journal. Momsexemplet återför ingående moms 20 till noll. Vid momsfri import 2025 och ångring 2026 bevaras 2025 års bokföring; 2026 får den uttryckliga resultat-/balanseffekten. Uttagsunderlaget är fortsatt ofullständigt och ger **ingen uttagsrekommendation**. Fakturor/betalningsstatus får inga nya skrivningar. SIE-exporten bevarar original-/rättelsetexter och nya verifikationer; teknisk ursprungs-IB exporteras enligt befintlig IB-logik.

Aktuell parser/server/route/client-svit `test-sie-import.mjs` PASS; tidigare KAN-74:s gräns-/företags-/ettårs-/input-/IB-dubblettbevis och KAN-71:s godkända skydd återanvänds där oförändrade. Inga gamla DB-sviter som skapar/städar egna databaser har körts.

Slutlig källbunden browserkandidat omfattar dator/mobil 1440/390/320 px, komplett paket, säkert Avbryt/Enter, scroll/fokus, ändrat IB, förlorat svar, omladdning, avslut före sen sändning och 21 original. Separata återhämtningsprov omfattar två flikar, ägarbyte, lagringsfel före/efter commit, ofullständigt kvitto och rapportläsfel. Produktägarens visuella acceptans återstår.

TypeScript PASS. Tio nya/berörda produktmoduler har rena riktade lintresultat. `ProfileSettings` har samma åtta befintliga lintanmärkningar som sparad förekälla; inga nya. Det äldre breda profilpresentationsprovet stannade före SIE-delen eftersom det försöker klicka en redan inaktiv profilknapp från etapp 4. Ingen ny profildefekt konstaterades och det godkända profilflödet omprövades inte. Nytt riktat `--review-only`-prov av faktisk `ProfileSettings` passerar; 24 befintliga resultat-/dialoggrupper passerar efter anpassning till den nya SIE-dialogen. De gamla bevisfilerna bevaras; nya prov får egna kataloger.

## Miljö, bevarande och gränser

Exakt godkänt mål: `sololedger_kan153_5d_20261223_9eb8acbc`, **127.0.0.1:5432**, PostgreSQL 17/postgres, OID **111848**, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions. Identitetsvakt används per anslutning. Inget reset, ny databas eller verklig kunddata. Installationsverktyget ska inte omköras. Prep/katalog/data-/filmanifest: `coverage/kan153-5V/prepare-d0d35bcd-4096-49ef-8188-62a144a9e1c9/`.

Bevarandekontrollen omfattar tidigare data i 34 publika tabeller och 26 371 inventerade filer; endast uttryckligen berörda källor/prov/dokument får ändras. Alla 183 äldre funktions-ACL bevaras; bara native ångringswrapperns definition ändras. Importfunktionen och gamla rättelse-/års-/moms-/försöksfunktioner är oförändrade. Endast två kvitto-CHECK utökas; index/RLS/tabellgrants/triggers bevaras. Nya privata hjälpare saknar PUBLIC/anon/authenticated/service_role-EXECUTE. Faktisk atomisk dataradering tar bort nya kvitton/batcher/journaler i rollbackprov; Auth/Storage/adminradering har inte körts.

Ingen full regression/build, hosted Auth/PostgREST/Storage-verifiering, full skatte-/årsstängningskedja eller OS-crashprov. Stora verkliga paket som inte ryms i webbläsarens beständiga lagring stoppas före sändning; inga rader eller bindande fakta kapas för att få dem att passa. Hosted kompatibilitet och eventuell målmiljömigration kräver senare separat beslut och då aktuella målmiljödefinitioner. Förlorad ursprunglig försöksnyckel eller gamla okända native ångringar adopteras inte genom gissning.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt förblir okommitterat; inget staged, commit, push, publicering, Jira, Staging/Production eller worktreehantering. Adminflaggan orörd/inte aktiverad och ska förbli avstängd. **KAN-127 förblir pausat. Nästa steg är Pontus visuella kontroll och separat GO.**
