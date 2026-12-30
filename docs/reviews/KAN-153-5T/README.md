# KAN-153 5T.2 – lokal implementation av momsgranskning

## Leveransstatus och gräns

Lokalt implementerat och riktat verifierat enligt det [godkända 5T.1-kontraktet](5T1-TECHNICAL-CONTRACT.md). **Invänta Pontus visuella godkännande och separat GO.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga, begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

Endast momsavslut, momshändelse på skattekontot och pengaflytt till/från skattekontot omfattas. 5R/5R.1 och produktägarens VER-1–VER-4 är tidigare godkända och bevarade. 5U rättelser, 5V SIE och 5W årsavskrivning/samlad avstämning inväntar sina egna beslut. Ingen full regression eller hosted verifiering påstås.

Arbetskopia `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt är okommitterat; inget staged. Ingen commit/push/publicering, Staging/Production, Jira, worktreehantering eller verklig kunddata. Adminflaggan orörd/inte aktiverad. KAN-127 pausat.

## Implementation

Två nya migrationsfiler, **endast installerade i den tidigare godkända isolerade provdatabasen**:

- `20261227204232_kan153_vat_action_review.sql`: delat domänunderlag, skrivfri plan, atomisk bekräftelse, kvitton och legacy-ingångsskydd.
- `20261227204921_kan153_vat_review_native_receipt_guard.sql`: en befintlig native försöksnyckel utan nytt granskningskvitto får aldrig retroaktivt tillskrivas en mänsklig granskning. Använd dess exakta äldre återhämtning.

Identitet före varje SQL-körning: `sololedger_kan153_5d_20261223_9eb8acbc`, 127.0.0.1:5432, OID 111848, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions. [Förberedelse](../../../coverage/kan153-5T/prepare-186b8ea8-e2a1-4b82-81dd-68862b1b125e/preparation.json) innehåller aktuella definitioner, katalog och hash av tidigare data. Installationsskripten är engångsverktyg, inte instruktion att installera igen.

`preview_vat_action_review(text,jsonb)` är STABLE och läser utan lås, reservation, nummerförbrukning eller kvittoskrivning. `confirm_vat_action_review` tar årsgräns, befintliga relevanta momsmånader och nyckellås i domänens ordning, låser period/konfiguration/underlag och läser om. Hela C-planen jämförs före nummer/skrivning. B-vägen binder fastställd period/riktning, exakt datum/belopp och deterministiska rader. `information` med total/tidigare/kvar visas som aktuell information; en samtidig tillåten delregistrering kräver inte ny granskning av ett oförändrat beslut. Native restbeloppskontroller gäller fortsatt.

Privata beräkningshjälpare och privata native kärnor delar journalrader mellan läsning och skrivning. Ingen generell bokningsmotor, ny tabell eller bokföringskälla. Originalsignaturer, kontoval, NULL-periodkompatibilitet, datumregler, lås och ekonomiska beskrivningar bevaras. Avslutets transaktionsbelopp är journalens debetsumma, inte momsnettot. Tom aktivitet stänger utan VER; kontosaldon som nettar till noll ger verklig omföring; aktivitet med enbart nollade saldon avvisas. Privat återbetalning använder fortsatt 2013.

Exakta framgångskvitton eller terminala avslag efter ekonomisk rollback sparas i befintliga privata `standard_booking_idempotency` med `vat_action_review`. Bara två CHECK-villkor utökas. Osäkra transport-/låsfel blir inte terminala kvitton. Gamla native kvitton och signaturer bevaras; äldre okvitterade nycklar avslutas uttryckligen under nativa lås, varefter sen legacy-sändning stoppas. Äldre obunden avsluts-RPC behåller sitt ursprungliga kontrakt; den påstås inte ge nya granskade garantier.

Momsrapporten använder `VatActionReviewDialog`, `useVatActionReview` och `vatActionReview`: grön dialog från 5N/5R med period, datum, belopp, verkligt motkonto, namngivna journalrader och ekonomisk påverkan. Tillbaka bevarar indata. Knappspärrar använder befintlig validering samt synlig försöks-/lagringsförklaring. De tre åtgärdernas framgång visas endast centralt; verkliga varningar och osäkra resultat kvarstår. Deklarationsmarkeringen är oförändrad och ligger utanför denna dialogändring.

Exakt begäran sparas ägarbundet i localStorage före sändning under avvisande Web Lock. Ingen väntande flikkö eller automatisk fortsättning. Profilgeneration, verifierat pinnat token, formulärkontext och strikt kvittobindning kontrolleras. Felaktigt/obundet svar behåller försöket. Äldre globala sessionmarkörer rensas aldrig vid formulärändring. De kräver verifierad ägd period före adoption; främmande/oklar markör bevaras. Endast exakt verifierat kvitto frigör ett nytt försök.

## Verifierade resultat

| Område | Bevis och omfattning |
|---|---|
| Ekonomiska referenser | 16 före/efterfall exakt lika: [före](../../../coverage/kan153-5T/reference-c7daac65-461b-451b-aae4-41ee3f24f5d4/baseline.json), [efter](../../../coverage/kan153-5T/reference-b00cdcf4-0106-46af-951e-3dc29eda85de/baseline.json). Båda moms-tecken, nollfall, delbelopp och fyra rörelser med alternativa företagskonton. |
| Serverkontrakt | [32 grupper PASS](../../../coverage/kan153-5T/review-997ec0f9-4303-4cd8-9ef5-33d151a9c843/result.json): READ ONLY, identisk journal, replay, ändrat underlag med samma netto, rollbyte, delregistrering, lås, sen-fel-rollback, ägarisolering och äldre kvitton/nycklar. |
| Konkurrens | [9 observerade verkliga låsväntningar PASS](../../../coverage/kan153-5T/concurrency-ef1306da-2dbf-4e08-8149-0e7d264dc1d1/result.json): samma/annan nyckel, journal, period, år, roll, konto och parallella tillåtna delregistreringar. Tidigare giltiga domänlåsbevis återanvänds där oförändrade. |
| Sammanhängande kedja | [5 steg PASS](../../../coverage/kan153-5T/integration-d46af8fa-efff-4c0e-9536-cd2b1808012f/result.json): momsfordran 2025 → avslut/deklaration → kreditering/pengaflytt 2026. VER-1–VER-4, källor, momsrapport, NE R6, års-/ackumulerade balanser, dashboard och faktisk uttagskontext/bedömning. Kostnad/moms ändras inte av kreditering/pengaflytt. Bank återförs 250 kr. Inga kund-/leverantörsfakturor skapas. Uttagsrekommendation förblir spärrad av befintlig saknad historiktäckning och skattekontokontroll; ingen full deklarations-/uttagsacceptans påstås. |
| Klient och browser | 51 [modellgrupper PASS](../../../coverage/kan153-5T/model-58d33eb2-ce0a-42f6-b569-7cbac93e07e2/result.json). 22 unika genomförda browsergrupper sammanställs i slutbeviset: 1440/390 px, tre gröna dialoger, skrivfrihet, Tillbaka/fokus/indata, enkla resultat, förlorat svar/omladdning, två flikar, lagringsfel, nollfall, legacy, validering samt sex [slutliga återhämtningsprov](../../../coverage/kan153-5T/recovery-1e68a1fd-9fe1-428a-9e35-dfdcd36bdb80/result.json). |
| Livscykel/rättigheter | [PASS](../../../coverage/kan153-5T/lifecycle-42130fec-95f2-4a94-890c-c42a4585c824/result.json): rollback-skyddad applikationsradering lämnar noll relevanta residualer och återställer provkohorten. Befintliga metadata/count-nycklar omfattar redan alla återanvända tabeller. Fyra nya API:er endast authenticated/service_role, tio privata funktioner saknar effektiv app-/PUBLIC-EXECUTE. Ingen admin-/Edge-/Auth-/Storage-radering utförd eller aktiverad. |

TypeScript och lint för fyra produktmoduler PASS. Befintliga tre UI/service-domänprov för momsavslut, avräkning och rörelser PASS utan ändrade testkrav. Modellprovet är tillagt i befintlig domänsvit; full svit har inte körts. Bilder för dator/mobil är visuellt inspekterade; produktägarens visuella acceptans återstår.

Provverktyget behövde rättas för dubbelt accepterad native deklarationsdialog, kvarhållen simulerad väntemarkör och väntan på färdigt syntetiskt profilbyte. Avslutade giltiga grupper återanvändes; ofullständiga körningar/felunderlag bevaras. Ingen ekonomisk avvikelse eller försvagat skydd konstaterades. Slutbeviset skiljer genomförda grupper från ofullständiga helkörningar.

[Sammanställt slutbevis, inklusive 22 unika genomförda browsergrupper och artefakthash](../../../coverage/kan153-5T/final-b58f4d7a-e8cb-4b76-ab08-1c09906baa71/result.json). [Sista bevarandekontroll PASS](../../../coverage/kan153-5T/preservation-83b5d6f8-525b-42f5-b028-751b5f4935be/result.json). Bevarandekontrollen omfattar 34 tidigare tabellers data, 161 gamla funktioner/ACL samt 1 717 tidigare filer. Bara tre avsedda publika funktionsdefinitioner och två kvittovillkor får skilja i SQL; övriga constraints, index, RLS, tabellgrants och historiktriggers är identiska.

## Lokal provvy och praktiskt prov

Öppna **[moms och skattekonto, port 3181](http://127.0.0.1:3181/)**. Slutartefakt: `coverage/kan153-5T/preview-1a2ee2ae-f337-496f-8443-e89115724642/`. Produktens momsrapport, rapportberäkning, tjänster, granskning och försök används mot verklig isolerad SQL. Bara Auth/sidram/transport är syntetiska. Skapande av andra perioder är avgränsat bort i provbygget, utan produktändring. CSP/loopback/nonce och serverns kända kohorter/RPC-lista spärrar externa mål och övriga skrivningar. Inga hosted SDK-/kunduppgifter ingår. Tidigare 3179/3180 och kohorter är bevarade.

1. Välj **Nytt prov: moms att betala**, år **2025**, kvartal 1 och **Beräkna**. Granska avslutets 200 kr netto och journalens 250 kr debet/kredit. Prova **Tillbaka**, öppna igen och bekräfta.
2. Bekräfta deklarationen som redan inlämnad **15/04/2025**. Detta är en syntetisk uppgift; inget skickas till Skatteverket.
3. Registrera Skatteverkets momshändelse **15/01/2026**, exempelvis **80 kr**. Granska, prova Tillbaka och bekräfta. Kvar blir 120 kr. Ingen banköverföring bokförs här.
4. Välj **Från företagets konto**, datum **16/01/2026**, **80 kr**. Granska 2012/1930 och bekräfta separat. Kontrollera VER/historik längst ned.
5. Prova även **moms att få tillbaka**, **utan momsaktivitet** och **momsnetto noll** via nya syntetiska kohorter. Befintliga kohorter nollställs aldrig. Lägg inte in verkliga uppgifter.

För riktad återkörning krävs de dokumenterade lokala GO-/manifestvariablerna i `scripts/kan153-5t-db.mjs`. Använd aldrig installationsskripten eller annan databas som generell teststart. `scripts/test-vat-action-review.mjs` är ett rent lokalt modellprov; browserproven kräver den redan identifierade provservern.
