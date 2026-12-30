# KAN-153 – 9D.2 slutregression, kontrollerat stopp vid kommando 4

**PARTIAL. Tre regressionskommandon PASS, ett FAIL, 136 inte startade.** Projektledaren godkände exakt kandidat **d25a0d9ea60e0042b56fd679bf23e52d36eb7939d96fce5dc2b417840b19e22d**, verifierad lokal MXC-omfattning och den dokumenterade UDPv6-begränsningen. Körplanen följdes i ordning och stoppades vid första testfel. Ingen fryst fil rättades. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Faktiska resultat

| Ordning/kommando | Resultat |
|---|---|
| 1. `node scripts/test-ne-navigation.mjs` | PASS: fyra NE-sektioner, tre bredder, två rörelseinställningar, pekare/touch/tangentbord och animations-/layoutkrav |
| 2. `node scripts/test-ne-ux.mjs --integrity-candidate …/KAN-153-9D2B/candidate-manifest.json` | PASS: verklig NE-UI, före/efterbelopp/årslås, fem bredder, arkiv/replay/ägare/sena svar och befintlig preview bevarad |
| 3. `tsx scripts/test-help-center.ts` | PASS: innehåll, sökning, ämnen, alias, länksekretess och bevarad Auth-URL |
| 4. `node scripts/test-help-center-browser.mjs` | **FAIL före browserstart**: esbuild kan inte bygga offline-fixturen, sex saknade exporter |
| Ordinarie steg 5–140 | Inte startade enligt stoppvillkoret |
| KAN-141, syntetiska skrivskyddsprov, lokal public smoke | Inte startade; smoke ligger också bland de återstående 136 bladen |
| TypeScript, produktionsbuild, lintjämförelse | Inte startade; ingen ny grön slutsats om dessa |

Kommandon, browserfall och enskilda assertions är olika räkneenheter. Inga äldre passresultat räknas om till nya genomförda regressionskommandon. Giltiga 9B-mekanismbevis, 9C.2:s migrations-/samverkansbevis och 9D.2B:s 19 isoleringskontroller återanvändes inom oförändrade käll-/runtimeförutsättningar.

## Bekräftat testhinder, inte nytt konstaterat produktfel

Den läsande avgränsade diagnosen visar att `scripts/test-help-center-browser.mjs` rad 15 definierar en egen `offline:accountingService`. Den saknar:

- `previewForeignBooking`
- `previewPeriodizedBooking`
- `previewOrdinaryBooking`
- `bookPurchaseBookingAttempt`
- `closePurchaseBookingAttempt`
- `buildForeignPurchasePayload`

Alla sex finns som riktiga exporter i den aktuella `src/lib/accountingService.ts`; godkända aktuella hooks/Home importerar dem. Det är ett **bekräftat kompatibilitetsfel i den äldre testdubbeln**. Browserns efterföljande assertions har inte körts och får inte räknas som godkända. Inget beloppsfel, läckage eller nytt produktfel har påvisats av detta resultat.

Ingen omkörning eller rättning gjordes efter felet. Eventuell nästa åtgärd kräver separat GO för en avgränsad fixturesamordning med bevarade write-deny-spärrar och samtliga assertions, därefter nödvändig manifestförnyelse och exakt godkännande. De tre giltiga resultaten ska återanvändas om deras relevanta underlag/förutsättningar förblir identiska. Ingen bred produkt-/Windows-/databasanalys startades.

## Godkännandefönster och återkallande

- Exakt start/slut registrerades i `activation-window.json` **före registerskrivningen**: **2026-12-29T14:37:45.641Z–2026-12-30T14:37:45.641Z**. Postskrivningen var klar **14:37:45.642Z**; fönstret var alltså aldrig längre än 24 timmar från faktisk skrivning. Ingen automatisk förlängning.
- Registret innehöll bara `KAN-153` med just godkänd rå manifesthash och dessa tider. Ingen syntetisk post användes.
- Den **riktiga aktiva V3-kontrollen gav PASS** före första testet och efter stoppet före återkallande: både fasta baser/träd/basmanifest, fullständighet, exakta produkt-/supportbytes, 98 migrationsposter och alla 21 KAN-153-migrationer/lås bevarade.
- Godkännandet återkallades **2026-12-29T14:42:02.564Z**. Registrets ursprungliga råbytes återställdes exakt. Därefter verifierades **tomt register och verkligt kandidatavslag**, inte bara en JSON-visning.
- Slutlig full verifiering av **707 direkta och 1 439 kedjade filer** gav PASS **före** statusuppdateringen. Ingen produkt-, SQL-, Edge-, kontroll-, test- eller fixturfil ändrades.

Den accepterade UDPv6-begränsningen återöppnades inte och var inte stopporsak. Alla verkliga kommandon inklusive Git-/esbuild-/browserunderprocesser startades inom den verifierade inre MXC/proxyprofilen. Samma installerade CLI **0.180.0-alpha.5.1**, Node **24.15.0**, Next **16.4.6** och Playwright **1.63.0** användes; inga paket installerades. Cachevägen och syntetisk processmiljö följde körplanen. Inga globala profil-, Windows-, brandväggs- eller auditinställningar ändrades.

## Bevis och bevarande

Unik rot: **coverage/kan153-9D2/947f22a0-295e-4a5b-85d3-ded5bba46f65/**.

Den innehåller exakta plan-/källinventeringar, temporär runner, ursprungliga registerbytes, förregistrerat UTC-fönster, aktiverings-/återkallningskvitton, före/aktiva/efter-integritetsloggar, logg och exitkod för varje faktiskt kört kommando samt `progress.json`/`closure.json`. Kommandot 1:s ursprungliga unika output behölls och kopierades med råhashar till samma bevisrot. NE-UX använde unik miljöstyrd output; tredje steget gav textlogg; fjärde stoppade före output-/browserstart. Inga äldre bundna bevis skrevs över. Offline-smokens tillåtna kopia/config förbereddes men kördes inte; originalspec/assertions är bevarade.

Runnerns kontrollerade stopp återkallade posten i finally, verifierade verkligt avslag och avslutade kommandonas egna inre MXC-gränser. De framgångsrika browserproven stängde sina instanser. Ingen public-smoke-/Next-server startades, och ingen äldre process stängdes. Ingen DB-anslutning eller verklig projekttjänstkontakt; alla tester var lokala syntetiska transporter.

Efter verifierat tomt register/avslag och full efterkontroll sparas tidigare frysta PROJECT_STATE-bytes, därefter uppdateras status enligt planen. Detta **avslutar dokumentfrysningen**; den gamla kandidatens statusbindning får inte kringgås vid återstart. Manifest/index lämnas oförändrade som historiskt godkänt underlag. Läsande slutkontroll efter dokumentation tillåter enbart denna avsedda statusändring och bevarad förekopia.

[verification.json](verification.json) binder slutrapport, loggar, källor och bevis. Vid kvotavbrott/fortsättning: börja med register, giltighet, ägda processer och exakta filbindningar. Ingen automatisk reaktivering/förlängning. Återanvänd giltiga utförda steg och börja inte om rutinmässigt.

**Slutregressionen är inte godkänd; 9E har inte startats. Inväntar separat GO för testhindret/fortsättningen.** Adminflaggan fortsatt avstängd enligt senaste 9C.2-bevis utan ny DB-läsning; KAN-127 pausat. Ingen produktändring, DB-skrivning, referensövergång, commit/push/deployment eller Jira-ändring.
