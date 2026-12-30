# KAN-153 9C.1 – skrivskyddad migrationsanalys

**PASS för orsaksanalysen. 9C är fortsatt PARTIAL; ingen rättning har gjorts.**
Projektledaren har accepterat 9C-rapportens PARTIAL och gett enbart läsande GO.
Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller:
korrekta, begripliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Rotorsak och risk för Jessika

Stoppet gäller **funktionsdefinitionens radslut**, inte en konstaterad skillnad
i ekonomiska regler. Migration 8 använder en exakt förbild från den äldre lokala
5D-utvecklingsdatabasen. Den definitionen är LF-formaterad. Nuvarande råa
3E-migrationsfil återskapar samma funktion med blandade LF/CRLF-radslut.
Säkerhetsspärren upptäcker därför korrekt olika bytes och stoppar installationen.
Att delstegen fungerade var för sig bevisade inte att deras råa filer gick att
installera som en sammanhängande kedja. Ingen felaktig bokföring har påvisats.

Det finns ingen grund att flytta migrationer, lägga till ekonomiska
förutsättningar eller ändra moms-/belopps-/låsregler för detta stopp. Vi ska inte
byta hash för att få grönt. Den föreslagna avgränsade rättningen nedan återställer
en redan verifierad exakt funktionsrepresentation och behåller den befintliga spärren.

## Exakt stopp och trevägsjämförelse

Fil: `supabase/migrations/20261227070314_kan153_invoice_review.sql`, **rad 7**.
Kontrollen är `md5(pg_get_functiondef(...))` för
`public.create_customer_invoice_atomic_core_kan153_3e(jsonb)` och kräver
`8603e15dc0ecc7e0b3fe41fb58285191`.

| Förbild | MD5 | CR-tecken | Resultat |
|---|---|---:|---|
| Installerad i OID 116922 | `f23573e704d2a16f5218585954b54397` | 131 | Matchar exakt kroppen i rå 3E-migration |
| Sparat 3E-original, enbart avsett funktionsnamn ändrat till privat kärna | `f23573e704d2a16f5218585954b54397` | 131 | Byteidentiskt med installerad hel definition |
| Sparad förbild från 5N-förberedelsen, databas OID 111848 | `8603e15dc0ecc7e0b3fe41fb58285191` | 0 | Matchar exakt migration 8:s hashkrav |

När **endast de 131 CR-tecknen** tas bort blir hela installerade definitionen
byteidentisk med den förväntade. Alla 131 är CR före LF och ligger utanför
SQL-strängar, citerade identifierare och interna dollarsträngar. Inga tecken i
värden/textliteraler behöver ändras. Funktionshuvud, avslut, säkerhetsläge,
search_path, signatur och sparad ACL är lika; ACL är `{postgres=X/postgres}`.
Lås, valideringar, beräkningar, årskontroll, INSERT och returvärden är samma.
MD5-fältet i det historiska underlaget har räknats om från dess faktiska
definition och stämmer: det är inte ett fel i hashberäkningen.

De övriga **nio av tio** funktionskraven i migration 8 matchar nuvarande
installerade definitioner. Det tidigare 3E-originalet är ursprung till den
felande registreringskärnan; andra 3E-kärnor har avsedda replayanpassningar och
ska inte generellt ersättas med sina äldre original.

Exakta definitioner, UTF-8-råhashar, CR-positioner och ACL finns i
[trevägsjämförelsen](complete/three-way-comparison.json),
[CR-kontexterna](cr-contexts.json) och [slutsatskvittot](conclusion.json).

## Hur avvikelsen kunde uppstå

- 3E:s generator `scripts/prepare-kan153-3e-migration.mjs` skriver uttryckligen
  LF via `replaceAll('\r\n','\n')`. Dess historiska `--check` jämför också efter
  LF-normalisering och bevisar därför inte råbyteidentitet. Verktyget har **inte**
  körts eller ändrats i 9C.1.
- Nuvarande 3E-fil har 309 CR och 1 464 LF. Exakt samma råhash finns i de sparade
  5J-, 5L- och 5L.1-förekopiorna, alltså före 9A/9B/9C:
  `6b0465c7a20254882329403c2414cafe4ec2d9fe19a8239287cbce569c1ab762`.
  Nuvarande råfilens felande funktionskropp matchar exakt dagens installerade kropp.
- 5N-generatorn `scripts/build-kan153-5n-migration.mjs` tar däremot `f.md5`
  direkt från 5N:s sparade `functions-before.json`. Tillhörande `identity.json`
  identifierar den tidigare 5D-databasen, OID 111848. Där hade kärnan redan LF-form.
- Versionsordningen är korrekt: 3E är migration 2, dess registreringskärna
  ersätts inte i migration 3–7, och sju versioner är registrerade. Adminprotokollet
  ändrar raderingsfunktioner, inte denna fakturakärna. Ingen saknad ekonomisk
  förutsättning förklarar de bevisade 131 radslutsskillnaderna.

**Belagt:** olika radslutsrepresentation mellan rå migrationskedja och den äldre
utvecklingsdatabas som gav senare förbildskravet. **Inte belagt:** exakt vilket
verktyg/ögonblick som återinförde CR i arbetsfilen. Vi tillskriver inte Git,
psql, CLI eller schemaexport en specifik ändring utan sådant bevis.
Det tidigare CR-stoppet före migration 6 i 9C är ett separat redan dokumenterat
exempel; det har inte rättats igen och ingen sådan ny ändring ingår här.

## Efterföljande migrationers förbildskrav

Samtliga 20 migrationsfiler lästes. De innehåller totalt **47 uttryckliga
funktionsförbildskrav**: råa MD5, CR-normaliserade MD5 eller fulla literala
definitioner. Efter migration 8 finns **23** sådana krav:

| Omfattning | Läsande resultat |
|---|---|
| 17 förbilder som finns installerade | Alla matchar exakt de berörda senare kraven; sex av dessa är migration 18:s fullständiga definitionsjämförelser. |
| Sex funktioner som skapas först av ännu oinstallerade steg | Föregående SQL-kropp matchar byteexakt respektive sparad förväntad förbild. Parametrar, returtyp, språk, volatilitet, SECURITY och search_path jämfördes; hela definitionens hash med den dokumenterade PostgreSQL-metadatan stämmer. Ingen ytterligare CR-avvikelse påvisad. |
| Migration 19–20 | Har inga motsvarande bokstavliga funktionsförbildshashar/fulldefinitionskrav att jämföra. Deras installation/beteende är inte provat här. |

De sex statiska fallen är `customer_invoice_review_plan_v1`,
`confirm_customer_invoice_review`, `supplier_year_end_review_plan_v1`,
`confirm_vat_action_review`, `correction_review_plan_v1`, `sie_undo_plan_v1`
vid inträdet till migration 9, 11, 13, 15 respektive 17. Äldre patchförbilder
återfanns i sparade event-binding/native-guard/source-guard/plan-aliases-kvitton.
Fyra ytterligare jämförelser av redan installerade föregående skrivare ger
sammanlagt tio kontrollerade huvud-/kroppspar, utan att dubbelräknas till 23.

[Komplett kravlista och proveniens](complete/preconditions.json),
[migrationsinventering](complete/migration-inventory.json),
[historiska indata](complete/historical-inputs.json).
**Detta är inte en SQL-installation eller garanti att övriga strukturella
förutsättningar och körningar passerar.** De återstående 13 migrationerna
har inte körts, inte heller transaktioner, bokningar, återhämtning eller tester.

## Minsta säkra föreslagna rättning – kräver separat GO

1. Behåll de 20 nuvarande migrationsfilerna, deras råhashar och migration 8:s
   hashkrav oförändrade. Skapa efter separat GO **en liten ny migrationsfil i
   versionsluckan efter installerat steg 7 och före steg 8**. Den blir ett nytt,
   uttryckligen granskat steg; ingen historisk migration skrivs om/repareras.
2. Spärra rättningen till den exakt identifierade funktionen och den belagda
   ingångsdefinitionen `f23573e704d2a16f5218585954b54397`, med full källbindning.
   Återställ enbart den redan granskade LF-definitionen från 5N-underlaget.
   Inga generella normaliseringsundantag, nya godkända hashar för andra funktioner
   eller tolerans för okända definitioner. Avvikande mål/förbild ska stoppa.
3. Kontrollera efteråt full definition och befintligt krav
   `8603e15dc0ecc7e0b3fe41fb58285191`, samma ägare/ACL/effektiva rättigheter,
   SECURITY/search_path/signatur samt oförändrade RLS, triggers, lås,
   försöks-/kvittoskydd och ekonomiska uttryck. Inga användarrader ändras.
4. Prova rättningen rollback-bundet och därefter, endast med exakt lokalt GO,
   via officiell ledgerbevarande installation i den bevarade 9C-databasen.
   Fortsätt sedan kedjan i korrekt ordning med Admin false. Bevara samtliga
   tidigare steg/kvitton och gör nödvändiga riktade samverkansprov; ingen reset.
   Annat redan migrerat mål kräver egen förbilds-/ledgerbedömning, inte generell
   `--include-all`, repair eller återspelning.
5. Den nya filen ändrar framtida kandidatens migrationsantal/ordning till 21.
   Den och nya bevis måste granskas/bindas i ett framtida exakt manifest.
   KAN-124/V3:s fasta baser och migrationslås behålls. Ingen kandidat eller
   permanent referensövergång följer av denna analys.

Ingen SQL-fil eller faktisk rättning har förberetts/installerats i 9C.1.
Förslaget ändrar representationen i den enda kända funktionen och håller fast vid
dagens integritetskrav; det byter inte en hash enbart för att passera spärren.

## Skrivskydd, bevarande och faktisk leverans

Enda DB-anslutningen var till samma lokala OID **116922**, namn/markör enligt
9C. Varje läsning kördes med `default_transaction_read_only=on`, uttrycklig
`BEGIN READ ONLY` och SELECT-baserad kontroll av namn, adress, port, OID,
markör, PG17, postgres och avsaknad av främmande server/subscription. Inga
installations-/testverktyg importerades/kördes; befintlig lokalklient användes
utan att credentialinnehåll lästes, kopierades eller hashades.

[Databas före](complete/database-before.json) och [efter](complete/database-after.json)
är identiska för funktioner/ACL/ägare, ledger med SQL, RLS/grants, policies,
constraints, index, triggers, Adminflagga och kontrollerade radantal. **Sju
ledger-versioner kvar, Admin false, noll Auth-/bokföringsrader.**

[Bevarandekontroll](preservation-after.json) omfattar 789 tidigare käll-/bevisfiler,
inklusive hela 9C-rapporten och dess verifieringsbindningar. Bara
`PROJECT_STATE.md` uppdateras av dessa. Alla tidigare bevis, databaser och
9C:s partiella installationsläge bevaras. Första analysomgångens filer och
`analyze-initial.mjs` finns kvar; `complete/` och `explain.mjs` kompletterar
analysen. Dessa är enbart läsande dokumentationsverktyg, inte nya produkt-/testflöden.

Checkout/branch: `C:\Users\Familjedator\Desktop\Sololedger-NY`,
`codex/KAN-153-admin-delete-safety`; HEAD fortsatt
`e714b5bab647080ae79597deb29ac45347efef02`. Jira lästes (Task/To Do/ej tilldelad),
inte ändrat. Inget staged, produkt-/migrations-/teständring, DB-skrivning,
full regression, Staging-/Productionanslutning, kandidataktivering, commit,
push eller publicering. Äldre 9C-handleranpassning förblir ofärdig och orörd.
Adminflaggan förblir avstängd; KAN-127 pausat.

**Nästa: invänta separat GO för exakt rättning. 9D.1 är inte startad.**
