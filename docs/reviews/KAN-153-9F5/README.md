# KAN-153 9F.5 – exakt migrationskompatibilitet, endast lokal leverans

**PASS inom lokal komplettering, riktade syntetiska prov och läsande förbildsanalys. Staging-publiceringen är fortsatt stoppad.** Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitlig bokföring, spårbarhet och isolering först; Osäker → SoloLedger gissar inte.

## Komplettering

Ny migration: `20261224110000_kan153_foreign_core_exact_preimage.sql`, efter den femte installerade migrationen och före gamla migration 6 (`20261224110914`). Officiell befintlig Supabase CLI skapade först den nya tomma filen `20261230184720_kan153_foreign_core_exact_preimage.sql` i isolerad arbetsmapp. Endast denna nya fil tilldelades sedan det godkända versionsläget. Inga gamla filer flyttades eller ändrades.

Migrationen accepterar exakt två råa definitioner av `book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(jsonb)`:

- Staging-varianten: MD5 `77343713b083712e028c224c64cefcf7`, SHA256 `063fa3051cbee73c00a5e92aca1547c2479e049035eb84f641a84cff44844ece`.
- Redan granskad/korrekt variant: MD5 `c6642dc9042f605f85bc112ded2e5187`, SHA256 `7388acf6c3d0e416316569ea734c7236f60538cb814df1f910e5d51de3ab5982`.

Endast Staging-varianten skrivs om: ett CR tillförs vid exakt identifierad rad 239 efter `NOT IN (`. Storleksskillnad exakt en byte, oförändrat innehåll efter CR-borttagning och exakt förväntad efterhash krävs före exekvering. Redan korrekt variant ger ingen CREATE OR REPLACE. Alla andra varianter nekas. Yttre wrapperns exakta befintliga MD5 krävs också. Hela pg_proc-katalograden utom prosrc jämförs före/efter: OID, ägare, ACL, språk, signatur, returtyp, säkerhetsattribut, volatilitet, search_path m.m. måste vara oförändrade. Inga ekonomiska regler, rättigheter, gamla hashkrav eller återhämtningsskydd ändras.

Den nya SQL-filen har enbart LF; radslutsoperationen uttrycks med chr(13)/chr(10). Ett exakt `text eol=lf`-attribut säkrar filens Git-bytes. Alla tidigare attribut och migrationslås bevaras. [Exakta hash- och proveniensuppgifter](preparation.json).

## Riktade prov

`scripts/test-kan153-foreign-preimage.mjs` genomförde **7/7 PASS** i befintlig syntetisk databas **127.0.0.1:5432, OID 116922**, med databasnamn/markör/PostgreSQL-version/identitet och Admin false kontrollerade före varje transaktion. Ingen ny databas skapades. Rättningskroppen provades inuti testtransaktioner med enbart dess yttre BEGIN/COMMIT ersatta av testets BEGIN/ROLLBACK; själva DO-koden och samtliga spärrar kördes oförändrade.

- Exakt Staging-förbild rättas, exakt korrekt förbild accepteras, båda kan köras igen.
- LF-normaliserad variant, annan CR-ändring, funktionell manipulation, saknad kärna och ändrad wrapper nekas.
- Fulla ursprungliga katalograder för de två berörda funktionerna, migrationsledger och Adminflagga återställda och jämförda efter varje positivt/negativt prov. Alla lokala skrivningar rullades tillbaka. Inga kund-/bokföringsdata användes.

Provet använder de befintliga läs-/identitetsfunktionerna från 9C.2 och 5D; inga kandidatgrindar kringgås. Körning kräver `SOLOLEDGER_KAN153_9F5_GO=local-rollback-only` samt de exakta hashbundna lokala fixture-/utdatasökvägarna under coverage/kan153-9F5. Fixtureunderlaget är sparade funktionsdefinitioner och återanvänds lokalt; råa coverage-bevis medföljer inte automatiskt en Git-klon.

## Samlad förbildsanalys

[37 krav redovisade var för sig](remaining-preimages.json), omfattande gamla migration 6–20 och deras kvarstående hash-/fulldefinitionskrav:

- **29** matchar aktuella Staging-definitioner exakt (inklusive sex fullständiga definitionskrav för avskrivning/lås).
- **Ett** löses av den nya exakt avgränsade CR-kompletteringen.
- **Ett** löses av redan godkänd 9C.2-migration före fakturagranskningen. Dess nuvarande Staging-förbild matchar befintligt exakt MD5/SHA256-krav; inga nya ändringar behövs där.
- **Sex** skapas av ännu oinstallerade föregående migrationer. Tidigare accepterad rå kropp-/headerprojektion och 9C.2:s installationsbevis återanvänds eftersom samtliga berörda migrationsbytes är oförändrade. Ingen ny hosted installation eller självständig ny PostgreSQL-headerdeparsning påstås.

Ingen ytterligare olöst motsvarande avvikelse identifierad i denna omfattning. Alla 21 tidigare migrationsfiler matchar sina godkända råhashar. Migrationer utan sådana funktionsförbildskrav omfattas fortsatt av tidigare lokala installationsbevis; detta ersätter inte framtida faktiskt Staging-installationsresultat.

De övriga uttryckliga förutsättningarna kontrollerades riktat: preview_periodized_booking finns och attachment-/kvittotrigger för transactions, vat_v2_booking_idempotency och fixed_asset_acquisition_idempotency är aktiverade. preview_foreign_booking och correction-review-guard skapas av respektive föregående oförändrade migration och täcks av tidigare kedjebevis. Inga främmande datatabeller inventerades.

## Integritetsförberedelse och beslut

Fast referens **08976d7ebecb11ab983defe2b76c6b046ddb9d22**, dess träd/manifest, kontrollkod och alla tidigare 445 skyddade filer är oförändrade. **Ingen referens har aktiverats eller uppdaterats.** Register exakt tomt; riktig ordinarie kontroll nekar den nya skyddade filen och kandidatkontrollen nekar saknat ägargodkännande.

V3:s oförändrade regel kräver att nya migrationsversioner läggs efter båda basernas sista version. Denna uttryckligen beställda komplettering före migration 6 kan därför **inte godkännas som vanlig V3-kandidat mot nuvarande permanenta bas**. Ingen generell eller ärendespecifik bypass införs. I stället förbereds ett separat **exakt permanent-referensövergångsförslag** enligt befintligt separat referens-GO: ny lokal produktcheckpoint måste först granskas och godkännas; därefter kan dess fasta commit/träd/manifest/filantal pinnas och mekanismen verifieras. Inga framtida commit-/trädhärledningar eller godkännanden fabriceras i detta steg.

[Bytebundet förslag](reference-transition-proposal.json), [SHA256](proposal-sha256.txt) och [verifiering](verification.json) beskriver exakt omfattning, nya 446 skyddade filer/99 migrationer, bibehållna baser/lås och fortsatt giltiga tidigare funktionsprov. Förslagets hash är ett granskningsunderlag, inte ett kandidatgodkännande. Framtida Git-normalisering/checkpoint och separat pinnövergång återstår efter GO; ingen commit i 9F.5.

## Staging och nästa steg

Läsande slutkontroll: fortfarande **83 ledgerposter**, Admin **false**, samma nödvändiga triggers. De fem installerade migrationerna och `delete-user` version 29-underhållsspärren lämnas orörda. Inga externa skrivningar, nya Edge-/klientpubliceringar, pushar, rollback eller Production-anslutningar. Adminaktivering NO-GO; KAN-127 pausat.

Efter kompletteringens framtida godkända installation omfattar KAN-153 **22 migrationer**; i aktuellt Staging återstår **17** inklusive den nya kompletteringen. Ingen full regression/build/lint genomfördes. Tidigare 140/140, KAN-141, TypeScript, full build och skrivskyddsprov återanvänds för oförändrad produktkod. Lint fortsatt accepterad FAIL 43/118.

**Inväntar separat GO för exakt integritetsgodkännande/referensövergång och fortsatt Staging-publicering.** Ingen automatisk installation eller produktägaracceptans påbörjas.

Råbevis/före-kopior: `coverage/kan153-9F5/d066c30d-3f82-418e-a71c-6cad16d8091b/`. Tidigare underlag bevarat. Inga hemligheter eller verkliga kunduppgifter lagrade i leveransunderlaget.
