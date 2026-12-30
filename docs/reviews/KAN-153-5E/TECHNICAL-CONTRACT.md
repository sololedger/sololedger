# Ordinary review v1 – lokal implementation och verifieringsgräns

Endast vanlig, ny bokföring. Detta är SQL-grunden; ingen klient eller visuell granskningsvy har kopplats in. Produktmålet och arbetsprinciperna finns i [AGENTS.md](../../../AGENTS.md), faktisk leveransstatus i [rapporten](README.md) och [PROJECT_STATE.md](../../../PROJECT_STATE.md).

## API

`preview_ordinary_booking(p_payload jsonb)` kräver verifierad `auth.uid()` och EXECUTE för authenticated/service_role. Inga användarparametrar kan välja en annan ägare. Underlaget är det vanliga formulärunderlaget, inklusive oförändrade moms-/NE-val och valfri bilagereferens, **utan** `idempotency_key`, `review_version` eller `expected_review`.

Svaret innehåller `contract: ordinary-review-v1`, `version: 1`, exakt `input`, `normalized`, `context`, `amounts`, `journal_rows`, `total_debit`, `total_credit` och `ne`. Kontexten hämtas i ett SQL-snapshot, uttryckligen ägarfiltrerat: kategori/namn/kontokopplingar/default/döljning, ekonomiska profil-/momsuppgifter, organisations-/momsnummer, årsgräns och datumets egna SoloLedger-momsperioders identiteter/status. Betalningssidan är befintlig debet/kreditkoppling; inga nya betalningsroller eller BAS-tolkningar införs. BAS-nummer och kategoriidentitet kommer från servern; presentationens befintliga kontonamn kan kopplas in i den senare UI-etappen utan nya ekonomiska formler.

RPC:n är STABLE och de fem privata beräkningsfunktionerna IMMUTABLE/SECURITY INVOKER, utan tabellskrivningar eller Auth/Storage-anrop. Inga nycklar, nummer, reservationer, kvitton eller historikrader skapas. Avvisad granskning är ett läsfel/valideringsbesked, aldrig ett påbörjat bokningsförsök.

En bilagereferens får vara en planerad egen sökväg innan filen laddas upp. Inga filbytes läses eller laddas upp vid granskningen. Den exakta sökvägen binds till underlaget. KAN-128:s oförändrade trigger kontrollerar faktisk objektförekomst/ägande, tar key-share-lås och skapar historik först vid bokföringen. En saknad fil kan därför ge ett sent, fullständigt rollback-bundet avslag. Framtida UI måste behålla det granskade filvalet och ladda upp samma fil först efter användarens bekräftelse.

Efter uttrycklig bekräftelse skapas/sparas ett vanligt användarbundet försök. `book_transaction_atomic` tar samma p_payload och försöksnyckel som tidigare, med tilläggen:

```json
{
  "review_version": 1,
  "expected_review": "hela det oförändrade JSON-objektet från preview_ordinary_booking"
}
```

Exemplet beskriver fälten; `expected_review` ska vara ett JSON-objekt, inte en sträng. Inga granskningsfält får tyst tappas eller normaliseras bort. Versionsmärkt payload som saknar ett korrekt granskningsobjekt avvisas, utan fallback till legacy-vägen. Gamla anrop helt utan dessa fält följer tidigare kontrakt.

Servern tar årslåsgränsen först, därefter användar-/nyckellås och exakt kvittokontroll. Ett korrekt tidigare kvitto vinner före ny validering. Kontokategori och profil låses före momsens datumlås. För granskade anrop låses matchande periodrader efter månadslåset; den hållna profillåsningen spärrar stödda periodgeneratorers nya rader. Kontexten läses om efter låsväntan och planen beräknas på nytt. Endast exakt överensstämmelse med hela granskningsobjektet tillåter nummer och skrivning. Även ändrade fakta med samma belopp kräver ny granskning. Befintligt årslåsskydd kräver READ COMMITTED; andra isoleringsnivåer avvisas redan före försökskontrollen.

Journalen skapas från **serverns** plan med `jsonb_to_recordset`, aldrig från klientens rader. Befintlig atomisk journalvalidering, KAN-128, NE-historik och befintligt framgångskvitto kvarstår. NE-planens beräkning delas med den befintliga klassningsskrivaren. Ingen ny moms-/NE-/resultat-/dashboard-/SIE-källklassning eller ekonomisk transaktionskälla tillkommer.

Ett nytt granskat avslag sparas först efter att hela den ekonomiska deltransaktionen rullats tillbaka, medan nyckellåset fortfarande hålls. Resultatet innehåller `success:false`, `confirmed_rejection:true`, felkod/orsak, `outcome:rejected`, `attempt_closed:true`, `review_required:true`, `review_contract` och exakt användar-/nyckel-/requestbindning. Den privata tabellens befintliga CHECK-uttryck behålls och utökas enbart för detta bundna fall. En avslutad nyckel kan aldrig återanvändas för bokföring även om gamla fakta senare återställs. Ny granskning och ett nytt uttryckligt försök krävs. Nätfel, serialisering, deadlock och andra obundna transportfel får aldrig tolkas som ett sådant avslag.

Stateless JSON-jämförelse bevisar ekonomisk överensstämmelse och aktuella förutsättningar, inte att en människa faktiskt läst vyn. Idempotens är fortsatt knuten till samma försöksnyckel; klienten får inte skapa en ny nyckel för ett oklart resultat. Befintliga profil-/token-/fliklås och sparade klientförsök är orörda i 5E.

## Exakt ändringsomfattning

Migration `supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql`, skapad med officiella CLI. Befintliga funktioner: `book_transaction_atomic`, `resolve_purchase_input_vat_deduction`, `assert_full_input_vat_deduction_allowed`, `enforce_domestic_sales_vat_treatment`, `enforce_manual_equipment_purchase_redirect`, `capture_ne_manual_sale`. Befintliga ägare/signaturer/ACL är bevarade. Triggerkopplingar och övriga databasskydd är orörda.

Nya privata funktioner: `ordinary_purchase_vat_facts_v1`, `ordinary_sales_vat_check_v1`, `ordinary_equipment_check_v1`, `ordinary_ne_plan_v1`, `ordinary_booking_plan_v1`. PUBLIC/anon/authenticated/service_role saknar EXECUTE på samtliga fem. Endast den läsande RPC:n har nya direkta appgrants; PUBLIC/anon är indragna. Ingen ny tabell eller granskningslagring behövs. Befintlig atomisk radering hanterar fortsatt samma privata kvittotabell, utan ny datalivscykel.

Migrationspreflight kräver exakt inspekterade funktioner, kvittovillkor och KAN-128/KAN-145/etapp 3-skydd. Den är inte ett godkännande att installera tidigare ej publicerade förutsättningar hosted. Staging/Production får separata migrations-, kandidat- och publiceringsbeslut. Säker ordning är förutsättningar/server → verifiering → senare klient/UI. Behåll protokoll 1 och gamla payloads. Vid återställning ska serverkontrakt och kvitton bevaras; inget återtag av CHECK eller nedmigration efter att nya kvitton skrivits. Stoppa nya åtgärder och använd granskad framåträttning vid serverfel. Äldre klient saknar den nya granskningsgarantin.

## Bevis och körning

Godkänt mål: `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, OID `111848`, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Varje skrivanslutning kontrollerar exakt identitet och frånvaro av främmande server/prenumeration. Ingen annan databas har använts i 5E. Databaser och alla provkohorter bevaras.

- Föredefinitioner/ACL, full funktionsinventering och ursprungliga publika radhashar: `coverage/kan153-5E/45f0d7ef-1cd5-4cdd-b987-cb9b4132e134/`.
- DDL med rollback: `coverage/kan153-5E/9c705b03-99a8-4641-aca0-6c0717e01ddf/result.json`.
- Lokal installation och identitets-/historikbevis: `coverage/kan153-5E/bf20253a-0877-44cd-983f-cb0b01980ecd/result.json`.
- Alla 47 ursprungliga 5D-fall genom samma gamla payloads efter migration: `coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/reference-16b96b4c-3b9b-4e88-ae89-f52f05506dba/baseline.json`. Exakt ekonomisk likvärdighet, inklusive befintliga appberäkningar.
- Nio riktade grupper: `coverage/kan153-5E/review-47c52b41-70aa-4e1b-a84c-d7e48e03a65e/result.json`, med separata readonly-, ekonomi- och stale-underlagsfiler. 47 readonly-prov: 24 möjliga planer och 23 avvisade underlag. Alla 24 möjliga planer jämförs genom bekräftelsen: 23 bokningar och ett saknat bilageobjekt med full rollback och terminalt avslag. 20 ändringar/manipulationer, 24 ursprungliga/nya avdragskombinationer, nio kvittoformer och nio verkliga låsväntningsprov.
- Ursprungliga rader i samtliga 34 tabeller oförändrade efter alla prov, nya syntetiska 5E-kohorter separat identifierade: `coverage/kan153-5E/preservation-b5a11647-c4a4-4c08-9669-d21c0db248ff/result.json`.

En felaktig ny testförväntan om REPEATABLE READ rättades: det oförändrade årslåsskyddet avvisar redan med SQLSTATE 25001, före den nya vägen. Ingen ekonomisk avvikelse eller försvagat skydd konstaterades. Avbruten provkatalog och syntetiska kohorter bevaras. Migrations-/produktkod behövde inte ändras efter installationen.

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5E_GO='ordinary-review-implementation'
node scripts/test-kan153-5d-reference.mjs --compare coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/reference-037db89d-8e41-4f8d-a496-a07b6a130c69/baseline.json
node scripts/test-kan153-5e-review.mjs
node scripts/check-kan153-5e-preservation.mjs
```

Endast inom separat godkänt lokalt uppdrag. Testerna återställer/raderar inga gamla kohorter. Förberedelse-/installationsverktygen ska inte köras om på den redan migrerade databasen. Inga credentials läses eller skrivs till bevis; endast befintlig passfil används av PostgreSQL-klienten.

UI, hosted Auth/PostgREST/Storage HTTP, verkliga metadata-publisherroller, full projektregression/build, OS-/servercrash och publicering är inte verifierade eller godkända i 5E. Befintlig Storage är en syntetisk metadata-/RLS-modell. Tre CLI-körningsbehörighetsförfrågningar behövdes för hjälp/skapande av lokal migrationsfil. [Supabase-skillen](C:/Users/Familjedator/.codex/plugins/cache/openai-curated-remote/supabase/1.0.0/skills/supabase/SKILL.md) kräver: “When you need a new migration SQL file, **always** create it with `supabase migration new <name>` first.” Det befintliga CLI-beteendet kräver telemetriåtkomst utanför sandlådan; anropen anslöt inte till någon databas. Inget extra sakgodkännande eller användaringripande behövdes. Admin inte aktiverad och KAN-127 fortsatt pausat.
