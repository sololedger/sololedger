# KAN-152 – 4A: visuellt Moms-förslag

Lokal förhandsvisning: http://127.0.0.1:3154/. Välj **Befintlig momsvy** eller **Designförslag**. Öppna **Provkontroller och instruktioner** för syntetiska scenarier och återställning. Fakturareferensen på port 3152 är bevarad. Inga externa tjänster, användaruppgifter eller databasanslutningar används.

## Design och avgränsning

Kompakta kort och rubriker enligt den godkända Bokförings-/fakturagrunden. Ordning: periodval och periodskapande, rapport med nettobelopp först, stängning/deklarationsmarkering, därefter separata ytor för Skatteverkets momshändelser och pengaöverföringar. Längre vägledning är öppningsbar. Viktiga varningar, rapportfel och begränsningar visas utan att vägledning behöver öppnas. Gröna aktiva primärknappar har vit text; inaktiva knappar är grå. Synliga fokusmarkeringar och befintliga native kontroller återanvänds.

Underlag: `src/components/Momsrapport.tsx`, `VatPeriodCreationPanel.tsx`, `SwedishDateInput`, rapportpresentation, livscykel-/avräknings-/betalningsrollsmodeller. Befintlig vy importerar produktkomponenten direkt. Förslaget flyttar originalfragment i en virtuell JSX-variant; all kod före renderingen och 13 dynamiska disabled-uttryck jämförs exakt mot källan vid bygge. Originalets hanterare använder endast syntetiska tjänster i denna miljö. Rapportsiffror är syntetiska exempel.

Inga ordinarie produktfiler ändras i 4A. Produktdiff jämförd byte för byte med etappens startläge; godkända fakturaändringar bevarade. Ingen kandidataktivering, integritetsreferens, full regression, commit, publicering, Jira- eller DB-ändring.

## Lokal verifiering

PASS vid 320, 390, 768 och 1440 px: periodval, rapport, stängning, deklarationsmarkering, avräkningshändelse, pengaöverföring, periodskapandets granskning/avbryt/bekräfta, synliga granskningsvarningar, blockerat rapportläge, osäkert periodskapande utan ny åtgärd, återbetalning och befintlig jämförelse. Tangentbordsöppning, Escape och återfokus i perioddialogen provade. Ingen horisontell överströmning eller browserfel i dessa flöden. Detta är inte en full tillgänglighetsrevision eller verifiering av verklig bokföring/serverregler.

Browserprov blockerar alla nätverksanrop. Förhandsvisningen blockerar externa transporter och har CSP `connect-src 'none'`. Live-länken har också verifierats; endast dokumentet på localhost begärdes. Allt exempeldata och lagring ligger i minnet. Bekräftelser simulerar åtgärder och skickar inget till Skatteverket.

Lokala skript och kvitton ligger i git-ignorerad `coverage/kan152-vat/`: `preview.mjs`, `preview.css`, `check.mjs`, `presentation-scope.json`, `verification.json`, `product-diff.before.patch` och skärmbilder. Återskapa med `node coverage/kan152-vat/preview.mjs --build-only`; starta med `node coverage/kan152-vat/preview.mjs` på 127.0.0.1:3154. Browserprov: `node coverage/kan152-vat/check.mjs` med befintlig Playwright-browserinstallation.

Nästa steg: invänta visuell acceptans och separat GO före Momsimplementation.
