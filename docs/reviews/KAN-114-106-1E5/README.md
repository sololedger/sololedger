# KAN-114 / KAN-106 – 1E.5 slutlig testanpassning

**PASS för förberedelsen. Separat kandidatgodkännande krävs före omkörning.** Ingen produktändring eller funktionell testkörning har gjorts. Samlad slutverifiering är ännu inte godkänd. Produktmålet, prioriteringarna och säkerhetsgränserna i AGENTS.md gäller; tillförlitlig bokföring, spårbarhet och användarisolering kommer först.

## Helhetsgranskning och samtliga korrigeringar

Båda återstående skripten lästes i sin helhet mot den godkända presentationen och relevant produktkälla.

| Skript | Granskad omfattning | Korrigering |
|---|---|---|
| `scripts/test-transaction-attachment-ui.mjs` | Syntetiska fixturer och nätverksgränser, rättad/låst historik, behörighetsavslag, oförändrat journalunderlag, grupperingsreglage, originaltexter, kontokort, bilagor/åtgärder, sökning/filter, sortering, SIE-återföring, sidindelning, hopp/fokus, mobilbredd samt flera/inga/tomma grupper. | Den ursprungliga beloppskontrollen görs i en öppnad portal-tooltip för VER-201/konto 5420. Även motsvarande kreditbelopp på konto 1930 verifieras. Tooltipen öppnas via kontokortets tangentbordsfokus, kopplingen via aria-describedby/id kontrolleras, och Escape ska stänga den före nästa interaktion. Tidigare kontroller av kontonummer, originaltext, belopp, förbjudna åtgärder och dataintegritet behålls. |
| `scripts/test-standard-booking-browser.mjs` | Hela Home-/bokföringskedjan med förlorat svar, idempotens, Web Locks, laddningsfel, användarisolering, återhämtning och årslåsning; hela KAN-9-guiden med sökning, återställning, hjälpflikar, kategorier, osäkerhet, moms-/avdragsbekräftelse, kontoplanskonflikter, utlandsköp, inventarier, fokus och oförändrade utkast. | `readFormFields()` undantar endast kontroller i guidens namngivna sektion, som nu ligger inuti formuläret. Där finns guidens sökfält. Samtliga faktiska bokföringskontroller behålls, inklusive dolt datum, kategori, beskrivning, moms, belopp, avdrag, bilaga och periodisering. Guidens egna ursprungliga söktext-, fokus-, Tillbaka-/Börja om-/Avbryt-kontroller är oförändrade. |

Inga ytterligare föråldrade designantaganden identifierades i den läsande genomgången av återstående assertions och deras produktkopplingar. Det är en statisk bedömning, inte ett körningsresultat. Inga ekonomiska förväntningar, säkerhetskrav, scenarier, fixtureposter eller spärrkontroller har tagits bort.

En statisk AST-jämförelse med exakt föregående skriptversion visar att **108 av 109 assertionsuttryck i bilageprovet är oförändrade**; den enda ersatta assertionen är beloppskontrollen som flyttas till tooltipen med oförändrat debetbelopp och kompletterande kreditkontroll. Fem ytterligare assertionsuttryck kontrollerar tooltipens visning/koppling/belopp/stängning. **Samtliga 246 ursprungliga assertionsuttryck i bokföringsprovet är oförändrade.** Se [assertionsgranskning](assertion-preservation.json). Föreversionerna har kontrollerats mot föregående kandidats hashvärden och bevarats i denna mapp.

## Kandidat och verifiering

Ny manifest-SHA-256: `e955afa8a60408c57f730f2dac9fb156216ebf937fcbd0343b8a1f04119dea6f`.

[Aktuellt manifest](../KAN-114-106-1E1/candidate-manifest.json) omfattar samma nio produktfiler, 125 supportposter och 212 test-/fixturkällor. Alla produktfiler är byteidentiska med 1E.4-kandidaten. Övriga 343 skyddade filer uppfyller befintliga referensregler; inga nya skyddade sökvägar eller migrationsändringar. Förehashar matchar både fast referens och arbetsbas. Endast de två testskripten och deras kompletterande hashindex har nya verifieringshashar. Manifest, produktfiler, supportposter och indata har lästs tillbaka och kontrollerats.

Syntaxkontroller för båda skripten och diffkontroll **PASS**. Ingen funktionell omkörning, regression, produktbuild eller miljöanslutning. Godkännanderegistret är tomt och kandidatläget nekar utan nytt godkännande. KAN-124 och permanent integritetsreferens är oförändrade.

110 tidigare PASS-poster är bevarade i [återanvändningsunderlaget](preserved-pass-results.json). De två ändrade skripten var de två återstående FAIL-körningarna; de godkända provytorna och produktbytes är oförändrade. Historiska PASS etiketteras inte om till nya körningar. Ny kandidat-/indatahashkontroll krävs efter separat godkännande, följt av endast de två återstående funktionella proven. Den redan godkända samlade förhandsvisningen behöver ingen omkörning för denna teständring.

Branch `codex/KAN-114-1b-bookkeeping-presentation` och HEAD `56396362634522359fc10c76c3f856d48578ef0c` är oförändrade. Ingen commit, Jira-ändring, push, deployment eller databasändring. Tidigare lintbaslinje och verifieringsbegränsningar består. [Kontrollkvitto](review.json). Nästa steg: invänta separat kandidatgodkännande med giltighetstid enligt KAN-124.
