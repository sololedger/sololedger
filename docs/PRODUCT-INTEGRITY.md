# Produktintegritet – godkänd referens och tillfälliga kandidater

## Permanent referens

Projektledaren godkände KAN-152:s hela lokala slutverifiering (113/113 plansteg och tidigare visuella acceptanser) och gav separat GO i 9C för lokal produktcheckpoint och permanent referensövergång. Referensen nedan är den godkända lokala produktcheckpointen. Ingen Staging-/Production-publicering ingår i 9C.

- Produktcheckpoint: `74af580db7f8367848c71a8c220d64c52e65fc0c`.
- Git-träd: `cf36e813d4daf649884e421e1551a21d632f18cb`.
- Manifest-SHA-256: `c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3`.
- 358 basfiler. Alla tidigare 352 sökvägar och sex godkända nya produktfiler ingår; ändrad CSS och paketkonfiguration omfattas. KAN-122/124/145:s migrationslås bevaras.

Föregående fasta referens `ba24113c5e5794f3b42de317cd828a0383221d50` redovisas i [KAN-114/KAN-106 2A](reviews/KAN-114-106-2A/README.md). Den äldre referensen `96c32748acf0136a47f7201566b87919c6812397` bevaras i [KAN-141 C](reviews/KAN-141-C/README.md). [KAN-152 9C](reviews/KAN-152-9C/README.md) redovisar den nya övergången och Staging-beredningen.

Godkänt kandidatmanifest före checkpoint var `9e43cf7018b5e661a2c95a1ff5bb394eccb280263b5372e2d800456f8b459fa2`. Befintlig Git-normalisering av radslut och rent kosmetiska EOF-/Markdown-fynd hanterades med bevarade råkopior och innehålls-/testprogramjämförelse. Historiska kandidathashar beskriver dåvarande arbetsbytes och får inte användas som nya godkännanden efter övergången. Gamla godkännanden nekas både med tomt register och, i isolerade prov, efter simulerad återinföring mot den nya referensen. Inget riktigt kandidatgodkännande sparades i 9C.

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
2. Förbered en separat manifestfil med `version:2`, ärende, exakt `baseRevision`,
   aktuell fast `integrityRevision`, produktfilernas exakta sökvägar samt
   `beforeSha256`/`afterSha256`. Förehashar ska matcha både den fasta referensen
   och den angivna arbetsbasens Git-bytes. Basen måste vara ett faktiskt commit-
   objekt, inte HEAD, en tagg eller ett träd.
3. Ange exakta kontroll-/test-/fixturfiler under `supportFiles` med SHA-256. Kontroll-
   skriptet, kandidatmekanismprovet och NE-UX-skriptet måste ingå. Registret får inte ingå i manifestet,
   så att godkännandet inte blir självrefererande. Kandidatbytes hashas rått;
   även radslutsändringar kräver ny granskning.
4. Projektledaren godkänner **exakt manifesthash**, lokal omfattning och
   giltighetstid (högst 24 timmar enligt godkänd kandidatmetod). Först därefter får en post sparas i
   `scripts/product-candidate-approvals.json`:

```json
{
  "KAN-xx": {
    "manifestSha256": "exakt godkänd SHA-256",
    "approvedAt": "uttryckligen godkänd UTC-starttid med millisekunder och Z",
    "expiresAt": "uttryckligen godkänd UTC-tid i ISO-format"
  }
}
```

5. Välj kandidatläge uttryckligen. Ingen miljövariabel eller manifestfil kan
   godkänna sig själv. Övriga skyddade filer och migrationslås kontrolleras
   fortfarande strikt. Version 2 kan omfatta ändrade/nya TS-/TSX-/CSS-filer i
   `src` samt de redan skyddade konfigurationsfilerna i projektroten, aldrig
   Supabase-/SQL-/migrationsfiler. Varje fil måste vara uttryckligen bunden i
   godkänt manifest; katalogtillhörighet ger inget godkännande. Borttagning/
   omdöpning stöds inte. Ingen ärendespecifik undantagslista öppnas.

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

## Manifestversion 2 – KAN-152 9A.2

Samma `check-kan124-product-integrity.mjs`, register och uttryckliga anrop används.
Det vanliga läget är fortsatt strikt. Det finns ingen ny aktiveringsväg, automatisk
referens från HEAD eller parallell indatakontroll. Befintliga exports och CLI-flaggor
är kvar. Version 1 stöds fortsatt med sin tidigare snäva TS/TSX-omfattning; även
ett nytt v1-godkännande måste nu ha ett giltigt `approvedAt`/`expiresAt`-fönster.
Historiska manifest ger aldrig ett aktuellt godkännande av sig själva.

V2 har samma toppfält `issue`, `baseRevision`, `integrityRevision`, `files` och
`supportFiles`. Varje produktpost har `operation`, `path`, `beforeSha256` och
`afterSha256`. För `modify` måste förebytes matcha både fast referens och exakt
Git-arbetsbas; efterhashen måste skilja sig och matcha arbetsfilens råa bytes.
För `add` är förehashen null och sökvägen måste saknas i **båda** baserna samt
finnas i arbetsinventeringen. Alla olistade skyddade ändringar/tillägg och saknade
filer nekas. Samma interna filverifiering används i vanligt läge och kandidatläge.

V2 binder hela skript-/fixturinventeringen direkt: MJS/JSON/TS/TSX under `scripts`
och `tests/fixtures`, enligt samma kanoniska filformat. Ingen separat ärendeindex-
kontroll behövs. Hashbindning tillåter inte att skript körs; test-/DB-/miljö-GO
gäller fortfarande separat. Registret kan inte tas med som produkt- eller supportfil
och kan inte godkänna sig självt. Kontrollens egen kod och mekanismprov binds.

UTC-tider anges som `YYYY-MM-DDTHH:mm:ss.sssZ`. Kontrollen kräver start senast nu,
slut efter nu och en positiv total längd på högst 24 timmar. Saknad/ogiltig tid,
framtida start eller längre fönster nekas. Registret läses på nytt vid varje
kandidatkontroll, så återkallande gäller också nästa kontroll i samma process.
Ingen automatisk förnyelse eller registerskrivning finns i kontrollkoden.

Verkliga kontroller använder Git-inventering och läser ordinarie filer med exakt
namnstavning. Sökvägstraversering, absoluta sökvägar, alternativa dataströmmar,
skiftlägesalias, dubbleringar och symboliska länkar/junctions nekas. Ignorerad
ny källkod i `src` kan inte döljas med en ändrad `.gitignore`; skript-/fixturkällor
inventeras också utan sådant bortfall. Okända skyddade filer nekas före läsning.

Fasta referenspinnar och KAN-122/124/145:s migrationskrav är **oförändrade** i
9A.2. V2:s tillägg blir permanent skyddade först efter separat referens-GO och
verifierad produktcheckpoint. Övergången måste bevara alla tidigare skyddade
sökvägar, ta med samtliga godkända nya filer, kontrollera Git-/arbetsbytes och
radslut samt prova gamla godkännandens avslag. Nya hash-/träd-/antalspinnar får
inte räknas fram som ett automatiskt godkännande. 9A.2 gör ingen sådan övergång.

Positiva/negativa mekanismprov använder enbart isolerade modulkopior och
syntetiska godkännanden i minnet. Fysiska länkprov använder syntetiska filer under
`coverage`; de behöver på Windows rättighet att skapa junctions. Inget sådant prov
får skriva ett verkligt godkännande. NE-UX/KAN-141-ingångarnas negativa kontrollprov
ska stanna före produktregression när registret är tomt.

Granskad kontrollkod och projektledarens separata beslut är fortfarande
förtroendegrunden. En lokal hashkontroll är ingen extern signaturtjänst eller
kontinuerlig filövervakning. Kontrollera samma bundna bytes före och efter körning;
en ny kontroll-/test-/produktändring kräver nytt manifest och nytt godkännande.

## Manifestversion 3 – KAN-153 9B, lokal mekanism

V3 utökar samma kontroll, uttryckliga `--candidate`-ingång och godkännanderegister.
Ingen verklig kandidat har godkänts i 9B. V1/V2 behåller sina tidigare
sökvägsgränser; SQL/Edge kan bara anges i V3. Fasta revisioner, träd,
manifesthash, basfilantal och KAN-122/124/145-lås är oförändrade. Ordinarie
kontroll ska fortfarande neka den ändrade KAN-153-arbetskopian.

V3 behåller V2:s `files` (operation/path/beforeSha256/afterSha256), hela
`supportFiles`-inventeringen och samma godkännandefönster på högst 24 timmar.
Den lägger till följande obligatoriska fält:

- `integrityTree`: den fasta referensens exakta Git-träd.
- `integrityManifestSha256`: den fasta referensens manifesthash.
- `baseTree`: exakt träd för `baseRevision`, kontrollerat via Git. Basrevisionen
  måste fortfarande vara ett fullständigt commit-ID, aldrig HEAD/tagg/träd/blob.
- `migrationOrder`: **hela aktiva migrationsinventeringen**, inklusive fasta
  basfiler och obligatorisk KAN-145-fil, i stigande filnamns-/versionsordning.
  Varje post är exakt `{ "path": "supabase/migrations/<version>_<namn>.sql",
  "sha256": "rå SHA-256" }`. Även oförändrade migrationers radslut binds här.

SQL stöds endast som nya filer med `operation:add` under `supabase/migrations`,
14-siffrig unik version och namn med gemener/siffror/understreck. Alla nya
versioner måste ligga efter sista migrationsversionen i både den fasta basen,
arbetsbasen och obligatoriska migrationslåset. Befintliga migrationer får inte
listas som ändringar eller ersättas. Historiska arkiv/baselines, SQL utanför
den aktiva migrationskatalogen och Supabase-konfiguration får ingen ny rätt.

Edge stöds som uttryckliga `modify`/`add` av `.ts`-filer under en namngiven
`supabase/functions/<funktion>/` med kanonisk sökväg. Ändringsförehash ska matcha
båda Git-baserna; tillägg ska saknas i båda. Efterhashar är alltid råbytes.
Alla listade V3-filer måste finnas i arbetsinventeringen. Borttagning/omdöpning
stöds inte. Olistade ändringar och tillägg nekas med samma strikta filkontroll.
Migrations-/Edge-källor inventeras nu även när Git-ignore skulle dölja dem;
genererat CLI-tillstånd under `supabase/.temp/` omfattas inte av det tillägget.

V3 kräver dessutom bindning till
`scripts/test-product-server-candidate-integrity.mjs`. Samma regelbundna
filläsning nekar länkar/junctions, skiftlägesalias och alternativa dataströmmar.
Kontrollen skriver inget register och skapar inga godkännanden. Manipulation,
saknade filer, ändrade radslut, fel ordning, utgångna och återkallade
godkännanden provas med syntetiska manifest:

```text
node scripts/test-product-candidate-integrity.mjs
node scripts/test-product-server-candidate-integrity.mjs
```

Kontrollera bundna bytes före och efter en framtida godkänd körning. Det finns
ingen kontinuerlig övervakning eller extern signaturtjänst. Hashbindning är
aldrig granskning av SQL/Edge-beteende, migrationsinstallation, distributions-
kompatibilitet eller tillstånd att köra stödskript. Dessa kräver separata GO.
9B ger ingen permanent referensövergång, kandidatfrysning eller slutregression.
[9B:s bevis och avgränsningar](reviews/KAN-153-9B/README.md).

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
