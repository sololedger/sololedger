# KAN-141 B.2 – lokal kandidat för granskning

## Faktiskt leveransläge

Kandidatförberedelsen är klar. Produktens funktion är ännu inte slutverifierad.
Ingen kandidat är godkänd och ingen kandidatregression har körts i B.2.
Arbetsbranch: `codex/KAN-141-year-close-client`, HEAD/bas
`a3f335318d930abad6913ae119b4874339701d5d`. Ingen commit har skapats.
Dokumentationsbranchen `codex/branch-sync-closeout` är oförändrad på
`181cd4e3c2f170add8c48dfd83e88895a494a909`; den innehåller senaste
projektdokumentationen. Dokumentationen på arbetsbranchens main-bas är äldre.
Produktmålet och prioriteringarna i AGENTS.md gäller: tillförlitlig bokföring,
moms, bokslut och begripligt deklarationsunderlag för Jessika. Osäker → gissa inte.

## Korrigeringar och integration

- `src/app/page.tsx`: en enda årslåskontroll läser fakturor vid varje NE-besök,
  år-/ägarbyte och uttryckligt återförsök. Varje läsning är bunden till sitt
  besök och gammal effekt avbryts. Tidigare frikännande svar kan inte användas
  under en ny kontroll. Laddning och läsfel spärrar; läsfel får en retry-knapp.
- `src/components/CustomerInvoicesPanel.tsx`: tar bort den andra vägen som skrev
  till samma årslåsstatus. Fakturavy och bokningsåtgärder är i övrigt bevarade.
- `src/components/NEBilaga.tsx`: spärr för redan öresavrundat negativt bankbelopp
  över 0 kr och absolut balansdifferens över 0,01 kr. Tydligare differenstext.
- `src/lib/neReview.ts`, `src/lib/nePresentation.ts`: samma differensgräns i
  granskningsvy och varningssammanfattning.

Inga journaler, transaktionskällor, RPC-skrivvägar, NE-/resultat-/balansberäkningar,
momsperioder, dashboardberäkningar, betalningar, fordringsbokningar, rättelser,
SIE, årsskiften eller serverlås ändras. Återläsning/knappspärr och presentation
ändras; servern förblir auktoritativ. De läsande funktionsdefinitionerna från
steg A återanvänds. Inget nytt DB-/kunddataprov har gjorts.

## Kontroll- och testfiler

- `scripts/check-kan124-product-integrity.mjs`: separat uttryckligt kandidatläge;
  ordinarie referens, manifest, filantal och migrationslås bevarade.
- `scripts/product-candidate-approvals.json`: ny och avsiktligt tom (`{}`).
- `scripts/test-product-candidate-integrity.mjs`: isolerade godkännanden och
  syntetiska filversioner enbart i minnet. Ingen verklig kandidat körs.
- `scripts/test-ne-ux.mjs`: explicit `--integrity-candidate <manifest>`; utan
  argument används fortsatt strikt kontroll.
- `scripts/test-ne-b14-ui.mjs`: rättad väljare för låsknappens emoji/blanksteg,
  uppdaterad 1-kronasförväntning, små positiva/negativa differenser och negativa
  bankkonton även med positivt saldo på annat bankkonto. Historiska R/B-värden
  jämförs fortsatt vid `--compare-head`; historisk och ny spärr prövas var för sig.
- `scripts/test-ne-account-coverage.mjs`: bankvarningens grupperingsförväntning
  följer den nya, striktare klientgränsen.
- `scripts/test-kan141-client.mjs`: nytt godkännandespärrat offline-browserprov
  av verklig Home, fakturavy och NE-vy. Navigationens skal och transporter är
  syntetiska. Fakturaåtgärd → ny NE-läsning, sena svar, läsfel/retry, år-/ägarbyte
  samt gransknings-/sammanfattningsgränser ingår. Alla externa anrop nekas.

Totalt tolv produkt-/kontroll-/testfiler. Nya granskningsfiler i denna katalog:
denna README, `candidate-manifest.json`, `verification.json` och `full.diff`.
`full.diff` innehåller samtliga ändringar, inklusive nya filer och dessa tre
andra granskningsfiler; diffen inkluderar av naturliga skäl inte sig själv.

## Kandidatprotokoll

Manifestet är ett **förslag**, inte ett godkännande. SHA-256 för dess exakta bytes:
`6ad777f5baf735b1a5e5d569566e754097176ee06baeb4c94861d7197042d04c`.
Det binder basrevision, orörd integritetsreferens, fem exakta produktfiler med
före-/efterhashar och sex exakta kontroll-/testfiler. Hashar avser råa LF-bytes;
en senare radslutskonvertering ogiltigförklarar kandidaten och kräver granskning.

Efter separat projektledar-GO kan en post för `KAN-141` med exakt
`manifestSha256` och uttrycklig `expiresAt` (UTC/ISO) sparas i det separata
godkännanderegistret. Ingen sådan post har skapats. Registret kan inte ingå i
manifestets egna supportfiler, vilket undviker självrefererande godkännande.
Registrets ändring måste redovisas och godkännas separat. Det är ingen
kryptografisk ersättning för projektledarens granskning.

Kandidatval måste vara uttryckligt. Manifeständring, annan produktversion,
ändrad kontroll-/testkod eller utgången/återkallad post nekas. Övriga skyddade
filer kontrolleras med ordinarie regler. SQL/migrationer kan aldrig vara
kandidatundantag. KAN-122/124:s hashskydd och KAN-145:s obligatoriska exakta
LF-migrationsfil gäller även i kandidatläge.

Vid avslut/avbrutet uppdrag tas posten bort; utgångstid begränsar även glömda
poster. Utan ny separat referensacceptans förblir den vanliga kontrollen strikt
och avvisar produktändringarna. Ingen automatisk referens-/manifestuppdatering.
Commit, Staging och Production kräver fortsatt sina separata GO.

## Verifierat i B.2

- `npm run typecheck`: PASS.
- Syntaxkontroll av sex ändrade/nya mjs-skript: PASS.
- Syntetisk kandidatmekanism: 33 kontroller PASS. Exakt kandidat accepteras
  enbart i en isolerad modul med syntetiskt godkännande. Saknat/återkallat/
  utgånget godkännande, fel digest/bas/förehash, ändrade kandidatbytes, sjätte
  fil, nya/saknade/dubbla filer, ändrad testkod och migrationsavvikelser nekas.
- Strikt ändrings- och raderingsprov för 351 basfiler: PASS; befintlig acceptans
  för rena CRLF-varianter bevarad. Förfalskad bas nekas.
- Ordinarie kontroll mot arbetskopian: förväntat avslag, exit 1.
- Kandidatval med verkligt förslagsmanifest: förväntat avslag utan godkännande,
  exit 1. Ingen produktkod körs i dessa två integritetskontroller.
- Manifestets aktuella filhashar och läsande reverse-check av full.diff: PASS.
- Noll extra manuella godkännanden; en avgränsad verktygseskalering användes
  för det uttryckligen godkända lokala branchskapandet.

## Nästa steg – kräver nytt GO

Godkänn exakt manifest och giltighetstid. Först därefter körs den verkliga
kandidatens browser-/regressionsprov och build. B.2:s syntaxgranskning innebär
inte att den rättade browserharnessen eller användarflödet passerat.

Planerade kommandon efter godkännande:

```text
node scripts/check-kan124-product-integrity.mjs --candidate docs/reviews/KAN-141-B2/candidate-manifest.json
node scripts/test-kan141-client.mjs --candidate docs/reviews/KAN-141-B2/candidate-manifest.json
node scripts/test-ne-b14-ui.mjs
node scripts/test-ne-account-coverage.mjs
node scripts/test-ne-review.mjs
npm run test:ne-ux -- --integrity-candidate docs/reviews/KAN-141-B2/candidate-manifest.json
```

Därefter övriga relevanta ordinarie säkra regressionskommandon, TypeScript och
build med tidigare dokumenterade syntetiska processvärden. Ordinarie
`npm run test:regression` förblir strikt och får inte räknas som godkänd genom
att hoppa över integritetskontrollen; en kandidatverifiering måste redovisa den
uttryckliga kandidatvarianten och samma relevanta testomfattning.

Inga browserprov, produktregressioner, build, DB-skrivningar eller externa
ändringar har genomförts i B.2. Ingen commit, push eller deployment.
