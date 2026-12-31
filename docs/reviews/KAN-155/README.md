# KAN-155 – muspekare och Mer-menyn

Lokal presentationsändring för Jessikas användning enligt produktmålet och arbetsprinciperna i [AGENTS.md](../../../AGENTS.md). Jira: [KAN-155](https://sololedger.atlassian.net/browse/KAN-155), Medium / In Progress enligt uppdraget. Arbetsbranch `codex/KAN-155-cursors-more-menu`, bas `0889e82f54b1b40eba50aa50941a51e909cbe31b`. Ingen publicering eller databasanslutning.

**Uppdatering steg C:** projektledaren har godkänt A/B med PASS inom verifierad omfattning. Produktägaren har rapporterat **6/6 PASS** i praktisk lokal acceptans och godkänt utformningen vid produktcheckpoint `2ef5b15bc9aeb0915a23eae248c1f89d73dc72ef`. [Aktuell kandidat och publiceringsplan](../KAN-155-C/README.md). Produktkod, tester och ursprungliga bevis är oförändrade; denna rapport uppdateras endast för acceptans och aktuell kandidathänvisning.

## Leverans

- `src/app/globals.css`: gemensamma semantiska pekarregler för knappar, länkar med mål, select, summary, relevanta inputtyper, interaktiva roller och etiketter runt fil-/kryss-/radiokontroller. Inaktiva kontroller, även via fieldset, får förbudspekarens tydliga signal. Inert innehåll får vanlig pekare. Vanliga textfält behåller textmarkör. Ingen regel gissar klickbarhet från en div, tabellrad eller hoverklass.
- `src/components/Layout.tsx`: två namngivna grupper, små versala grupprubriker, diskret grön bokslutsrubrik, tydlig avdelare, sex matchande dekorativa SVG-ikoner, ljusgrön hover, grön aktiv sida och tangentbordsfokus. Bredd 18 rem på dator; boksluts-/övrigtalternativ får egna rader på smal mobil. Huvudnavigation, menyer, sidnycklar, callbacks och `isAdmin`-filtrering bevaras. Mobilens aktiva sida följer samma gröna språk.
- Nya verifieringsfiler: `tests/fixtures/cursorsMoreMenu.tsx`, `scripts/kan155-preview.mjs`, `scripts/test-cursors-more-menu.mjs`. Separat V2-förberedelse: `prepare-candidate.mjs`, `candidate-manifest.json`, `preparation.json` och `scripts/kan155-candidate-context.json`. Aktuellt handoff i `PROJECT_STATE.md`.

Kontrollcentret, ekonomiska beräkningar, RPC/SQL/Edge, autentisering, behörighetslogik och integritetsmekanism/referenser är oförändrade. De 252 äldre ospårade filerna bevaras; förberedelsekontrollen jämför sökväg/storlek/ändringstid utan att läsa eventuellt hemligt innehåll.

## Verifiering och bevisgränser

Riktat skrivfritt Playwright-prov: `node scripts/test-cursors-more-menu.mjs`. Den riktiga Layout-komponenten och full produkt-CSS körs med syntetiskt sidinnehåll. Provet täcker 1440, 1024, 390 och 320 px: gruppering, inaktiv rubrik/hover, aktiva markeringar, ikonernas tillgänglighet, Enter/mellanslag, piltangenternas omlopp, Escape, Tab, fokus, utanförklick, alla befintliga sidval och utloggningscallback, Admin synlig/dold samt pekare och textmarkörer. 288 befintliga JSX-klickmål inventeras; inga ospecificerade klickbara behållare hittades. Eventhandlers och menyernas roll-/tangentbords-/fokuslogik jämförs med arbetsbasen. Provets requests ska vara noll utöver den lokalt simulerade HTML-sidan. Inget auth-/DB-/bokföringsanrop görs.

TypeScript: `npm run typecheck`. Riktad ESLint för Layout, ny fixture och de nya verktygen. `git diff --check`. Resultat och råhashbindning finns i `coverage/kan155/result.json` och `bindings.json`; skärmbilder i samma katalog. Tidiga provfel gällde färgformat, fokusprov efter musinteraktion samt för bred syntetisk fixture. De rättades inom uppdraget. Bildgranskningen ledde också till bättre rader för långa mobilalternativ och ett test som kräver att menytexterna ryms. Slutresultatet avser den slutliga omkörningen.

Ingen full regression/build eller ekonomisk E2E: ändringen är begränsad till CSS/menypresentation och rör inga ekonomiska kontrakt eller skrivvägar. Det riktade provet verifierar befintlig Admin-synlighet med den oförändrade `isAdmin`-propens båda värden; det styrker inte en ny hosted autentiserings-/behörighetskontroll. Äldre fulla regressions-PASS används inte som en ny PASS för ändrad produktkod. Tidigare accepterad lintskuld kvarstår; den utvidgas inte av den riktade kontrollen.

## Integritet och nästa beslut

Det ursprungliga V2-manifestet `candidate-manifest.json`, kontextfilen och `preparation.json` bevaras som A/B-historik, hash `00c39042c9296e2d9f4f328ed76456f4388b5c341e4a556a0bd809bdb5755557`. Acceptansdokumentationen ändrar bundna bytes; den kandidaten är därför ersatt av [steg C](../KAN-155-C/README.md). Kör nu `node docs/reviews/KAN-155-C/prepare-candidate.mjs --verify`. Den gamla verifieraren ska inte användas som aktuell kandidatkontroll. Permanent referens, mekanism och migrationslås är oförändrade.

Ordinarie produktgrind ska avvisa produktändringarna och kandidatgrinden ska avvisa saknat projektledargodkännande. Registret förblir tomt. Ingen kandidataktivering, permanent referensövergång, push, deployment, Staging-/Production-/Jira-statusövergång görs. Exakt kandidatgodkännande krävs separat enligt [PRODUCT-INTEGRITY.md](../../PRODUCT-INTEGRITY.md). Godkännandegrindad produktregression är inte körd eller påstådd som PASS. Den skrivfria presentationskontrollen ersätter inte denna grind.

Nästa kontrollpunkt: projektledarens granskning av steg C:s exakta kandidat. Praktisk lokal acceptans är klar 6/6 PASS. Fortsätt i samma chatt; vid önskat chattbyte inväntas projektledarens besked. Ingen publicering följer automatiskt.

## Praktisk lokal acceptans

1. Kör `node scripts/kan155-preview.mjs` i projektmappen. Öppna [lokal provvy](http://127.0.0.1:3205). Servern binds endast till 127.0.0.1. Den kräver inga miljöfiler eller inloggningar.
2. På dator: öppna Mer. Bedöm rubriker, avdelare, ikoner, gröna hover-/aktivmarkeringar och avstånd. Prova alla alternativ. Syntetisk sidnyckel visas som kvitto; faktisk sidinläsning/ekonomi ingår inte i provvyn.
3. Prova Tab till Mer, Enter, pilar, Enter/mellanslag, Escape och Tab ur menyn. Fokus ska vara synligt och Escape återgå till Mer. Grupprubriker ska inte reagera på musen eller bli egna tangentbordsstopp.
4. Prova checkboxen ”Visa syntetisk Admin-roll”: Admin ska bara finnas när den är vald. Det här aktiverar ingen riktig Admin-funktion.
5. Prova 320–390 px mobilbredd, öppna menyn och välj sida. Alla texter ska rymmas. Prova aktiva/inaktiva kontroller, kort, rad, flik, ikon, kryssruta och textfält under menyn.
6. Stäng provservern med Ctrl+C. Checklistan har accepterats med samlat 6/6 PASS enligt produktägarens besked; exakt kandidatgodkännande och eventuell publicering är separata beslut.

![Mer-menyn i skrivfri lokal provvy](../../../coverage/kan155/menu-detail.png)
