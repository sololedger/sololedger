# KAN-153 9D.17 – exakt återstående verifiering

**Förberedelse, inte kör-GO. Ett produktkommando återstår.** Alla 140 ordinarie beteenderesultat samt TypeScript, full build, skrivskyddsprov och offline-smoke återanvänds enligt [reuse-results.json](reuse-results.json). Historiska lintfel och dokumenterade varningar är accepterade inom KAN-153; **lint är fortsatt FAIL, 43 fel/118 varningar**. Ingen ny lintkörning krävs.

## Före framtida aktivering

1. Separat GO måste ange exakt hash i manifest-sha256.txt och ett giltigt UTC-fönster om högst 24 timmar. Registrera tider före aktivering, ingen automatisk förlängning. Denna etapp ger inget kandidatgodkännande.
2. Kontrollera tomt register, samma checkout/branch/HEAD, runtime, tidigare egna processer och dokumenterade förutsättningar. Kör den fullständiga läsande kontrollen:

   `node docs/reviews/KAN-153-9D17/prepare-candidate.mjs --verify`

3. Använd samma verifierade profil och argumentvektor enligt [RUNPLAN-ISOLATED.md](../KAN-153-9D2B/RUNPLAN-ISOLATED.md). Profilhash: `60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925`. CLI `0.180.0-alpha.5.1`, Node `24.15.0`, Next `16.4.6`, Playwright `1.63.0`, TypeScript `5.9.3`, npm `11.12.1`. Aktuell verifierad CLI-sökväg och version finns i det bundna runtime-kvittot. Versionskontrollens icke blockerande sandboxvarningar om temporära PATH-aliaser motiverar ingen Windows-ändring eller nätverksfallback.
4. Browser, server och alla underprocesser måste ärva samma MXC-gräns: loopback tillåten, endast fonts.googleapis.com och fonts.gstatic.com externt. Runtime-satta HTTP_PROXY/HTTPS_PROXY/ALL_PROXY får inte skrivas över. Tidigare accepterad separat UDPv6-paketspårsbegränsning består. Ingen ny nätverksutredning om förutsättningarna är oförändrade; vid ändrad/förlorad isolering stopp.
5. Använd `PLAYWRIGHT_BROWSERS_PATH=C:/Users/Familjedator/AppData/Local/ms-playwright`, avstängd Next-telemetri och tidigare syntetiska icke hemliga processvärden. Ingen verklig Auth/Stripe/Storage/Edge/DB. KAN-141 använder syntetiska moduler och route-spärrar; det behöver ingen dev-server eller riktig inloggning. Ingen browserinstallation eller nya paket.

## Ett återstående produktprov – först efter separat GO

Efter exakt tillåten aktivering ska följande läsande kontroll lyckas genom den **riktiga** integritetskontrollen:

`node docs/reviews/KAN-153-9D17/prepare-candidate.mjs --verify-active`

Därefter, inne i samma officiella MXC-gräns:

`node scripts/test-kan141-client.mjs --candidate docs/reviews/KAN-153-9D17/candidate-manifest.json`

Detta ska köra **hela Home/faktura/NE-flödet**: granskning utan bokning, explicit kundfordransbekräftelse och kvitto, NE-spärr före bekräftad kontroll, sena svar, läsfel/retry, ägar-/årsskiften och öresgränser. 9D.11:s fristående testdubbelprober ersätter inte detta. `--harness-check`, `--baseline`, importerad/strippad grind eller syntetiskt godkännande får inte användas som ersättning.

Spara stdout, stderr, exitkod, exakt kommando, start/slut och käll-/beroendehashar i en **ny unik** katalog under coverage/kan153-9D14-final/. Ändra inga frysta filer. Inga äldre utdata behöver skrivas över av KAN-141; det skriver normalt bara till sin browserkontext och stdout. Inga auth-/credentialinnehåll får kopieras till bevis.

Vid testfel: dokumentera och avsluta kontrollerat; inga andra omprov är planerade. Vid säkerhetsproblem, integritetsavvikelse, förlorad isolering eller gemensam teknisk blockerare: stanna hela körningen. Ingen rättning av bundna bytes utan separat GO.

## Slutkontroll och återkallande

1. Kör `prepare-candidate.mjs --verify-active` efter provet medan exakt godkännande fortfarande är giltigt. Hela kedjan och riktiga grinden måste vara gröna; enbart hashkontroll är otillräcklig.
2. Återkalla kandidatposten vid slut/stopp. Verifiera exakt tomt register, kör `prepare-candidate.mjs --verify` och kräv verkligt avslag från `scripts/check-kan124-product-integrity.mjs --candidate docs/reviews/KAN-153-9D17/candidate-manifest.json`.
3. Avsluta endast egna MXC-processer. Profilen är per kommando; inga permanenta Windows-/brandväggs-/proxyändringar eller borttagning av historiska profilartefakter.
4. Dokumentera först efter återkallande; det avslutar dokumentfrysningen. Vid kvotavbrott: bevara resultat och återupptagningsunderlag, kontrollera först register/tid/processer/hela integriteten innan fortsatt arbete. Ingen automatisk tidsförlängning.

Inga omkörningar av ordinarie regression, TypeScript, build, skrivskydd, lint eller offline-smoke behövs när deras bundna förutsättningar är oförändrade. Vid ändrade beroenden krävs avgränsad bedömning, inte generell omkörning. Detta mandat omfattar inte DB, publicering eller 9E. Admin fortsatt av; KAN-127 pausat.

9D.17: Projektledaren har uttryckligen upphävt tidigare villkor om godkänt KAN-141 före manifestförnyelse. Lokatorrättningarna från 9D.16 är godkända och bundna i denna kandidat. Hela KAN-141 är fortfarande inte grönt; 9D.15:s äldre kandidatförsök stoppade på en tvetydig textväljare. Separat exakt manifest-/UTC-GO krävs för det återstående fullprovet. Ingen testkörning eller aktivering görs i 9D.17.
