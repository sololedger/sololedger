# KAN-152 – Etapp 3, lokal implementation av Fakturor

Produktmålet och arbetsprinciperna i AGENTS.md gäller: Jessika ska kunna använda SoloLedger år efter år för tillförlitlig bokföring, fakturor, moms, bokslut och begripligt deklarationsunderlag. Korrekthet, spårbarhet och användarisolering kommer först. Osäker → SoloLedger gissar inte.

## Beslut och faktisk leverans

Projektledaren och produktägaren har godkänt etapp 2, inklusive 2B/2B.1, visuellt med PASS. Etapp 3:s GO tillåter enbart lokal fakturapresentation, tillhörande testanpassningar och riktad verifiering. Ingen kandidataktivering, ny permanent integritetsreferens, full regression, commit, push, deployment, Jira- eller databasändring är utförd eller godkänd här.

Arbetskopia `C:\Users\Familjedator\Desktop\Sololedger-NY`, arbetsbranch `codex/KAN-152-invoices`, oförändrad HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Den nya branchen skapades i befintlig arbetskopia; ingen worktree skapades eller togs bort. Implementationen är **okommitterad och inte publicerad**. Tidigare levererad Production/Staging kvarstår enligt föregående statusblock.

Ändrade produktfiler:

- `src/components/CustomerInvoicesPanel.tsx`: godkänd infällbar registrering/bokslutsvägledning, alltid synliga konkreta bokslutsvarningar, responsiva list-/detaljvyer, tydliga knappar och native rättelsedialog med fokus, Escape och synlig väntestatus. Registreringens DOM finns kvar vid infällning. Fakturadetaljer döljs utan avmontering, vilket bevarar filval, redigeringsfält och även ogiltig datumtext vid in-/utfällning. Ingen ny lagring av utkast över kontobyte, årbyte eller sidnavigation.
- `src/app/globals.css`: endast en tillagd `.sl-invoices`-avgränsad stilsektion. Äldre stilar är oförändrade efter normalisering av radslut. Ingen modernisering av andra sidor.

Ändrat test: `scripts/test-ui-round.mjs`. Hela skriptet granskades. Det gamla antagandet att bokslutsvägledningen alltid är öppen ersätts med tangentbordsöppning innan samma textkrav kontrolleras. Befintliga belopps-, moms-, datum-, RPC-val-, återförings- och nollanropskrav finns kvar. Nya krav skyddar registrerings-/fil-/redigerings-/datumutkast, konkreta varningar, dialogfokus, avbrytande Escape och spärr mot dubbla anrop under väntande återföring. Fixture-props uppdaterades till komponentens befintliga kontrakt; inga krav på produktfunktion togs bort.

## Redovisningsytan – kartlagd före implementation

Fakturakomponentens befintliga handlers anropar `createCustomerInvoice`, `updateCustomerInvoiceUnbooked`, `recordCustomerInvoicePayment`, `settleCustomerInvoiceReceivable`, `bookCustomerInvoiceYearEndReceivable` och `undoCustomerInvoicePayment`. Tjänsternas verifierade RPC-väg, payload, identitet och bokföringsdatum lämnas orörda. `customerInvoiceUi` och `customerInvoiceFilters` lämnas orörda, inklusive momsbedömning och bokslutsblockerare.

`page.tsx` binder vyn till användare/år och uppdaterar bokföring/gratisanvändning efter fakturahändelser genom befintlig callback. Fakturakällan `customer_invoice` är fortsatt systemstyrd i `transactionSourceUi`. Momsrapportens fakturaverifikationer, NE/resultat/balans, dashboard, kundfordringar, årsskifte, årslås, SIE och återföringshistorik får inga nya källor, data eller beräkningsvägar. Bilagekomponenten återanvänds; dess läsning sker vid användarens öppning, inte genom den beständigt monterade detaljytan.

Läsande AST-jämförelse mot den lokalt bevarade originalfilen visar **20 oförändrade funktioner/beräkningsuttryck och samtliga 10 ursprungliga disabled-uttryck oförändrade**. Alla 141 tillagda CSS-regler är avgränsade till fakturakomponenten. Detta är källkodsevidens, inte nytt bevis på serverregler eller full bokföringsparitet.

Ändringen är avgränsad till presentation och bevarande av befintligt formulärminne. Ingen DB-definition eller ekonomisk funktion ändras, och ingen ny live-DB-inspektion eller ekonomisk skriv-E2E krävs för detta lokala visuella beslut. Journal/moms/NE/dashboard/betalning/återföring behöver relevanta riskbaserade kontroller inför en senare publiceringskandidat enligt separat GO; historiska helhetsprov får bara återanvändas för sin dokumenterade omfattning.

## Riktad verifiering

PASS:

- `node scripts/test-ui-round.mjs`: 1440/390 px; befintliga funktionella assertions samt nya utkast-/tangentbords-/dialogkrav.
- `node scripts/test-accounting-panel-loads.mjs`: bland annat faktisk fakturaladdning, läsfel, återförsök och inaktuella svar, med syntetiska callbacks och utan skrivningar.
- `node scripts/test-customer-invoice-vat-policy.ts`, `node scripts/test-customer-invoice-filters.ts`, `node scripts/test-transaction-form-ui.ts`. Dessa berörda skript är lästa i sin helhet; deras funktionella krav har inte ändrats.
- Faktisk produktkomponent i lokal syntetisk förhandsvisning vid **320/390/768/1024/1440 px**: registrering, filter, detaljer, simulerad betalning/ångring, oklar moms, årslås, tom vy, laddning och fel. Noll externa anrop och ingen sidöverströmning.
- Riktad kontrast/tangentbord vid 390/768/1440 px: aktiv knapp **5,48:1**, inaktiv **6,15:1**, bokslutsvarning **6,84:1**, röd rättelseknapp minst 4,5:1. Enter/blanksteg/Tab/Shift+Tab, fokusåtergång, Escape och väntande rättelses spärrar passerar. Bilder granskade för mobil/surfplatta/dator.
- `node node_modules/typescript/bin/tsc --project coverage/kan152-design/tsconfig.check.json --noEmit`: projektets typkontroll med genererade testresultat undantagna, utan ändrad ordinarie tsconfig.
- ESLint-jämförelse mot originalkomponenten: **inga nya fynd**, samma två befintliga `react-hooks/set-state-in-effect`-fel. `git diff --check` passerar.

Begränsningar och avsiktliga stopp:

- Ordinarie `npm run typecheck` stoppas av äldre genererad `test-results/kan114-production-public-1797798086399/public-auth.spec.ts` som saknar `./fixture` (fyra följdfel). Filen har inte ändrats eller raderats. Den riktade typkontrollen ovan passerar.
- Ordinarie KAN-124-kontroll **nekar avsiktligt** de ändrade produktfilerna; observerat första stopp på `src/app/globals.css`. Ingen kontroll eller basreferens har anpassats, inga undantag lagts till, kandidatregistret är tomt. Detta ska inte rapporteras som integritets-PASS eller slutregression.
- Ingen full regression eller integritetsbunden kandidatverifiering har körts. Inga DB-/Auth-/Storage-/Stripe-anrop, ekonomiska E2E-skrivprov eller extern publicering ingår. Syntetiska stubbar ersätter inte servervalidering.

## Lokal förhandsvisning och nästa beslut

`http://127.0.0.1:3152/` använder nu **direktimport av faktisk implementerad produktkomponent och dess produkt-CSS**. Ingen presentationstransform eller separat design-CSS ändrar den nya vyn. Föregående fakturavy bevaras som lokal jämförelsesnapshot. Endast syntetiska tjänstesvar används; CSP nekar extern transport. Alla ändringar hålls i minnet. Ingen godkännande-/integritetsmekanism kringgås.

Kod, snapshots, körskript och kvitton ligger i git-ignorerad `coverage/kan152-design/`, bland annat `verification.json`, `verification-2B1.json`, `source-scope.json` och `lint-comparison.json`. Dessa lokala underlag är inte en commit eller garanterad arkivering. Start: `node coverage/kan152-design/preview.mjs` från projektroten.

**Nästa säkra steg: invänta produktägarens visuella acceptans av faktisk produktpresentation.** Full regression, exakt integritetskandidat, checkpoint och eventuell Staging/Production-publicering kräver sina separata beslut. Ingen Jira-status flyttas inom denna etapp. Kontrollcenter ingår inte.
