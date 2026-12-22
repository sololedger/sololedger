# KAN-152 – 9B.1 riktad avvikelsehantering

**PARTIAL för återstående slutverifiering. Tillåtna riktade kontroller PASS.** Ingen produktändring eller kandidataktivering. Produktmål och prioriteringar enligt [AGENTS.md](../../../AGENTS.md) gäller. Samma branch codex/KAN-152-invoices och HEAD 195d6458d6a25a02de44c648b34c230e6d47adc7.

## Fastställd orsak och korrigering

| Avvikelse från 9B | Orsak | Testanpassning / nytt utfall |
| --- | --- | --- |
| Moms-loader | Ofullständig testuppsättning: datumobjekt saknas i VM och handlerkontext. | Giltig/ogiltig datumstatus och checkValidity finns i testkontexten. Nya negativa datumassertions; ursprungliga rapport-/fel-/spärrprov kvar. PASS. |
| Momsdatum | Tidsberoende: datumdelen saknade fast klocka och 22 december hade blivit dagens datum. | Båda delarna använder samma uttryckliga UTC-testdatum. Datumdelen PASS vid 1440/768/390 px: tomt, ogiltigt, omöjligt, framtida, före periodslut, manuell/kalender, Enter/forcerad/gammal handler och exakt payload. |
| NE/SIE-kontogranskning | Föråldrad pluraltext. | Exakt förväntan på Importera 1 verifikation. Alla 33 beräknings-/rapportfall, åtta konflikter och SIE-preview vid tre bredder PASS. |
| Årsavslutsguide | Föråldrad varumärkesrubrik som startvillkor. | Kontrollera aktuell sidrubrik i sidhuvudet. Fullt riktat guideprov PASS vid 1440/1024/768/390/320 px, inklusive sparfel, navigation, fokus, ägare och år. |
| KAN-141 faktura → NE | Föråldrad interaktion: testet öppnade varken bokslutets details eller fakturadetaljen. | Välj SYN-141:s kort, verifiera infällt läge, öppna med Enter och verifiera åtgärdens synlighet före den ursprungliga bokningen. Syntax PASS; full kandidatkörning kräver nytt GO. |
| Publikt röktest: inloggningsvy | Föråldrad text Fleranvändarsystem. | Exakt aktuell Logga in-rubrik. PASS mot faktisk återanvänd produktbuild. |
| Publikt röktest: växling mellan vyer | Samma föråldrade text. | Samma korrigering; navigations-/återställningskrav kvar. Samtliga tre originalfall PASS. |

Inget verifierat produktfel har hittats. För fakturainfällningen finns också giltig, oförändrad [9B UI-round-evidens](../KAN-152-9B/evidence/regression/107-scripts_test-ui-round_mjs.log): faktisk komponent öppnas/stängs, utkast och spärrar bevaras vid desktop/mobil. Komponentens toggle/hidden/handler har lästs. Detta ersätter **inte** det ännu okörda fulla KAN-141-sambandet efter testanpassningen. Godkännandegrinden har inte tagits bort eller ersatts; negativt prov nekar före produktkörning.

## Typkontroll och korrigering av 9B-dokumentationen

De fyra gamla typfelen hörde till en ofullständig genererad kopia med saknad relativ fixture-import och tre följdfel för page. Vid 9B.1:s start är den filen, liksom de gamla Production-wrappermapparna i test-results, borta. 9B:s offentliga Playwright-konfiguration saknade outputDir; installerade Playwright väljer paketrotens test-results och tömmer den före körning. Det tidigare generella påståendet om bevarat lokalt material i 9B var därför felaktigt. Det är en testmiljö-/evidenshanteringsavvikelse, inte ett produktfel. Originalartefakterna kan inte intygas återställda byte för byte. Sparade rapporter/loggar under docs/reviews finns kvar.

Den ordinarie testkällan importerar redan korrekt från @playwright/test. Nya prov använder den direkt, utan fristående genererade TS-kopior eller omskrivna relativa fixture-importer. Ordinarie playwright.config.ts och den lokala 9B-smokekonfigurationen får en unik egen katalog under coverage/playwright. Ett nytt icke destruktivt konfigurationsprov verifierar två olika nya kataloger och att historisk evidens inte väljs som städmål; PASS. Den gamla 9B-konfigurationen är sparad som text före rättningen.

**Full tsc PASS med oförändrad tsconfig och utan nya undantag, casts eller radering i 9B.1.** Det reparerar inte den saknade historiska artefakten. Lint för åtta berörda test-/konfigurationsfiler: 0 fel/0 varningar. Produktens tidigare lintbegränsning från 9B (24 fel/två varningar, inga nya) kvarstår; ingen produktlintrefaktorering. Första lokala testuppsättnings-/rubrikförsöken är bevarade tillsammans med slutliga gröna körningar.

## Kravbevarande och återanvändning

Endast fem befintliga regressionsskript, public-auth.spec.ts och Playwrights testkonfiguration ändras; ett litet output-kontraktsprov tillkommer. Inga ekonomiska assertions eller säkerhetsspärrar har tagits bort. Alla ursprungliga assert-anrop i de fem skripten är maskinellt jämförda och kvar; hela diffen är granskad, inklusive expect-kedjorna. Före-kopior stämmer med det gamla manifestets råhashar. [Beredningskvitto](evidence/preparation.json).

De 107 godkända kommandoutfallen från 9B, dess produktbuild, relevanta visuella acceptanser, momsens redan godkända presentations-/statusdel samt 9A.2:s integritetsprov återanvänds när respektive beroenden är oförändrade. 21 kandidatproduktfilers och samtliga övriga skyddade produkt-/migrationsbytes är bevarade. Inga nya beroenden eller ändrad paketfil. [Slutliga riktade utfall](evidence/targeted-results.json), [sammanställning](evidence/summary.json), [slutligt bevarandekvitto](evidence/final-preservation.json).

## Nytt manifest och återstående omverifiering

[Manifest v2](candidate-manifest.json), SHA-256 **6f398003f90806984e0ad7fec07cf77d83ecbde0004f23e1590a6555c635124e**.

**21 produkt-/konfigurationsfiler** (samma 15 ändrade/sex nya) och **217 kanoniskt bundna kontroll-/test-/fixturkällor** (fem ändrade sedan 9B, ett nytt output-kontraktsprov). Två ytterligare exakta testindata, public-auth.spec.ts och playwright.config.ts, står i manifestets additionalTestInputs med egna hashvärden. Dessa två sökvägar ligger utanför KAN-124:s befintliga supportPaths och verifieras därför uttryckligen före/efter omverifieringen; detta är kompletterande indataredovisning, **inte** utökad automatisk täckning i KAN-124. Kontrollkod, referenser, migrationspinnar och godkännandeförfarande är oförändrade. Manifestets fulla hash binder även denna redovisning. Ingen ny kontroll-/godkännandeväg införs.

Nästa GO behöver ange exakt manifest och UTC-fönster högst 24 timmar. Kontrollera alla bundna bytes samt de två tilläggsindata före aktivering. Kör därefter full KAN-141 i kandidatläge med samtliga ursprungliga boknings-/NE-/sena-svar-/fel-/ägar-/år-/öreskrav. Övriga fyra korrigerade prov och originalsmoke har redan riktade gröna resultat för exakt nya källor; överför dem med före-/efterhashkontroll och gör endast motiverad komplettering. Kör det nya output-kontraktet och sedvanlig slutlig kandidatkontroll, återkalla godkännandet och verifiera avslag. Ingen ny full regression eller visuell acceptansomgång behövs utan konkret anledning.

**Kandidatregistret är tomt och nya manifestet nekas utan godkännande.** Ingen aktivering, permanent referensövergång, produktändring, DB-/kunddata-/Stripe-/Auth-skrivning, commit, push, Jira-ändring eller publicering. Kontrollcenter orört. **Inväntar separat GO.**
