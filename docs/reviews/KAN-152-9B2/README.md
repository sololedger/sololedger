# KAN-152 – 9B.2 samlad slutverifiering

**PARTIAL. Inte releaseklar.** Exakt godkänd kandidat aktiverades och återkallades inom godkänt fönster. KAN-141 öppnar nu fakturan och genomför en syntetisk kundfordransbokning men stannar på ett oförenligt statuskrav. Ingen godkänd källfil ändrades. Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller; branch codex/KAN-152-invoices, HEAD 195d6458d6a25a02de44c648b34c230e6d47adc7.

## Samlat resultat utan dubbelräkning

- **113 ursprungliga logiska plansteg: 112 PASS, 1 FAIL, 0 BLOCKED.** Ett nytt körförsök i 9B.2 (KAN-141); 112 giltiga resultat återanvända från 9B/9B.1, inklusive sammansatt Momsdel och ett ursprungligen återanvänt 8C-resultat. [Unik steglista och kvitton](evidence/aggregate-regression.json).
- Nytt output-kontraktsprov PASS redovisas separat från de 113 stegen. De tre offentliga röktestfallen är **3/3 PASS**, redan inkluderade som ett logiskt plansteg och inte tre extra regressionssteg. Historiska underkända försök finns kvar men räknas inte en gång till.
- Moms-loader, Momsdatum, NE/SIE-kontogranskning, Årsavslutsguide och de två tidigare underkända offentliga fallen är genomförda enligt 9B.1:s gröna kvitton. **KAN-141:s efterföljande kontroller är fortfarande inte genomförda.** [Täckning för varje tidigare avbrott](evidence/previously-interrupted-coverage.json).
- Build PASS återanvänd, byteidentiska produkt-/paket-/typkällor och ingen dependencyändring. Full TypeScript PASS från 9B.1 med oförändrad tsconfig. Lint för åtta berörda test-/konfigurationsfiler 0/0; tidigare produktlint 24 fel/två varningar, inga nya diagnoser. Full lint är inte grön. Diffkontroll redovisas i slutligt arbetskopiekvitto.

## KAN-141 – fastställd avvikelse och kvarvarande verifiering

[Körlogg](evidence/kan141.log), [resultat](evidence/kan141.json). Körningen använder fullständigt kandidatläge och godkänd hash, inte baseline/harness-läge. Följande passerar före stoppet: initial obetald faktura spärrar NE-årslås; fakturakortet är först infällt; Enter öppnar rätt detalj; kundfordransknappen blir synlig; ett syntetiskt bokningsanrop genomförs; återinläsningen slutförs. Tillgänglighetsträdet visar Faktura SYN-141 är bokförd som kundfordran vid bokslut och Kundfordran vid bokslut 2025.

På rad 132 förväntar provet sig **1 obetalda fakturor är bokförda som kundfordran vid bokslut 2025.** Källgranskningen visar att detta besked fortfarande är korrekt för **handleBookAllYearEndReceivables**. Testanpassningen i 9B.1 öppnade i stället den enskilda fakturans knapp, **handleBookYearEndReceivable**, som korrekt visar ett fakturaspecifikt besked. Det är alltså ett fel i testanpassningens val av åtgärd i förhållande till det ursprungliga kontrollkravet, **inte** ett borttaget besked eller ett konstaterat produktfel. Det första korta 9B.2-statusmeddelandets tolkning som enbart gammal text rättas här.

Provet når inte återgången till NE efter bokningen, sena svar, läsfel/återförsök, ägar-/årbyte eller avslutande öresgränsassertions. Dessa får inte räknas som godkända genom den genomförda delkedjan.

**Konkret förslag till separat GO, inte implementerat:** behåll infällningsprovet för den enskilda fakturan, stäng den åter utan bokning, öppna därefter details.invoice-year-end med Enter och välj dess samlade Bokför kundfordran-knapp. Behåll originalets sammanfattningsbesked, exakt ett anrop, samtliga efterföljande NE-/sena-svar-/fel-/ägare-/år-/öreskrav. Därmed provas den ursprungligen avsedda samlingsåtgärden utan att byta ut en ekonomisk assertion mot ett svagare textkrav. Testfilen är hashbunden; en sådan ändring kräver nytt manifest och uttryckligt GO innan ny aktivering. Ingen omkörning utan ändring görs eftersom orsaken är konkret och reproducerbar.

## Integritet och återanvändning

Manifest SHA-256 **6f398003f90806984e0ad7fec07cf77d83ecbde0004f23e1590a6555c635124e**: **21 produkt-/konfigurationsfiler, 217 kanoniska kontroll-/test-/fixturkällor och två kompletterande testindata**. Exakt hash, båda basreferenser, samtliga råfilhashar och de två extra indata verifierades före aktivering, efter provet och efter återkallandet. 358 skyddade filer och migrationspinnar verifierades med oförändrad KAN-124. [Aktivering](evidence/activation.json), [slutkontroll/återkallande](evidence/final-integrity-revocation.json).

Godkänt fönster: 2026-12-22 12:00 UTC – 2026-12-23 12:00 UTC. Registret är åter **{}** och samma kandidat nekas utan projektledargodkännande. Ingen permanent referensövergång. De två kompletterande sökvägarna kontrollerades uttryckligen före/efter enligt GO; ingen ny automatisk scopeutökning eller alternativ godkännandeväg infördes.

Återanvändningen vilar på oförändrade produktkällor, 211 gemensamma oförändrade supportkällor och exakt de accepterade 9B.1-bytesen för ändrade tester samt kompletterande testindata. Kontrollkoden/mekanismprovet är oförändrade. [Beroende-/återanvändningskvitto](evidence/reuse-validation.json). Giltiga 9A.2-integritetsprov och tidigare slutliga visuella acceptanser kvarstår. Ingen full regression eller visuell acceptansomgång upprepades.

## Begränsningar och nästa beslut

Kvarstående blockerare är KAN-141-testets ovanstående åtgärdsval och den ännu oprövade resten av integrationskedjan. Accepterade begränsningar kvarstår: förlust av historiska genererade testartefakter i 9B, befintliga produktlintfynd, offlinefontfixtur och ingen ny live Auth-/Stripe-/RPC-/RLS-/DB-verifiering. Tidigare separata användarsäkerhetsnoteringar är bevarade; Kontrollcenter orört.

**Rekommendation:** avgränsat GO för ovanstående testinteraktion, nytt exakt manifest och riktad full KAN-141-omverifiering. Återanvänd övriga giltiga resultat. Ingen publicering rekommenderas innan återstående integrationskrav är gröna och releasekandidaten separat godkänts. Inga produkt-/kandidatfiländringar, verkliga kunddata/betalningar, DB-/Jira-ändringar, commit, push eller publicering har gjorts. **Manuella godkännandeförfrågningar i 9B.2: 0. Inväntar separat GO.**
