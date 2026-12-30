# KAN-153 – 9D.8 samlad avvikelsehantering

**PASS inom godkänd riktad lokal omfattning. Slutstatus för samtliga 18 tidigare underkända kommandon: PASS.** Sjutton hela kommandon har aktuella PASS-resultat; momspresentationen har samlat PASS med återanvänd oförändrad layoutdel och slutförd datumdel. Detta är inte en ny full slutregression eller ett godkännande av hela kandidaten.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte. Tidigare arbete, ändringar och bevis är bevarade. Samma branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`.

## Slutstatus för alla 18 kommandon

Samtliga kommandon nedan har prefix `node scripts/`. Kvittona i [verification.json](verification.json) anger fullständiga kommandon, exakta script-hashar, tider, exitkoder och loggar.

| Nr | Kommando efter prefixet | Slutstatus | Rättning och bevarad avsikt |
|---:|---|---|---|
| 005 | `test-vat-period-creation-browser.mjs` | **PASS, helt** | Aktuell väntetext och gemensamt försiktigt varningsbesked. Samma anropsantal, dubbelklick, stängd vy, okänt resultat, ägar-/år-/profilbyte, lagringsfel, korrumperad markör och inget automatiskt omsändande verifierade. |
| 006 | `test-vat-presentation.mjs` | **PASS, samlat** | Aktuella granskningsknappar, riktig granskning/bekräftelse och syntetisk tjänsteinterface. Layout 1440/768/390/320 återanvänds från sista kompletta layoutdel; alla datumprov 1440/768/390 slutförda på slutliga bytes. Se nedan. |
| 009 | `test-kan124-correction-ui.mjs` | **PASS, helt** | Fixturen tillhandahåller aktuella resultatfunktioner. Samma verkliga tjänst, sidhanterare, avslagsorsaker, dialog/fokus, payload, ett anrop, ingen falsk uppdatering och generiska okända fel bevarade. |
| 010 | `test-kan122-year-lock-message.mjs` | **PASS, helt** | Gamla direktanropet/native-alert ersatt av test av faktisk bekräftelsedialog, sidhanterare, beständigt årslåsförsök, tjänst, bundet serveravslag och Recovery-visning. Kronologiskt fel synligt, ett anrop, året olåst och ingen lyckad uppdatering. |
| 016 | `check-withdrawal-migration.mjs` | **PASS, helt** | Granskar aktuell Edge→protokoll→preview-RPC-kedja och tabellinventeringen i Adminmigrationen. Ursprungliga statiska SQL-/RLS-/ACL-/FK-/raderingsordningsassertions kvar. Inget DB-prov. |
| 024 | `test-profile-sie-presentation.mjs` | **PASS, helt** | Profilens status/toast och felbesked i sidan, riktig betalrollsbekräftelse och aktuella SIE-kvitton. Exakt varningstext kontrolleras i meddelandeparagrafen utan dekorativ ikon. Datum, utkast, konton, import, dubbla anrop, väntespärrar, ångring, gränser och gamla callbacks bevarade. |
| 025 | `test-admin-presentation.mjs` | **PASS, helt** | Anropar rättat `test-kan153-browser.mjs`. Busy-spärren verifieras även genom framtvingad gammal callback; sent svar från avmonterad vy får inte ersätta nytt mål. Ingen produktändring. |
| 026 | `test-accounting-load-ui.mjs` | **PASS, helt** | AST-kontroll av exakt användar-/årsnyckel i stället för attributordning i JSX. Dessutom exakt en montering. Alla laddnings-, ägarbytes-, logout-/fel-/retryfall kvar. |
| 027 | `test-accounting-panel-loads.mjs` | **PASS, helt** | Isolerade uttrycksfixturen tillhandahåller `vatReview.blocked=false` för de avsedda befintliga laddningsfallen. Samma verkliga uttryck samt stale-/läsfel-/datumspärrar verifieras. |
| 028 | `test-standard-booking-attempt.ts` | **PASS, helt** | Oförändrad riktig domänkedja kompileras i minnet med redan installerad esbuild. Ursprungliga TypeScript-typer bevaras. Samma lagrings-, ägar-, återspelnings- och kvittoassertions. Omverifierat efter slutlig gemensam testladdare. |
| 029 | `test-standard-booking-page.mjs` | **PASS, helt** | Fixturen omfattar faktiska granskningsförberedelser och bokningshanterare, syntetiska servergranskningar och verklig resultatmodell. Förlorat svar, omladdning, oföränderlig payload/bilaga, ändrade klientspärrar vid återhämtning, avslag/retry, lagringsfel, två flikar och kalender-/årslåsfall kvar. |
| 030 | `test-standard-booking-amount.mjs` | **PASS, helt** | Samma gemensamma fixtur. Råbelopp, metadata för historisk bokning, småföretagarbekräftelse och kategorispärrar kvar. Avbruten granskning ger nu även synlig avbrottstext; uttrycklig nollkontroll för upload/bokning/periodisering tillagd. |
| 042 | `test-ne-b14-ui.mjs` | **PASS, helt** | Avgränsar synlig exakt spärrtext i stället för tvetydig textlokator. Separat kontroll av spärrad knapp, rapportbelopp, jämförelsereferens, bredder och öresgränser oförändrad. |
| 057 | `test-customer-invoice-vat-policy.ts` | **PASS, helt** | Följer nu fakturaredigeringens policyhjälpare och `invoiceFailure`. Kräver fortsatt policykontroll före skrivning och synlig faktisk felorsak. Övriga moms-/osäkerhetskontroller kvar. |
| 077 | `test-transaction-form-ui.ts` | **PASS, helt** | Aktuella godkända ”Granska utlandsköp” och ”Granska kundfordran”. Samma krav på begripligt ordval och inga interna VAT-V2-termer, samt övriga assertions. |
| 091 | `test-kan153-5v3-presentation.mjs` | **PASS, helt** | Aktuell plural/punktering och lokator för det enda faktiska kvittot. Antal, IB-verifikation, personal-/NE-varningar, strikt obalans, filstorlek och 100-verifikationsfallet kvar. |
| 106 | `test-transaction-attachment-ui.mjs` | **PASS, helt** | Nekat filanrop visar nu beständigt ResultNotice i stället för native-alert. Samma behörighetstext och signerat-anrop kontrolleras; dessutom exakt oförändrat antal öppnade filer. Alla övriga bilage-/historikfall kvar. |
| 108 | `test-transaction-presentation-ui.mjs` | **PASS, helt** | Statuslokator avgränsas till grupperingsmeddelandet; andra spärrstatus får finnas. Samma innehålls-, grupperings-, filtrerings- och presentationskontroller. |

## Varför ändrade förväntningar motsvarar godkänt beteende

Projektledarens tidigare godkännande av etapp 1–8 och efterföljande lokala beslut gäller. [7B:s enhetliga resultatbesked](../KAN-153-7B/README.md) ersatte native-alert, gav profiltoast, bevarade kvitton och gjorde osäkra besked beständiga. Därför kräver proven rätt meddelande och tillstånd i sidan; de ändrar inte ekonomiskt utfall till grönt. Momsperiodprovet fortsätter särskilt att kontrollera exakt noll/ett anrop, beständig osäkerhet, omläsning och inget omsändande när texten ändras.

[5E:s vanliga bokföring](../KAN-153-5E/README.md), efterföljande periodiserings-/utlandsköps-/momssteg och [5P:s kundfordran](../KAN-153-5P/README.md) etablerade granskning före bekräftelse. De gamla direkta knappnamnen och tjänste-/handlerfixturerna motsvarade inte dessa gränssnitt. Proven följer nu det verkliga flödet, behåller tidigare kontroller och verifierar att granskning ensam inte skriver. Den gamla statiska attributordningen var inte användarisoleringens kontrakt; den exakta användar-/årsnyckeln är fortfarande obligatorisk.

De fyra tidigare oklara fallen är därmed **testfel**: 024 gammal meddelande-/bekräftelse-/kvittointerface, 057 föråldrad statisk kodform, 077 gamla handlingsetiketter, 106 gammal native-alert-förväntan. Ingen verklig produktdefekt är belagd eller rättad i 9D.8.

## Adminpanelens vänteläge

Produktens `previewAvailability` och `previewPending` spärrar en andra förhandsvisning medan den första väntar. Gamla provet klickade på B innan A:s syntetiska svar släppts. Det skapade väntan på en avsiktligt spärrad knapp, inte ett belagt produkt-häng.

Rättat prov kräver att B är spärrad och att även dess framtvingade React-callback inte skapar ett andra anrop. Därefter avmonteras A-vyn och en ny vy väljer B. B:s svar släpps först, sedan det gamla A-svaret: dialogen ska fortsatt gälla B och noll destruktiva bekräftelser ska ha skickats. Alla andra Adminscenarier, mål-/roll-/giltighets-/dubbelklicks-/beständig-status-/unmount-/sessionsspärrar och bredder kördes genom det hela ursprungliga wrapperkommandot med PASS. Ingen väntespärr lättas.

## Testteknik och bevarande

- 20 befintliga test-/fixturfiler ändrade, en ny testmodul: `scripts/fixtures/standardBookingDomain.mjs`. Full lista med före-/efterhashar i kvittot. Inga produkt-, konfigurations-, SQL-, Edge- eller integritetskontrollfiler ändrade.
- Den nya modulen använder befintlig esbuild, `write:false`, för de riktiga rena domänmodulerna. Native Node och därefter tsx:s Windows-namnrymdsupplösning gav importfel; inga produktimporter eller paket ändrades för att passera. Inga verkliga tjänster ersätts i själva domänproven.
- Äldre sidfixturens granskning använder ett litet uttryckligt syntetiskt beloppsunderlag och riktiga parser-/handler-/lagrings-/lås-/resultatfunktioner. Ingen ny ekonomisk korrekthet eller SQL-paritet hävdas utifrån dessa testdata. Tidigare riktiga ekonomiska/migrationsbevis återanvänds inom sina oförändrade gränser.
- Momsfixturen har aktuell SDK-/token-/gransknings-/bekräftelse-/kvittotransport i minnet. Riktiga profil-, review-, lagrings- och browserlåsfunktioner används. Okända anrop/underlag nekas. Browsern får en helt routad syntetisk HTTPS-origin så att riktiga Web Locks finns; stöd fejkas inte.
- 802 ursprungliga assertion-anrop i ändrade filer, nu 829. Detta är en inventering, inte ensamt semantiskt bevis. Före-/efterlistor sparade; tabellen ovan beskriver ändrad transport, text och motsvarande bevarade funktion. Inga ursprungliga scenariomatriser eller säkerhetsprov tas bort.
- Det samlade momsresultatet återanvänder layoutdelens PASS 1440/768/390/320 från `d8-006-v3`. Den enda senare scriptändringen var att datumdelens Enter också bekräftar dialogen. Layoutdel och gemensamma fixturer är exakt oförändrade. `d8-006-dates` körde befintliga `VAT_TEST_SECTION=dates`: alla tre bredder, samtliga deklarations-/momshändelse-/överföringsdatum, ogiltiga värden, framtida/före-perioddatum, tangentbord/kalender, framtvingad stale-handler och exakt skickade datum PASS. Underlaget finns i `reuse-vat-layout.json`; ingen ny allmän bypass införs.

## AGENTS.md och isolering

Next-blocket behålls. Installerade [agentRules-anvisningen](../../../node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/agentRules.md) och generatorn beskriver versionsbunden dokumentation och sitt eget markerade block. Allt efter slutmarkören är byteidentiskt med den frysta originalfilen. Formuleringen om commit är beskrivande ramverksinformation och ger inget mandat att kringgå uttryckligt commitförbud eller projektreglerna.

Egen lokal `next dev` på **127.0.0.1:3169** startades under samma verifierade MXC-profil, blev Ready och avslutades. Råhash **före och efter**:

`7cd4f58610cba239e3cbf51750222097ac1a4920283fcd887ab6d17e675df852`

42 067 bytes, exakt oförändrade. Ingen AGENTS-/Next-konfigurationsändring behövdes i 9D.8. Inga permanenta Windows-/brandväggs-/proxyändringar. Tidigare godkända isoleringsbevis återanvända, accepterad separat UDPv6-paketspårsbegränsning kvar. Alla egna MXC-jobb avslutade; läsande avslutskontroll visar inga egna processmarkörer eller listener på 3169. Ingen äldre process avslutades.

## Kvitton, återupptagning och gränser

[Samlat maskinkvitto](verification.json). Unik bevisrot: **coverage/kan153-9D8/a503e164-42fd-43bb-a4d7-26e75e458a45/**. Samtliga startade prov före kvotavbrottet hade slutförts; deras loggar hämtades och giltiga PASS-resultat återanvändes. Totalt 37 riktade kommandoförsök: 19 exit 0 och 18 mellanliggande FAIL, samtliga bevarade. Slutstatus gäller de 18 ursprungliga kommandona enligt tabellen, inte en blandning av försök och testfall. Separat Next-stabilitetsprov PASS. `session.json` och alla delkvitton bevarar återupptagningsunderlaget.

**Registret har förblivit tomt. Ingen kandidataktivering eller manifest-/kontextindexförnyelse.** Det tidigare ded1…-manifestets bytes är bevarade men det omfattar inte de nya test-/statusbytesen; inget nytt kandidatgodkännande följer automatiskt. Full regression, projektets TypeScript, produktionsbuild och lintjämförelse har inte genomförts i 9D.8. Ingen DB-anslutning, commit, push, deployment, Jira-ändring eller permanent referensövergång. Admin fortsatt av enligt tidigare godkänt 9C.2-underlag, utan ny DB-läsning; KAN-127 fortsatt pausat.

**Nästa: separat projektledar-GO.** Ingen automatisk manifestförnyelse, kandidataktivering, slutregression eller 9E.
