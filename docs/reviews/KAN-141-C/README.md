# KAN-141 C – lokal produktcheckpoint och permanent referens

**PASS inom verifierad lokal omfattning. Staging kräver separat GO.**

Produktmålet och prioriteringarna i AGENTS.md gäller: korrekt bokföring, moms,
bokslut och begripligt deklarationsunderlag för Jessika år efter år. Korrekthet,
spårbarhet och användarisolering kommer först. Osäker → SoloLedger gissar inte.

## Godkänd produkt och checkpoints

Etapp B godkändes av projektledaren med PASS inom verifierad omfattning.
Slutmanifestet **ceb86585c15daa38eeac48b757c67026d07cdba707e2331b6be0ce9a6a6c814b**
kontrollerades mot samtliga fem produktfiler och sju stödfiler innan commit.
Registret var tomt. Slutdiffen omfattade exakt de godkända filerna plus det
tomma registret; inga andra filer togs med i produktcheckpointen.

Produktcheckpoint: **96c32748acf0136a47f7201566b87919c6812397**, direkt från
godkänd main **a3f335318d930abad6913ae119b4874339701d5d**. Den innehåller 13
produkt-/kontroll-/testfiler. Alla fem produktfilers Git-bytes matchar exakt
etapp B:s godkända efterhashar. Normala Git-radslutsregler bevaras; ingen
Git-konfiguration eller .gitattributes har ändrats.

Den slutliga kontroll-/dokumentationscheckpointen är committen som innehåller
detta dokument, direkt efter produktcheckpointen på
`codex/KAN-141-year-close-client`. Dess exakta SHA redovisas i slutrapporten och
kan läsas med Git-loggen. Ingen självrefererande commithash skrivs in i en fil.

## Ny fast referens

- Revision: **96c32748acf0136a47f7201566b87919c6812397**.
- Träd: **e9bd99ece096b4fb338a4595d2e9d2f1909ca78d**.
- Manifest: **9ba282dad0d8ca14ddd9532a28b65d84b2b63aef1981d812d9bae29ba8df1617**.
- 352 basfiler: exakt alla tidigare 351 skyddade sökvägar plus den redan
  obligatoriska KAN-145-migrationsfilen. Endast de fem godkända produktfilerna
  skiljer sig från tidigare bas; övriga tidigare skyddade bytes är oförändrade.

Scopes, nekande av okända/saknade/ändrade filer och KAN-122/124:s separata
migrationshashar bevaras. KAN-145 kräver fortsatt obligatorisk exakt sökväg,
SHA-256 och LF även när filen nu ingår i basträdet. Det är ingen ny migration
eller schemaändring. Referensen är lokal och betyder inte att Production
eller Staging har uppdaterats.

Kandidatmekanismen bevaras. Tillfälliga godkännanden måste vara uttryckliga,
exakta och tidsbegränsade. Registret förblir tomt i C. Den gamla B.8-kandidaten
avvisas utan godkännande; tidigare referens/bas nekas även i isolerade prov med
syntetiskt godkännande. Historiska B.2–B.8-manifest, stopp och kvitton bevaras
oförändrade som daterade bevis, inte som aktuella tillstånd.

## Kontroll- och testanpassningar efter produktcheckpointen

- Nya fasta revision-/träd-/manifestvärden och basfilantal är inlagda efter
  separat projektledar-GO, inte härledda från körningens HEAD.
- Självtestet skiljer den obligatoriska exakta LF-migrationen från de 351
  allmänna CRLF-fallen. Samma migrationsändringar nekas fortfarande.
- Isolerade modulkopior får ett tomt register i minnet, så att negativa prov
  med data-URL inte försöker lösa ett relativt JSON-importnamn. Inga verkliga
  godkännanden skapas eller sparas.
- Kandidatbasens exakta Git-objekttyp kontrolleras med läsande `cat-file -t`.
  Träd och blobbar nekas som bas, liksom fel/äldre bas och referens. Detta
  undviker även en falsk träff i det bevarade testet mot skrivande Gitkommandon.
- Syntetiska fixturer följer den fasta, exporterade referensen. Extra negativa
  prov kontrollerar föregående referens, gammal arbetsbas samt träd/blob.
- Harnessens nya `--baseline` kräver ordinarie strikt kontroll före samma
  funktionella assertions. `--harness-check` kräver också ordinarie integritet
  och tomt register. Produktassertions och ekonomiska testförväntningar ändras
  inte. Ingen produktimplementation tillkom i C.

## Verifiering

- Ordinarie integritet utan kandidatgodkännande: PASS.
- Självtest: 352 ändrade och 352 saknade basfiler nekade; 351 rena CRLF-varianter
  accepterade och 351 blandade radslut nekade. Tio okända sökvägar, förfalskad
  bas/manifest och tre felaktiga pins nekade. Obligatorisk migration accepterad
  exakt; ändrad, saknad, omdöpt, CRLF-konverterad eller felhashad fil nekad.
- Kandidatmekanism: **37 kontroller PASS**, endast syntetiska godkännanden och
  mutationer i minnet. Ingen sparad godkännandepost, nätverksåtkomst eller
  produkt-/Git-objektskrivning. Diagnostisk stderr för avsiktligt obefintlig
  Git-bas är ett förväntat negativt prov.
- Riktat browserprov med `--baseline`: PASS för fakturaåtgärd utan omladdning,
  fördröjda svar, laddning/fel/retry, användar-/årbyte och NE-gränser. Samma
  funktionella assertions som i etapp B; syntetiska tjänster och inga externa
  anrop. Teknisk harnesskontroll mot strikt referens: PASS.
- Etapp B:s 106/106 regression, TypeScript och build återanvänds enligt GO.
  Produktkod och ekonomiska testförväntningar är exakt oförändrade.
- 17 RPC-gränsprov från B.7/B.8 återanvänds. Lokal inre funktion matchade
  serverdefinitionen från steg A; lokal ytterfunktion är äldre. Full hosted
  Auth/HTTP-paritet är inte verifierad. Ingen databasanslutning behövdes i C.

Maskinläsbara kvitton: `integrity-reference.json`, `ordinary-integrity.json`,
`verification.json` och respektive testlogg i denna katalog.

## Dokumentation och säkerhetsgränser

Senaste PROJECT_STATE.md och PROJECT_ARCHIVE.md återfördes från
**181cd4e3c2f170add8c48dfd83e88895a494a909** innan C-tilläggen. Originalbranchen
`codex/branch-sync-closeout` är oförändrad. All tidigare arkivtext samt aktuell
publiceringshistorik och kvarstående begränsningar i statusdokumentet bevaras.
Det ersatta aktuella statusblocket finns dessutom verbatim i
`preserved-closeout-state.md`. Architecture.md kompletteras endast med KAN-141.

Framtida arbetsordning: [PRODUCT-INTEGRITY.md](../../PRODUCT-INTEGRITY.md).
RPC-begränsning: [B.8:s avgränsning](../KAN-141-B8/RPC-LIMITATION.md).
Aktiv leveransstatus och nästa steg: [PROJECT_STATE.md](../../../PROJECT_STATE.md).

Main och Staging är inte flyttade. Ingen SQL/migration, push/deployment, extern
miljö, Jira eller Kontrollcenter har ändrats i C. Ignorerade lokala env-/auth-/
bevisfiler bevaras och tas inte med i Git. Extra manuella godkännanden: 0;
avgränsade verktygseskaleringar används för de två uttryckligen godkända lokala
Git-checkpointoperationerna. Nästa steg är separat projektledar-GO för Staging.
