# Produktintegritet – godkänd referens och tillfälliga kandidater

## Permanent referens

Projektledaren godkände KAN-141 etapp B och gav separat GO för steg C:s lokala
produktcheckpoint och nya permanenta referens. Referensen etablerades först lokalt i C. Samma godkända referens ingår nu
i accepterad Staging och Production enligt D/E.2/F; själva referenspinnen är
fortsatt en produktcheckpoint, inte en automatiskt uppdaterad miljörevision.

- Produktcheckpoint: `96c32748acf0136a47f7201566b87919c6812397`.
- Git-träd: `e9bd99ece096b4fb338a4595d2e9d2f1909ca78d`.
- Manifest-SHA-256: `9ba282dad0d8ca14ddd9532a28b65d84b2b63aef1981d812d9bae29ba8df1617`.
- 352 basfiler. Alla tidigare 351 skyddade sökvägar bevaras; obligatorisk
  KAN-145-migration ingår nu också i basträdet.

Sökvägsomfattningen är oförändrad: `src`, `supabase`, `package.json`,
`package-lock.json`, `next.config.ts/js/mjs`, `tsconfig.json`,
`eslint.config.mjs`, `.gitignore`. Ändrat/saknat innehåll och okända skyddade
sökvägar nekas. Kända rena LF→CRLF-varianter av basfiler accepteras fortfarande;
blandade radslut och ensamt CR nekas. KAN-145-migrationen kräver alltid exakta
LF-bytes. KAN-122/124:s separata hashskydd och KAN-145:s obligatoriska
sökväg/hash kvarstår. Ingen migration har ändrats eller körts i steg C.

`scripts/check-kan124-product-integrity.mjs` innehåller fasta revision-/träd-/
manifestvärden och beräknar aldrig ett nytt godkännande från HEAD eller från
arbetskopians aktuella innehåll. Exportnamnet `productionRevision` behålls för
kompatibilitet men betecknar här den separat godkända lokala referensen.

```text
node scripts/check-kan124-product-integrity.mjs
node scripts/check-kan124-product-integrity.mjs --self-test
node scripts/test-product-candidate-integrity.mjs
node scripts/test-kan141-client.mjs --baseline
```

`--baseline` kör samma funktionella assertions som kandidatprovet och kräver
att den ordinarie strikta integritetskontrollen passerar först. Det tekniska
läget `--harness-check` kräver också ordinarie integritet samt tomt register;
det monterar endast en syntetisk provvy och ger ingen produktregressions-PASS.

## Framtida godkända produktändringar

1. Projektledaren ger ett avgränsat implementations-GO. Ordinarie kontroll ska
   fortsatt avvisa ändringar tills exakt kandidat godkänts. Kontrollkod och
   teständringar måste granskas tillsammans med produktdiffen.
2. Förbered en separat manifestfil med `version:1`, ärende, exakt `baseRevision`,
   aktuell fast `integrityRevision`, produktfilernas exakta sökvägar samt
   `beforeSha256`/`afterSha256`. Förehashar ska matcha både den fasta referensen
   och den angivna arbetsbasens Git-bytes. Basen måste vara ett faktiskt commit-
   objekt, inte HEAD, en tagg eller ett träd.
3. Ange exakta kontroll-/testfiler under `supportFiles` med SHA-256. Kontroll-
   skriptet och NE-UX-skriptet måste ingå. Registret får inte ingå i manifestet,
   så att godkännandet inte blir självrefererande. Kandidatbytes hashas rått;
   även radslutsändringar kräver ny granskning.
4. Projektledaren godkänner **exakt manifesthash**, lokal omfattning och
   giltighetstid (högst 24 timmar enligt godkänd kandidatmetod). Först därefter får en post sparas i
   `scripts/product-candidate-approvals.json`:

```json
{
  "KAN-xx": {
    "manifestSha256": "exakt godkänd SHA-256",
    "expiresAt": "uttryckligen godkänd UTC-tid i ISO-format"
  }
}
```

5. Välj kandidatläge uttryckligen. Ingen miljövariabel eller manifestfil kan
   godkänna sig själv. Övriga skyddade filer och migrationslås kontrolleras
   fortfarande strikt; kandidater kan endast omfatta befintliga källfiler,
   aldrig SQL/migrationer. Migrations-/nyfilsändringar behöver ett separat,
   uttryckligen godkänt kontrollförfarande. Ingen generell kataloglista öppnas.

```text
node scripts/check-kan124-product-integrity.mjs --candidate <manifest>
node scripts/test-kan141-client.mjs --candidate <manifest>
npm run test:ne-ux -- --integrity-candidate <manifest>
```

6. Filändring eller ändrad referens gör tidigare godkännande obrukbart.
   Saknat/återkallat/utgånget godkännande nekas. Återkalla posten vid avslut
   eller stopp och verifiera avslag; ingen automatisk förnyelse. Registret
   ska vara tomt mellan uppdrag. Hashar är innehållsbevis, inte en ersättning
   för projektledarens godkännande eller granskning av själva kontrollkoden.
7. För ny permanent referens krävs **separat GO**: verifiera och skapa exakt
   produktcheckpoint först, beräkna därefter nya fasta referensvärden, bevisa
   bevarad skyddsomfattning/migrationslås och kör positiva/negativa prov.
   Ny referens ersätter inte separata commit-/Staging-/Productionbeslut.

## KAN-141:s verifieringsgräns

Etapp B:s godkända regression, TypeScript och build återanvänds i C eftersom
produktkod och ekonomiska testförväntningar är oförändrade. C provar själva
referensen/kandidatmekanismen och det riktade browserprovets nya `--baseline`-
ingång. Självtestet ändrar endast isolerade testdata/modulkopior i minnet.

RPC-prov styrker 17 bank-/balansgränser i den isolerade lokala databasen. Inre
funktion matchar serverdefinitionen från steg A; lokal ytterfunktion är äldre.
Full hosted Auth/HTTP-paritet är inte verifierad. Se
[RPC-begränsningen](reviews/KAN-141-B8/RPC-LIMITATION.md) och
[lokalt slutunderlag](reviews/KAN-141-C/README.md).
