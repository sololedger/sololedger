# KAN-152 – 9B.3 slutlig KAN-141-testkorrigering

**PASS inom 9B.3:s godkända förberedelseomfattning. Samlad slutverifiering fortsatt PARTIAL.** Ingen produktändring eller kandidataktivering. Produktmål och prioriteringar enligt [AGENTS.md](../../../AGENTS.md) gäller. Samma branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`.

## Korrigering

Endast `scripts/test-kan141-client.mjs` ändras. Provet öppnar och stänger fortfarande rätt fakturadetalj med Enter, verifierar att ingen bokning skett och öppnar därefter den infällda **samlade** bokslutsåtgärden. Bokningsknappen avgränsas till `details.invoice-year-end`, vars callback är `handleBookAllYearEndReceivables`.

Originalkraven på exakt ett anrop, bokslutsår och samlingsbesked är kvar. Hela efterföljande ekonomiska/NE-kedjan är oförändrad. Alla **105 tidigare assert-/expect-anrop finns kvar** (nu 121 med tillagda kontroller). Före-kopian matchar föregående godkända råhash; bara det avsedda interaktionsblocket skiljer. [Läsande kontrollkvitto](evidence/chain-review.json), [före-kopia](evidence/test-kan141-client.before.mjs.txt).

## Genomgång av hela kedjan

| Del | Läsande resultat mot implementationen |
| --- | --- |
| Skyddsgrind och syntetisk miljö | Kandidatgodkännande krävs fortfarande före browserstart. Syntetiska tjänster, nekade externa anrop/skrivvägar och fast browserklocka är oförändrade. |
| År, navigation och första NE-spärr | Testnavigationen motsvarar mockens tre knappar. Ekonomikontroller/Räkenskapsår och `ne-year-lock` finns kvar. Fakturans obetald-spärrtext stämmer med `customerInvoiceUi`. |
| Samlad bokning/återinläsning | Vald details innehåller rätt samlade handler. Den bokar kandidaterna för selectedYear och använder samma refreshAfterAction som återläser före korrekt samlingsbesked. En faktura ger ett anrop; ingen textförväntan behöver bytas. |
| NE-återgång och sena svar | Home skapar nytt scope per besök/ägare/år/retry och ignorerar avbrutna svar. Testets kontroller för väntan och äldre svar är fortfarande relevanta. Lässekvensen 1–15 har gåtts igenom; extra infällningar gör inga dataanrop. |
| Läsfel och återförsök | Fel ger fortsatt årslåsspärr. Knappen Kontrollera kundfakturor igen och dess revisionsuppdatering finns kvar. |
| Ägare och år | HomeSession är nycklad på ägare och återställer år via den fasta klockan. Årsvalen 2024/2025 är tillgängliga i respektive steg; NE-scope ändras vid båda bytena. |
| Öresgränser och slutliga säkerhetskrav | neBalance avrundar till öre; neReview och nePresentation använder fortsatt absolut differens större än 0,01. Samtliga elva positiva/negativa/noll-gränsfall och kraven på noll externa anrop, JS-fel och förbjudna transporter kvarstår. |

**Inga ytterligare föråldrade selektorer/förväntningar eller konstaterade produktfel hittades i den läsande genomgången.** Detta är inte ett nytt funktionellt KAN-141-PASS; dynamiska svarstider, React-livscykel och hela kedjan måste fortfarande köras med godkänd kandidat.

## Tillåtna riktade kontroller och återanvändning

- Syntax PASS; berörd ESLint **0 fel/0 varningar**.
- AST-/källkontroll PASS: rätt details → rätt samlade handler → befintlig bokförings-/refreshgräns; ursprungliga assertions och hela ekonomiska/NE-suffixet bevarade.
- Negativt prov med nya manifestet nekar utan projektledargodkännande före produktkörning. Registret är **`{}`**. Inget skydd har tagits bort eller ersatts för att kunna köra provet.
- **112 tidigare godkända logiska steg återanvänds** enligt 9B.2:s steglista. Endast KAN-141-testfilen har ändrats sedan dess; produkt-, kontroll-, övriga test-/fixtur- och kompletterande indatabytes är oförändrade. Ingen full regression, build eller redan godkänd visuell acceptans upprepas. Full TypeScript/build och kända lint-/artefakt-/externmiljöbegränsningar kvarstår enligt accepterat underlag.

## Nytt exakt manifest

[Manifest v2](candidate-manifest.json), [SHA-256](candidate-manifest.sha256):

`9e43cf7018b5e661a2c95a1ff5bb394eccb280263b5372e2d800456f8b459fa2`

**21 produkt-/konfigurationsfiler, 217 kanoniska kontroll-/test-/fixturkällor och två kompletterande hashredovisade testindata.** Produktomfattningen är samma 15 ändrade/sex nya filer; deras godkända bytes är bevarade. Endast KAN-141:s supporthash ändras från 9B.2. Båda basreferenser och KAN-124/migrationsspärrar är oförändrade. De två kompletterande indata kräver fortsatt uttrycklig före-/efterkontroll; ingen automatisk scopeutökning har införts. [Beredningskvitto](evidence/preparation.json).

Nästa GO behöver avse detta exakta manifest och ett UTC-fönster högst 24 timmar. Kör sedan full KAN-141 i kandidatläge med samtliga ursprungliga kontroller; kontrollera alla godkända filhashar inklusive kompletterande indata före/efter och återkalla godkännandet. Återanvänd de 112 övriga giltiga resultaten. **Samlad releaseberedskap kan inte godkännas innan detta återstående steg är grönt.**

Ingen produktändring, kandidataktivering, full regression, permanent referensövergång, commit, push, DB-/Jira-ändring eller publicering. Kontrollcenter orört. **Inväntar separat GO.**
