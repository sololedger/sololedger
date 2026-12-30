# KAN-153 9D.11 – samlad lintklassificering

**Lint är fortsatt FAIL: 43 fel och 118 varningar.** Sex entydiga fel i tester/stöd är rättade, inga regler eller kontroller har sänkts. Samtliga 161 kvarstående diagnoser fanns redan i 9D.10 med exakt samma källkontext; inga nya fynd införda i 9D.11. Av dessa är 33 exakt historiskt matchade mot fast bas/tidigare rapporter och 128 fortfarande nya eller tidigare oklassificerade mot den basen. De senare får ingen dispens genom att de nu också fanns i 9D.10.

| Filtyp | Regel | Fel | Varningar | Kända mot bas | Nya/oklassificerade mot bas |
|---|---|---:|---:|---:|---:|
| Stöd/testverktyg .mjs | @typescript-eslint/no-unused-vars | 0 | 115 | 2 | 113 |
| Produkt .tsx | react-hooks/set-state-in-effect | 6 | 0 | 1 | 5 |
| Produkt .tsx | react-hooks/exhaustive-deps | 0 | 1 | 0 | 1 |
| Produkt .tsx | @typescript-eslint/no-explicit-any | 25 | 0 | 20 | 5 |
| Produkt .tsx | react-hooks/immutability | 1 | 0 | 0 | 1 |
| Produkt .tsx | @typescript-eslint/no-unused-vars | 0 | 2 | 1 | 1 |
| Produkt .tsx | react-hooks/purity | 1 | 0 | 1 | 0 |
| Produkt .ts | @typescript-eslint/no-explicit-any | 7 | 0 | 7 | 0 |
| Produkt .ts | react-hooks/set-state-in-effect | 1 | 0 | 1 | 0 |
| Edge .ts | @typescript-eslint/no-explicit-any | 2 | 0 | 0 | 2 |

## Bakomliggande orsaker och åtgärdsgräns

- **@typescript-eslint/no-unused-vars:** Oanvända importer, lokala resultat eller callback-/catch-parametrar; inga konstaterade funktionsfel. Rensas inte generellt i denna avgränsade etapp.
- **@typescript-eslint/no-explicit-any:** Breda explicita any-typer för dynamiska data/SDK-gränser. Produkt/Edge kräver separat beslut; testernas två typer är rättade.
- **react-hooks/set-state-in-effect:** React-lint markerar synkrona tillståndsuppdateringar i effect eller dess anrop. Produktbeteende behöver bedömas separat, ingen produktändring tillåten här.
- **react-hooks/immutability:** Renderrelaterad mutation av värde utanför komponenten. Testfixturen är rättad med effect/stabilt API; produktfynd kvarstår för separat beslut.
- **react-hooks/purity:** Icke deterministiskt anrop under render enligt lint; produktfynd, ingen funktionell defekt fastställd i denna etapp.
- **react-hooks/exhaustive-deps:** Effect-dependens enligt React-lint behöver separat produktbedömning; ingen lintregel försvagad.

## Rättade fel

- scripts/test-supplier-year-end-service.mjs:13 – @next/next/no-assign-module-variable.
- tests/e2e/kan14-staging-write.spec.ts:563 – @typescript-eslint/no-explicit-any.
- tests/e2e/kan40-staging-write.spec.ts:16 – @typescript-eslint/no-explicit-any.
- tests/fixtures/kan89-category-visibility.tsx:1 – @typescript-eslint/ban-ts-comment.
- tests/fixtures/kan89-category-visibility.tsx:16 – prefer-const.
- tests/fixtures/kan89-category-visibility.tsx:28 – react-hooks/immutability.

Leverantörsprovet använder ett normalt modulvariabelnamn. De två Staging-proven har konkreta typer med identiskt emitterat JavaScript; de har inte körts och ingen DB har kontaktats. Kategorifixturen har typat formulär/API, const-filter, registrering i effect samt aktuell navigeringsprop. Dess verkliga offline-browserprov och TypeScript är PASS.

Alla kvarstående fel ligger i produkt/Edge och har lämnats oförändrade enligt GO. Oanvända värden i historiska stöd-/DB-skript är varningar, inte automatiskt produktfel. Ingen generell städning eller otillåten DB-omkörning har gjorts. [Exakt fil-, regel-, diagnos- och kontextredovisning](lint-classification.json). Rårapporten omfattar samma 764 filer som 9D.10 samt de två nya fixturmodulerna: totalt 766. ESLints tekniska insamling lyckades; det betyder inte att lint är godkänd.
