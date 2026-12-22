# KAN-152 – 7B: lokal Adminimplementation

Produktmålet/prioriteringarna i AGENTS.md gäller. **Produktägaren och projektledaren har slutgodkänt 7B och hela etapp 7 med PASS inom verifierad omfattning. Visuell acceptans och praktisk syntetisk funktionskontroll är godkända.** Samma befintliga checkout, branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Tidigare godkända ändringar är bevarade; leveransen är fortfarande okommitterad och opublicerad. Kontrollcenter ingår inte.

## Slutgodkännande och paus

Slutgodkännandet är dokumenterat i projektstatus och detta granskningsunderlag. [Identifierade användarsäkerhetsfrågor](USER-SAFETY-NOTES.md) är bevarade inför ett kommande separat Jira-ärende; inget ärende skapas här. Ingen ytterligare implementation eller testkörning görs i avslutet.

Nästa beslutade steg är en avslutande **läsande designinventering av NE-bilaga, Hjälp & FAQ, Årsavslut och Bokslutsskulder**. Den inventeringen har inte startats och inväntar separat GO. Arbetet är pausat.

[Faktisk produktförhandsvisning](http://127.0.0.1:3158/): **Implementerad Admin-design** är förvald. Direktimport av ordinarie `AdminPanel` och den nya dialogkomponenten; enbart list-/session-/HTTP-svar är syntetiska. Befintlig jämförelsevy från före 7B finns kvar. Inga verkliga administratörskonton, kunduppgifter, Stripe-, Storage-, Auth- eller databasanrop används. Provvyns radering påverkar endast exempel i sidans minne.

## Ändringar

- `src/components/AdminPanel.tsx`: godkänd översikt, tabell, mobil-/surfplattekort med symmetri, svenska statusetiketter, synliga spärrorsaker, samtliga **33 räknarkategorier** och godkänd konsekvensdialog. Raderingsfelet visas även inne i dialogen. Efter framgång får kvittot fokus när målraden försvinner.
- Synkron ref-spärr sätts före första await i raderingshandlern. Den nekar dubbel bekräftelse, Avbryt och andra förhandsvisningar medan operationen pågår, även via gamla callbacks innan React hunnit uppdatera knapparna. Ett sent förhandsvisningssvar får inte byta mål under pågående radering. Förberedd radering från avmonterad komponent får inte skickas efter kontextbyte. Inget skickat serveranrop avbryts.
- `src/components/AdminDeletePreviewDialog.tsx`: specifik native dialog, Avbryt får initialt fokus och är Enter-standard, Tab/Shift+Tab hålls inom dialogen och fokus återgår vid avbrytande. Escape går via förälderns synkrona spärr. Under radering är båda knappar spärrade, fokus hålls i dialogen och den fasta rubrikdelen visar **”Radering pågår och kan inte längre avbrytas. Vänta på resultatet.”** Även äldre Avbryt-callback ignoreras. Efter fel släpper väntespärren så befintlig fel-/avbryt-/manuell återförsökshantering finns kvar.
- `src/app/globals.css`: enbart tillagd Admin-avgränsad presentation. All tidigare CSS är exakt bevarad som prefix. Ingen ändring av andra sidor, nya beroenden eller designramverk.
- `scripts/test-admin-presentation.mjs`, `admin-presentation-harness.mjs`, `tests/fixtures/adminPresentation.mjs`, `package.json`: reproducerbart direktimporterat produktprov med syntetiska gränser. Ny `test:admin-presentation` samt tillägg efter Profil/SIE-provet i domain-kedjan. Ingen full kedja körd.

## Bevarade funktioner och gränser

Exakt samma två HTTP-anrop (URL, POST, headers och body) för `dry-run` respektive `delete`, samma valda användar-ID, räknarnormalisering och svarshantering. `loadUsers` och `errorMessage` är exakt oförändrade. Klientens adminmålsspärr bevaras; under pågående radering spärras även övriga förhandsvisningsknappar.

Serverkod, RPC, RLS/grants, raderingsordning och räknarbibliotek är orörda. Behörighetskontroller i Edge-koden verifierar fortfarande identitet och adminroll samt nekar eget konto/adminmål; målprofilen måste finnas. Den befintliga processen avslutar eventuell Stripe-prenumeration före fortsatt radering, hanterar Storage, använder atomisk DB-radering med restkontroller och tar Auth sist. Ingen driftsatt kontroll eller faktiskt utfall har verifierats på nytt i denna lokala uppgift.

Redovisningsintegration: serverns radering kan påverka hela målpersonens bokföring/journaler, fakturor, moms, inventarier, rapportunderlag och historik. 7B ändrar **ingen** sådan raderings-/beräknings-/återställningslogik, transaktionskälla, betalning, NE/resultat/balans, årslås, SIE eller migrationsdefinition. Endast presentation och spärr före samma befintliga anrop ändras. Ingen faktisk journal-/rapport-/hosted raderings-E2E är tillämplig/tillåten här; framtida server-/livscykeländringar kräver separat GO och relevant verifiering. Syntetiska prov är inte bevis på serverauktorisering eller full raderingsparitet.

[Övriga användarsäkerhetsfrågor](USER-SAFETY-NOTES.md) är dokumenterade för kommande Jira-ärende. Generell dialogmodernisering, förhandsvisningars sekvens/giltighet utanför radering, okända antal samt hantering av partiella/oklara utfall är inte implementerade i 7B. Ingen Jira-ändring gjord.

## Riktad verifiering och återanvändning

PASS:

- Faktisk produktlayout vid **320/768/1024/1440 px**, kompletterad med startad faktisk vy vid **390/768/1440 px**. Godkända 7A-resultat för oförändrade innehålls-/statusvillkor och övriga bredder återanvänds. Symmetriska översiktskort, surfplattepar med linjerade knappar, ingen vågrät överflytning och alla 33 kategorier/etiketter exakt jämförda mot biblioteket.
- Avbryt/Enter/Escape före radering ger noll raderingsanrop; fokus återgår. Tab/Shift+Tab och säkert standardval bevarade.
- Samma synkrona batch anropar Bekräfta två gånger, gammal Avbryt-callback, annan förhandsvisningscallback och native cancel-event: dialog/mål består, cancel-event stoppas och exakt **ett** simulerat delete-anrop skickas för ursprungligt mål. Därefter är Avbryt, Escape och båda knappar spärrade; Tab hålls i dialogen.
- Väntemeddelandet är synligt i mobilens viewport. Efter simulerad framgång visas kvitto, fokus flyttas dit och listan uppdateras. Ett tidigare skickat förhandsvisningssvar kan inte ersätta målet under radering.
- Simulerat raderingsfel visar befintligt fel i dialogen, återaktiverar Avbryt och tillåter ett senare avsiktligt försök. Inget automatiskt återförsök. Förberedd gammal raderingscallback efter remount ger noll delete-anrop.
- Befintligt `test-admin-delete-dry-run.ts`: räknarkontrakt, normalisering och Edge-kodens kategorier/statusgränser. Inga ändrade eller borttagna krav.
- Relevant TypeScript via befintlig lokal konfiguration som undantar äldre genererade artefakter; berörd lint **0 fel/0 varningar** (även före-kopian grön). Full typkontroll med redan accepterade genererade fel samt annan sidas accepterade lintbegränsning omkörs inte utan anledning.
- Bevarandekontroll: tidigare produkt-/testdiff, CSS-prefix, anropskontrakt och beroenden exakt bevarade utom det avsedda nya testtillägget. Diffkontroll PASS. Startad länk serverar exakt byggd HTML; bara localhost-dokumentanrop, inga browserfel eller browserlagring. CSP `connect-src 'none'` och strikt syntetisk fetch/XHR/WebSocket-spärr.

Ett nytt provs textselektor rättades från liten till stor bokstav för den redan godkända konsekvenstexten ”Bokföring”. Ingen produktassertion togs bort. Ingen full regression eller omotiverad omkörning av oförändrade ekonomiska flöden.

## Granskning och nästa beslut

I [förhandsvisningen](http://127.0.0.1:3158/): välj **Implementerad Admin-design**. **Förhandsgranska radering** öppnar dialogen; prova Avbryt/Enter/Escape före radering. Exemplet **Håll kvar pågående radering** visar väntespärren i högst fem sekunder. Ett klick på permanent radering simulerar enbart i sidans minne; ingen faktisk radering kan ske via denna vy. **Återställ syntetiska uppgifter** återställer exemplen när dialogen är stängd.

Bygg: `node coverage/kan152-admin/build.mjs --build-only`; start vid behov: `node coverage/kan152-admin/build.mjs` på `127.0.0.1:3158`. Riktat prov: `npm run test:admin-presentation` med tidigare befintlig lokal Playwright-browsermiljö. Före-kopior, skärmbilder och kvitton i git-ignorerad `coverage/kan152-admin/7B/`: `presentation-result.json`, `live.json`, `preservation.json`, `lint-before.json`, `lint-final.json`. Tidigare förhandsvisningar på 3152/3155/3156/3157 är bevarade.

Ingen verklig radering, kunddata, databasändring, kandidataktivering, permanent integritetsreferens, full regression, commit, push, deployment, Jira-ändring eller publicering. KAN-124 och Kontrollcenter orörda. **Hela etapp 7 är slutgodkänd med PASS inom verifierad omfattning. Paus i väntan på nästa GO.**
