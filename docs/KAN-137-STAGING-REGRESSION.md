# KAN-137 – syntetiskt årsskiftesprov i SoloLedger Staging

Den omarbetade köraren har verifierats med lokala säkerhetstester. Ett nytt fullständigt Staging-prov med denna version återstår. Det historiska PASS-resultatet gäller den tidigare körningen 28 november, beskriven i [projektarkivet](../PROJECT_ARCHIVE.md#kan-137--tekniskt-helhetsprov-godkänt-2026-11-28). Testkvittot finns på den bevarade lokala branchen `codex/KAN-137-staging-closeout`, checkpoint `041ee5c8507f36a5fd581b48c8fb17752628982d`, i `docs/testing/kan137-staging-rollover-20261128/receipt.json`; historiska fixtures/kvitton har inte överförts hit.

## Lokal överföring 2026-12-12

Fyra verktyg överfördes byteidentiskt från godkänd commit `8a65221da6e7c785c1bc900c0ea0d2e042a3ae76` till `codex/branch-sync-base`, ovanpå dokumentationscheckpoint `7c10656a02f00e7b81c76f9d9f0289b548d19603`. De överlappar inte KAN-148:s sju reparerade testskript. Produktkoden och Edge-funktionerna matchar den tidigare verktygsbasen. Befintliga esbuild och Playwright används utan nya beroenden. Syntetiska PDF-filer skapas av köraren; inga separata fixtures behövs för de lokala säkerhetsproven.

Fyra syntaxkontroller och 8/8 syntetiska säkerhetsprov passerade lokalt. Proven kördes med blockerade nätverks-/underprocessanrop, utan browser, credentials eller databas; noll transportförsök registrerades. Detta är inte ett fullständigt årsskiftesprov eller tillstånd att köra mot Staging. All Staging-körning nedan kräver separat GO.

## Förbered nästa godkända körning

1. Inhämta uttryckligt GO för det exakta Staging-bygget, skapandet och bortstädningen av två syntetiska konton samt den oberoende läskontrollen. Använd endast Staging-projektet `fzxqiqenqjzhlyxxpvhg`, grenen `staging` och dess ordinarie Vercel-alias. Ha den godkända commiten lokalt i Sololedger-NY och samma produktkällor i `src/`.
2. Skapa ett färskt körnings-ID med formen `kan137-YYYYMMDD-` följt av tolv slumpmässiga hextecken. Skapa två vanliga Supabase Auth-konton med adresserna `<körnings-ID>-a@example.invalid` och `<körnings-ID>-b@example.invalid`. Använd direkt e-postbekräftelse för de syntetiska kontona. Båda ska vara tomma och sakna Stripe-koppling. Hämta deras två exakta Auth-ID:n och det permanenta Staging-adminkontots profil-ID.
3. Lägg följande JSON i en åtkomstskyddad lokal katalog utanför Git. Konfigurationen innehåller enbart identiteter och godkänd version. Ersätt exemplen före användning.

```json
{
  "supabaseRef": "fzxqiqenqjzhlyxxpvhg",
  "run": "kan137-20000101-000000000001",
  "deployment": "<godkänt Vercel deployment-ID>",
  "revision": "<hela godkända commit-SHA>",
  "adminId": "<permanent Staging-admins profil-ID>",
  "accountAId": "<syntetiskt Auth-ID A>",
  "accountBId": "<syntetiskt Auth-ID B>"
}
```

## Lokala förutsättningar

Sätt följande i körprocessens miljö. Lägg aldrig lösenord, nycklar, engångskredentialer eller sessionsdata i JSON-konfigurationen eller i Git.

| Variabel | Innehåll |
|---|---|
| `KAN137_VERCEL_CLI` | Absolut sökväg till den etablerade Vercel CLI:s `dist/index.js`. CLI-sessionen ska ha läsåtkomst till SoloLedgers Vercel-team. |
| `VERCEL_OIDC_TOKEN` | Tillfällig Preview-åtkomst från verifierad Vercel CLI-kontext för SoloLedger, till exempel genom `vercel env run -e development` i en korrekt länkad lokal arbetskatalog. Låt CLI tillföra värdet i processmiljön. |
| `KAN137_STAGING_PUBLISHABLE_KEY` | Stagings publika klientnyckel. En äldre publik `anon`-JWT måste ange Staging-referensen. |
| `KAN137_PSQL` | Absolut sökväg till etablerad PostgreSQL 17 `psql.exe`. |
| `KAN137_STAGING_PGPASSFILE` | Absolut sökväg till den etablerade, skyddade Staging-filen för `psql`. Endast `psql` använder filen. |
| `KAN137_PGSSLROOTCERT` | Valfritt. Standard är `system`. Ange en absolut sökväg till godkänd CA-fil vid behov. Läskontrollen kräver TLS med `verify-full`. |

Kör `node scripts/kan137-staging-session.mjs <sökväg-till-konfiguration>` med Node, Playwright och installerad Chrome. Använd ett uttryckligt avgränsat engångsgodkännande där sandlådan kräver det. Köraren verifierar Vercel-aliasets projekt, Preview, deployment-ID, gren och commit, och kontrollerar Supabase-referensen i det levererade bygget. Webbläsarna går därefter till den verifierade deploymentens unika URL. Stoppa vid avvikelse och verifiera målet på nytt innan ett nytt körningsförsök.

## Körordning och kontrollpunkter

| Kommando | Förutsättning och effekt |
|---|---|
| `verify` | Pontus loggar först in direkt i de tre tillfälliga Chrome-fönstren märkta `admin`, `A` och `B`. Köraren kontrollerar identiteter och roller, den oberoende läsningen från Staging och båda raderingsförhandsvisningarna. Invänta `PREFLIGHT_PASS`. |
| `test` | Mål, identiteter och tomma testkonton kontrolleras på nytt innan testskrivning. Provet kör den syntetiska kedjan 2025 → 2026 med fakturor, moms, periodisering, årslås, januaribetalningar, NE-arkiv, export och isolering. |
| `preview A`, sedan `cleanup A` | Jämför raderingsförhandsvisning med en oberoende `BEGIN READ ONLY`-kontroll, verifiera sparat kvitto och eventuella PDF-original mot Storage, och granska det sparade resultatet innan `cleanup A`. Köraren jämför färsk förhandsvisning och underlag igen, sparar försöket före radering och kräver noll rester i Auth, databasen och Storage efteråt. |
| `preview B`, sedan `cleanup B` | Samma ordning för B kräver att A följts upp med noll rester. A kontrolleras även på nytt före B:s radering. Den permanenta adminidentiteten är spärrad som raderingsmål i både körlogiken och nätverksfiltret. |
| `close` | Köraren försöker logga ut varje temporär session lokalt och stänger samtliga kontexter. Verifiera utskriven utloggningsstatus, särskilt för admin. |

Körnings-ID:t är för engångsbruk. Spara `receipt.json`, `cleanup.ndjson`, syntetiska PDF-original och eventuell NE-export under den git-ignorerade katalogen `test-results/<körnings-ID>/`. Sanera underlaget före delning. Inloggning sker direkt i fönstren utan beständiga browserprofiler, sessionsexport, spårning, video eller känslig nätverksloggning.

Vid `STOP`, oväntad åtkomst, avvikande ägare, osäkert raderingsutfall eller avbruten körprocess ska kvarvarande testdata hanteras efter separat beslut. Om en radering har försökts behöver resultatet utredas före ytterligare radering. KAN-127:s risk är fortfarande relevant eftersom Storage, Auth och bokföringsdatabasen hanteras i separata steg. Köraren kan kontrollera utfallet för varje steg. Den kan inte göra raderingen transaktionell över tjänsterna.

## Helt lokala kontroller

```powershell
node --check scripts/kan137-staging-session.mjs
node --check scripts/kan137-staging-rollover.mjs
node --check scripts/kan137-staging-safety.mjs
node --check scripts/test-kan137-staging-safety.mjs
node --test scripts/test-kan137-staging-safety.mjs
```

Testsviten använder syntetiska indata och mockar för deployment, identiteter, förhandsvisning och rester. Den startar ingen webbläsare och kontaktar ingen tjänst.
