# KAN-152 – 9A.2: versionstyrd kandidatkontroll

**PASS inom riktad kontrollomfattning.** Projektledaren har godkänt 9A.1:s analys och gett GO för lokal implementation av samma integritetsförfarande. Ingen verklig kandidat har aktiverats eller körts. Produktmålet, prioriteringarna och säkerhetsgränserna i AGENTS.md gäller; samtliga visuellt slutgodkända KAN-152-produktbytes är bevarade.

Checkout/branch: `C:\Users\Familjedator\Desktop\Sololedger-NY`, `codex/KAN-152-invoices`. HEAD/arbetsbas oförändrad: `195d6458d6a25a02de44c648b34c230e6d47adc7`. Fast referens fortfarande `ba24113c5e5794f3b42de317cd828a0383221d50`, träd `fb4561636fa5d8d8b2b097bb0d0dc8555726f30c`, 352 basfiler och manifest `8da59e72941c7954d901faa3e494dbe4d1ce51bfea704d3acb716873d89df31e`. Inga pinnar eller migrationsspärrar ändrade.

## Ändrade kontrollfiler

- `scripts/check-kan124-product-integrity.mjs`: manifest v2 med `modify`/`add`, befintliga/nya TS-/TSX-/CSS-källor samt redan skyddad paket-/rotkonfiguration. Modify kräver exakt förebyte i båda Git-baserna; add kräver null-förehash, frånvaro i båda baserna och närvaro i arbetsinventeringen. Rå efterhash krävs alltid. Samma interna arbetsfilskontroll används i vanligt läge och kandidatläge; inga filer maskeras eller ignoreras.
- Samma fil: direkt bindning av hela kontroll-/test-/fixturkällinventeringen, inklusive TS/TSX/JSON. Okänd/ofullständig inventering, ändrade bytes, dubbleringar och register som supportfil nekas. Kontrollens egen kod, NE-UX och kandidatmekanismprovet måste ingå. Inget separat KAN-152-indexsystem eller extra godkännandeflagga.
- Samma fil: `approvedAt` och `expiresAt` krävs i exakt UTC-format med millisekunder/Z. Start måste ha passerat, slut ligga framåt och totalt fönster vara positivt/högst 24 timmar. Registret läses om vid varje kontroll; återkallande gäller även nästa kontroll i samma process. Registret skrivs aldrig av kontrollkoden.
- Samma fil: verklig filåtkomst kräver ordinarie filer, exakt namn och inga junctions/symboliska länkar. Sökvägstraversering, skiftlägesalias och alternativa dataströmmar nekas. Ignorerad kod i `src` och skript-/fixturinventeringen kan inte döljas med `.gitignore`.
- `scripts/test-product-candidate-integrity.mjs`: befintliga v1-/strikt-/migrationsprov bevarade och v2-, tid-, support-, filsystem- och övergångsprov tillagda. Syntetisk basinventering avgränsas till sina egna bytes så den inte oavsiktligt innehåller den verkliga, ännu ej godkända produktdiffen.
- `docs/PRODUCT-INTEGRITY.md`: aktuellt manifest-/godkännandeschema, kompatibilitet, filgränser och separat permanent övergång dokumenterade. Registret är oförändrat `{}`. KAN-152-rapporter, manifestberedning och projektstatus är kompletterande dokumentation.

Version 1:s filformat och befintliga API-/CLI-ingångar stöds fortsatt med samma snäva källfilsgräns. Äldre godkännandeposter utan `approvedAt` accepteras däremot inte; det är nödvändigt för maskinellt kontrollerat 24-timmarsfönster. Inga befintliga aktiva poster fanns eller har ändrats. V1 får inte ärva v2:s CSS-/paket-/nyfilsstöd.

## Riktade resultat

**119 kandidatprov PASS**, plus strikt ändrad-/saknadkontroll över alla **352** basfiler och befintlig helfil-CRLF-acceptans. [Samlat kvitto](evidence/integrity-tests.json).

Provade grupper:

- Godkänd v1 och v2; ändrad CSS/paket, ny TSX och ny CSS; exakta före-/efterbytes och add/modify-semantik.
- Inget, återkallat, felaktigt eller utgånget godkännande; saknad/ogiltig tid, framtida start, över 24 timmar samt exakt 24 timmar. Återkallande mellan två kontroller i samma process.
- Fel manifest-/produkt-/kontroll-/test-/fixturhash; ofullständig eller saknad bindning, särskilt kontrollkoden och mekanismprovet. Registret får inte godkänna sig självt. Miljövariabler och skrivfunktioner saknas i den läsande kontrollkroppen; AST-granskning bekräftar att Git-anropen bara använder rev-parse/ls-tree/ls-files/cat-file.
- Olistade ändringar/tillägg, saknade gamla/nya filer, falska add-poster (även fil som bara finns i arbetsbasen), fel basrevision/-typ, förfalskad referens, dubletter/skiftlägesalias, otillåtna sökvägar, borttagning och råa radslutsbyten i kandidatbytes.
- Ändrad/saknad KAN-122/124/145, försök att lista migration som kandidat, samt KAN-145:s exakta LF-krav. SQL/Supabase kan inte få kandidatgodkännande via v2.
- Fysisk normalfil, fel namn, katalog som fil, Windows-junction som förälder/fil och traversal/dataström. Loaderprov med syntetiska Git-svar visar att ignorerad källkod ändå upptäcks.
- Separat permanent övergång simulerad endast i isolerade modulkopior: ny referens innehåller gamla/nya filer, nya fasta pinnar måste stämma, ofullständigt filbestånd nekas och tidigare kandidatgodkännande är obrukbart. Ingen riktig checkpoint/referens ändrad.

**Sex befintliga kontrollingångar PASS som negativa prov:** vanligt läge, kandidatflaggan, KAN-141 kandidat/baseline/harness samt NE-UX kandidat. Den verkliga KAN-152-diffen/manifestet nekas utan godkännande och proven stannar före produktregression/browserstart. [Ingångskvitto](evidence/entrypoints.json). Positiva v1/v2-körningar använder enbart syntetiska godkännanden i isolerade moduler; aldrig det verkliga KAN-152-registret.

**Berörd ESLint 0 fel/0 varningar**, inklusive manifestberedningen; diffkontroll PASS. Inga produkt-, DB-, Auth-, Stripe- eller fulla regressionsprov körda. Produktens redan kända TypeScript-/lintbegränsningar är oförändrade och hanteras inför senare slutverifiering.

Under arbetet rättades testdubblarnas Git-returtyp/NUL-avskiljare och ett falskt läsande-regexutslag på `Set.add`; ingen funktionell integritetsassertion togs bort. Ett befintligt `module`-variabelnamn i kontrollens isolerade pinprov ändrades för berörd lint. Windows-junctionprovet nekades först med EPERM i sandboxen och kördes därefter med godkänd exekveringsbehörighet utanför sandboxen. Endast syntetiska filer under `coverage/kan152-integrity-9A2/` skapades; de är bevarade.

## Nytt manifest – redo för separat godkännande

[Manifest v2](candidate-manifest.json), [SHA-256](candidate-manifest.sha256), [beredningskvitto](preparation.json):

`5332a680a696908d4a79bf6c1e96ecd41a74d92a239a835d8ccf4eaa9f7b7210`

**21 produkt-/konfigurationsfiler: 15 ändrade och 6 nya. 216 direkt bundna kontroll-/test-/fixturkällor.** Samtliga 21 produktfilers råa efterhashar är identiska med 9A:s visuellt slutgodkända omfattning. Alla övriga skyddade filer är bevarade enligt befintliga regler; aktuell skyddad omfattning är 358. Endast kontroll-/testfilerna ovan och dokumentation har ändrats i 9A.2.

Manifestet är strukturellt förberett för v2 och läsande hash-/omfattningskontrollerat. Det är **inte aktiverat och inte ett verkligt kandidatregressions-PASS**. Det äldre 9A-utkastet/indexet är historiskt underlag, ingen parallell kontrollväg. Ny kontroll-/test-/produktbyteändring kräver omhashning och nytt uttryckligt GO.

## Säkerhetsgräns och nästa steg

Godkännandet avser den exakta hashbundna omfattningen och fortfarande granskad/betrodd kontrollkod. En lokal kontrollfil är inte en extern signaturtjänst eller ett skydd mot godtycklig omskrivning av själva verifieraren på en komprometterad dator. De riktade proven styrker att den implementerade normala kontrollvägen inte accepterar självskapade, saknade, ändrade eller återkallade godkännanden; de ger ingen sådan obegränsad garanti.

Nästa beslut kan avse exakt nytt manifest, lokal slutverifieringsomfattning och uttryckliga `approvedAt`/`expiresAt` inom 24 timmar. Kontrollera samma bundna bytes före/efter körning och återkalla vid avslut/stopp. Permanent referensövergång kräver fortsatt separat GO och verifierad produktcheckpoint; alla tidigare skyddade sökvägar och godkända tillägg måste då bevaras, med granskad hantering av Git-/arbetsbytes och radslut.

Ingen verklig kandidataktivering, permanent referensövergång, full produktregression, commit, push, Jira-/DB-ändring eller publicering. Kontrollcenter orört. **Inväntar separat GO.**
