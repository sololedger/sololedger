# KAN-153 5P – granskning och bekräftelse av kundfordran

Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte. 5N/5N.1/5N.2 är slutgodkända inom verifierad lokal omfattning och produktägarens tidigare praktiska prov godkända enligt 5O-GO. 5O:s riktade analys/kontrakt godkända enligt 5P-GO. **5P PASS inom riktad lokal syntetisk omfattning; visuellt godkännande och separat GO återstår.** Borttagning av fakturor ingår inte.

## Praktiskt prov

**[Öppna sammanhängande provvy, port 3178](http://127.0.0.1:3178/)**. Slutlig artefakt `coverage/kan153-5P/preview-b9fb0c97-3724-4cba-a28c-01720fd35787/`. Den tidigare 5N.2-vyn på port 3177 är bevarad och dess avslutade försöksnyckel öppnas aldrig igen.

1. **Enskild:** välj **Nytt prov: en faktura**, öppna `FORDRAN-1` och välj **Granska kundfordran**. Kontrollera bokslutsår 2026, bokföringsdatum **31/12/2026**, kundfordran 1 250 kr, försäljning 1 000 kr, moms 250 kr och journalen 1510/3010/2611. Prova Tillbaka och granska igen. Bekräfta och bokför. Fakturan är fortfarande obetald; banken påverkas inte.
2. **Senare betalning:** ange **15/01/2027**, granska betalningen och kontrollera 1930 debet/1510 kredit utan ny intäkt eller moms. Bekräfta. Eventuell ångring använder fortsatt 5N:s originalbevarande korrigeringsflöde.
3. **Samlad:** välj **Nytt prov: tre fakturor**, öppna **Bokslut 2026** och välj **Granska kundfordringar**. Kontrollera exakt listan, varje fakturas uppgifter och separata journal samt total kundfordran **3 356 kr**, försäljning **3 100 kr**, moms **256 kr**. Tillbaka bevarar uppgifterna. Bekräfta fakturorna och kontrollera tre individuella VER i resultatlistan. Därefter kan respektive faktura betalas under 2027.

Listans ordning är den exakt servergranskade ordningen; den behöver inte vara fakturanummerordning. Varje faktura bokförs individuellt. Vid stopp behålls bekräftade bokningar, avvisade/osäkra och ännu inte behandlade fakturor visas separat. Ingen automatisk fortsättning, ombokning eller ny försöksnyckel skapas efter omladdning/återhämtning. Kvarvarande fakturor kräver en ny uttrycklig granskning och bekräftelse när osäkerhet är löst.

Provvyn använder produktens fakturapanel, dialoger, hooks/tjänster, verkliga beständiga försök och faktisk isolerad PostgreSQL. Auth/prenumeration/sidram är syntetiska; bilagebytes ersätts av syntetisk Storage-metadata. Redigering/övrig bilagehantering och borttagning är fortsatt spärrade före försök i provadaptern. Endast nya syntetiska kohorter skapas med provknapparna; gamla data och artefakter raderas/resetas inte. Inga verkliga uppgifter, fakturautskick eller externa tjänster.

## Serverkontrakt och ekonomiska regler

Migration [`20261227075807_kan153_receivable_review.sql`](../../../supabase/migrations/20261227075807_kan153_receivable_review.sql), skapad med officiella Supabase CLI. Före implementation lästes **153 aktuella lokala funktioner** med `pg_get_functiondef()`, deras ACL och constraints/index/RLS/tabellgrants/triggers. Exakta föredefinitioner och ursprungliga rader i 34 publika tabeller sparades.

- 5N:s befintliga `customer-invoice-review-v1`, `preview_customer_invoice_review` och `confirm_customer_invoice_review` omfattar nu även `book_customer_invoice_year_end_receivable_atomic`. Hela fakturan, exakt input/bokslutsår, profil-/moms-/årsstatus och fakturabokningar binds som tidigare.
- Ny privat skrivfri `customer_invoice_receivable_facts_v1(uuid,integer)` återanvänder kärnans inspekterade prewrite-regler. Ny privat `customer_invoice_receivable_rows_v1(customer_invoices)` är gemensam journalbyggare för granskning och befintlig ekonomisk kärna. Ingen klientberäkning av fakturamoms/kontering eller ny ekonomisk modell införs.
- Befintliga regler bevaras: obetald faktura, känd moms, bokslutsår är senare året av faktura-/tjänstedatum, båda datum inom året, **31 december** som bokföringsdatum, årslås, relevanta momsperiodspärrar när momsbeloppet är positivt och sparat historiskt momsbeslut. Momsfri nollmoms behåller tidigare periodbeteende. Dubbel kundfordran stoppas av befintligt unikt faktura-/årsindex; preview meddelar detta före skrivning.
- Ny `preview_customer_invoice_receivables(uuid[],integer)` är STABLE/skrivfri. Den tar den **exakta listan** från klienten, nekar tom/dubblerad/ogiltig lista, begränsar till befintlig hämtningsgräns 200 och returnerar individuella 5N-planer samt serverns totalsummor i ett snapshot. Inga nycklar, nummer, reservationer, uppladdningar, kvitton eller journaler skapas.
- Bekräftelse sker atomiskt **per faktura**, inte för hela gruppen. Befintlig årsgräns → ägar-/nyckellås och kvittoreplay behålls. Faktura/bokningar/profil/berörda momsperioder skyddas, 31/12 räknas fram från bokslutsåret, planen läses om efter låsväntan och jämförs exakt före nummer/skrivning. Exakt tidigare kvitto vinner före ny validering. Ofullständig/okänd version nedgraderas inte.
- Bokföring och fullständigt ägar-/nyckel-/requestbundet framgångskvitto sparas i samma commit. Terminalt avslag sparas först efter full ekonomisk rollback under kvarhållet nyckellås. `standard_booking_idempotency`, `booking_kind=customer_invoice`, befintliga 3E-skydd och användarradering återanvänds. Inga nya tabeller, transaktionskällor, triggers, constraints eller generell bokningsmotor.
- Ny STABLE/läsande `get_customer_invoice_review_receipt(text,jsonb)` får endast läsa exakt begärd ägares kundfordranskvitto. Saknat kvitto ger null och innebär **inte** ett säkert avslag eller avslut. Den skapar ingen bokning/markör och återöppnar ingen nyckel.
- Två privata hjälpare saknar PUBLIC/anon/authenticated/service_role-EXECUTE. Två nya publika läs-API:er har endast avsedda authenticated/service_role-grants. Alla 153 gamla funktioners ACL samt orelaterade definitioner är bevarade; endast receivable-kärnan och 5N:s plan-/bekräftelsefunktion ändras. Befintlig publika legacy-wrapper/signatur och ekonomiska regler behålls.

Enda mål: **sololedger_kan153_5d_20261223_9eb8acbc**, **127.0.0.1:5432, OID 111848**, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Exakt identitet och frånvaro av främmande server/prenumeration kontrolleras per anslutning. DDL rollback-validerades före installation. Inga gamla migrationer omkörda, andra DB:er skapade eller delade roller/lösenord/serverinställningar ändrade. Förberedelse-/installationsverktyg får inte omköras på det redan migrerade målet.

## Klient, beständiga delresultat och äldre försök

Enskild granskning och ny samlingsdialog återanvänder grön 5F.1/5N-typografi, footer, fokus, mobilrullning och samma `CustomerInvoiceReviewBody` för fakturauppgifter, moms, bokslutsår/datum, journal och ekonomisk påverkan. Den nya samlingsdialogen visar hela exakta listan och serverns totalsummor. Tillbaka skickar inget och bevarar formulär/native filval.

5N-hooken binder även samlingsgranskningen till ägare, profilgeneration, formulär/fil, valt år och registerkontext. Nycklar och beständig lokal lista skapas först vid uttrycklig bekräftelse. Ny användarbunden `sololedger.receivableReviewBatch.v1.<owner>` sparar exakt granskade planer, individuella nycklar samt status/verifikation för varje faktura. Det är en **resultatlista**, inte en automatisk kö. Ett separat fliklås skyddar samlingskörningen; varje faktura använder fortsatt befintligt `useInvoiceBookingAttempt`, Web Locks, verifierad token och exakt serverkvitto.

Delstatus är bekräftad, avvisad, osäker/pågående och ännu inte behandlad. Listan och nästa status måste kunna sparas säkert innan sändning. Nyckeln i det individuella försöket och listans underlag överensstämmer. Vid avvikelse, transport-/lagringsfel eller användar-/profilbyte stoppas loopen. Kända framgångar redovisas som bekräftade, även när en senare faktura avvisas. Ofullständig lokal lagring frigör inte en osäker nyckel och nästa faktura skickas inte.

Efter omladdning visas listans sparade resultat utan att fortsätta boka. **Kontrollera listans kvitton utan bokföring** kan klassificera ett exakt bekräftat serverresultat men rensar inte ett separat individuellt sparat försök. Det avslutas genom normal uttrycklig **Återuppta samma fakturaförsök**. Inget saknat eller felbundet kvitto tolkas som negativt resultat. Efter återhämtning bokas inte återstoden automatiskt.

Försöksmotorn nekar **nya** ogranskade kundfordransförsök före lagring/sändning. Äldre serialiserade försök läses och återhämtas i sitt ursprungliga kontrakt; inga granskningsfält injiceras. Serverns befintliga legacy-API bevaras för denna kompatibilitet och får inte beskrivas som en granskningsgaranti för äldre klienter. Raderad klientlagring/nyckel återskapas inte genom gissning.

## Verifiering och bevisgränser

Sökvägar nedan ligger under `coverage/kan153-5P/` om inget annat anges.

| Kontroll | Bevis |
|---|---|
| Föredefinitioner/ACL/katalog/rader och källor | `prepare-055549b6-8337-4076-a880-35d0302cb0f1/`, `start/` |
| DDL rollback/install | `ddl-rollback-0a12dea5-1aa1-49f8-8a94-4a75ad5824af/`, `install-93067d58-ebc6-4fff-a5e3-a53b82b2fcdf/` |
| Ekonomisk paritet | Tio ursprungliga 5N-referenser reproducerades före ändring och var exakt lika efter: `reference-2103ac55-b8f0-4cb9-8199-b468da9d43fa/` och `reference-e93738e2-9378-4745-9fd6-305ec97ac097/`. 6/12/25 %, momsfritt/oklart, datum, journaler, källor, årsskifte och VER; referenskörningar rollbackas. |
| Nya serverprov | `review-3f2ba949-3d82-4729-9481-bbfef20df7ae/`: 18 grupper med skrivfrihet/journalparitet, exakta listor/totalsummor, dubbletter, ändrad andra faktura, profile/år/momsperiod/årstillhörighet/momsbeslut/status/manipulationer, sent journal-/länkfel med full rollback, isolation, kvittoreplay och befintlig raderingsgräns. |
| Verklig konkurrens | `concurrency-e13f670b-52f1-4f58-a0d8-635be3c8198d/`: sju observerade låsväntningar – samma nyckel, olika nycklar, faktura-/profil-/momsperiod-/årsförändring och konkurrerande betalning. |
| Ekonomisk integrationsyta | `integration-718cae36-a3f8-40ae-ae7c-53af3213b40e/`: faktisk kundfordran 2026 med journal/moms ruta 10/NE R1 och B7/dashboardintäkt/bank, senare reglering 2027 utan ny intäkt/moms, återföring som återställer 1510 och originalbevarande samt fakturakedjans evidensgrind för uttagsunderlaget. Inte hela uttagsbedömningen eller alla dashboardvärden. |
| Klientkontrakt/resultatlista | `contract-ff46cded-ad63-4c67-afd1-6714becd562c/`: sex grupper. 21 tidigare faktiska 5N-planer plus fyra nya, exakt listordning/totalsfält, felbindningar, statusbevarande, lagringsfel, dubblettnycklar/fakturor, ägarisolering och äldre serialiserat försök. |
| Försöksmodell | **38/38** PASS i `coverage/kan153-3E/invoice-model-2026-12-27T08-19-59.538Z/`. De befintliga grupperna kompletterades med krav på granskning för ny kundfordran samt uttrycklig återhämtning av äldre sparat ogranskat försök. Nytt ogranskat försök nekas utan markör eller sändning. |
| Browser | `browser-3e89cfcc-2a4e-4f85-b79d-95db17506eff/`: nio grupper, enskild/samlad 1440/390, skrivfrihet, Tillbaka/fokus, faktisk bokning och senare betalning, partiellt avslag, förlorat andra svar med omladdning/återhämtning utan tredje sändning, förlorat enskilt svar, sent svar efter användarbyte och två verkliga flikar. |
| Slutartefakt | `final-browser-a459c717-1f08-4e17-aeda-78bb25b27ae3/`: sju kompletterande grupper på slutlig artefakt. Uppmätt rubrik 24/20 px, vikt 700, tangentbord/fokus, faktisk samlingsbokning, tydligt partiellt avslag utan falsk osäkerhet, skrivfri kvittokontroll med kvarhållet individuellt försök, användarbyte under faktisk skrivning, listlagringsfel före sändning och enskild kundfordran/senare betalning. Inga browserfel eller externa anrop. |
| Skrivfri visuell komplettering | `visual-b8886ebd-e538-4871-b82d-780d447c8fc7/`: bevarad obokad kohort återanvänd, korrekt inväntad dialog/översikt/journal på 1440/390, Tillbaka och oförändrade räknare/markörer. Inga ekonomiska bekräftelser. Bilder granskade visuellt. |
| TypeScript/lint | `npm run typecheck` exit 0. `check-25ac9e3d-223c-4264-afd8-380ae5605d29/`: inga nya fynd jämfört med verifierade föreversioner, två nya moduler rena. Befintliga anmärkningar kvarstår; ingen full lint-PASS påstås. |
| Bevarande | `preservation-d41fec01-accf-4227-bce0-ecdcbcd2716b/`: ursprungliga rader i 34 tabeller, 1 689 tidigare filer, alla 153 gamla funktions-ACL och orelaterade definitioner samt constraints/index/RLS/tabellgrants/triggers bevarade. Slutlig leveranskontroll efter dokumentation länkas nedan. |

Slutlig bevarandekontroll efter samtliga prov och dokumentation: `preservation-2f5fd02c-cf0d-45ae-bf15-6432fc484d34/`, PASS. Leveranskvitto `delivery-dfd01166-3917-4ec0-ba9f-3cd75ad96052/result.json` binder aktuella produkt-/server-/harnesshashar till slutartefakten. HTTP 200 och exakt sparad HTML; inga produktkällor är nyare än artefakten. HEAD oförändrad och inget staged. Metadata-/dokumentationskompletteringen innebär ingen ny ekonomisk provning eller full regression.

Tidiga provverktyg behövde rätta hantering av SQL-null i den lokala textadaptern, komplettera deklarerad momsperiod-fixturens obligatoriska datum och använda korrekt `as_of` i uttagsgrindens snapshot. Den enskilda knappens gamla text korrigerades till Granska kundfordran. För samlingskedjans tre verkliga SQL-anrop utökades väntan på avslutad dialog från fem till tjugo sekunder; produktpåståenden försvagades inte. En import placerades efter hookens `use client`-direktiv. Tidiga skärmbilder hann tas innan dialogen öppnats; kompletterande skrivfri visuell kontroll inväntar dialogen. Avbrutna bevis/kohorter och tidigare artefakter bevaras. Ingen rensning/reset eller ny ekonomisk regel användes för att få PASS.

Ingen full regression/build, hosted Auth/PostgREST/Storage HTTP-paritet, full SIE-/årsslutskedja, alla uttags-/dashboardvärden eller server-/OS-/strömcrash verifieras här. Oförändrade 3E/3F.1/5N/5N.2-resultat återanvänds inom dokumenterad omfattning. Samma `customer_invoice`-källa och NE-/moms-/resultat-/saldo-/SIE-/årslås-/rättelseregler består. Före framtida publicering krävs separat exakt kandidat, migrations-/publicerings-GO och representativ journal-/moms-/NE-/dashboard-/fordrings-/betalnings-/rättelse-/årslåsavstämning.

## Återstart och leveransgräns

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5N_GO='invoice-review-implementation'
$env:SOLOLEDGER_KAN153_5P_GO='receivable-review-implementation'
node scripts/preview-receivable-review.mjs
```

Starta inte en andra server på samma port och kör inte förberedelse-/installationsverktyg igen. Ny serveromgång skapar nya syntetiska provkohorter; tidigare rader/artefakter bevaras. Förvara denna omgångs URL/artefakt om dess lokala browserförsök behöver återhämtas. Tidigare provvyer är kvar. Inga credential-/pgpass-/Auth-innehåll läses/kopieras/hashas; PostgreSQL-klienten använder etablerad passfil implicit.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt okommitterat och inget staged. Ingen worktreehantering, verklig kunddata, hosted ändring, commit, push, deployment, Jira-ändring eller kandidataktivering. Adminflaggan orörd/inte aktiverad enligt tidigare verifierad status. **KAN-127 fortsatt pausat. Invänta visuellt godkännande och separat GO.**
