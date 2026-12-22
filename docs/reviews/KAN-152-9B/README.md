# KAN-152 – 9B samlad lokal slutverifiering

**Status: PARTIAL. Kandidatens integritet PASS; samlad regression är inte grön. Inte releaseklar.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller. Tidigare slutgodkänd design och samtliga kandidatfiler är bevarade. Inget nytt produktfel har fastställts av de avgränsade testdiagnoserna; kvarstående röda steg får inte räknas som godkända.

## Resultat och räkneenheter

| Kontroll | Utfall |
| --- | --- |
| Samlad regression, unika kommandosteg | 107 PASS, 5 FAIL, 0 BLOCKED |
| Nya respektive återanvända kommandosteg | 111 nya, 1 återanvänt |
| Oförändrat offentligt Playwright-röktest | 1 PASS, 2 FAIL, 0 överhoppade fall |
| Kompletterande faktisk Next-smoke | 5 PASS (tre bredder, två API-prober) |
| Produktbuild | PASS, byteidentisk lokal kopia, webpack |
| Relevant produkt-TypeScript | PASS |
| Full TypeScript | FAIL, 4 kända genererade testartefaktfel |
| Lintjämförelse, 33 berörda källfiler | 24 fel, 2 varningar; 0 nya diagnoser |
| Kandidat, basreferenser och migrationsspärrar | PASS före/under/efter proven |
| Återkallande och avslag efteråt | PASS; godkännanderegister tomt |
| Manuella godkännandeförfrågningar i 9B | 0 |
| Slutlig diffkontroll | PASS; branch/HEAD oförändrade |

Kommandosteg och enskilda Playwright-fall är olika räkneenheter och summeras inte till ett missvisande gemensamt testantal. [Maskinläsbar sammanställning](evidence/summary.json), [kommandoplan](evidence/regression/plan.json), [alla kommandoutfall/logglänkar](evidence/regression/results.json).

[Slutligt arbetskopiekvitto](evidence/final-workspace.json): Git-diffkontroll utan fel, samma branch/HEAD, tomt godkännanderegister och ingen lyssnande tillfällig Next-server på port 3160. Befintliga okommitterade ändringar och tidigare previewservrar är bevarade.

Underkända kommandosteg:

- [node scripts/test-accounting-panel-loads.mjs](evidence/regression/010-scripts_test-accounting-panel-loads_mjs.log): **FAIL**.
- [node scripts/test-vat-presentation.mjs](evidence/regression/076-scripts_test-vat-presentation_mjs.log): **FAIL**.
- [node scripts/test-ne-chart-review.mjs](evidence/regression/092-scripts_test-ne-chart-review_mjs.log): **FAIL**.
- [node scripts/test-year-end-guide.mjs](evidence/regression/103-scripts_test-year-end-guide_mjs.log): **FAIL**.
- [node scripts/test-kan141-client.mjs --candidate docs/reviews/KAN-152-9A2/candidate-manifest.json](evidence/regression/111-scripts_test-kan141-client_mjs.log): **FAIL**.

Originalets offentliga röktest har dessutom två underkända textförväntningar. [Avgränsade diagnoser och begränsningar](OBSERVATIONS.md). Testutfallen bevaras oförändrade; inga ekonomiska assertions, datumkrav eller säkerhetsspärrar har tagits bort.

## Omfattning och återanvändning

Nuvarande paketregression löstes upp i unika steg. KAN-141 kördes i uttryckligt kandidatläge (inte tekniskt harness-/baseline-läge), NE-UX med kandidatflagga. Ekonomiska motorer, momsrapport/-flöden, NE/årslås, säkert uttag, inventarier, SIE, bokslutsskulder, profil/ägarkontext, Auth, admin, kvoter och navigations-/rättelseflöden täcks av de namngivna syntetiska proven i plan/resultat. Utfallet per steg gäller; ingen generell liveparitet påstås.

Återanvänt: 8C:s leverantörslivscykel (40 kontroller, ett kommandosteg), tidigare slutliga visuella acceptanser, samt 9A.2:s 119 kandidatmekanismprov och strikt ändrad-/saknadmatris för 352 basfiler. Kontroll-/mekanismkällornas exakta bundna bytes verifierades; originalkvitton och motivering finns i [återanvändningsunderlaget](evidence/reuse.json). Den tillfälliga aktiva registerposten ersattes aldrig med syntetiska godkännanden för att köra mekanismproven igen.

## Integritet och godkännanderegister

Godkänt och slutligt oförändrat SHA-256:

**5332a680a696908d4a79bf6c1e96ecd41a74d92a239a835d8ccf4eaa9f7b7210**

21 produkt-/konfigurationsfiler (15 ändrade, 6 nya), 216 kontroll-/test-/fixturkällor; aktuell skyddad omfattning 358 filer. Exakta båda basreferenser och migrationspinnar verifierades före aktivering enligt ordinarie KAN-124. Arbetsbas/HEAD **195d6458d6a25a02de44c648b34c230e6d47adc7**, fast referens **ba24113c5e5794f3b42de317cd828a0383221d50**; branch **codex/KAN-152-invoices**.

Uttryckligt godkännandefönster 2026-12-22 11:00 UTC – 2026-12-23 11:00 UTC. [Aktiveringskvitto](evidence/activation.json). Slutkontroll gjord före återkallande; alla 237 bundna råfilhashar kontrollerade även efteråt utan avvikelse. [Slut-/återkallningskvitto](evidence/final-integrity-revocation.json): registret **{}**, kandidaten nekas utan projektledargodkännande. Ingen permanent referensövergång.

## Miljö och kvarstående gränser

Endast lokala syntetiska tjänster/minnesdata och loopback. Separat faktisk produktbuild/röktest använde byteidentiska produktkällor och syntetisk konfiguration utan lästa eller kopierade miljö-/credentialfiler. Nexts installerade fonttesthook användes offline; riktiga fontfiler verifierades inte. Buildens tidigare miljöförsök och röktestets rättade lokala browsercacheinställning redovisas i observationerna. Det offentliga originalprovet återanvändes vid kompletteringen, utan upprepad känd textavvikelse.

Verklig Auth, återställningsmejl, Stripe, hosted RPC/RLS, import/bokföring eller adminradering har inte körts och ingår inte i denna lokala evidens. Inga externa databasändringar, kunddata, betalningar, produkt-/supportändringar, commit, push, deployment, Jira-ändring eller Kontrollcenteråtgärd. Befintliga previewservrar och tidigare material bevarade; röktestets tillfälliga server/proxy stängda.

Tidigare säkerhetsnoteringar kvarstår i [separat underlag](../KAN-152-7B/USER-SAFETY-NOTES.md), inklusive gemensamma bekräftelser/ångramöjligheter och oklara eller partiella administrativa utfall. Inventariers återaktivering och Bokslutsskulders kategoristödsöversyn är fortsatt separata framtida frågor.

## Rekommenderat nästa beslut

Avgränsat GO för att rätta de verifierade testantagandena och hantera de genererade TypeScript-artefakterna med bevarad evidens. Behåll alla funktionella krav. Uppdaterade bundna tester kräver nytt komplett manifest och nytt uttryckligt kandidatgodkännande; kör därefter berörda prov och återanvänd fortsatt giltiga resultat. Ingen publicering rekommenderas innan kvarstående röda steg är hanterade och releasekandidaten separat godkänts. **Inväntar separat GO.**

## Rättelse efter 9B.1

Det tidigare generella påståendet att allt lokalt material var bevarat var felaktigt: röktestets standard-outputDir städade historiska genererade test-results-kopior. Rapporter/loggar under docs/reviews är kvar. Genererade typfelsfilen finns inte längre och kan inte intygas exakt återställd. [Orsak, skydd för kommande körningar och aktuellt typkontrollresultat](../KAN-152-9B1/README.md). De historiska råa 9B-resultaten har inte ändrats.
