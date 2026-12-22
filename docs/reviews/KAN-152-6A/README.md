# KAN-152 – 6A: Profil och SIE, syntetisk designförhandsvisning

Aktuella riktade finjusteringar och teststeg finns i [6A.1](6A1.md). Nedan är underlaget från 6A; produktimplementation är fortsatt inte gjord.

[Lokal jämförelse](http://127.0.0.1:3157/). Välj **Befintlig design** eller **Designförslag**, sedan **Profil** eller **SIE-dialog**. Endast syntetiska uppgifter och simulerade åtgärder i sidans minne. Inga externa anrop, Auth-/databasanslutningar eller kunduppgifter. Produktmål och prioriteringar enligt AGENTS.md gäller; Fakturor, Moms och Inventarier bevaras lokalt, okommitterade och opublicerade.

## Underlag och presentation

Återanvänder [förberedelsen](../KAN-152-6-PREPARATION.md), KAN-104:s profilkontext, tidigare profilutkastbevis, godkända KAN-106-skatteinställningar och [5B-dialogreferensen](../KAN-152-5B/README.md). Ingen ny redovisningsgranskning eller full regression. Relevant installerad Next-dokumentation om klientkomponenter läst; förhandsvisningen är en fristående React-bundle, inte en ändrad Next-produktrutt.

- Befintlig jämförelsevy importerar aktuella `ProfileSettings` och `SieImportModal` genom samma lokala byggverktyg, utan presentationsändring. Externa tjänster ersätts uttryckligen med syntetiska svar.
- Förslaget är virtuella komponentkopior, endast under git-ignorerad `coverage/kan152-profile/`. Profilen får kompakta kort, läsbar rubrikhierarki, tydliga etiketter, gröna/vita aktiva och grå inaktiva knappar, högst två fältkolumner och en kolumn på mobil. Företags-/momsfälten behåller samma grupper och gemensamma sparformulär. Betalningskonton, lösenord och skatt sparas separat. Väsentliga varningar och osparad status finns kvar.
- Godkända `TaxSettingsSection` och `AnnualRateEditor` återanvänds från faktisk källa. Inkomstårsval och årsprocent har ett lokalt syntetiskt underlag; inga nya skatteberäkningar eller serverprotokoll. Årsprocent, osparat reglage och separat Spara visas. Syntetiska årsinställningar ersätter inte verifiering av verklig revisionshistorik/konflikthantering.
- SIE-dialogen följer 5B:s ram, färger, knappar och fokusprinciper: native dialog, tangentbordsstyrt filval, fokuscykel/fokusretur, steg filval → granskning → import → kvitto, läsbar filsammanfattning och synliga fel/NE-varningar. Stäng och Escape spärras i förslaget medan importanropet väntar. Ingen automatisk ny import görs vid fel eller oklart utfall; befintligt besked att kontrollera historiken bevaras. Importtjänstens protokoll förändras inte.
- SIE-ångring och rensning av betalningskonto visas i en lokal bekräftelsedialog med Avbryt som initialt fokus/Enter-val. SIE-ångring behåller originalets fullständiga ekonomiska text: KORRVER skapas, original bevaras och befintliga årslås-/moms-/rättelsespärrar gäller. Samma befintliga handler används efter bekräftelse, med endast syntetiskt RPC-svar.

## Praktisk granskning

På Profil kan företagsuppgifter, moms, konton, årsprocent och lösenord ändras och sparas var för sig i minnet. Byt flik/design för att jämföra och kontrollera profilutkast. Exempelväljaren visar oklar momsstatus, saknade/laddande/felande konton, sparfel, historikfel och importens lås/kvot/dubblett/oklara utfall. Exempelbyte återställer syntetiska profilutkast; inget sparas mellan sidladdningar.

På SIE-fliken finns nedladdningsbara syntetiska testfiler: balanserad, blockerad obalans och NE-granskningsbehov. Öppna dialogen och välj testfilen. Egen fil ska också vara syntetisk. Under **Provkontroller och avgränsning** kan importsvar hållas kvar och slutföras manuellt; normalt kommer svaret efter ungefär en sekund. Kundportalen är inte ansluten och kan inte användas i denna förhandsvisning.

## Verifierade befintliga avvikelser

1. **Tömt momsstartdatum kan lämna tidigare datum aktivt.** Reproducerat i den faktiska datumkomponenten och profilens befintliga handler, i både befintlig och föreslagen presentation: utgångsvärde `2026-01-01` → töm synlig datumtext → ändra företagsnamn → Spara. Det tomma valfria datumfältet är enligt native formulärgiltighet giltigt, men datumcallbacken tömmer inte profilutkastet. Den syntetiskt fångade profiluppdateringen innehåller fortfarande `2026-01-01`. Ingen verklig profilsparning gjord. Ogiltig text `31/02/2026` blockeras däremot av formuläret. Manuell giltig text och kalenderfältets input/change-händelser ger rätt datum. Kalenderknappens operativsystemspecifika visuella kalender har inte granskats manuellt.
   - Ingen rättning gjord, inte heller i gemensamma `SwedishDateInput`. Rekommenderat inför separat implementations-GO: avgränsad profillösning som inte kan spara ett dolt tidigare datum, med regressionsprov för tom/ogiltig/manuell/kalendervald text. Gemensam datumändring med påverkan på andra sidor kräver uttryckligt utökat GO.
2. **Stängning av befintlig SIE-dialog avbryter inte importanropet.** Reproducerat med originalets UI/handlers och fördröjt syntetiskt tjänstesvar: dialogen stängs, anropet fortsätter, uppdatering/kvitto kommer därefter och kvittot kan visas vid återöppning. Detta är en verifierad presentationsbegränsning, inte ett påvisat bokföringsfel eller en verifierad dubbelimport. Förslaget demonstrerar väntespärr och tydlig information; produktkoden är orörd.

## Riktade resultat och begränsningar

PASS inom syntetisk omfattning:

- Datumundersökningen ovan; befintliga native spärrar för ogiltig text och korrekta ISO-värden vid manuell inmatning/kalenderhändelser.
- Förslagets Profil/SIE vid 320/390/768/1024/1440 px; slutliga stil-/etikettjusteringar samt ångringsdialog vid 320/390/768/1440 px. Befintliga jämförelsevyer vid 390/768/1440 px. Ingen vågrät sid-/dialogöverflytning; manuellt lästa skärmbilder kompletterar layoutassertions.
- Profilutkast kvar vid flik-/designbyte. Separata profil-/betalningskonto-/lösenords-/årsprocentsåtgärder; profiluppdateringen innehåller varken lösenord eller betalningsroller. Syntetiska årsinställningar hålls åtskilda.
- SIE med faktisk parser: balanserad fil, blockerad obalans och NE-varning. Simulerade tjänstesvar för lyckad import, dubblett, låst år, kvot och oklart utfall. Inga automatiska återförsök. Förslagets väntespärr hindrar stängning/Escape och ger ett simulerat importanrop samt kvitto.
- Tangentbordsstyrt filval, Tab/Shift+Tab, Escape, fokusretur. SIE-ångring: initialt Avbryt, Enter/Escape ger noll anrop, Bekräfta ger ett oförändrat RPC-format och historiken bevaras i vyn.
- Centrala färgpar: aktiv knapp vit/grön 5,48:1, normal text 7,58:1, varning 6,84:1 och fel 5,91:1. Detta är riktad kontrastkontroll, inte en full tillgänglighetsrevision.
- Inga browserfel eller externa nätanrop i godkända körningar. CSP `connect-src 'none'`, spärrad fetch/XHR/WebSocket och ingen browserlagring. Lokal server binder endast `127.0.0.1`.
- Produktdiffen för `src`, `scripts`, `tests`, `supabase`, `package.json` och `package-lock.json` är exakt oförändrad mot före 6A. `git diff --check` PASS.

En lokal testselektor anpassades till befintligt laddningstillstånd, en till etikettens namn och en till listans punktprefix. Filvalstestet inväntar dialogens initiala fokus innan Enter. Dessa var provharness-/selektorproblem; inga produktkrav sänktes. Resultat återanvändes för redan verifierade tillstånd; endast berörda slutjusteringar kontrollerades igen.

Kvitton och skärmbilder finns i git-ignorerad `coverage/kan152-profile/`: `verification.json`, `extra-verification.json`, `final-scope.json`, `comparison.json` samt `*-profile-final.png`, `*-sie-final.png`, `*-undo.png` och `*-before.png`. Återbygg: `node coverage/kan152-profile/build.mjs --build-only`. Start: `node coverage/kan152-profile/build.mjs` på `127.0.0.1:3157`. Playwright använder den befintliga lokala browserinstallationen via `PLAYWRIGHT_BROWSERS_PATH`; inga beroenden eller browsers installerades.

Verklig Auth, databas/RPC, serverns ekonomiska kontroller och full historik/revisionsparitet har inte körts eller verifierats på nytt. Ingen full regression eller ny full TypeScript-körning; den tidigare genererade testfilsbegränsningen är fortsatt uppskjuten enligt projektledarens beslut. Denna fristående designvy är ingen releasekandidat eller permanent integritetsreferens.

Samma checkout, branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Endast lokal förhandsvisning och dokumentation tillagda. Ingen produktimplementation, kandidataktivering, commit, push, deployment, Jira-/databas-/kunddataändring. KAN-124 och Kontrollcenter orörda. **Inväntar produktägarens visuella acceptans och separat GO före produktimplementation/datumrättning.**
