# KAN-114 / KAN-106 – 1E.3 riktad testkorrigering

**PASS för förberedelsen. Inväntar kandidatgodkännande; inga funktionella omkörningar genomförda.** Samlad slutverifiering är fortfarande inte godkänd. Produktmålet, prioriteringarna och säkerhetsgränserna i AGENTS.md gäller; Jessikas tillförlitliga bokföring, spårbarhet och användarisolering kommer först.

Endast tre testskript har ändrats efter projektledarens GO:

- `scripts/test-transaction-attachment-ui.mjs`: den rättade gruppverifikationen ska innehålla exakt två godkända kontodetaljknappar. Alla andra knappar förbjuds fortsatt med strikt namnundantag. Hantera bilaga, Redigera och Korrigera kontrolleras dessutom uttryckligen som frånvarande. Övriga ursprungliga funktionella och säkerhetsrelaterade assertions är kvar.
- `scripts/test-standard-booking-browser.mjs`: hjälplänken väljs via knappens roll och exakta tillgängliga namn. Hjälpikonens dolda frågetecken påverkar inte urvalet. Alla funktionella guidekontroller är kvar.
- `scripts/kan114-local-preview.mjs`: samma byte av urval vid de två öppnings-/stängningsinteraktionerna i det breda `--check`-provet. Det tidigare godkända `--category-check`-innehållet är oförändrat.

JavaScript-syntax för alla tre skript och diffkontroll PASS. Ingen produktändring: alla nio produktfilers råa efterhashar är identiska med den tidigare kandidaten. Övriga 343 skyddade filer uppfyller fortfarande befintliga referensregler. Förehashar matchar både fast integritetsreferens och arbetsbas. Inga nya skyddade sökvägar, migrationer eller kontrollkodsändringar.

## Ny kandidat

Manifest: [aktuell kandidat](../KAN-114-106-1E1/candidate-manifest.json).

SHA-256: `90a2cb9bcaf5f3f5d860ccca1cb5ffb4c415bd633b6f7880c5bce87aa73f1288`.

Omfattning: samma nio produktfiler, 125 supportposter och index med 212 test-/fixturkällor. Endast de tre skripten och deras kompletterande hashindex har nya verifieringshashar. Manifest, produktfiler, supportposter och indatakällor har lästs tillbaka och kontrollerats. Godkännanderegistret är tomt och kandidatläget nekar utan nytt godkännande. Ingen ny permanent referens eller försvagning av KAN-124.

## Bevarade resultat och nästa steg

Alla tidigare 109 PASS-poster bevaras i [resultatunderlaget](preserved-pass-results.json), med ursprungliga loggreferenser. De etiketteras inte om till nya körningar. Produktbytes och de övriga provytorna är oförändrade. För det tidigare godkända `--category-check` har även exakt föregående skriptbytes återskapats genom att endast reversera de två urvalsändringarna och jämförts med föregående hash; den körda grenen är oförändrad.

Ny kandidat- och indatahashkontroll krävs efter uttryckligt godkännande av den nya manifesthashen och giltighetstiden. Därefter återstår endast de tre tidigare avbrutna funktionella kommandona:

```text
node scripts/test-transaction-attachment-ui.mjs
node scripts/test-standard-booking-browser.mjs
node scripts/kan114-local-preview.mjs --check
```

Tidigare lintbaslinje och begränsningar från 1E.2 består. Ingen regression, produktbuild eller annan funktionell testkörning har gjorts om. Ingen commit, Jira-ändring, databasändring, push eller publicering. Branch och HEAD är oförändrade. Tidigare manifest och indataindex är bevarade i denna mapp för spårbarhet. [Kontrollkvitto](review.json).
