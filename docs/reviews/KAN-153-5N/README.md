# KAN-153 5N – kundfakturornas granskningsflöden

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte. 5M är godkänd inom läsande omfattning och 5E–5L.1 godkända inom tidigare verifierad lokal omfattning enligt 5N-GO. **Endast lokal syntetisk leverans. Visuell acceptans och separat GO återstår. Borttagning av fakturor är uttryckligen NO-GO och saknas fortsatt.**

## Produktflöden och ekonomisk innebörd

- **Granska faktura → Bekräfta och registrera:** kund, fakturanummer, faktura-/prestations-/förfallodatum, momsstatus, serverberäknat netto/moms/total och vald bilaga. Oklar moms förblir oklar. Ingen bokföring, bokförd kundfordran, intäkt eller moms skapas vid registrering. Register, momsunderlag och befintlig bilagehistorik sparas som tidigare.
- **Granska betalning → Bekräfta och bokför:** hela fakturan betalas enligt befintlig regel. Direktbetalning ger debet 1930, kredit 3010 och eventuell utgående moms. Betalning av bokslutsfordran ger debet 1930/kredit 1510 utan ny intäkt/moms. Fakturamoms visas som fakta om underlaget, separat från ekonomisk påverkan och journal.
- **Granska återföring → Bekräfta och ångra betalning:** serverbestämt datum `greatest(current_date, ursprungligt betalningsdatum)`, originalets VER och korrigerande kontering. Originalet bevaras; debet/kredit vänds och fakturan blir obetald. Registreringen betyder inte att pengar faktiskt betalats tillbaka till kunden. Historiskt inlyfta betalningar och befintliga år-/momsspärrar behålls.
- Grönt SoloLedger-tema, rubrik-/knappklasser, footer, mobilrullning och tangentbords-/återgångsfokus från 5F.1. Dialogen ligger utanför fakturapanelens CSS. Tillbaka bevarar formulär och native filval. En annan påbörjad fakturas fil visas aldrig som bilaga för den faktura vars betalning granskas.

## Lokal provvy

**[Öppna provvyn, port 3177](http://127.0.0.1:3177/)**. Slutlig artefakt `coverage/kan153-5N/preview-0d7bddeb-f82c-4931-8d32-bbe7e731e062/`.

1. Öppna **Registrera faktura**. Ange exempelvis `PROV-5N`, `Syntetisk kund`, faktura-/tjänstedatum `01/09/2026`, förfallodatum `30/09/2026`, `1250` kr och momspliktig försäljning 25 %. Välj en syntetisk PDF/bild. Granska, prova Tillbaka och bekräfta registreringen. Ingen verifikation ska skapas.
2. Öppna fakturan i listan. Ange betalningsdatum `15/09/2026`. Granska betalningen och kontrollera 1930 debet 1 250, 3010 kredit 1 000, 2611 kredit 250. Bekräfta.
3. Granska återföringen. Kontrollera originalets VER, det servervisade korrigeringsdatumet och omvända journalrader. Bekräfta. Original och korrigering finns under **Bokförda provverifikationer**; fakturan är obetald igen.
4. Välj **Nytt prov med bokslutsfordran**. Exemplet `BOKSLUT-2025` är redan bokfört vid bokslut 2025. Betala under 2026 och kontrollera 1930/1510 utan ny intäkt/moms. Ångringen återställer kundfordran. Inga provföretag raderas när nytt exempel väljs.

Verkliga produktkomponenter, hook, tjänst, beständiga försök och faktisk isolerad PostgreSQL används. Auth, sidram och inloggning är syntetiska. Bilagor representeras av syntetisk Storage-metadata; filbytes skickas inte till någon tjänst. Bilageöppning/ersättning, andra fakturaåtgärder och all borttagning ligger utanför adaptern. Inga externa anrop, riktiga fakturor, utskick eller kunddata. Den vanliga produktens bilagefunktion förändras inte.

## Serverkontrakt och datagräns

Migration [`20261227070314_kan153_invoice_review.sql`](../../../supabase/migrations/20261227070314_kan153_invoice_review.sql), skapad med officiella CLI. Nya publika RPC:er `preview_customer_invoice_review(text,jsonb)` och `confirm_customer_invoice_review(text,jsonb)`; kontrakt `customer-invoice-review-v1`. Endast de tre godkända åtgärderna, med direktbetalning/reglering som två befintliga servervägar. Ingen generell bokningsmotor eller ny tabell/källa.

Före implementation lästes 144 aktuella lokala funktioner med `pg_get_functiondef()`, deras ACL samt constraints/index/RLS/tabellgrants/triggers. Fyra interna ekonomiska kärnor återanvänder nu delad registreringsnormalisering, betalningsrader respektive originaljournalens återföringsrader. Inga parallella klientformler införs. Befintliga publika wrappers, kvittotabell, protokoll `kan153-3e-v1` och ekonomiska regler bevaras. För fakturaregistrering binds ekonomiska momsprofilfakta; den rent tekniska insamlingstidpunkten sätts vid skrivningen och är inte en ändrad affärsuppgift mellan granskning och bekräftelse.

Preview är STABLE/skrivfri och skapar inga nummer, försök, kvitton, filer eller rader. Svaret binder ägare, exakt input, hela befintliga fakturan, ekonomiska profilfakta, årslås, berörda momsperioder, fakturabokningar och originaljournal vid ångring. Det visar serverns belopp, datum, journal och totalsummor. Okända/ofullständiga klientkontrakt får ingen fallback.

Bekräftelsen behåller årsgräns → ägar-/nyckellås. Exakt tidigare kvitto vinner före ny validering. Befintlig faktura/bokningar, profil, berörda transaktioner/journalrader och momsperioder skyddas före omräkning; momsmånadslås och profilskydd omfattar även samtidiga periodändringar. Planen läses om efter låsväntan och jämförs exakt före registerskrivning/nummer. Skrivningarna använder samma delade belopps-/radfunktioner som planen. Ett terminalt avslag sparas först efter full ekonomisk rollback under kvarhållet nyckellås. Framgång/avslag och hela requesten binds atomiskt i befintliga privata `standard_booking_idempotency` med `booking_kind=customer_invoice`. Transport-, deadlock- och låsfel får inte frigöra ett oklart försök.

Publika RPC:er har endast avsedda authenticated/service_role-grants; PUBLIC/anon saknar EXECUTE. Sju privata hjälpare saknar även authenticated/service_role-EXECUTE. Alla tidigare ACL, constraints, index, policies, tabellgrants och triggers är oförändrade. Befintlig atomisk användarradering omfattar samma kvittorader; inget nytt raderingsområde.

Enda DB: **sololedger_kan153_5d_20261223_9eb8acbc**, **127.0.0.1:5432**, PostgreSQL 17/postgres, **OID 111848**, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Exakt identitet och frånvaro av främmande server/prenumeration kontrolleras per anslutning. DDL rollback-validerades före installation. Ingen ny databas eller tidigare migration installerades; inga roller/lösenord/serverinställningar ändrades. Alla gamla/nya kohorter och avbrutna bevis bevaras. Förberedelse-/installationsverktyg ska inte omköras på det redan migrerade målet.

## Klientförsök och återhämtning

`useCustomerInvoiceReview` binder formulär, år, profilfakta/-generation, ägare, filidentitet och fakturaregister; gamla/sena svar kan inte bekräfta ändrade uppgifter. Först uttrycklig bekräftelse laddar upp fil till exakt planerad egen sökväg. Befintligt `useInvoiceBookingAttempt` sparar/återläser hela requesten före RPC och återanvänder 3E:s fliklås, verifierad token, användarskydd och kvittoparser. Ett nytt granskat anrop routas till den nya bekräftelse-RPC:n; sparade äldre anrop skickas i ursprungligt kontrakt utan injicerad granskning. Sparade granskade försök kräver känt komplett kontrakt. Felbundet svar behåller försöket. Inga lokala försök raderas för att gissa resultat eller skapa en ny nyckel.

## Verifieringsunderlag

Alla sökvägar nedan ligger under `coverage/kan153-5N/` om inget annat anges.

| Kontroll | Bevis och faktisk omfattning |
|---|---|
| Föredefinitioner/ACL/katalog/rader | `prepare-b50befd3-1369-47f1-bf91-158b05719256/`, `start/manifest.json` och `start/status.txt` |
| DDL rollback/install | `ddl-rollback-fcd5a63b-7f2f-4b5d-b3cc-1f7603f86fa3/`, `install-8a54bf71-a356-4910-9d0e-a16907256bf1/` |
| Ekonomiska före/efterreferenser | Tio fall, 6/12/25 %, momsfritt/oklart, direktbetalning/årsskifte/ångring: `reference-696eaf48-6094-43a0-bd8c-60366e01fe4d/baseline.json` före och `reference-05783a9b-e3c5-4f98-ae00-b1e3e0b19e5a/baseline.json` efter. Exakt samma fakturabelopp, datum, journal, källor och VER. Ekonomiska referenskörningar rollbackas. |
| Skrivfrihet/planparitet/avslag | `review-55f243ea-9c4a-4bf3-a77c-79f9d5971f1b/`: 21 planer och 20 kontrollgrupper. Båda betalningsvägar, ångring/originalbevarande, replay, ändrad faktura/kund/profil/datum/period/år/status/original, manipulering/version, sen rollback, isolation, effektiva grants och raderingslivscykel. |
| Verklig konkurrens | `concurrency-b229ec93-6447-42cf-b426-9149229f0d8a/`: nio observerade låsväntningar. Samma nyckel för registrering/betalning/ångring, ändrad faktura/profil/period/år, två olika betalningsnycklar och sent legacyanrop efter beständigt avslag. |
| Ekonomisk integrationsyta | `integration-1fe6b583-c308-41fc-8602-86ce3c355bb2/`: sju steg med faktisk journal, momsaggregator, NE/försäljningsklassning, dashboardens intäkt/bank, kundfordran över 2025/2026, återföring, årslås och kvittoreplay. |
| Klientkontrakt | `contract-8160fa6c-0ab7-4bb0-aa76-92f49c4acd04/`: fyra grupper, 21 verkliga SQL-planer, fyra verkliga åtgärdskvitton, nekade felbindningar/okända versioner och bevarade legacyunderlag. |
| Webbläsare | `browser-9308862a-2325-4cf4-9ae9-c235e6d5c786/`: tolv desktop-/mobilkedjor. Formulär/fil/Tillbaka, inga previeweffekter, registrering/betalning/ångring, bokslutsfordran, väntan/dubbelklick, ändrat underlag/profil, saknat/felbundet preview, tre förlorade svar med omladdning/återhämtning, tangentbord och användarbyte. |
| Två flikar/användarbyte | `recovery-browser-8b49549d-2dd0-4142-8a57-6929bb208b5b/`: fyra grupper på den därefter serverade artefakten. Verkliga flikar, väntande skrivsvar med användarbyte, exakt återhämtning samt faktisk slutbokning på 1440/390. |
| Slutlig produktartefakt | `final-browser-4d2059a0-e6a6-4e12-8969-2ca5b39dab51/`: tre grupper. Befintlig fakturas egen bilaga visas trots annan registreringsdraft; Tillbaka bevarar draft/fil. Faktisk registrering/betalning/ångring på 1440/390, uppmätt 24/20 px och vikt 700 samt journal-/mobilbilder, inga browserfel eller externa anrop. Slutliga bilder visuellt granskade. |
| Äldre klientmodell | 37/37 befintliga fakturaförsöksgrupper PASS: `coverage/kan153-3E/invoice-model-2026-12-27T07-19-22.580Z/`. Detta är en riktad omkörning, inte full regression. |
| TypeScript/lint | `check-a9a181ec-5e58-4944-918a-97ad300f183b/`: inga nya fynd jämfört med exakt verifierad föreversion; tre nya moduler rena. `npm run typecheck` exit 0. Slutlig kontroll kompletteras i leveransnoteringen. |
| Bevarande | `preservation-3be4db6a-f1f7-477d-b7fd-be1fc1ecfa9c/`: ursprungliga rader i 34 publika tabeller och 1 672 tidigare filer bevarade. Alla 144 tidigare funktioners ACL och orelaterade definitioner oförändrade. Slutkontroll efter dokumentation kompletteras i leveransnoteringen. |

Slutlig TypeScript-körning exit 0 och lintkontroll utan nya fynd: `check-b80a5c54-b50c-45b8-9db1-a86ad5a88206/`. Bevarande efter samtliga prov och aktuell handoff: `preservation-fa6a519e-ac34-4c13-95ce-c725ca1e02de/`, PASS. Leveranskvitto `delivery-2e577641-302b-4641-a407-4192ec3ff50d/result.json` binder aktuella produkt-/server-/harnesshashar till den slutliga artefakten; HTTP 200 och exakt samma HTML som sparad fil. Ingen produktkälla är nyare än artefakten. HEAD oförändrad och inget staged. Dessa kompletteringar ersätter ovanstående väntetext om slutkontrollen; inga ekonomiska prov eller full regression omkördes för dokumentationskompletteringen.

De inledande browserverktygen behövde öppna fakturaformulärets befintliga details och matcha select-fältets fullständiga label. Ett senare verktygsprov återanvände av misstag en gammal väntesignalsfunktion; den rensas nu före varje nytt väntesvar. Bevarandeverktyget normaliserar Windows-sökvägar innan jämförelse. Dessa verktygsfel och avbrutna underlag är bevarade, inte produktfel eller PASS. En riktad presentationsrättning säkerställer att en orelaterad registreringsfil aldrig visas på en befintlig fakturas betalningsgranskning; slutprovet täcker det uttryckligen.

5E–5L.1:s oförändrade kontrakt/regel-/lås-/bilagegränser samt 3E/3F.1:s tidigare ekonomiska och återhämtningsbevis återanvänds inom dokumenterad omfattning. Ingen omräkning eller ny källklassning i moms, NE, resultat, dashboard, uttag, SIE, bokslut eller rättelser. Nya kontroller ersätter inte full SIE-/årsslutskedja, alla dashboardnyckeltal eller oberoende granskning av alla äldre flöden.

## Återupptagning och gränser

Provvyn startas endast inom samma godkända lokala uppdrag och exakt befintligt mål:

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5N_GO='invoice-review-implementation'
node scripts/preview-invoice-review.mjs
```

Starta inte en andra server på samma port. En ny serveromgång skapar nya syntetiska kohorter; tidigare DB-rader och HTML-/kvitto-/provunderlag bevaras. Äldre provvyer är orörda. Kör inte förberedelse/installationsverktyg igen. Ingen fil med autentiseringsuppgifter läses/kopieras/hashas; PostgreSQL-klienten använder etablerad passfil implicit.

Ingen hosted Auth/PostgREST/Storage HTTP-paritet, full regression/build, faktisk filbytehantering, server-/OS-/strömcrash eller publiceringsberedskap påstås. Förlorad klientlagring/nyckel återskapas inte. Före framtida Staging/Production krävs separat exakt kandidat, migrations-/publicerings-GO och representativ kontroll av journal, momsrapport, NE, dashboard, fakturastatus och rättelse-/årslåsbeteende. Stoppade avslag kräver ny granskning och nytt uttryckligt försök; oklart utfall återupptar samma sparade request.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt okommitterat och inget staged. Ingen worktree skapad/raderad och inget nytt skydd mot appens automatiska rensning har verifierats. Ingen verklig kunddata, hosted ändring, commit, push, deployment, Jira-ändring eller kandidataktivering. Adminflaggan orörd/inte aktiverad enligt tidigare verifierad status; ingen ny hosted flaggkontroll. **KAN-127 fortsatt pausat. Invänta produktägarens visuella acceptans och separat GO.**
