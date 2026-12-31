# KAN-155 – muspekare och Mer-menyn

Lokal presentationsändring för Jessikas användning enligt produktmålet och arbetsprinciperna i [AGENTS.md](../../../AGENTS.md). Jira: [KAN-155](https://sololedger.atlassian.net/browse/KAN-155), Medium / In Progress enligt uppdraget. Arbetsbranch `codex/KAN-155-cursors-more-menu`, bas `0889e82f54b1b40eba50aa50941a51e909cbe31b`. Ingen publicering eller databasanslutning.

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

V2-manifestet förbereds först efter slutliga produkt-/test-/fixtur-/dokumentationsbytes och binder hela stödregisterinventeringen. Kontextfilen binder även denna rapport, PROJECT_STATE, regler, förberedelseverktyg och lokala bevis. Förehashar jämförs med både exakt arbetsbas och permanent referens. Alla 448 skyddade filer och migrationslås kontrolleras; endast de två produktfilerna ovan får skilja. Manifestets exakta hash och förberedelseutfall finns i `preparation.json`. Förberedelsen skapar inget godkännande. Läsande kontroll: `node docs/reviews/KAN-155/prepare-candidate.mjs --verify`.

Ordinarie produktgrind ska avvisa produktändringarna och kandidatgrinden ska avvisa saknat projektledargodkännande. Registret förblir tomt. Ingen kandidataktivering, permanent referensövergång, push, deployment, Staging-/Production-/Jira-statusövergång görs. Exakt kandidatgodkännande krävs separat enligt [PRODUCT-INTEGRITY.md](../../PRODUCT-INTEGRITY.md). Godkännandegrindad produktregression är inte körd eller påstådd som PASS. Den skrivfria presentationskontrollen ersätter inte denna grind.

Nästa kontrollpunkt: projektledarens granskning och produktägarens praktiska lokala acceptans. Fortsätt i samma chatt för denna avgränsade granskning; vid önskat chattbyte inväntas projektledarens besked. Ingen publicering följer automatiskt.

## Praktisk lokal acceptans

1. Kör `node scripts/kan155-preview.mjs` i projektmappen. Öppna [lokal provvy](http://127.0.0.1:3205). Servern binds endast till 127.0.0.1. Den kräver inga miljöfiler eller inloggningar.
2. På dator: öppna Mer. Bedöm rubriker, avdelare, ikoner, gröna hover-/aktivmarkeringar och avstånd. Prova alla alternativ. Syntetisk sidnyckel visas som kvitto; faktisk sidinläsning/ekonomi ingår inte i provvyn.
3. Prova Tab till Mer, Enter, pilar, Enter/mellanslag, Escape och Tab ur menyn. Fokus ska vara synligt och Escape återgå till Mer. Grupprubriker ska inte reagera på musen eller bli egna tangentbordsstopp.
4. Prova checkboxen ”Visa syntetisk Admin-roll”: Admin ska bara finnas när den är vald. Det här aktiverar ingen riktig Admin-funktion.
5. Prova 320–390 px mobilbredd, öppna menyn och välj sida. Alla texter ska rymmas. Prova aktiva/inaktiva kontroller, kort, rad, flik, ikon, kryssruta och textfält under menyn.
6. Stäng provservern med Ctrl+C. Praktisk acceptans och exakt kandidatgodkännande återstår innan eventuell separat publicering.

![Mer-menyn i skrivfri lokal provvy](../../../coverage/kan155/menu-detail.png)
