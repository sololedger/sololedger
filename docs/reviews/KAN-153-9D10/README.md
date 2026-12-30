# KAN-153 – 9D.10 avslutande slutregression

**FAIL – slutregressionen är inte godkänd. Alla 34 planerade kommandon har körts; integritet och återkallande är godkända.** Inga produkt- eller testfel rättades under den frysta körningen. Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Samlat resultat för hela regressionen

| Ordinarie regressionskommandon | Antal |
|---|---:|
| PASS | **130** |
| FAIL | **10** |
| Ej körda kommandon | **0** |
| Totalt | **140** |
| Återanvända tidigare giltiga PASS, ingår i 130 | **112** |
| Nykörda i 9D.10 | **28: 18 PASS, 10 FAIL** |

Alla 34 nya kommandon kördes en gång: 28 ordinarie och sex extra. De två återanvända sena platserna 112/120 samt de 110 tidigare täckta platserna redovisas individuellt i [regression-results.json](regression-results.json). De tidigare 18 FAIL från 9D.7 ersätts av godkänt 9D.8, inte av antaget PASS. Momspresentationens samlade layout-/datumbevis och offline-smokes 3/3 beteendeprov återanvänds enligt den godkända [9D.9-planen](../KAN-153-9D9/RUNPLAN.md). Senare assertions i ett avbrutet FAIL-kommando är **inte verifierade**, även om antalet ej startade kommandon är noll.

| Extra slutkontroll | Resultat |
|---|---|
| KAN-141 med exakt kandidat | **FAIL** – syntetisk accountingService saknar aktuella exporter; kompilering stoppar före browserassertions. |
| `npm run test:e2e:safety` | **PASS** – syntetiska skrivskydds-/målspärrsprov, ingen verklig skriv-E2E. |
| `npm run typecheck -- --incremental false` | **PASS**. |
| `npm run build` | **FAIL** – kompilering och TypeScript PASS; insamling av konfiguration för `/api/checkout` stoppar på saknad `SUPABASE_SERVICE_ROLE_KEY` i den isolerade byggmiljön. |
| Käll-lint | **FAIL**, 49 fel och 118 varningar, inga parserfel. |
| Exakt lintjämförelse | **FAIL** – 39 kända fynd, 128 nya **eller oklassificerade**: 13 fel och 115 varningar. |

Ingen hemlighet hämtades, lästes manuellt, kopierades eller sattes som ersättning för builden. Ingen omkörning eller öppning av nätverket för att få build-PASS. Buildloggens lyckade kompilering är inte en lyckad produktionsbuild.

## De tio ordinarie FAIL och KAN-141

Samtliga ordinarie kommandon nedan har prefix `node scripts/`. Avgränsade bedömningar avgjorde om oberoende prov kunde fortsätta; detta är ingen ny omfattande orsaksanalys eller rättningsetapp.

| Nr | Kommando efter prefixet | Första observerade fel |
|---:|---|---|
| 111 | `test-category-visibility-ui.mjs` | `/Sparad favorit/` matchar både den spärrade favoritknappen och separat borttagningsknapp; Playwright strict-mode-avslag. |
| 113 | `test-kontoplan-ux.mjs` | Testets `window.alerts` innehåller inte förväntad `synthetic failure`; `assert.match` får undefined efter spara-fel. |
| 123 | `test-correction-year-browser.mjs` | Förväntad succeeded-resultatvy saknas i första lagringsfelsfallet. Den extraherade sidfixturen saknar resultat-/bekräftelseinterface som aktuell handler använder. Exakt felkedja inte vidare utredd. Efterföljande återhämtningsassertions inte verifierade. |
| 125 | `test-action-availability.mjs` | Syntetisk supplier-tjänst saknar `previewSupplierYearEndReview`; esbuild stoppar före browserprov. |
| 126 | `test-clear-booking-form.mjs` | Samma saknade supplier-export som 125. |
| 127 | `test-action-settings.mjs` | Förväntad submitknapp i `form[data-action-id="auth"]` hittas inte. Produkt-/fixturorsak inte fastställd. |
| 129 | `test-action-settings-acceptance.mjs` | Exakt fullnodstext innehåller också ikon och ”Kvitto” före samma väntade syntetiska årslåsmeddelande. |
| 130 | `test-action-remaining.mjs` | Syntetisk tjänst saknar `previewFixedAssetAcquisition`; esbuild stoppar före browserprov. |
| 131 | `test-action-remaining-guards.mjs` | Samma saknade inventarie-export som 130. |
| 132 | `test-clear-drafts.mjs` | Samma saknade inventarie-export som 130/131. |

KAN-141 stoppar vid saknade `previewForeignBooking`, `previewPeriodizedBooking`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `previewOrdinaryBooking` och ytterligare aktuell export i sin syntetiska accountingService. Ingen fixtur anpassades under körningen. Alla stdout/stderr/exitkoder och fortsättningsbeslut finns i [failures.json](failures.json) och artefaktroten. Dessa fel är inte elva fastställda produktdefekter. Ej nådd ekonomisk/säkerhetsrelaterad täckning betraktas inte som grön.

## Lintjämförelsens innebörd

764 aktuella källfiler behandlades enligt plan, utan `--fix`. Samma installerade ESLint/config användes på exakt fast Git-bas `e714b5bab647080ae79597deb29ac45347efef02` och bundna tidigare rapporter. Matchning krävde samma fil, regel, allvar, diagnos, källkontext och tillåten multiplicitet; flyttade radnummer gav ingen automatisk dispens.

Av 167 fynd matchade 39 exakt. De resterande 128 är **nya eller saknar tillräckligt jämförbart tidigare underlag**, inte 128 belagda nytillkomna produktfel. Många gäller historiska lokala test-/migrationsverktyg, men fynd finns även i produkt-/Edgefiler. Ingen generell avskrivning av dessa fynd görs. Alla regler, meddelanden, positioner, källkontexter och jämförelsereferenser finns i `lint-source.json` och `lint-comparison.json` i bevisroten. Ingen extra lintutredning genomfördes utanför planen.

## Exakt kandidat, isolering och två tekniska förstopp

- Manifest V3 SHA256: **cef0835b4929a54d4dad762d1371ee09dddcc9b2e5822b343376e6b6c1a6fd94**.
- **711 direkta / 2 489 kedjade bindningar**, fasta basreferenser och migrationslås verifierade före aktivering och vid avslut. Samtliga 98 migrationsbytes inklusive 21 KAN-153 bevarade. Inga kandidatbundna filer ändrades under körningen.
- Exakt ägarfönster registrerat före aktivering: **2026-12-30T08:47:00.000Z–2026-12-31T08:47:00.000Z**. Ingen automatisk förlängning, inte heller vid återupptagning.
- Samma godkända MXC-profil/hash, endast loopback och de två godkända byggfontdomänerna externt. Samma Node 24.15.0, Next 16.4.6, Playwright 1.63.0 och CLI 0.180.0-alpha.5.1. Inga nya paket, nätverksprov eller Windows-/brandväggsinställningar. Tidigare accepterad UDPv6-paketspårsbegränsning består.
- Första startförsöket hittade inte gamla Codex-installationssökvägen. `Get-Command` identifierade aktuell `OpenAI.Codex_26.1218.14179.0`; dess CLI hade exakt samma obligatoriska version. Endast sökvägen i den **obundna** körhjälpen ändrades. Appx-metadataläsningen nekades i sandboxen och ersattes inte med Windows-felsökning eller inställningsändring.
- Efter första aktiveringen stoppade den härledda obundna verifieraren på ett gammalt 9C.2-kvitto som krävde tomt register även i aktivt läge. Godkännandet återkallades. Detta var ett fel i körhjälpen: registret är avsiktligt muterbart genom exakt ägar-GO och ingår inte bland kandidatens 2 489 frysta filer. Endast denna jämförelse rättades till krav på exakt godkänd hash/start/slut i aktivt läge. Den riktiga kandidatkontrollen förblev obligatorisk och oförändrad. Full förkontroll, faktisk aktiv kontroll och senare slutkontroller PASS. Inget regressionstest hade startat vid dessa två förstopp; inget test kördes om.

## Återkallande och dokumentation

Slutlig verklig aktiv kandidatkontroll **PASS**. Godkännandet återkallat **2026-12-30T09:15:05.768Z**; registrets exakta ursprungliga tomma bytes återställda. Full efterkontroll och **verkligt kandidatavslag PASS**. Alla egna MXC-jobb avslutade och deras underprocesser stängda. Läsande avslutskontroll visar inga egna processmarkörer och ingen listener på 127.0.0.1:3169. Ingen äldre process avslutades.

[Samlat maskinkvitto](verification.json). Unik bevisrot: **coverage/kan153-9D10/be9ffc65-9405-450e-8fb6-dc697e4e523f/**. Delresultat sparades efter varje kommando; tidigare bevis och fasta utdata är bevarade. Kända auth-/credentialplatser lästes/kopierades/hashades inte manuellt. Tidigare giltiga mekanism-, migrations-, samverkans- och isoleringsbevis återanvänds inom godkänd oförändrad omfattning. Ingen DB-anslutning.

Denna rapport och `PROJECT_STATE.md` skrivs först efter återkallande och verifierat avslag. Tidigare exakta statusbytes är bevarade. Statusuppdateringen avslutar dokumentfrysningen och är ett separat efterföljande dokumentationsdelta; ingen manifestförnyelse eller automatisk godkännandeöverföring. Produkt-/test-/SQL-/Edge-/konfigurations-/integritetskontrollkod är orörd.

Ingen commit, push, deployment, Jira-ändring eller permanent referensövergång. Admin fortsatt av enligt tidigare godkänt 9C.2-underlag, utan ny DB-läsning; KAN-127 pausat. **Invänta separat GO för nästa steg/9E; ingen fortsatt rättning eller aktivering.**
