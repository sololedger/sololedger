# KAN-153 9C.2 – migrationsrättning och slutförd lokal 9C-verifiering

**PASS inom godkänd lokal omfattning. Inväntar projektledarens slutgodkännande
av 9C.** 9C.1 är godkänd enligt aktuellt GO. Produktmål och prioriteringar i
[AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för
Jessika, korrekt bokföring och spårbarhet först; Osäker → SoloLedger gissar inte.

## Exakt rättning och installation

Ny fil:
`supabase/migrations/20261225000000_kan153_invoice_registration_lf_preimage.sql`.
SHA-256: `2deab3c7e2dd2ccc6aaac6ca68c61e6c69e93bd6331237d82622ec1557ce0f40`.

CLI 2.120.0 skapade först den nya tomma filen med namnet
`20261229090637_kan153_invoice_registration_lf_preimage.sql`. Endast denna nya,
oinstallerade fil tilldelades sedan det av projektledaren godkända läget efter
`20261224120220` och före `20261227070314`. Ingen befintlig fil/version ändrades.
Proveniens och CLI-logg finns i [förberedelsekvittot](preparation.json).

Migrationen accepterar endast den exakt verifierade råa definitionen av
`create_customer_invoice_atomic_core_kan153_3e(jsonb)`, bunden med både MD5
`f23573e704d2a16f5218585954b54397` och SHA-256. Den kontrollerar även att
CR-borttagning ger **hela** den sparade godkända LF-definitionen. Därefter
återställs enbart denna definition, med oförändrad funktionell kod. Den nya
SQL-filen har enbart LF.

Funktionens OID och hela `pg_proc`-posten utom `prosrc` måste vara oförändrade
efteråt: ägare, ACL, argument, returtyp, SECURITY, search_path, volatilitet,
STRICT, parallellitet och övriga katalogegenskaper. Full efterdefinition samt
befintligt krav `8603e15dc0ecc7e0b3fe41fb58285191` verifieras i samma atomiska
steg. Inga grants, ekonomiska uttryck, lås, tabeller eller användarrader ändras.
[PostgreSQL 17:s CREATE FUNCTION-dokumentation](https://www.postgresql.org/docs/17/sql-createfunction.html)
användes som stöd; egenskaperna jämfördes dessutom faktiskt före/efter.

**Rollback-prov PASS**, med full återställning av funktioner och schema.
Ett avsiktligt felaktigt förbildsvärde nekades före DDL, med oförändrad databas
efter avbrottet. Detta var ett negativt mekanismprov, ingen ny produktavvikelse.

Först installerades endast rättningen via officiell CLI och verifierades.
Alla övriga funktioner, effektiva rättigheter och schemaegenskaper var då
exakt oförändrade. Därefter fortsatte CLI med återstående filer. **21/21
migrationer är registrerade med rätt versionsordning, namn och SQL-statements.**
De sju tidigare ledger-posterna och sedan rättningsposten bevarades exakt.
Ingen repair, `--include-all`, baslinjeomkörning eller äldre omkörning användes.
Alla **20 befintliga migrationsfiler och deras förbildskrav är byteoförändrade**.

Enda skrivmål: `sololedger_kan153_9c_20261229_0c4b6c76`,
**127.0.0.1:5432, OID 116922, PG17, postgres**, markör
`KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f`.
Namn/OID/adress/port/markör/PG-version och avsaknad av främmande server/
subscription kontrolleras på varje anslutning, samt **Adminflaggan false**.
CLI använder separat home/arbetskatalog och explicit lokal URL; ingen länkad
miljö eller credentials i kommandon. Befintlig klient/passfil används implicit.

Bevisrot: `coverage/kan153-9C2/169505ec-3de7-44f5-9943-bd1356271ee2/`:
`preparation.json`, `repair-preservation.json`, `repair-only-ledger.json`,
`complete-chain-ledger.json`, `migration-order.json`, `installation.json`,
fulla före-/efterdefinitioner, schema och CLI-loggar. Tidigare 9C/9C.1-bevis
är kvar och har inte skrivits över.

## Riktad samverkan på hela kedjan – åtta grupper PASS

Resultat:
`coverage/kan153-9C2/169505ec-3de7-44f5-9943-bd1356271ee2/integration-65b241b0-19c3-49d3-a59c-aa4d6ea65401/result.json`.

1. Verklig konkurrens mellan Admin-preview och granskad vanlig bokning, på två
   backend-PID:n. Faktisk väntan på advisory-årsgränslåset observerades innan
   Admin-transaktionen släpptes; därefter en bekräftad bokning.
2. Exakt återspelning av samma vanliga försök gav samma kvitto/transaktion,
   utan fler journalrader.
3. Rättad registreringskärna användes för faktisk granskad fakturaregistrering,
   betalning och återspelning efter simulerat tappat svar. Registrering gav
   ingen journal; betalningen och dess replay gav exakt en verifikation.
4. Annan syntetisk ägare kunde inte granska fakturan eller få dess journal.
5. Faktisk journal och delade rapportmotorer: moms fält 10 = **250**, fält 48 =
   **25**, NE R1 = **1 000**, R5 = **0**, R6 = **100**, dashboardintäkt =
   **1 000**, banksaldo = **1 125**. Oberoende beloppsförväntningar kvarstår.
6. Admins 33 räknare omfattar de tre nya försökskvittona. Reservation nekas med
   `ADMIN_DELETE_DISABLED`; ingen verkställighet/externt steg tillåts. Äldre
   radering nekas både av approllens EXECUTE-spärr och protokollkravet bakom den.
7. Syntetiskt årslås stoppar nytt underlag men tillåter exakt återhämtning av
   de redan bekräftade försöken, med samma transaktions-ID och utan dubbelbokning.
8. Återanvända definitioner från godkänd 8C-förberedelse jämfördes: 194 äldre
   funktioner finns kvar; 189 definitioner matchar rått. Tre skiljer endast i
   icke-literala CR-tecken, utan övrig text-/ACL-skillnad. Två avsedda ändringar
   är Adminprotokollets raderingsspärr och 8C:s utrustningsstatus. Alla övriga
   äldre ACL matchar; inga generella undantag introducerades.

[Separat CR-jämförelse](reference-cr-review.json) dokumenterar de tre äldre
representationsskillnaderna. Ingen ytterligare sådan funktion rättades.
Tidigare ekonomiska, SIE-, moms-, inventarie-, årsskiftes-, lås- och
återhämtningsbevis från etapp 1–8 återanvänds inom sina dokumenterade gränser.
Samtliga förbildskrav har nu också passerat vid verklig CLI-installation.
9C:s tidigare gröna 4/5/46-gruppers prov och 9B:s mekanismprov kördes inte om.

Tre nya syntetiska Auth-/profilidentiteter och deras cohort finns kvar i samma
provdatabas, inklusive en syntetisk admin. Ingen tidigare databas eller cohort
återställdes/raderades. Prov-Adminflaggan har **aldrig slagits på**.

Under framtagningen korrigerades tre fel i det nya provunderlaget, utan
produkt-/migrationsändring: konto 6110 ska enligt befintlig klassning kontrolleras
i R6, inte R5; approllen nekas äldre DELETE redan före funktionskroppen; en
återupptagen vanlig request måste återfå sin separat lagrade idempotensnyckel.
Gröna delgrupper återanvändes från sparade `progress-*.json`; ingen reseed/reset.
Journaler, kvitton och årslåset användes vidare med exakt identifierad cohort.
Inget nytt produktfel eller migrationsstopp uppstod efter rättningen.

## Äldre handlerprovet – alla assertions bevarade

**75/75 handler-/modellgrupper och 25/25 textgrupper PASS.** Slutliga resultat:

- `coverage/kan153-3B/handlers-2026-12-29T09-20-00.528Z/result.json`
- `coverage/kan153-3B1/wording-2026-12-29T09-19-57.714Z/result.json`

Verkliga aktuella handlerkroppar extraheras fortfarande ur produktkoden.
Ny explicit fixtur skiljer granskning från den efterföljande bekräftelsen och
kontrollerar noll skrivningar före den. Ingen automatisk bekräftelse i
review-start och ingen generell transport-/granskningsbypass. Giltiga
syntetiska profil-/fil-/plan-/kvittounderlag används. Saknade SDK-anrop nekas.

De två flöden som nu använder särskilda beständiga SIE-/årsavskrivningsutfall
provas med sina faktiska rena modeller och strikt parsade kvitton; den äldre
gemensamma tillståndsassertionen får en projektion av dessa verkliga utfall och
komponentens omläsningsvarning. Inga fabricerade framgångstillstånd ersätter dem.
Dubbelklick/väntan, fel, förlorat svar, läsfel, bibehållet kvitto och delresultat
är kvar i alla gamla scenarier.

[Assertionsinventeringen](handler-assertions.json) visar **18 ursprungliga
assertions kvar, noll borttagna**. Två uttryck har uppdaterad text: fellabeln
visar även fångat testfel; delresultatets text följer den godkända listgranskningens
formulering men kontrollerar fortfarande en bekräftad faktura efter läsfel.
Den byteexakta föreversionen bevaras i `test-economic-action.before.mjs`.
Slutligt omprov motiverades av nya nollskrivnings-/ägarbindningskontroller i fixturen.

## Bevarande, leverans och begränsningar

[Föreinventering](preservation-before.json), [efterinventering](preservation-after.json)
och [slutbindningar](verification.json) dokumenterar råbytes för tidigare och
nya filer. Av 812 äldre bundna filer ändras bara `PROJECT_STATE.md` och
`scripts/test-economic-action.mjs`. Samtliga 20 äldre SQL-filer, produktfiler,
Edge, originalfixtures, integritetskod/register och äldre bevis bevaras.

Nya filer: en SQL-migration, fem avgränsade DB-/prov-/fixturverktyg i `scripts/`,
denna rapport och bevis. Ingen produktändring utanför den uttryckligt godkända
radslutsrepresentationen i den privata DB-funktionen. Syntax och riktad
whitespace-/hashkontroll PASS. Ingen full regression/build/projektlint.

Samma checkout/branch, `codex/KAN-153-admin-delete-safety`, HEAD
`e714b5bab647080ae79597deb29ac45347efef02`, allt okommitterat och inget staged.
Jira lästes (Task/To Do/ej tilldelad), inte ändrat. Ingen Staging/Production,
Auth-/Storage-HTTP/Stripe/Deno-tjänst, verklig kunddata, kandidataktivering,
permanent referensövergång, commit, push eller publicering. Storageprovet
använder endast syntetisk metadata, inga filbytes. Full hosted-, crash- eller
deklarations-/SIE-/årsbokslutshelkedja påstås inte.

**9C är slutförd inom godkänd lokal omfattning och inväntar slutgodkännande.**
Adminflaggan förblir false. KAN-127 pausat. 9D.1 eller andra följdsteg startar
inte utan separat GO.
