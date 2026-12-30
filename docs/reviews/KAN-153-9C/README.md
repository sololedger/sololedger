# KAN-153 – etapp 9C: PARTIAL, installationskedjan stoppad

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller:
tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.
Projektledaren har godkänt 9B och manifestversion 3 inom lokal omfattning.
Etapper 1–8 samt 9A är tidigare lokalt slutgodkända. **9C är inte klar för
acceptans eller 9D.1.** Ingen produkt-/migrationsrättning har utförts.

## Resultat och konkret stopp

En ny separat databas skapades från template0:
`sololedger_kan153_9c_20261229_0c4b6c76`, **127.0.0.1:5432, PostgreSQL 17,
OID 116922, postgres**, markör
`KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f`.
Alla skrivverktyg låser detta mål och kontrollerar identitet/markör samt
frånvaro av främmande server/subscription. Databasen bevaras, inte återställd.

**7 av 20 migrationer är installerade och registrerade via officiella
Supabase CLI 2.120.0**, i exakt versionsordning, inklusive Adminprotokollet.
Migration 8, `20261227070314_kan153_invoice_review.sql`, stoppar på:

```text
Stale preimage: create_customer_invoice_atomic_core_kan153_3e
krävd MD5:    8603e15dc0ecc7e0b3fe41fb58285191
installerad:  f23573e704d2a16f5218585954b54397
```

Den installerade definitionen är **exakt**, inklusive CR-bytes, lika med 3E:s
sparade ursprungsdefinition efter det avsedda namnbytet till privat kärna.
Detta är en konkret förbilds-/installationsavvikelse i den provade kedjan,
inte belägg för fel bokförda belopp. Ingen ny installation eller DB-skrivning
gjordes efter detta stopp. Ingen hash, migration eller förbildskontroll ändrades.
Separat GO krävs för utredning/rättning och fortsatt installation. De återstående
13 migrationerna är inte installerade; full samverkan/återhämtning kan inte godkännas.

Underlag i `coverage/kan153-9C/0c4b6c76-9953-4c27-9ca8-383453fa177f/`:
`identity.json`, `migration-ledger-final.json`,
`cli-install-exact-prerequisite.log`, `invoice-preimage-diagnosis.json`,
`functions-after-chain.json`, `stopped-catalog.json`, `stopped-verification.json`.

**35 riktade läsande efterkontroller PASS:** de sju exakta ledger-versionerna,
namnen och lagrade SQL-statementen, ingen felaktigt registrerad åttonde version,
rollback av dess nya previewfunktion, Admin false och noll Auth-/bokföringsrader,
Adminfunktionernas effektiva rättigheter inklusive PUBLIC/rollarv,
legacy-raderingens avslag, RLS på Admin-/försökstabeller, KAN-145:s tre
PUBLIC-spärrar/direkta grants och Admins årsgränslås. Katalogen sparar även
constraints, index, triggers, policies och fulla funktionsdefinitioner.
Alla 20 repo-/CLI-kopior är råbyteidentiska med 9A:s hashinventering.
Detta ersätter inte funktionella prov efter en fullständig installation.

## Provdatabasens förutsättningar och verktygsgränser

Endast schema kopierades från identifierad lokal KAN117-källa, OID 69031 och
dess befintliga markör. Inga användarrader, hemligheter eller delade roller
kopierades. Sparade pre-KAN153-definitioner från 3E/3F.1, KAN-128, KAN-145
och tidigare verifierad syntetisk Storage-metadata/RLS återanvändes. De 25
befintliga hosted-referensdefinitionerna/ACL jämfördes lokalt; **ingen hosted
anslutning gjordes**. Källans funktioner/ACL, räknare och katalog verifierades
oförändrade efter förberedelsen; funktioner/ACL kontrollerades igen vid avslut.
Schemat överfördes utan ledger-rader: denna databas påstår inte att de historiska
basmigrationerna CLI-återspelats. Förutsättningarnas exakta proveniens är sparad.

Första CLI-försöket med 127.0.0.1-URL hittade inte passfilens matchning.
Den redan etablerade localhost-URL:en med kontrollerad loopbackanslutning
fungerade; inga credentials lästes av våra verktyg eller lades i URL/logg.
CLI kördes från befintlig verifierad cache med separat arbetskatalog/home,
utan installation, projektlänk, staging-/produktionskonfiguration eller token.

Det första sakstoppet vid migration 6 visade en skillnad på en CR-byte i en
**befintlig pre-KAN153-nativefunktion** mellan KAN117 och 5J:s godkända lokala
förutsättning. Normaliserat innehåll och ACL var exakt lika. Enbart i den nya
provdatabasen återställdes den exakta sparade 5J-förutsättningen via kodad SQL
så att psql inte ändrade CR. Före/efterdefinition och bevis sparades i
`exact-prerequisite-before.json`/`exact-prerequisite-after.json`.
Migration 6 och 7 passerade därefter sina orörda kontroller. Detta var en
avgränsad syntetisk basförutsättning, inte en ändring av en KAN-153-migration
eller rätt att ersätta den därefter misslyckade 3E-genererade fakturakärnan.

## Testanpassningar och verifiering

| Del | Utfall och bevis |
|---|---|
| Fakturans äldre browserprov | **4/4 grupper PASS**: success, förlorat svar, listläsfel och central omläsning. Granskningsdialog före skrivning, noll skrivningar före bekräftelse, dubbelklick/väntan och kvitto bevarade. `coverage/kan153-3B/invoice-browser-2026-12-29T08-35-58.131Z/result.json`. |
| Fakturans exakta resultattext | **5/5 grupper PASS**, alla sex åtgärders regler inklusive normal/återupptagen kvittotext. Skapande/redigering saknar VER, bokföring behåller VER. `coverage/kan153-9C/invoice-result-da925fc6-0967-49ed-9b24-00930627508c/result.json`. |
| Frysta resultatkontrakt | Originalet `tests/fixtures/resultNoticeContracts.json` är oförändrat och råhashbundet. Sex explicit bundna efterföljande kontrakt i `resultNoticeApprovedChanges.json`: fem källor mot exakta tidigare 7C/7D-avtryck och inventariepanelen mot 8C:s avtryck. Originalets fulla call-/guardlistor och hashassertions kontrolleras fortfarande, samt alla fem 7C-skrivpayloadlistor. Negativa syntetiska tillägg nekas. |
| Inventariepanelens sjätte kontraktdelta | Ingen ändrad call-lista; ett extra `!ok` på guard-index 52 i godkänd 8C-källa. Det var därför osynligt i en enkel mängddiff. Ingen generell hashuppdatering/bypass. |
| Resultatbesked | **46 grupper PASS**, inklusive käll-/kontrakts-/riktad jämförande lint och befintliga browserassertions på 320/390/1440. `coverage/kan153-7B/check-0fef4593-8040-4786-928d-d4dd2b24d642/result.json`. Första timerprovet påverkades av värdtid nära femsekundersgränsen; ett avgränsat omprov med pausad provklocka passerade utan ändrade produkt-timrar/assertions. |
| Äldre breda handlerprovet | **FAIL/kvarstående testanpassning**. Modulimporten är löst med riktig esbuild-bundling och en vitlista över fyra rena försök-/granskningsmoduler. 25 textgrupper PASS, men matrisen stoppar vid `handleCreateInvoice/success: reached write` (0 i stället för 1): fixturen saknar dagens separata gransknings-/bekräftelsekedja. Den gamla assertionen och resten av matrisen är kvar; ingen påstådd PASS eller generell mock som automatiskt bekräftar. [Sparad fellogg](economic-action-failure.log). |

Delade fakturamockar tillhandahåller uttryckliga syntetiska plan-/kvittokontrakt,
med fortsatt verklig klientparsning och beständig försöksmodell. Bilageadaptern
returnerar den exakta planerade sökvägen. Externa browseranrop blockerades;
inga browserfel/externa anrop i de gröna proven. Chrome kördes med godkänd
exekveringsbehörighet utanför sandboxen. Ingen ny browserinstallation.
Syntaxkontroller PASS för ändrade/nya JS-verktyg. Ingen full regression/build/lint.

## Bevarande, ändrade filer och nästa beslut

[Föreinventering](preservation-before.json) binder 751 tidigare filer;
`originals/` bevarar sju äldre test-/referenskällor byteexakt.
[Efterinventering](preservation-after.json) och [verifieringsbindningar](verification.json)
redovisar avsedda ändringar och bevis. Äldre databaser/kohorter och ignorerade
coverage-bevis är kvar; nya prover använder unika kataloger. Ingen cleanup/reset.

Ändrade befintliga filer: de fyra namngivna äldre testverktygen,
`scripts/result-notice-contracts.mjs`, `tests/fixtures/actionRemaining.mjs`
och `PROJECT_STATE.md`. Nya: två testfixtures, fyra avgränsade lokala
förberedelse-/installations-/inspektionsverktyg samt denna rapports bevis.
Inga produkt-, SQL-, Edge-, integritetskontroll- eller godkännandefiler ändrade.

Samma checkout/branch, `codex/KAN-153-admin-delete-safety`, HEAD
`e714b5bab647080ae79597deb29ac45347efef02`, allt okommitterat och inget staged.
Jira lästes (Task/To Do/ej tilldelad), inte ändrat. Ingen Staging/Production,
commit, push, publicering, verklig kandidat eller permanent referensövergång.
Adminflaggan i **nya provdatabasen är verifierat false**; övriga miljöers flaggor
är orörda/inte omverifierade. KAN-127 pausat.

**Nästa: separat GO för förbilds-/installationsrättning och kvarvarande
handleranpassning. 9D.1 får inte startas automatiskt.** Full migrationssamverkan,
ekonomiska-/återhämtningsprov på hela kedjan och hosted kompatibilitet återstår.
Giltiga etapp 1–8-bevis återanvänds inom sina dokumenterade gränser och ger
inte samlad PASS för denna ännu ofullständiga installation.
