# KAN-152 – 4B: lokal Momsimplementation

Produktmål/prioriteringar enligt AGENTS.md gäller. Godkända fakturor 3/3.1 och Momsförslag 4A/4A.1 bevaras. Samma befintliga checkout, branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Leveransen är okommitterad och opublicerad. Nästa beslut är produktägarens slutgodkännande.

## Produktändringar

- `src/components/Momsrapport.tsx`: godkänd kort-/rapport-/åtgärdshierarki, nettofärger, öppningsbar vägledning, synliga varningar och dynamiska förklaringar vid inaktiva knappar. Ursprungliga rapportfält, belopp, historik, status och kontroller återanvänds.
- `src/components/VatPeriodCreationPanel.tsx`: förklaringar vid inaktiv granskning/bekräftelse. Ingen ändrad plan-, skapande-, osäkerhets-, återförsöks- eller dialoglogik.
- `src/components/useVatDateField.ts`: Moms-lokal observation av det synliga datumfältet. Återanvänder `SwedishDateInput` och befintlig datumparser. Native giltighet och synlig text måste överensstämma med kalenderns sparade ISO-värde. Handlern jämför också med just det ISO-datum som den ska skicka.
- `src/app/globals.css`: enbart tillagd `.sl-vat`-avgränsad Momsdesign. Tidigare filinnehåll, inklusive fakturadesignen, är exakt bevarat.
- `scripts/test-vat-presentation.mjs`, `tests/fixtures/vatPresentation.mjs`, `package.json`: reproducerbar, deterministisk syntetisk regression för faktisk produktpresentation och datumfelet. Registrerad i befintliga `test:vat-periods`, som redan ingår i regressionskedjan. Ingen full regression körd.

## Datumfelets orsak och rättning

Den gemensamma komponenten behåller tidigare ISO-värde vid viss ogiltig text och tomt frivilligt fält. Moms använde tidigare bara detta ISO-värde. Ändringen är lokal: de tre Momsfälten är obligatoriska, tre befintliga tillåtlighetsuttryck får ytterligare synlig giltighetskontroll och tre handlers kontrollerar fältet synkront före bekräftelse/anrop. Ett väntande bildruteanrop, Enter eller forcerad äldre handler kan därför inte använda ett dolt tidigare datum. Ogiltig text kan fortfarande granskas och rättas; manuell inmatning och kalenderval fungerar.

`SwedishDateInput.tsx` och `CustomerInvoicesPanel.tsx` är byteidentiska mot etappens start. Ingen gemensam datumkomponent har ändrats; separat GO behövde inte inväntas.

## Redovisningsintegration och avgränsning

Inga nya transaktionskällor, beloppsberäkningar eller RPC-payloads. Befintliga handlers behåller samma anrop, idempotens, kontext-/återspelningskontroller och uppdateringar efter svar. Momsaggregation, period-/deklarationsstatus, NE/resultat/balans, dashboard, rättelser, SIE och årslås ändras inte. Server-/DB-kod, migrationsfiler och säkerhetsgränser är orörda. Endast en otillåten klientåtgärd med osynligt tidigare datum stoppas tidigare.

Full journal-/NE-/dashboard-/hosted RPC-E2E är inte tillämplig på denna presentations- och fältgiltighetsändring; inga ekonomiska regler eller serveroperationer ändras. Verifieringen gäller verklig React-kod mot syntetiska tjänster och källjämförelse, inte live bokföring eller Auth/RPC-paritet.

## Riktad verifiering

PASS:

- Faktisk produktvy vid 320/390/768/1440 px: ej beräknad, öppen, stängd, deklarerad, delvis/helt avräknad, helt flyttat belopp, skuld, återbetalning, noll, granskningsbehov och rapportfel. Stängning/deklarationsmarkering, separata skattekontoflöden och periodskapande med pågående spärrförklaringar provas.
- Datum för deklaration, avräkning och pengaöverföring vid 390/768/1440 px: tomt, omöjligt, ogiltigt, framtida samt deklarationsdatum före periodslut. Enter, forcerad handler och samma-anrops-stale-handler ger noll syntetiska skrivningar. Manuell inmatning och kalenderns faktiska input/change-hantering skickar exakt valt datum. Knappfärger, tillgängliga spärrbeskrivningar och tangentbordsdialog provas.
- Befintliga skript: `test-vat-lifecycle-ui.ts`, `test-vat-settlement-ui.ts`, `test-tax-account-movement-ui.ts`, `test-vat-report-presentation.ts`, `test-vat-period-creation-browser.mjs`. De ursprungliga funktionella kraven är oförändrade.
- Relevant TypeScript-kontroll med lokalt konfigurationsundantag för genererade testartefakter; berörd lint: 0 fel/0 varningar; `git diff --check`.
- Källjämförelse: 107 ursprungliga deklarationer, alla ursprungliga effekter och topphjälpare. Bara tre tillägg för native datumgiltighet i gates/handlers. Alla ursprungliga disabled-attribut och periodskapandets kod före renderingen bevarade. Inga nya CSS-regler utanför `.sl-vat`.
- Startad länk, faktiska färger, felaktigt datum och overflow kontrollerade separat vid 390/768/1440 px. Bara lokalt dokumentanrop; inga externa transporter.

Ordinarie `npm run typecheck` stoppas av fyra redan kända fel i `test-results/kan114-production-public-1797798086399/public-auth.spec.ts` (saknad `./fixture` och följdfel). Inga kvarvarande produkt-/testkodsfel i den relevanta typkontrollen. Full regression och full tillgänglighetsrevision ingår inte.

## Granskning och bevis

[Faktisk lokal produktvy](http://127.0.0.1:3155/): välj **Implementerad Momsdesign** och använd syntetiska provkontroller. Direkt produktimport; ingen virtuell ersättningspresentation. Tidigare Moms-snapshot finns för jämförelse. Fakturareferens på port 3152 är bevarad.

Lokala kvitton under git-ignorerad `coverage/kan152-vat/4B/`: `presentation-result.json`, `preservation.json`, `lint-final.json`, fem testloggar, `live.json` och skärmbilder. Bygge/start: `node coverage/kan152-vat/preview.mjs --build-only` respektive `node coverage/kan152-vat/preview.mjs --port=3155`. Befintlig server läser nybyggd HTML vid nästa sidladdning. Playwright använder den befintliga lokala browserinstallationen.

Ingen kandidataktivering, permanent integritetsreferens, commit, push, deployment, Jira-, databas- eller kunddataändring. KAN-124 och Kontrollcenter oförändrade. Slutgodkännande återstår.
