# KAN-153 5V.1 – tekniskt kontrakt för SIE-granskning

## Status och mandat

**Läsande teknisk analys och föreslaget kontrakt. Ingen implementation eller ny testverifiering. Invänta separat GO.** Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

Enligt aktuellt GO är **5U.1–5U.3 slutgodkända med PASS inom lokalt verifierad omfattning**, inklusive produktägarens praktiska och visuella acceptans. Den godkända ekonomin omprövas inte. Denna analys använder den uttryckligen bekräftade 5S-klassificeringen: **SIE-import B, SIE-ångring C**. Någon separat 5S-rapport finns inte i den genomgångna checkouten; 5T.1 dokumenterar 5S:s godkännande/etappindelning, och aktuellt användarmandat anger SIE-klassificeringarna. Inget ytterligare 5S-innehåll antas.

Arbetskopia `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, omfattande tidigare okommitterat arbete och bevis, inget staged. Endast denna fil tillkommer genom 5V.1. Inga tidigare filer eller provdata ändras.

## Källor och verifieringsgräns

Läst aktuell kod: `sieParser.ts`, `sieImportPayload.ts`, `sieImportServer.ts`, `sieImport.ts`, `/api/sie/import/route.ts`, `SieImportModal.tsx`, `SieImportUndoAction.tsx`, `ProfileSettings.tsx` och relevant `neChartReview.ts`.

Återanvända underlag:

- [KAN-74 serverimport](../KAN-74-server-import-implementation.md), [företagslåsning](../KAN-74-company-lock-followup.md), [IB-/årsspärr](../KAN-74-sie-opening-guard.md) och [releaseunderlag](../KAN-74-staging-release-plan.md). Äldre BLOCKED/Redo-markeringar avser respektive historisk kandidat, inte en ny bedömning i 5V.1.
- [Etapp 3:s resultatbesked](../KAN-153-3B/README.md), [3F.1:s försöks-/avslutsskydd](../KAN-153-3F1/README.md), [5T.1:s klassificeringsreferens](../KAN-153-5T/5T1-TECHNICAL-CONTRACT.md) samt [5U:s ekonomiska kontrakt](../KAN-153-5U/5U1-TECHNICAL-CONTRACT.md) och [kompakta presentation](../KAN-153-5U/5U3-VISUAL-COMPLETION.md).
- Befintliga provverktyg har lästs som navigering till verifieringsytan, **inte körts**: `test-sie-import.mjs`, `test-sie-opening-guard.mjs`, `run-kan71-local-regression.mjs`, `test-profile-sie-presentation.mjs` och SIE-exportens saldo-/fullständighetsprov.

Aktuella lokala definitioner lästes med `pg_get_functiondef()` via etablerad identitetskontrollerad READ ONLY-anslutning: **sololedger_kan153_5d_20261223_9eb8acbc, 127.0.0.1:5432, OID 111848, PostgreSQL 17/postgres**, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions. `import_sie_batch`, `register_sie_import_input`, `validate_sie_import_period`, `undo_sie_import_atomic` och 5U:s faktavakt matchade slutligt sparat 5U-underlag i både definition och ACL. Relevanta batch-/inputconstraints, index, RLS/grants och monetära kolumntyper lästes. Inga affärsrader lästes, inga funktionsanrop som bokför gjordes.

Detta beskriver aktuell **lokal kandidat**, inte en ny hosted kontroll eller hosted paritet. Före eventuell senare målmiljöändring krävs målmiljöns då aktuella definitioner och katalog. Inga nya provresultat eller publiceringsgodkännanden följer av denna analys.

## Befintlig SIE-import – klass B

### Oförändrad tillitsgräns och skrivväg

Vald originalfil → befintlig avkodare och strikt parser → befintlig granskning → autentiserad `/api/sie/import` → samma strikta parser och `buildSieImportPayload` på servern → skyddat `sie_import_inputs`-underlag → `import_sie_batch({receipt_id})` med användarens ursprungliga JWT.

Klienten skickar **endast originalfilen**, inte egna ekonomiska rader, ägare, perioder eller en godtycklig importpayload. Servern verifierar `getUser(token)`. Serviceklienten registrerar underlaget; användarklienten konsumerar det. Registrerings-RPC:n är endast för service_role/postgres, har extra rollkontroll och knyter underlaget till ägare, företagsidentitet, parser_version 1, period och råfilens SHA-256. Livslängden är tio minuter. Inputkvittot konsumeras först vid lyckad atomisk import och är **inte ett beständigt framgångs-/försökskvitto**.

Befintliga gränser och spärrar behålls: 4 000 000 originalbytes, streamat bodytak med 65 536 bytes multipartutrymme, högst 50 000 nya journalrader inklusive IB/brygga, exakt en giltig `#RAR 0`, giltiga datum inom samma kalenderår, inga fria klientperioder, organisation/profil, balansvalidering, årslås, momsperioder och konservativ ettårspolicy per bokföringsägare. Ångrade original/batcher frigör inte ett annat importår. `#UB` är metadata och bokförs inte; jämförelse-IB importeras inte.

Importens låsordning är årsgräns först (delad, READ COMMITTED) → ägt inputkvitto FOR UPDATE → alla relevanta momsmånader kronologiskt → ägarens `sie-import:`-lås → eventuell IB-dag → profil FOR SHARE NOWAIT och ny företagskontroll → skyddade kontroller/skrivningar/nummer → kvittokonsumtion. Pågående profilskrivare får konservativt avslag utan ny väntcykel. Samtliga skrivningar inklusive batchstatus och IB ligger i samma transaktion.

### Befintlig ekonomi för IB och 2019

Om det finns minst en `#IB 0`-rad skapas **en separat teknisk verifikation** på `fiscal_year-01-01`, före vanliga verifikationer, med källa `sie_opening_balance`, beskrivning `Ingående balans` och NULL type/vat_rate/ursprunglig serie/nummer. Positivt SIE-belopp blir debet, negativt kredit. Alla befintliga IB-rader bevaras, även nollrader och en eventuell ursprunglig 2019-rad.

Låt S vara summan av aktuella IB-belopp och R summan av `#RES -1`:

| Befintligt villkor | Befintlig bokföring |
|---|---|
| Inga IB-rader | Ingen IB-verifikation eller bryggrad, även om `#RES -1` finns. |
| `abs(S) <= 0.005` | IB bokförs som den är. **Ingen brygga**, även om R inte är noll. |
| `abs(S) > 0.005`, minst en `#RES -1`-rad och `abs(S + R) <= 0.005` | En extra journalrad på **2019**, belopp **R**, beskrivning `Föregående års resultat`. Positivt R = debet, negativt R = kredit. |
| Övrig obalans | Befintligt avslag; ingen automatisk utfyllnad. |

Bryggan använder **R, inte en ny beräkning av −S**, och är en rad i IB-verifikationen, inte en extra verifikation eller en ny intäkt/kostnad för importåret. Transaktionens amount är IB-radernas positiva debetsumma plus positiv brygga, inte nettobalans eller absolut föregående års resultat. Databasen verifierar självständigt med NUMERIC; lagrade debit/credit/amount har NUMERIC(15,2). Befintlig tolerans och lagringsavrundning får inte ändras för att förenkla presentationen.

Vanliga `#VER` får källa `sie_import`, eget transaktionsdatum, effektivt `#TRANS`-datum när sådant finns, positiva belopp i debet/negativa i kredit och amount som summan positiva rader. Serie/ursprungligt nummer/batchkoppling behålls. `verification_count`/`imported_count` avser **vanliga verifikationer**, IB redovisas separat genom `opening_balance_imported`. IB förbrukar ett eget SoloLedger-VER men räknas inte som vanlig abonnemangsförbrukning.

Dubblettskyddet består av befintlig kanonisk `file_hash`, unik `(user_id,file_hash)`, separat IB-/legacykontroll och historik-/ettårsspärrar under lås. Samma/andra filer med överlappande vanliga rörelser är inte ett nytt dedupliceringsproblem som 5V ska lösa. Den historiska kanoniska hashfunktionen omfattar inte alla visnings-/filfält, bland annat inte `#RES -1` eller alla raddatum/texter. **Den får därför inte ensam kallas identitet för exakt granskad fil.** Ändra inte dess befintliga dubblettsemantik. Råfilidentiteten och den kanoniska dubblettnyckeln är olika saker.

### Minsta komplettering för B

Behåll befintlig filgranskning och fil-only-transport. Komplettera vyn med en avgränsad IB-sektion härledd ur **samma befintliga strikta parserresultat och IB-valideringsgren**. Gör denna gren återanvändbar för presentationsmetadata; bygg inte en andra importmotor eller alternativa bokföringsregler. Ingen ny databasgranskning, ny kvittotabell eller full C-plan behövs för B: när samma fil godtas är dess IB/rader deterministiska; ändrad databasstatus kan fortfarande ge befintligt avslag, inte ett annat lyckat IB-belopp.

Granskningen ska visa:

- Om IB saknas eller om **en teknisk IB-verifikation tillkommer utöver N vanliga verifikationer**.
- IB-datum, kontonummer/namn, debet/kredit per rad och egna totalsummor. Filens kontonamn är beskrivande metadata, inte en säker NE-/skatteklassning. Saknat namn anges öppet med befintlig kontohjälp som märkbar reserv.
- S, föregående års R och om bryggvillkoret är uppfyllt. En tillagd 2019-rad märks separat som **tillagd bryggrad från #RES −1**, med riktning och belopp. Den får inte döljas genom sammanslagning med filens befintliga 2019-rad.
- Kort innebörd: startbalans; eventuell omföring av föregående års resultat, inte ny försäljning/kostnad eller fysisk pengaflytt. UB och jämförelsesaldon bokförs inte.
- Befintliga fel, kodnings-/NE-varningar och begripliga granskningsmeddelanden om personalrelaterade eller annars understödsosäkra konton. Ingen ny personalfunktion eller skattebehandling härleds.

Samma oförändrade File/byteunderlag och parserversion ska ligga bakom granskning och import; ny fil/ägare eller inaktuell granskning kräver ny granskning. Återanvänd generation-/profil-/tokenbindning från godkända flöden; en senare inloggning får inte göra en tidigare ägares bekräftelse till en annan ägares import. Parserns nya presentationsfält ska inte öppna en väg för klientgenererade ekonomiska RPC-fält. Servern ska fortsatt parsa originalbytes och utföra sina oberoende kontroller.

Presentation av belopp/totalsummor måste riktat stämmas mot befintliga NUMERIC-skrivningar, inklusive toleransgränser och fler decimaler. Om presentation och server skiljer sig är det en verifieringsblockerare; ändra inte tolerans, bryggbelopp eller ekonomiskt godkännande för att få provet grönt. Vid oklart importutfall behåll befintlig konservativ instruktion: kontrollera historiken och använd samma oförändrade fil. Ett förbrukat/utgånget inputkvitto eller en dubblett är inte i sig ett exakt försöksbundet framgångsbesked. Ingen generell ny återhämtningsmotor för import föreslås i B-kompletteringen.

## Befintlig SIE-ångring – klass C

`undo_sie_import_atomic(uuid)` härleder ägare från auth.uid och behandlar hela batchen. Årsgräns tas delad först; därefter läsande förscan av batch/original/momsdatum, samtliga momsmånader kronologiskt, ägd batchrad FOR UPDATE, originaltransaktioner deterministiskt FOR UPDATE, originaljournaler FOR UPDATE och berörda momsperiodrader. Det finns **inte** ett separat `sie-import:`-advisorylås i denna ångringsfunktion; batchradlåset ska inte förväxlas med importens ägarlås.

Förscanens batchstatus/imported_count/file_hash och originalmängd kontrolleras på nytt efter lås. Nytillkommet momsbehov efter radlås avvisas med `40001`; funktionen tar inte nya månadslås i fel ordning. Endast completed kan ångras. Tidigare `sie_import_undo`, ofullständig normalmängd, fler än en IB, saknad journal, tvetydigt VER eller befintlig rättelse av något original stoppar **hela** paketet före första ekonomiska skrivningen. Modern IB och den befintliga exakta legacy-markeringen `Öppningsbalans` med NULL ursprunglig serie/nummer behandlas enligt nuvarande regler, inte nya textheuristiker.

För varje original med källa `sie_import`/`sie_opening_balance` skapas en ny spegelverifikation. **Datum är `greatest(current_date, original.date)` per original**; det finns inget fritt användarvalt ångringsdatum. Konton bevaras och debet/kredit byts. Originalets amount/type/vat_rate bevaras, källa är `sie_import_undo`, samma batch-ID, `is_correction=true` och originalets `corrects_ver_nr`. Alla nya journalrader för detta original får rättelsedatumet; originalets skilda journalraddatum kopieras inte som nya rättelsedatum. Beskrivningar följer befintlig batchfil-/originaltext. Original och ursprungliga journaler lämnas kvar; batchen blir undone atomiskt med hela paketet.

**IB ingår i ångringen**, inklusive dess eventuella 2019-bryggrad. Antalet rättelser är därför antalet verkliga original i paketet, normalt N vanliga plus noll/en IB. Profilens nuvarande dialog använder imported_count/verification_count och visar inte denna extra IB eller varje rättelsedatum/kontering. Den skickar bara batch-ID; användarens visade underlag binds inte till den senare skyddade serverberäkningen. Det är luckan mot C-kontraktet, inte ett nytt konstaterat fel i spegelbokföringen.

KAN-71:s ångringsmoms gäller samtliga `26%`-rader, även sådana utan nettobelopp. För varje sådan originalrad krävs samma år för originaljournal/rättelse, olåsta berörda år och **exakt en gemensam, verifierad öppen SoloLedger-momsperiod** som täcker båda datumen. Stängt/deklarerat/importerad historik/överlappning eller osäkra `2614/2624/2634/2645` stoppar. I övrigt kontrolleras rättelsens faktiska år. Inför ingen generell spärr mot all momsfri årskorsning, ingen automatisk historisk momsändring och ersätt inte KAN-71 med generiska rättelsers KAN-124-regler.

Native ångring har ingen försöksnyckel eller exakt beständigt försökskvitto. Undone-status och befintliga korrigeringar skyddar mot upprepning men tillskriver inte en effekt till en viss förlorad begäran. 3B bevarar framgång vid senare läsfel och osäkert besked vid transportfel. 3F.1:s befintliga correction/year-kvitton är **inte redan ett SIE-ångringsprotokoll**.

## Minsta komplettering för C

### Skrivfri plan och synlig granskning

Ny avgränsad STABLE `preview_sie_undo_review(p_import_batch_id uuid)` och kontrakt `sie-undo-review-v1`. Ingen nummerförbrukning, reservation, kvitto-/batchskrivning eller Auth/Storage-åtgärd i preview. Privat SIE-specifik fakta-/planfunktion återanvänder befintliga fullbatch-/moms-/års-/journalvalideringar och radregler, utan ett generellt bokningssystem.

Planen ska innehålla ägare och batchidentitet, relevant batchmetadata/status/filhash/antal, **samtliga** original med UUID/VER/källa/ursprunglig serie/nummer/beskrivning/transaktionsdatum, samtliga journalrad-ID/datum/konton/debet/kredit/texter, befintliga rättelselänkar/frånvaro, relevanta ärvda NE-klassningar, år-/momsperiodfakta samt hela den planerade spegeljournalen och beräknat rättelsedatum **per original**. IB och 2019 identifieras utan ny kontering. Inga framtida VER-nummer reserveras i planen.

Återanvänd godkänd SIE-dialog och kompakta 5U.3-mönster: batchfil, N vanliga original + eventuell IB, faktiska antal nya rättelser, datum, originalsamband, namngivna rader och egna totalsummor. För stora batcher används tillgängliga expanderbara sektioner; alla original/rader ska kunna granskas utan att bara de första N visas. Sammanfattning per rättelsedatum/år får inte dölja blandade datum, IB eller varningar. Bevara säkert **Avbryt**-initialfokus/standardval, Escape/fokusretur, synliga åtgärdsknappar och spärr medan sändning pågår. Tillbaka ger ingen bokföring.

Förklara att historiken bevaras, att bankkontots bokförda saldo kan ändras men inga pengar flyttas, och att rapporteffekten följer de nya journalernas datum. Gammalt års rapport blir inte automatiskt noll när rättelsen bokförs ett senare år. Vid okänd NE-/personalbehandling visas separat kontroll, inte ett gissat skattebelopp. Alla kontonamn kan inte återskapas från lagrad import: använd bevarade journaltexter/kontonummer och befintlig kontohjälp, utan att uppfinna filens saknade kontonamn.

### Lås och exakt bindning

Ny versionsmärkt `confirm_sie_undo_review` tar batch-ID, försöksnyckel, granskningsversion och hela oförändrade planen. Gamla `undo_sie_import_atomic(uuid)` behåller signatur, ACL och ekonomiska regler. Nya klientåtgärder använder endast granskat kontrakt, aldrig tyst fallback till native ångring.

Återanvänd 5U:s befintliga **exklusiva årsgräns först** för granskad bekräftelse/avslut, därefter befintlig användar-/nyckelnamnrymd och exakt kvittokontroll. Befintliga nativa moms-/batch-/transaktions-/journallås behålls. Privat ångringskärna tar granskningsargument; jämförelsen placeras **inne i kärnan efter samtliga relevanta lås och omläsningar, men före första `get_next_ver_nr` och ekonomiska INSERT/UPDATE**. En jämförelse enbart i en wrapper före kärnans låsväntan räcker inte. Journalen skrivs från samma serverbyggda rader som jämförs, aldrig från klientens rader.

Exklusiv årsgräns plus 5U:s redan befintliga faktavakter täcker samtidiga tillägg/ändringar/borttagning av transaktioner, journal, NE-klassningar och moms-/årsfakta, även frånvaro och nytillkomna paketmedlemmar. Batchens egen metadata skyddas av dess FOR UPDATE-lås och läses om. Officiell import/legacyångring tar årsgräns först; användarradering tar samma exklusiva gräns. Före implementationens slut ska skrivvägstäckningen och verkliga väntningar visas för exakt berörda fakta; anta inte att befintliga radlås ensamma låser frånvaro. Utöka inte faktamängden med profil-/registerfakta som inte påverkar denna ångring och därför skulle kräva nya lås.

Ändrat paket, datumvektor, journal, klassning, batchstatus eller relevant periodstatus kräver ny granskning även om totalbeloppet är oförändrat. Om serverns datum ändras och därmed de beräknade rättelsedatumen blir planen inaktuell. Inget nytt datumval eller nya tillåtna rättelsefall.

### Försök, kvitto och bakåtkompatibilitet

Återanvänd privat `standard_booking_idempotency` med en avgränsad ny typ, exempelvis `sie_undo_review`, och samma ägar-/nyckelunikhet. Utöka endast nödvändiga typ-/resultat-CHECK för exakt bundna framgångar och terminala avslag; behåll samtliga äldre grenar. Det behövs ingen ny reservationstyp som kan störa 3F.1:s `correction_year`-terminaltrigger och ingen ny beständig tabell.

Ett exakt redan lagrat kvitto returneras före omräkning/ny validering. Ny ekonomisk skrivning och framgångskvitto committas tillsammans. Kvittot binder ägare, nyckel, batch, exakt request/plan och **alla nya transaction-ID/VER/originalkopplingar/datum**, inte bara correction_count/undone_at. Ett kontrollerat avslag sparas först efter att hela ekonomiska deltransaktionen rullats tillbaka, medan nyckellåset hålls. Transportfel, serialisering, deadlock och obundet svar förblir okänt.

Ny avgränsad resolve-ingång returnerar exakt kvitto eller avslutar samma nya nyckel utan ekonomisk sändning, under samma exklusiva års-/nyckelgräns. Sen granskad sändning med avslutad nyckel får bara avslutsbeskedet. En annan nyckel får inte tillskrivas ett äldre/native undone-resultat som egen framgång. Tidigare native ångringar behåller sitt kontrakt; en befintlig undone-batch är inte retroaktivt försöksbunden. Historiska okända ångringar utan sparad nyckel kan inte adopteras eller säkert tillskrivas genom gissning. Ingen generell legacyåterställningsfunktion införs.

Återanvänd beprövat 3F.1/5T/5U-mönster för profilgeneration/pinnat verifierat token, beständig exakt request före transport, Web Lock med direkt avslag och inga köade flikbekräftelser. Ett okänt försök spärrar ny ångring tills exakt återhämtning/avslut verifierats; ingen automatisk omsändning. Ägarbyte maskerar sena resultat och ny ägare får inte ärva föregående ägares plan/fel. Detta är ett avgränsat SIE-ångringsflöde, inte en utökning av den generiska correction/year-åtgärdsdomänen.

Privata hjälpare saknar PUBLIC/anon/app-EXECUTE. Nya publika ägarverifierade API:er får endast avsedda appgrants; äldre effektiva privilegier bevaras. Befintlig atomisk användarradering/räkning/restkontroll ska verifieras för den nya kvittotypen inom befintliga tabellen, inklusive FK/triggerordning, utan att återuppta KAN-127 eller prova riktig admin/Auth/Storage-radering. En eventuell migration är ny/liten och kräver senare separat målmiljöbeslut.

## Integrationsyta och senare riktade prov

Ingen ny transaktionskälla: import behåller `sie_import`/`sie_opening_balance`, ångring `sie_import_undo`, original/batch/VER-kopplingar och beskrivningar. Momsaggregation/historikgrind, NE/resultat/balans, dashboard, uttagsunderlag, SIE-export och årsstängning ska fortsatt konsumera samma journaler och källklassning. Import/ångring ska inte börja uppdatera kund-/leverantörsfakturors betalnings- eller fordringsstatus. IB/brygga påverkar balans/eget kapital enligt befintligt system, inte en ny resultatformel.

Efter separat GO krävs proportionerliga nya prov, med återanvändning av tidigare giltiga bevis:

- **B:** inget IB; redan balanserat IB med/utan `#RES −1`; brygga i båda riktningarna; ursprunglig 2019-rad plus separat brygga; nollrader; obalansavslag; tolerans/NUMERIC-presentation. Exakta belopp, datum, totalsummor, tekniskt extra VER och oförändrad abonnemangsräkning. Samma fil/parser/serverunderlag, byte av fil/ägare, kodningar, varningar, ingen previewskrivning. Återanvänd KAN-74:s fil-/body-/radgränser, företags-/kvitto-/ettårs-/IB-dubblettbevis där oförändrade.
- **C:** ekonomiska före-referenser för hela verkliga paket inklusive IB/2019 och legacy-IB, olika effektiva journal-/rättelsedatum, framtida datum och tillåten momsfri årskorsning. Skrivfri preview, exakt granskad/nativ journalparitet, ändrat paket/texter/NE-/periodfakta, saknad/tvetydig journal, tidigare rättelse och KAN-71:s avslag. Verkliga låsväntningar och samtidiga tillägg i båda ordningar, samma/olika nycklar, import/ångring/årslås-konkurrens, sent fel i sista verifikationen med full rollback och oförbrukade nummer.
- Exakt helt kvitto, förlorat svar, omladdning, resolve före sen sändning, native/befintlig undone-status utan falsk attribution, två flikar, ägar-/token-/lagringsfel, privata grants och rollbackbunden raderingsgräns. Kompakta dator-/mobilprov, säkert Avbryt/Enter, Tillbaka, synliga varningar och alla original/rader även i större batch.
- Ett litet sammanhängande import → granskad ångring-prov: original/IB/brygga, rättelsejournal, års-/kumulativa saldon, momsrapport/historikgrind, NE/resultat, dashboard/uttagsunderlag, oförändrade fakturastatusar samt SIE-exportens bevarade original-/rättelsekoppling. Ingen ny skattebedömning när befintligt uttags-/NE-underlag är ofullständigt.

KAN-74:s dokumenterade 66 rollbackfall, 18 tvåsessionsfall och parser/server/route-prov samt KAN-71:s tre befintliga SQL-sviter är tidigare bevis, inte nya 5V.1-resultat. Äldre provverktyg med egna databas-/installations-/städantaganden får inte startas okritiskt i den nuvarande provdatabasen. Återanvänd kontrollerna med verifierat mål och separata syntetiska kohorter under nästa GO; inget reset eller omspel av gamla migrationer. Full regression/build och hosted kompatibilitet hör till senare separat beslut.

## Leveransgräns

Endast denna kontraktsfil skapad. Ingen implementation, testkörning, databasändring, migration, commit, push, publicering, Jira eller worktreehantering. Tidigare ändringar, godkända flöden, provvyer och verifieringsbevis bevaras. Adminflaggan orörd/inte aktiverad och förblir avstängd enligt uppdragets status; ingen ny flaggläsning påstås. **KAN-127 förblir pausat. Invänta separat GO.**
