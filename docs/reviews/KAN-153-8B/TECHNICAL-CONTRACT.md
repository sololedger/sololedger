# KAN-153 8B – tekniskt kontrakt för återaktivering

Status: dokumenterat för separat beslut, inte implementerat eller testat. Projektledaren har godkänt [8A](../KAN-153-8A/README.md) med PASS. Produktmål och prioriteringar enligt [AGENTS.md](../../../AGENTS.md): tillförlitliga årsflöden för Jessika, korrekthet, spårbarhet och användarisolering först. Osäker → SoloLedger gissar inte.

## Underlag och bevisgräns

Återanvänd 8A:s läsande Production-/5D-katalogkontroll och tidigare [inventariebeslut](../KAN-152-5A/5A2.md), [5L:s serverkontrakt](../KAN-153-5L/TECHNICAL-NOTES.md), [7B:s resultatmönster](../KAN-153-7B/TECHNICAL-NOTES.md) och [7C:s dialogmönster](../KAN-153-7C/TECHNICAL-NOTES.md). Aktuell källa läst: inventariepanelen, ConfirmationDialog/useConfirmation, profilskydd, resultatmodell, köpets status-/låsvillkor och bokslutschecklistans underlagsfunktion. Ingen ny DB-anslutning i 8B. Historiska kontroller är inte nya praktiska resultat. Före framtida implementation ska berörda deployed definitioner, ACL och katalogvillkor återläsas enligt AGENTS.md.

Funktionsnamn, kontraktsfält och nya moduler nedan är föreslagna gränssnitt, inte befintliga API:er. Ingen SQL eller produktkod skapas i 8B.

## 1. Tillåtna övergångar

| Åtgärd | Före → efter | Villkor |
|---|---|---|
| Återaktivering | `retired` → `expensed` | Egen fristående direktkostnadsförd utrustning, verifierbar aktuell avslutshändelse och obruten historik. |
| Senare uttryckligt avslut | `expensed` → `retired` | Nytt versionsbundet försök efter ny bekräftelse; samma befintliga registeråtgärd, ingen avyttring. |
| Exakt omsändning | Ingen ny övergång | Återge det ursprungliga kvittot, även om status senare ändrats. |

Tillåtna beslutstyper: `immediate_expense_small_value` och `immediate_expense_short_life`, med `expensed_amount > 0` och `capitalized_amount = 0`. Kräv `connection_assessment = standalone`, inget grupp-ID, `naturally_connected = false` och inga motstridiga kopplingsuppgifter. Gruppkopplade fall ingår inte i första versionen. `active`/`capitalized`, okända statusar, ekonomiskt motsägelsefulla rader och oklar historik nekas.

Ingen försäljning, utrangering, avyttring, ny anskaffning, ekonomisk rättelse eller omklassning utförs. Återaktivering betyder åter i bruk, fortsatt direktkostnadsförd; den betyder inte aktivering som tillgång.

## 2. Kommando, orsak och revisionsspår

Föreslaget versionskontrakt `fixed-asset-status-v1`: operation, försöks-UUID, inventarie-ID, förväntad statushändelse/cykel, uttryckligt åtgärdsdatum, orsak och exakt förväntat register-/historikunderlag. Ägare hämtas från verifierad serveridentitet; ett klientfält kan endast jämföras, aldrig ge behörighet. Okända versioner och oväntade fält nekas utan legacyfallback. Orsak trimmas och måste innehålla 1–500 tecken; ingen automatisk standardtext för återaktivering.

Aktuell cykel härleds ur en entydig händelsekedja, inte enbart datum eller `created_at`. Återaktivering anger exakt `retirement`-ID. Nytt avslut efter återaktivering anger exakt föregående `reactivation`-ID. Äldre inventarier får hanteras endast när status, avslutsdatum och befintliga händelser tillsammans entydigt styrker det aktuella avslutet. Ingen gissad reparationshändelse skapas.

Behåll ursprunglig anskaffning, avslut och deras snapshots oförändrade. Atomiskt med `status = expensed` och `retired_at = NULL` läggs en `reactivation` i befintliga `fixed_asset_events`: ägare/inventarie, avslutsreferens, orsak, åtgärdsdatum/år, aktör från `auth.uid()`, serverns registreringstid, före-/efterstatus och tidigare avslutsdatum. `amount = 0`, `transaction_id = NULL`, `journalEffect = none`. Ekonomiska värden och inventariens ursprungliga audit-snapshot får inte ändras.

Händelsens versionsmärkta `audit_snapshot` innehåller fullständigt kanoniskt kommando och dess kvitto: kontrakt, ägare, nyckel, operation, inventarie, målcykel och skapat händelse-ID. Befintligt `created_at` ger registreringstid. Händelser uppdateras eller raderas aldrig av statusflödet. Historiken visar avslut och återaktivering var för sig, med både åtgärdsdatum och registreringstid.

## 3. Serverkontroller och årslås

Föreslagen atomisk `reactivate_fixed_asset_atomic(jsonb)` och versionsbunden avslutsingång, med explicit ägarkontroll och fast säker `search_path`, följer befintlig RPC-arkitektur. Ingen direkt klient-UPDATE. Behåll tabellernas ägar-RLS/SELECT och nuvarande förbud mot direkta klientskrivningar. Återkalla PUBLIC/anon-EXECUTE uttryckligen för nya funktioner; appingångar får authenticated och vid behov befintlig service_role-roll, men giltig användaridentitet krävs även där. Privata hjälpare saknar klient-EXECUTE. Verifiera effektiva rättigheter inklusive arv; metadataåtkomst/KAN-145 får inte vidgas.

Efter lås: kontrollera profil, ägare, status/beslut/belopp, fristående uppgifter, komplett händelsekedja, exakt väntat underlag, datum och lås igen. Åtgärdsdatum visas och väljs uttryckligt; det måste ligga i valt räkenskapsår och vara tidigast anskaffning respektive det aktuella avslutet. Inget dolt byte till klickdag eller annat år. Befintlig avslutsvy använder 31/12; framtida UI ska visa datumet före bekräftelse.

Minsta konservativa årslåsregel för första versionen: neka statusändringen om något fastställt år från och med anskaffningsåret finns. Detta täcker avslutsår, åtgärdsår och mellanliggande/senare fastställda underlag. Skälet är att checklistans inventarieunderlag läser den nuvarande inventarieraden för alla år efter anskaffningen. Det är ett föreslaget starkare skydd än dagens avslutsårskontroll, inte en uppgift om befintligt beteende. Ingen upplåsning eller historisk omtolkning ingår.

## 4. Samtidighet, dubbletter och återhämtning

Nya statuskommandon tar befintlig ägarbunden årsgräns **exklusivt först**, därefter berörda befintliga inventarieårslås i stigande ordning, försökslås och berörda radlås i stabil ordning. READ COMMITTED och befintlig låshierarki bevaras. Den exklusiva ägargränsen serialiserar denna sällsynta registeråtgärd mot stödda köp, avskrivning, årslås och radering utan ändring av deras ekonomiska kärna. Ingen delad-till-exklusiv uppgradering inne i den gamla avslutsfunktionen; den nya ingången måste börja med korrekt gräns.

Efter lås söks exakt sparat kvitto före aktuell statusvalidering: samma ägare/nyckel/fullständiga kommando återger samma kvitto utan skrivning. Samma nyckel med annan operation, inventarie eller annat innehåll nekas. Annan nyckel för redan återaktiverat avslut får aldrig tillskrivas den tidigare framgången eller skapa en ny händelse. Unikhetsvillkor garanterar en återaktivering per ägare/avslutshändelse och ett kvitto per ägare/försöksnyckel för de nya statuskommandona.

**Nödvändig kompatibilitetsgräns:** gamla `retire_fixed_asset_atomic(uuid,date,text)` får inte genomföra någon statusändring för en inventarie som någon gång återaktiverats. Den måste neka även ett försenat gammalt anrop efter en senare statuscykel. Den versionsbundna avslutsvägen kräver aktuell cykel och återkontrollerat underlag. Äldre, aldrig återaktiverade inventarier behåller befintligt avslutsbeteende. Enbart skydd i den nya återaktiveringsfunktionen är otillräckligt.

Klienten sparar hela försöket med ägare och profilgeneration före transport under befintligt avvisande Web Lock; token verifieras/pinnas enligt profilskyddet. Skrivfri kvittoläsare söker ägarbundet på exakt nyckel och kommando i händelsehistoriken. Den visar ursprungligt kvitto separat från nuvarande status. Saknat kvitto är inte bevis på utebliven skrivning. Transportfel, timeout, felaktigt kvitto och oklart svar behåller försöket och spärrar ny avsikt; endast uttrycklig omsändning av identiskt sparat kommando tillåts. Ingen automatisk omsändning, ny nyckel, generell reset eller radering av okänt försök. DB-fel på skrivvägen får inte ensamt visas som bekräftat avslag. Kvitto bevaras även vid efterföljande omläsningsfel.

## 5. Paketköp och ekonomisk integrationsyta

Återaktivering ändrar inte journal, verifikationsnummer, bokningskälla, moms/perioder, NE/resultat/balans, dashboard-/uttagsbelopp, betalning/fordran, rättelser, årsavskrivning eller SIE. Ingen ny transaktionskälla behöver klassificeras. Checklistans befintliga fingeravtryck kan däremot ändras och ska kräva omgranskning enligt befintligt mönster; tidigare bekräftelser får inte automatiskt godkännas igen.

Återställd `expensed` blir åter valbar som tidigare del i framtida paketköp, endast enligt befintliga sammaårs-/datum-/regel-/gruppvillkor. Ett senare separat uttryckligt köp kan då utlösa befintlig omklassning och påverka resultatet; detta är inte en effekt som får bokföras av återaktiveringen. Förberedda köpplaner vars medlemmar eller registerfakta ändrats måste nekas vid exakt planjämförelse och granskas om. Befintliga årslås, beloppsgränser, korttidsundantag och omklassningsregler ska återanvändas oförändrade.

## 6. Dialog och resultat

Obligatorisk orsak och uttryckligt datum anges före bekräftelsen. Återanvänd `useConfirmation`/`ConfirmationDialog` och den godkända `SieImportDialogFrame`; ändra inte dess generella kontrakt. Visa namn, exakt avslut med datum/orsak, föreslaget datum, ny registerstatus, angiven orsak, ingen ny bokföring och framtida paketval. Knapptext ”Återaktivera utrustningen”, Avbryt som initialfokus, Tab-loop/Escape/fokusretur, rullbart innehåll och synlig footer. Avbryt ger ingen RPC. Efter ja återkontrolleras profil, mål, underlag och spärrar; det som ändrats kräver ny granskning.

Återanvänd `EconomicActionNotice`/`ResultNotice`: väntan med inaktiva kontroller, bekräftad framgång ”Utrustningen är åter i bruk och fortsatt direkt kostnadsförd. Ingen ny bokföring har skapats.”, beständigt gult okänt resultat eller omläsningsfel och tydliga kvittokontroller. Endast säkert bekräftade avslag visas röda. Ren framgång kan följa etapp 7:s femsekunderstoast; historik, kvitto och återhämtningskontroller finns kvar. Timer ändrar aldrig försöksstatus. Stängd vy avbryter inte skickat anrop; sena svar får inte visas hos annan ägare/profil.

## 7. Minsta ändringsyta efter separat GO

En liten ny migration: utöka händelsetyp-CHECK för `reactivation`, inför versionsspecifika obligatoriska snapshot-/nolleffektvillkor och två partiella unika index för nya statuskommandon respektive återaktiverat avslut. Behåll gamla händelser oförändrade; tillämpa inte nya fältkrav på legacy. Inga nya tabeller eller ekonomiska kolumner. Lägg till atomisk återaktivering, versionsbundet avslut, skrivfri kvittoläsare och bara nödvändiga privata hjälpare. Lägg den begränsade spärren i gamla avslutsingången. Okänd/malformed snapshot ska avvisas, inte kringgå indexvillkor genom NULL.

Kod: avgränsade statuskontrakt/validerare och försöks-hook med återanvända lagrings-/profil-/fliklåsmönster, tjänsteanrop i `accountingService`, knappar/orsak/datum/historik/kvittovisning i `FixedAssetsPanel`, samt anpassning av befintlig avslutsåtgärd till nya cykelbundna kommandon. Inga generella dialog-, boknings- eller rapportrefaktoreringar. Tidigare felaktig statisk 7D-hjälptext rättas inte under detta kontrakt.

Händelserna ligger kvar i samma raderingsdomän. Verifiera explicit att `delete_user_data_atomic`, skyddstriggerns kontrollerade raderingsundantag, admin dry-run/räknare och restkontroll fortsatt hanterar dem. Ingen ändring av Admin-raderingsprotokoll eller aktivering av flaggan förutsätts; avvikelse stoppar implementationen för avgränsat beslut.

## 8. Riktade prov – plan, inte utförda resultat

1. Båda direktkostnadstyperna, giltigt äldre avslut och två fulla statuscykler: rätt status/datum, exakt en ny oföränderlig händelse, komplett orsak/aktör/kvitto och oförändrad ursprungshistorik. Avslag för tom/lång orsak, fel datum, kapitaliserad/gruppkopplad/felaktig rad och oklar kedja.
2. Två syntetiska ägare: främmande inventarie/händelse/kvitto, saknad identitet, PUBLIC/anon, effektiva grants och direkta tabellskrivningar nekas. Profilbyte och sena callbacks ger inga felägda skrivningar/besked.
3. Låst anskaffnings-, avsluts-, mellanliggande-, åtgärds- och senare år; konkurrens med verkligt årslås. Inget gammalt fastställt underlag förändras.
4. Tvåsessionstest för samma/olika nycklar, ändrat kommando, återaktivering mot avslut/köp/avskrivning och försenat legacy-avslut. Oförändrad historik och högst en ny händelse; kontrollerad rollback vid fel mellan status-UPDATE och event-INSERT.
5. Förlorat svar, omladdning, annan flik, misslyckad lokal lagring och läsfel efter framgång. Exakt kvitto återhämtas, tom läsning frigör inget, identisk omsändning är skrivfri efter framgång även efter senare statuscykel. Sparat gammalt avslut får inte återanvändas efter återaktivering.
6. Representativt direktkostnadsköp → avslut → återaktivering: jämför journal/nummer, moms, NE/resultat/balans, dashboard/uttagsunderlag, betalningsläge och SIE före/efter. Verifiera oförändrad ekonomi och korrekt ändrat checklistunderlag. Därefter separat granskat sammaårspaket: korrekt befintlig omklassning, gammal köpplan nekas, korttidsundantag och årsskydd bevaras. Ingen avyttring provas.
7. Dialog på dator/mobil, tangentbord/fokus, Avbryt utan anrop, dubbelklick, ändrad orsak/datum/underlag, alla resultatlägen, synligt kvitto och timer utan påverkan på försök.
8. Kontrollerad rollback-bunden raderingslivscykel/dry-run-paritet och relevanta tidigare inventarie-/resultat-/dialogprov samt typkontroll och säker regression enligt projektreglerna. Prov endast efter separat GO för exakt isolerad miljö och operationer; inga riktiga användardata eller publicering följer av detta kontrakt.

## Leveransstatus

Samma aktiva checkout, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Endast dokumentation; tidigare arbete, data och verifieringsbevis bevarade. Ingen implementation, testkörning, DB-ändring, commit, push, publicering eller Jira-ändring. Adminflaggan orörd/fortsatt avstängd enligt tidigare underlag; KAN-127 pausat. Separat GO krävs före genomförande; kontraktets garantier är ännu inte verifierade.
