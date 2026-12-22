# Produktintegritet – godkänd referens och tillfälliga kandidater

## Permanent referens

Projektledaren godkände KAN-114/KAN-106:s lokala slutverifiering och gav separat GO i etapp 2A för produktcheckpoint, ny permanent referens och Staging-publicering. Referensen nedan är en godkänd lokal produktcheckpoint. Den påstår inte att Production redan är uppdaterad; Staging verifieras separat.

- Produktcheckpoint: `ba24113c5e5794f3b42de317cd828a0383221d50`.
- Git-träd: `fb4561636fa5d8d8b2b097bb0d0dc8555726f30c`.
- Manifest-SHA-256: `8da59e72941c7954d901faa3e494dbe4d1ce51bfea704d3acb716873d89df31e`.
- 352 basfiler. Samtliga tidigare skyddade sökvägar och KAN-122/124/145:s migrationslås bevaras.

Föregående fasta referens `96c32748acf0136a47f7201566b87919c6812397` bevaras som historik i [KAN-141 C](reviews/KAN-141-C/README.md). [KAN-114/KAN-106 2A](reviews/KAN-114-106-2A/README.md) redovisar checkpoint, skyddsomfattning och publiceringsstatus.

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
