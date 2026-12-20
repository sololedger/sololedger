# KAN-114 / KAN-106 – slutkandidat inför 1E

**Slutstatus 1E.6:** lokala funktionella verifieringen PASS: 112/112 förberedda körsteg, varav 106/106 regression. Två slutliga omkörningar PASS och 110 tidigare PASS återanvända efter hashkontroll. Integritet PASS; kandidatgodkännandet är återkallat och registret tomt. Befintlig lintbaslinje kvarstår. [Slutrapport och begränsningar](../KAN-114-106-1E6/README.md). Inget commit-/publiceringsbeslut ingår. Tidigare väntestatus nedan är historik.

**Aktuell status 1E.5:** båda återstående provskripten är genomlästa i sin helhet och testanpassade. Produktbytes är oförändrade. Nytt manifest är kontrollerat men inte aktiverat; inga funktionella omkörningar har skett. 110 tidigare PASS är bevarade. Se [aktuell granskning](../KAN-114-106-1E5/README.md). Äldre etappnoteringar nedan är historik.

**1E.3:** endast tre misslyckade provs urval har anpassats efter separat GO. Produktfilerna är byteidentiska med 1E.2. Manifestet är uppdaterat och verifierat men inte aktiverat. 109 tidigare PASS är bevarade som historisk evidens; ny kandidatbindning krävs före de tre omkörningarna. Se [1E.3](../KAN-114-106-1E3/README.md).

**Uppdaterat efter slutgodkänd 1C.2 (PASS):** manifestet omfattar nu den visuellt godkända kompakta kategorihjälpen. Endast två produktfiler och två test-/förhandsvisningsfiler har ändrats sedan föregående manifest; oförändrat granskningsunderlag återanvänds. Se [riktad verifiering av 1C.2](1C2.md). Samtliga manifest-/indatahashar och den oförändrade filomfattningen har kontrollerats på nytt. Kandidaten är inte aktiverad; separat GO för slutverifiering återstår.

Status: **förberedd, inte kandidatgodkänd eller slutverifierad**. Produktägaren och projektledaren har visuellt godkänt 1B–1D inklusive 1D.1 och slutligen 1C.2. Produktmålet, prioriteringarna och säkerhetsgränserna i AGENTS.md gäller. Jessikas tillförlitliga bokföring, spårbarhet och användarisolering går först. Ingen produktändring har gjorts i 1E.1.

## Exakt kandidat

- Arbetsbranch: `codex/KAN-114-1b-bookkeeping-presentation`.
- Bas/HEAD: `56396362634522359fc10c76c3f856d48578ef0c`. Alla kandidatändringar är lokala och ocommittade.
- Fast integritetsreferens: `96c32748acf0136a47f7201566b87919c6812397`.
- [Manifest](candidate-manifest.json), [SHA-256-kvitto](candidate-manifest.sha256), [granskningsinventering](review.json), [föreslagen körordning](verification-plan.json).
- Manifestets SHA-256: `e955afa8a60408c57f730f2dac9fb156216ebf937fcbd0343b8a1f04119dea6f`.
- Föreslagen giltighet: högst 24 timmar från uttryckligt GO, med exakt UTC-sluttid i beslutet. Inget godkännande är aktiverat. Registret är tomt.

## Nio ändrade skyddade produktfiler

| Fil | Ändring och motivering |
|---|---|
| `src/app/page.tsx` | Bokföringsrubrik, år/SIE och montering/navigation till Profilens skatteinställningar; nödvändig koppling mellan befintliga komponenter. |
| `src/components/OverviewCards.tsx` | Kompaktare nyckeltal, kontrast, synliga detaljer, presentation av exakt negativ nolla och länk till Profil. |
| `src/components/WithdrawalPanel.tsx` | Kortets radier, avstånd och synlig detaljlänk; befintlig uttagsfunktion behålls. |
| `src/components/TransactionTable.tsx` | Kompakt lista, datum, VER-nummer, låsstatus, kontokort och Utlandsköp med teknisk detalj. |
| `src/components/AttachmentTransactionGroup.tsx` | Motsvarande presentation i grupper; gemensam konto-tooltip och teknisk detaljkomponent. BAS-hjälpens namn märks som hjälp, okända konton gissas inte. |
| `src/components/TransactionForm.tsx` | Godkänd 1C/1C.1-layout, två lägesval, kort fakturavägledning och blå utlandsköpsknapp längst ned. |
| `src/components/PurchaseCategoryGuide.tsx` | Presentation och vägledande texter; befintliga rekommendationer och sökregler bevaras. |
| `src/components/DashboardOverview.tsx` | Befintligt reglage i Profil, separat inkomstårsval, sparad/osparad information och direktfokus. Samma uttagsmodell och sparfunktion återanvänds. |
| `src/components/ProfileSettings.tsx` | Inskjuten skattesektion efter företag/momsinställningar; kontoinformation ligger först. |

Alla förehashar matchar både arbetsbasens och den fasta referensens Git-bytes. Efterhashar avser råa arbetsfilsbytes. 343 övriga skyddade filer är oförändrade enligt befintlig radslutsregel; inga nya eller saknade skyddade sökvägar. KAN-122/124/145:s migrationsfiler och kontrollkod är oförändrade. Manifestet öppnar inga kataloger eller nya produktfiler.

## Funktionell avgränsning och risk

1B/1C avser presentation, tillgänglighet och återanvändning av befintligt lägesbyte. 1D ändrar placering, navigering och redigerat inkomstår; det är en gränssnittskoppling som måste provas, även om beräknings- och sparlogik är oförändrade. Ett valt inkomstår i Profil ändrar inte bokföringens rapportår.

Funktionskropparna har jämförts med basen: ordinarie och utländsk bokföring, filuppladdning, SIE-export, korrigering, redigering, årslåsning, formulärets submit/lägesbyte/kategorival, profilens sparhanterare och skattereglagets `save` är oförändrade. Beräkningsmotorer, tjänster, hooks, RPC-definitioner, databas, moms-/NE-regler, säkerhetsgränser och globala stilmallar är oförändrade. Detta är statisk evidens, inte en full funktionell verifiering.

Riktade risker för slutproven: portalens livscykel/fokus, ägar-/årbyte och sena svar, osparat reglage kontra sparade belopp, slutligt skattebesked, konflikter/fel/retry, uttagsspärrar, synlig inaktiv knapp samt bibehållna bokningsspärrar. Även listans filtrering/sortering, bilagor, korrigeringar och grupper ska täckas. Ingen ny journal-/moms-/NE-skrivväg införs; en databasskrivande end-to-end-kedja behövs därför inte för denna UI-kandidat.

## Tester, förhandsvisning och hashning

Ändrade testfiler: `scripts/test-annual-tax.mjs`, `scripts/test-standard-booking-browser.mjs`, `scripts/test-transaction-form-ui.ts`, `tests/fixtures/annualTaxHarness.tsx`, samt i 1E.1 `scripts/test-accounting-load-ui.mjs`, `scripts/test-help-center-browser.mjs`, `scripts/test-kan141-client.mjs` och `scripts/test-year-end-guide.mjs`. De fyra sista anpassar testdubblar till namngiven export och kontrollerar år/ägarkoppling trots ändrad propplacering. Ekonomiska förväntningar och säkerhetsspärrar är inte borttagna. Dessa fyra är syntaxkontrollerade men ännu inte funktionellt omkörda.

`scripts/kan114-local-preview.mjs` är en separat syntetisk förhandsvisning på `127.0.0.1:3114`, utanför produktkoden. Den använder produktkomponenter med lokala ersättningar för dataåtkomst och CSP som nekar anslutningar. Statisk importkontroll över 176 src-moduler och 468 lokala importer fann inga importer utanför src och inga förhandsvisningsmarkörer i produkten. Produktens paket/Next-konfiguration är oförändrade. Ingen produktionsbuild har körts för denna slutkandidat ännu; buildkontroll ingår i förslaget.

125 supportposter binder kontrollskript, befintliga fristående mjs-testskript, förhandsvisningen och ett kompletterande indataindex. Oförändrade testskript hashas för reproducerbarhet; det godkänner inte att alla körs. Indexet `scripts/kan114-verification-inputs.json` binder 212 test-/fixturkällor, inklusive TS/TSX som det befintliga supportformatet inte tillåter direkt. `scripts/kan114-check-verification-inputs.mjs` kontrollerar indexet läsande **efter** ordinarie kandidatkontroll. Detta ersätter eller ändrar inte KAN-124, skapar inget godkännande och omfattar inga miljö-/autentiseringsfiler eller godkännanderegistret. Nya ändringar kräver omhashning och nytt GO.

## Verifieringsstatus och återanvändning

I 1E.1: TypeScript, JavaScript-syntax för de fyra anpassade testskripten och diffkontroll PASS. Statisk avgränsnings-/import-/förehashkontroll PASS. Ordinarie integritet ska neka produktdiffen; kandidatläget ska neka utan godkännande. Full regression har inte körts.

Tidigare lokala PASS återanvänds som riktad evidens inom oförändrad provyta: årsprocent/sparande/fel/konflikt/ägarskydd, uttagstransport, formulärskydd, transaktionspresentation och bilagegrupper. Senaste sammanhållna förhandsvisningen verifierade mus/tangentbord/touch vid 1280/768/390 px inklusive Profilens ordning, direktnavigation, inkomstår och sparande. Bevarade bildbevis: `coverage/kan114-local-1797779032367` och `coverage/kan97-five-cards-1797778891117`. Tidigare resultat är inte en kandidatregressions-PASS; berörda huvudflöden körs i den samlade slutverifieringen.

## Föreslagen samlad körning efter kandidat-GO

1. Spara endast det uttryckligen godkända manifestets hash och UTC-sluttid i befintligt register. Kör kandidatkontroll och kompletterande indatahashkontroll före alla prov.
2. TypeScript, riktad ESLint med jämförelse mot kända basfynd, och befintlig säker regressionssvit med explicit kandidatflagga endast för NE-UX. Körordningens enskilda kommandon finns i JSON-planen; paket-/kontrollkod ändras inte. Full lint-PASS påstås inte eftersom kända basfynd finns.
3. Riktat KAN-141-kandidatprov, befintliga positiva/negativa kandidatmekanismprov, syntetisk samlad visuell kontroll och produktbuild. Säker regression täcker bland annat bokföring, moms, NE, årsprocent och uttagsskydd. Inga databasskrivande eller autentiserade externa prov ingår.
4. Publika röktestet kräver annonserad serverstart och verifierad faktisk lokal Next-miljö/preflight på loopback. Förhandsvisningen på 3114 får inte ersätta produktprovet. Om miljögränsen inte kan verifieras redovisas BLOCKED; ingen extern reservmiljö används.
5. Kontrollera samma kandidat och testhashar efteråt, spara utfall och begränsningar, återkalla godkännandet vid avslut/stopp och bekräfta avslag. Ingen ny permanent referens, commit eller publicering ingår.

Nästa beslut: godkänn exakt manifesthash, lokal verifieringsomfattning och en fast UTC-sluttid högst 24 timmar framåt. Vid byte av någon bunden fil behövs ett nytt manifest och nytt godkännande.
