# KAN-153 5W.2 – årsavskrivning

**Lokalt implementerat och riktat verifierat. Invänta Pontus praktiska/visuella godkännande och separat GO.** [5W.1-kontraktet](5W1-TECHNICAL-CONTRACT.md) är godkänt med PASS inom läsande omfattning enligt aktuellt mandat. 5V.1–5V.3 och tidigare godkända flöden omprövas inte. Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

## Praktiskt och visuellt prov

**[Öppna lokal provvy på port 3195](http://127.0.0.1:3195/)**. Slutartefakt: `coverage/kan153-5W/preview-0cb849b8-0c29-4ec0-a50f-c3a8be8d4b51/`. Verklig FixedAssetsPanel, granskningsdialog, försökshantering, profil-/tokenkontroll och isolerad SQL. Auth, SDK-transport och sidram är syntetiska; inga externa tjänster eller verkliga kunduppgifter. Inköpen är redan bokförda i egna nya provföretag. Inköpsbokning och registeravslut erbjuds inte som tillåtna skrivvägar i denna provvy.

1. Öppna **Årsavskrivning** och bekräfta normalt tolvmånadersår och färdiga inköp. Välj **Granska årsavskrivning**. Normalprovet har 100 000 kr i underlag, 30 000 kr i avskrivning, bokföringsdatum 31/12/2026 och kollektivt restvärde 70 000 kr.
2. Kontrollera inventarienamnet/anskaffningen, D7830/K1220, kontonamnen, datum, separata debet-/kreditsummor och ekonomisk påverkan. Öppna regel-/journalfördjupningen. På mobil ska innehållet kunna rullas medan Tillbaka och bekräftelsen är synliga.
3. Välj **Tillbaka** eller Escape. Inget bokförs och årsbekräftelsen finns kvar. Öppna igen och välj **Bekräfta och bokför årsavskrivning**. Normalprovet ger VER-2, bokförd årsstatus och bevarad historik; omladdning får inte skapa en ny bokning.
4. **Nytt prov: helt avdrag** skapar en separat tvåårskohort: anskaffning 40 000 kr under 2025, redan bokförd avskrivning 12 000 kr, underlag/helavdrag 28 000 kr under 2026 och nytt VER-3. Tidigare års inventarie ska synas. **Nytt prov: många inventarier** visar samtliga 18 inventarier utan kapning. Välj ett nytt prov per omgång; äldre provdata bevaras.

Tidigare provvyer på 3191–3194 och tidigare etappers adresser/artefakter är bevarade. De är äldre versioner, inte aktuell acceptanskandidat. Provstart installerar inga migrationer och ingen ominstallation behövs.

## Vad som har ändrats

Preview är additivt kompletterad med `annual-depreciation-review-v1`: ägare, år/datum, serverns befintliga belopp/metod/regelfakta, hela inventarielistan med aktiverade anskaffningsvärden och namngiven journal. Inga individuella restvärden eller avskrivningsandelar skapas. Den kompakta gröna dialogen återanvänder 5U.3/5V:s disposition, rullning, synligt åtgärdsfält och säkra tangentbordsmönster. Lagrings-/flikfel visas också inne i en öppen dialog.

Den befintliga state-funktionen och ekonomiska reglerna är oförändrade. En liten gemensam SQL-hjälpare ger de två oförändrade journalraderna till både presentation och skrivkärna. För nya granskade requests tas befintlig årsgräns exklusivt först, sedan inventariegränsen och relevanta regel-/inventarie-/körningsradlås. Hela visade serverobjektet återbildas och jämförs före nummer/skrivning; tidigare signatur-/beloppskontroller behålls. Samma total med ändrat namn eller ändrade medlemmar godtas inte som samma granskning.

Gamla ogranskade payloads, confirmedRequest-replay, integer-RPC:ns replay-only och tidigare ACL är bevarade. Nya ofullständiga/okända granskningsfält ger avslag utan legacyfallback. Klienten kräver serverns uttryckliga granskningskontrakt. Replay av en redan exakt bunden årskörning sker före ny beräkning och fungerar även efter ordinarie årslås.

Ny klientlagring sparar ägare och hela oförändrade begäran före transport, under avvisande Web Lock. En skrivfri kvittoläsare jämför befintlig `audit_snapshot.confirmedRequest` och verifierar faktisk körning/transaktion/VER/journal. Ingen ny tabell, försöksnyckel, reservation, transaktionskälla eller raderingsdomän införs. Profilgeneration/pinnat verifierat token och sena resultat binds till rätt ägare. Framgång består vid efterföljande läsfel. Om just kvittots lagring misslyckas efter bekräftad bokning visas framgången tillsammans med en uttrycklig skrivfri kontrollknapp; sparat okänt underlag frigörs först när kvittot kan sparas igen.

**Återhämtningsgräns:** saknad körning, avvikande kvitto och transportfel förblir okända. De frigör inte en ny begäran eller påstår att ett sent anrop är avslutat. Kontrollknappen bokför inget. Endast uttryckligt återspel skickar exakt samma sparade begäran; det befintliga års-/requestdubblettskyddet gäller. Även en skickad inaktuell granskning kan därför kräva fortsatt kontroll utan ny ersättningsbegäran. Ingen generell avsluts-/resetfunktion eller retroaktiv adoption av äldre obundna försök införs.

## Isolerad databas och kompatibilitet

Endast samma tidigare godkända databas: `sololedger_kan153_5d_20261223_9eb8acbc`, **127.0.0.1:5432, OID 111848, PostgreSQL 17/postgres**, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Identiteten kontrolleras per anslutning; inga foreign servers/subscriptions. Inga andra databaser, delade roller eller serverinställningar ändras.

Ny migration, först rollback-verifierad och sedan installerad endast där: `20261228110000_kan153_annual_depreciation_review.sql`. Tre nya funktioner: två privata journal-/presentationshjälpare och authenticated-only kvittoläsare. Endast checked/preview/privat journalskrivkärna ändras bland 191 äldre funktioner; alla äldre ACL och hela tabellkatalogens constraints/index/RLS/grants/triggers är oförändrade. 5D har inte Admin-protokollets inställningstabell; någon Admin-aktivering har inte gjorts. Den tidigare separata Adminflaggan är orörd.

Hosted kompatibilitet är inte verifierad eller publicerad. Senare målmiljö kräver då aktuell live-definition/katalog, exakt godkänd kandidat med dess tidigare förutsättningar och separat migrations-/publicerings-GO. Kör inte installationsverktyget igen; dess kontroll nekar ominstallation.

## Verifiering och bevis

Alla sökvägar nedan ligger under `coverage/kan153-5W/`:

| Kontroll | Resultat och bevis |
|---|---|
| Aktuella lokala definitioner, katalog, äldre data/filer, föreversioner | `prepare-72159218-4b92-4a71-8572-ae464a0730cb/preparation.json`. 191 funktioner, 34 datatabeller, 26 882 inventerade filer; env/auth/credentials undantas från innehållsläsning/hashning. |
| Tolv exakta ekonomiska legacyreferenser före/efter | PASS: `reference-15bdf0e4-de27-4ce8-af2f-b9a42be26dec/baseline.json` och `reference-e819dd99-74cb-477f-be93-82b97133c3af/baseline.json`. Samma återanvända kohorter; journaler, körningsbelopp, metod, år, avslag och nummer identiska. |
| DDL rollback / lokal installation | PASS: `ddl-rollback-e3faf63a-f214-4476-9747-f8baa668b745/result.json` / `install-e2d188d0-54b0-4aa1-a286-37f674e4dd29/result.json`. |
| Serverkontrakt | 13 grupper PASS, inklusive 15 manipulerade requests, skrivfri preview/kvittoläsning, samma belopp/ändrat namn, tvåårs-/PBB-gränser, lås, gamla/nya replay, isolation, andra journalradens rollback och effektiv EXECUTE: `review-9ab41abe-e8a9-40eb-a8c7-bd76d61bbdb5/result.json`. |
| Verklig samtidighet | 10 grupper PASS: fem observerade låsväntningar med kontrollerad blockerande PID, fyra omvända skyddsfall och oberoende ägare: `concurrency-0988de39-ab81-404a-8958-800c26207516/result.json`. |
| Tvåårig ekonomisk integration | Full/ingen momsavdragsrätt PASS med faktiska journaler → moms, NE R10/B4, dashboard, oförändrad bank/egen insättning och ingen reskontrarörelse; tidigare års rapport bevarad, sen aktivering fortsatt nekad: `integration-941651b1-7dbf-4e8b-8348-b9dd1ffb9116/result.json`. |
| Ordinarie spärrar och livscykel | Fem grupper PASS: faktisk årsstängning för 2025 först efter årsavskrivning, replay efter årslås, generisk rättelse nekad, säkert direktavdrag tillåtet, pågående år fortsatt spärrat samt full data-radering endast rollback-bundet och återställd: `lifecycle-bfa1a597-2841-47dd-9b2b-db0e0baf8ace/result.json`. |
| Beständig klientmodell | 27 kontroller PASS: exakt parsing/kvitto, lagringsfel, förlorat svar, läsande återhämtning, explicit replay, fliklås, ägarbyte och felaktigt kvitto: `model-5d57782a-6df3-4cd5-a3a1-838db34b243c/result.json`. Syntetisk SQL-fixtur finns i tests/fixtures; `test:annual-depreciation` är ansluten till framtida regression. |
| Faktisk produkt och SQL i browser | Åtta grupper PASS på slutartefakten: 1440/390/320 px, namn/datum/journal/totaler, fokus/Tillbaka/Escape, helt avdrag, ändrat namn, förlorat svar/omladdning/läsande återhämtning, uttryckligt replay och alla 18 inventarier: `browser-ecd97e25-ed9a-478f-a8d3-08e360d3e1c2/result.json`. |
| Återhämtning/isolering i browser | Sju grupper PASS på slutartefakten: lagringsfel före sändning, dubbelklick/väntespärr/Escape, två flikar utan kö, ägarbyte under skrivsvar med ursprunglig återhämtning, sen preview efter profilbyte, efterläsningsfel, saknat serverkontrakt och sent kvittolagringsfel med synlig återhämtning: `recovery-browser-1cb59072-b33d-4113-b2fe-cc722be4b218/result.json`. |
| Statiskt och befintlig fokuserad kompatibilitet | TypeScript PASS; fem berörda produktmoduler lint-rena, `lint-final-5W2.json`. Befintliga `test-fixed-asset-service.mjs` och `test-fixed-asset-rule-contract.ts` PASS. Ingen full regression/build. Äldre breda panel-/presentations-/generiska handler-fixturer använder tidigare årsflöde och har inte omarbetats eller körts; aktuellt flöde täcks av de nya riktade proven. |
| Bevarande | PASS: `preservation-f42df74f-bd71-43b0-9194-39ffa11357fa/result.json`. Alla äldre inventerade filer och tidigare ägares rader kvar, hela tabellkatalogen och 191 äldre ACL bevarade; godkända köp-/avslutshandlers byteidentiska. Slutlig dokumentations-/källbindning i verification.json. |

Äldre inventarie-/5L-/5U-/5V-bevis återanvänds inom dokumenterade gränser. Förberedelsens första filinventering behövde hoppa över icke vanliga filer, en oinstallerad SQL-draft saknade avslutande semikolon och rullades tillbaka, och provverktygens session-/rollselektor-/ägarfiltrering korrigerades. Admin-inställningstabellens frånvaro verifierades i katalogen efter ett felaktigt provantagande. Misslyckade/ofullständiga försök och äldre provdata/artefakter är bevarade; slutproven ovan är gröna. Inga ekonomiska regler ändrades för att få proven gröna.

## Leveransgräns och nästa steg

Ändrad befintlig produktfil: `FixedAssetsPanel.tsx`. Fyra nya produktmoduler: annualDepreciationReview, useAnnualDepreciationReview, AnnualDepreciationReview och AnnualDepreciationFeedback. Dessutom en ny migration, avgränsade prov-/provvy-/bevarandeverktyg, syntetisk fixtur, npm-provkoppling och aktuell dokumentation. Befintliga accountingService/fixedAssets/result-/moms-/NE-/SIE-motorer är orörda.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt fortsatt okommitterat och inget staged. Ingen ny databas/worktree, reset, verklig kunddata, full projektregression, commit, push, publicering eller Staging-/Production-/Jira-ändring. Ingen full skatte-/uttagskedja, hosted Auth/PostgREST/Storage-paritet eller OS-/servercrashverifiering påstås. Adminflaggan är orörd/inte aktiverad och ska förbli avstängd; **KAN-127 pausat**.

Nästa steg: Pontus praktiska och visuella prov enligt ovan, därefter separat GO. Detta är inte samlad slutacceptans av etapp 5/6 eller publiceringsberedskap.
