# KAN-153 9F.3 – kontrollerat stopp vid Staging-migration 6

**PARTIAL. Staging-publiceringen är inte slutförd och är inte klar för produktägaracceptans.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller. Korrekt bokföring, spårbarhet och isolering först; Osäker → SoloLedger gissar inte.

## Faktiskt genomförande

- Godkänd checkpoint `880a8f3f56af7b0d5e863dcb48e35049fe697c13`, fast produktreferens `08976d7ebecb11ab983defe2b76c6b046ddb9d22`; ordinarie integritetskontroll PASS för 445 filer före och efter arbetet. Alla godkända produkt-/SQL-/Edge-arbetsbytes är orörda.
- Endast Supabase Staging `fzxqiqenqjzhlyxxpvhg` användes. Tidigare 9E/9F.1/9F.2-bevis återanvändes. Rätt Vercel-projekt/team/alias och tidigare deployment är verifierade enligt 9F.2; ingen ny klient publicerad här.
- Tidigare `delete-user` version 28 och dess kod sparades. Tillfällig deny-all-underhållsfunktion publicerad som **version 29**, `verify_jwt=true`. Den har inga imports, ingen kunddataläsning och inga DB/Auth/Stripe/Storage-anrop. Äldre radering blockeras oberoende av klientens gränssnitt. Ofarliga OPTIONS-prov gav **503 KAN153_STAGING_MAINTENANCE**, även efter stoppet. Deployed source jämfördes exakt med underhållskoden.
- Serverspärr registrerad **2026-12-30T15:03:00.781Z**. **480 sekunders** väntan till minst **15:11:00.781Z**, längre än dokumenterade maximala 400 sekunders workerlivstid. Tillgängliga loggar i intervallet 14:58 till installationen visade enbart vårt OPTIONS/503 på version 29 samt Boot/Shutdown för samma version; inga version 28-anrop eller tecken på pågående radering. Först var loggunderlaget tomt, senare blev dessa metadata synliga. Inga kundinnehåll/IP/adresser från loggar hämtades.
- Detta är praktisk riskreducering enligt uttryckligt projektledarbeslut, **ingen formell global dräneringsgaranti**. Fördröjda/ofullständiga loggar och redan skickade externa operationer kan inte uteslutas enbart med väntetiden. Ingen verklig radering testades.
- Befintlig officiell Supabase CLI **2.120.0** återanvändes. Ren temporär CLI-export: 98 exakta Git-migrationsfiler och en kommentarfil som enbart representerar redan registrerad Staging-version `20261205074651`; denna fil kördes inte. Ingen aktiv arbetskopia länkades om. Ingen historikreparation eller `--include-all` användes.
- Staging Session Pooler verifierad med befintlig PGPASSFILE utan innehållsläsning: `aws-1-eu-central-1.pooler.supabase.com:5432`, databas postgres, användare postgres.fzxqiqenqjzhlyxxpvhg och klient-TLSv1.3. pg_stat_ssl bakom poolern beskriver intern backendtransport och ersattes inte med ett sänkt TLS-krav; klientens faktiska TLS verifierades med psql conninfo.
- `db push --skip-vault --dry-run` planerade exakt samtliga 21 godkända migrationer, inga roller eller seeds. Befintliga 78 versions-/namn-/statement-kontrollsummor sparades före skrivning.

## Exakt migrationsstopp

Installation startade **2026-12-30T15:11:01.628Z**, CLI slutade med exit 1 **15:11:07.940Z**.

**5/21 installerade och registrerade:**

1. `20261222144535_kan153_admin_delete_protocol.sql`
2. `20261222194017_kan153_invoice_receipts_and_purchase_close.sql`
3. `20261223072138_kan153_correction_year_receipts.sql`
4. `20261223185830_kan153_ordinary_booking_review.sql`
5. `20261224103112_kan153_periodized_booking_review.sql`

**Migration 6 stoppade i första DO-förkontrollen:**
`20261224110914_kan153_foreign_booking_review.sql`, SQLSTATE `P0001`, **Unexpected foreign booking preimage**.

Kravet är rå MD5 av pg_get_functiondef för:

- `public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb)` = `c781f3be19b9437806a5b76e9e13b704`
- `public.book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(jsonb)` = `c6642dc9042f605f85bc112ded2e5187`

Rotorsak är **inte fastställd** här. Förkontrollen gäller tillståndet efter tidigare migrationer i kedjan; 9F.1:s ursprungliga definitionslikhet är inte bevis på att detta senare krav uppfylls i hosted-miljön. Inga hashkrav eller SQL-filer har ändrats för att passera spärren. Inga omförsök, rättningar eller blind rollback gjordes.

Slutlig läsande kontroll: **83 ledgerposter**, alla tidigare **78 poster/kontrollsummor exakt bevarade**, endast ovanstående fem tillagda. Version `20261224110914` är inte registrerad. `admin_deletion_settings.enabled=false` verifierat. Samtliga efterföljande 15 migrationer ej körda.

## Publicering och nästa beslut

- Slutlig godkänd Edge-kod har **inte publicerats**. Version 29-underhållsspärren lämnas kvar av säkerhetsskäl.
- Lokal integrationscommit förberedd: `f1ff916399c71bc90bee79292e728158f1868d11`, föräldrar tidigare Staging och godkänd checkpoint. Dess produkt/SQL/Edge/config-attribut är identiska med checkpointen. Två workflows som saknades i tidigare Staging hålls fortsatt utanför Staging-integrationen; inga workflows publicerades.
- **Ingen push.** GitHub staging är fortsatt `e63097fb2d6ba40d85eeb97555bf9b2fd97d47b6`; main fortsatt `68989a7b24f1281918f6da3e6101b1f6824292c4`. Tidigare klientdeployment `dpl_D96DBE3YDcX5GSPf1kWqw55kBhcd` kvarstår. Ingen ändring av Production.
- Förberedda alias-/smokehjäIpare ligger enbart lokalt i coverage; ingen aliasomkoppling, ny deployment eller ny klientröktestkörning gjordes efter migrationsstoppet. Befintlig CLI-skyddad läsning av den gamla Staging-klienten verifierades utan ändrat åtkomstskydd. Ingen full regression/build/lint genomfördes.
- **Nästa säkra steg:** separat avgränsat GO för läsande orsaksanalys av migration 6:s två förbilder efter de fem installerade migrationerna, mot godkänt lokalt 9C.2-underlag. Bevara aktuellt Staging-tillstånd och underhållsspärren. Ingen automatisk fortsatt publicering eller rollback.
- Produktägarens praktiska acceptanstest är **inte startklart**. Efter separat godkänd lösning och slutförd publicering: kontrollera inloggning, granska/avbryt bokföring utan skrivning, validering/fokus i berörda dialoger och att Adminradering förblir spärrad. Ekonomiska skrivprov kräver uttryckligt syntetiskt testunderlag; ingen verklig radering.

Råbevis, gamla Edge-koden, databaskatalogförbilder, loggmetadata, gamla/nya ledgerhashar, dry-run-plan och CLI-fel finns lokalt i `coverage/kan153-9F3/ec72c29a-8279-400d-a126-5b2b940562f7/`. Alla äldre arbetsmaterial bevarade. Inga hemligheter eller verkliga kunduppgifter lagrade i rapporten.

Adminaktivering **NO-GO**. KAN-127 fortsatt pausat. Ingen Jira-ändring. Inväntar separat projektledarbeslut.
