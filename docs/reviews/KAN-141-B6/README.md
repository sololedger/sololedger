# KAN-141 B.6 – testharness färdig för teknisk omfattning

## Leveransläge och gräns

PASS för teknisk verifiering. Produktregression är inte körd och kandidaten är
inte godkänd. Registret är tomt. Endast `scripts/test-kan141-client.mjs` har
ändrats bland produkt-/kontroll-/testfilerna under B.6. Ingen commit eller
publicering. Fem produktfiler och alla andra stödfiler, inklusive
integritetsspärren, matchar exakt det tidigare manifestet.

Arbetsbranch `codex/KAN-141-year-close-client`, bas/HEAD
`a3f335318d930abad6913ae119b4874339701d5d`. Dokumentationsbranchen är fortsatt
oförändrad på `181cd4e3c2f170add8c48dfd83e88895a494a909`. AGENTS.md och dess
produktmål/prioriteringar gäller: tillförlitligt år efter år för Jessika;
bokföringens korrekthet, spårbarhet och användarisolering kommer först.

## Samlade harnessrättningar

- Saknade `getNEData`/`getUserId` exporter finns nu som deny-only-mockar.
- Importer med och utan explicit `.ts`/`.tsx`/`.js`/`.jsx`-ändelse fångas av
  samma mockning. Den förstärkta kontrollen av bundle-innehåll hittade den
  tidigare missade importvägen; den är nu stängd.
- Tidigare `resolveDir`-rättning är bevarad. Fullständig modulupplösning och
  bundling passerar utan att verkliga Supabase-/bokföringstjänster följer med.
- Syntetisk auth, accounting-hook, faktura och bokningskvitto har kompletterade
  returformer; uppdateringsstatus följer hookens `{ok:true}`-kontrakt.
- Årval inväntar faktisk initialisering även efter användarbyte. Bokningsknappen
  måste vara unik i stället för att `.first()` maskerar dubbla träffar.
  Fakturaåtgärdens verkliga bekräftelsetext inväntas innan navigation.
- Alla tidigare åtta disabled- och åtta enabled-kontroller är bevarade, liksom
  beloppsgränsernas båda assertions per fall. Inga produktassertions har tagits
  bort eller gjorts villkorligt godkända vid fel.
- LF-radslut är verifierade. Git-konfiguration och .gitattributes är orörda.

## Teknisk verifiering utan kandidatgodkännande

```text
node --check scripts/test-kan141-client.mjs
node scripts/test-kan141-client.mjs --harness-check
```

Det uttryckliga tekniska läget kontrollerar att registret är tomt och att de
skyddade produkt-/övriga stödfilerna fortfarande matchar den fasta tidigare
kandidaten. Det kompilerar samma fullständiga modulträd men ersätter exakt den
enda Home-monteringen med en separat syntetisk provvy. Home/NE/fakturakomponenter
monteras aldrig och produktassertions körs inte. Ingen produkt-PASS kan
rapporteras från detta läge. Utan tekniskt val kräver det ordinarie
produktprovet fortsatt separat exakt kandidatgodkännande innan bundling/start.
Integritetsspärren har inte ändrats.

PASS: syntax, komplett bundle/modulupplösning, browser-/React-start, de verkliga
mockmodulernas fördröjda lässvar och läsfel, syntetisk bokning, nekade övriga
anrop och syntetiskt ägarbyte. Provvyns väljare är entydiga; motsvarande ID/
etikettkontrakt kontrolleras statiskt i oförändrad produktkälla. Noll externa
anrop och noll browserfel. Detta verifierar inte produktvyerna funktionellt.

Ordinarie integritetskontroll avvisar fortsatt arbetskopian. Produktprovet med
det nya manifestet avvisas innan produktkod körs, eftersom registret är tomt.

## Granskningsunderlag och nästa GO

- `harness.diff`: fullständig diff från den senast godkända LF-harnessversionen;
  läsande reverse-check mot aktuell fil PASS.
- `verification.json`: tekniskt resultat, bevarade assertions och hashkontroller.
- `candidate-manifest.json`: slutligt förslag för denna tekniskt verifierade
  version. Alla tidigare produkt-/stödfilshashar är oförändrade förutom denna
  enda harnessfil.

Manifestets SHA-256:
`e13cecd86b25495bb56be44851eac034dfa886fb911adebd1f50d14111ec7c54`.

Harnessens SHA-256:
`f0a6201cc0ea1201e1e323c1766fd409b62d82742491dd942b401a7449c3dfe9`.

Nästa steg kräver separat GO för exakt manifest och giltighetstid. Därefter
återstår produktens fullständiga riktade browserprov, belopps-/fakturaregression,
övrig lokal regression, TypeScript och build samt bedömning av isolerat
syntetiskt RPC-prov enligt tidigare säkerhetsgränser. Teknisk körbarhet innebär
inte att dessa ännu okörda prov är godkända. Ingen SQL, verklig kunddataåtkomst,
extern miljöändring, Jira-ändring eller commit/push/deployment ingår i B.6.
