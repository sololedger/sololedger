# KAN-153 – 9D.1, slutligt kandidatmanifest

**PASS inom lokal manifestberedning.** Projektledaren har slutgodkänt 9C.2 och hela 9C inom verifierad lokal omfattning. Slutkandidatens filer är inventerade och frysta med den godkända **manifestversion 3**. Detta är inte ett kandidatgodkännande eller ett nytt produkt-/regressionsgodkännande. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Exakta bindningar

- [candidate-manifest.json](candidate-manifest.json): **121 produkt-/server-/konfigurationsändringar**: 97 `src`-filer, `package.json`, två Edge-filer och **21 nya SQL-migrationer**. 34 modifierade och 87 tillagda filer; inga borttagningar/omdöpningar. Samtliga exakta före-/efterhashar är rå SHA256. Förebytes för modifieringar matchar både den fasta integritetsbasen och arbetsbasen.
- **509 kontroll-/test-/fixturfiler**, fullständig V3-inventering inklusive oförändrade och äldre verktyg. Att binda ett gammalt prepare-/install-/seed-/reparationsverktyg ger ingen rätt att köra det. Godkännanderegistret är avsiktligt separat enligt redan godkänd modell.
- **98 aktiva migrationer** i `migrationOrder`, varav de 21 KAN-153-filerna också finns i ändringslistan. Detta ger **707 unika direkt bundna filer** (121 + 509 + 98 − 21), inte 728 olika filer. KAN-153-ordning/råbytes jämförs med sparad officiell installation från 9C.2; alla gamla 20 filer jämförs också med 9A. LF-rättningen `20261225000000…` ligger före `20261227070314…`.
- [scripts/kan153-candidate-context.json](../../../scripts/kan153-candidate-context.json) binds själv som en av stödlistans filer. Det binder i sin tur **alla 445 skyddade arbetsfiler**, övriga stödfilers storlek/radslut samt dokumentation, fasta testreferenser och tidigare verifieringsunderlag. Den kedjade bevisbindningen kontrolleras av den läsande beredningskontrollen; befintlig V3-kod kontrollerar indexfilens råhash, inte dess interna schema. Ingen ändring av manifestmodellen/kontrollkoden behövdes.
- Exakt manifesthash finns i [manifest-sha256.txt](manifest-sha256.txt) och [verification.json](verification.json). [prepare-candidate.mjs](prepare-candidate.mjs) med `--verify` kontrollerar innehåll, fullständighet, baser, radslut/råhashar, bevarande och verkligt avslag. Det är en **förberedelsekontroll utan godkännande**, inte ett godkänt anrop genom hela aktiva kandidatvägen. Den senare vägen kräver separat 9D.2-GO.

Manifest och hashkvitto är slutnoder: ingen fil hashar sig själv. Kontextindexet skapas före manifestet och binder README/plan/status/beredningskod. Det efterföljande verifieringskvittot innehåller manifesthashen och ingår inte rekursivt i indexet. Registret, härledda kvitton och framtida 9D.2-utdata är inte del av den oföränderliga bevislistan. Originalmaterial ligger kvar.

## Fasta baser och migrationslås

| Referens | Exakt värde |
|---|---|
| Arbetsbas | `e714b5bab647080ae79597deb29ac45347efef02` |
| Arbetsbasens träd | `63fd07a8d6c111eaa2edcf0968b6bee83ef136a5` |
| Integritetsbas | `74af580db7f8367848c71a8c220d64c52e65fc0c` |
| Integritetsträd | `cf36e813d4daf649884e421e1551a21d632f18cb` |
| Basmanifest, 358 filer | `c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3` |
| KAN-122, fasta Git-bytes | `ccea0bda6cad36470d81a1dfcf8613933eaf2c123525240ec5970863b0cf01de` |
| KAN-124, fasta Git-bytes | `b7bef556583827457303d6a129e0c618ef2de984378645b7e38d03f2d97d5e90` |
| KAN-145, obligatoriska exakta LF-bytes | `1e3d75e7578d6d5e8a60bb725d27b5e8b97c156806d467b03235cfe4f501c64d` |

Befintlig helfils-LF→CRLF-regel för oförändrade basfiler är oförändrad. KAN-122/124:s nuvarande råa CRLF-filer binds dessutom exakt i migrationsordningen: `9b458db6fe6443f04b80fcd19f42ef81736a6fd34cf306b26eb2963605a59e40` respektive `b1a65a7d8a8c95f9ee8474204533d55f88eaf81bb74f7ff4467451d896f7b819`. De skrevs inte om. KAN-145 är exakt LF. Nya/ändrade kandidater får ingen normaliseringsdispens: även redan granskade blandade SQL-radslut binds som de faktiskt är. Full statistik finns i indexet.

Git `core.autocrlf=true` är observerat. Arbetsfils-SHA är inte automatiskt framtida Git-blobs-SHA. Före separat 9E-beslut måste exakt staging-/blobnormalisering kontrolleras; ingen indexskrivning eller permanent referensövergång görs nu.

## Framtida commitavgränsning

[commit-scope.json](commit-scope.json) anger **572 avsedda framtida filer**, **16 lokala beredningsverktyg/bevarade förekopior**, **232 äldre KAN-152-filer** och ett efterföljande verifieringskvitto separat. Förslaget är en exakt fillista, inte commit-GO. Alla ändrade/ospårade filer före frysningen är klassificerade; manifest/index/hashkvitto är uttryckligen medräknade där de ännu inte fanns vid inventeringen. Före 9E måste den slutliga faktiska listan, oavsiktliga nya filer och Git-normalisering granskas igen.

`coverage`, `test-results`, browserrapporter, CLI-home, `.next`, beroenden, genererad lokal CLI-state, miljö-/Auth-/pgpass-/nyckelmaterial är lokalt. Inga sådana hemlighetsinnehåll har lästs/kopierats/hashats. Tidigare bevis i coverage binds bara via tidigare namngivna verifieringsreferenser och tidigare bevarandelista, inte genom ogenomtänkt rekursiv läsning av lokala hemlighetsplatser. Äldre KAN-152-material förblir på plats och kan vara bundet kontrollunderlag utan att tillhöra framtida commit.

## Resultat och nästa grind

**1 379 tidigare filer** sparades i [preservation-before.json](preservation-before.json); enbart `PROJECT_STATE.md` ändras av dessa i 9D.1. Ingen produkt-, test-, migrations- eller kontrollfil från tidigare etapper skrivs om. Nya filer är denna rapport/plan/manifest, exakt commitinventering, läsande beredningsverktyg, planerad lokal smoke-fixtur och kontextindex/kvitton. Ingen gammal provdatabas eller evidens tas bort eller ansluts.

Godkännanderegistret förblir **`{}`**. Riktiga kontrollen nekar manifestet med **Candidate has no project-owner approval**, vilket är förväntat. Noll DB-/Staging-/Productionanslutningar, ingen full regression/typecheck/build/projektlint, kandidataktivering, commit/push/publicering eller Jira-mutation. Tidigare 9B-mekanismprov och 9C.2-installations-/samverkansbevis återanvänds; deras godkända begränsningar består.

[RUNPLAN-9D2.md](RUNPLAN-9D2.md) och [regression-commands.json](regression-commands.json) beskriver samtliga 140 ordinarie regressionskommandon, befintliga kandidatflaggor, nätverksisolerad lokal public smoke med bevarade assertions, KAN-141, skrivtestspärrens syntetiska prov, TypeScript/build, lintjämförelse och återkallande. Planen är inte körd. Extra säkerhetsgränsen för smoke är förberedd men inte browserverifierad. Miljö-/font-/browseråtkomst och historiska lintfynd måste redovisas vid 9D.2; inget sådant antas vara grönt här.

**Inväntar separat GO för exakt manifest och 9D.2-fönster. Adminflaggan fortsatt avstängd enligt senast verifierad 9C.2, inte ny DB-avläsning. KAN-127 pausat.**
