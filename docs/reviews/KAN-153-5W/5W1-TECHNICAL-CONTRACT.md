# KAN-153 5W.1 – föreslaget kontrakt för årsavskrivning

## Mandat och faktisk status

**Riktad läsande analys, klass B enligt aktuellt GO och 5S. Ingen implementation eller testkörning. Separat GO krävs.** 5V.1–5V.3 är slutgodkända lokalt enligt Pontus aktuella instruktion; tidigare godkända flöden omprövas inte. Ingen separat 5S-rapport har hittats i checkouten; samma dokumentationsgräns finns i [5V.1](../KAN-153-5V/5V1-TECHNICAL-CONTRACT.md). Inget ytterligare 5S-innehåll antas.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga, begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte. [PROJECT_STATE.md](../../../PROJECT_STATE.md) och [Architecture.md](../../../Architecture.md) har lästs i relevanta delar.

Verifierad arbetskopia: `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Omfattande tidigare ändringar/ospårade filer kvar, inget staged. Endast denna dokumentationsfil tillkommer. Tidigare arbete, provvyer, data och verifieringsbevis lämnas kvar. Jira KAN-153 läst, inte ändrat.

## Underlag och verifieringsgräns

Aktuell produktkod: `FixedAssetsPanel.tsx` (laddning, årsbekräftelse, handleDepreciation), `accountingService.ts` (preview/bokning/historik), `fixedAssets.ts`, `economicAction.ts`, godkända granskningskomponenter och relevanta rapportklassningar. Historiska inventariemigrationer och årsgränsens vakter har jämförts med sparade definitioner.

Återanvända bevis: [INVENTORY-LOCAL-PASS](../INVENTORY-LOCAL-PASS.md), [5L:s tekniska underlag](../KAN-153-5L/TECHNICAL-NOTES.md), [3B:s resultat-/återupptagningsgränser](../KAN-153-3B/README.md), [5U.3:s kompakta dialog](../KAN-153-5U/5U3-VISUAL-COMPLETION.md) och [5V:s slutkomplettering](../KAN-153-5V/5V3-FINAL-COMPLETION.md). Äldre lokala PASS gäller sina dokumenterade kandidater och omfattningar, inte nya 5W-prov.

Aktuell lokal katalog lästes via identitetskontrollerad `BEGIN READ ONLY`, utan affärsdata eller bokförande funktionsanrop: `sololedger_kan153_5d_20261223_9eb8acbc`, `127.0.0.1:5432`, OID `111848`, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions. Nio relevanta definitioner via `pg_get_functiondef()` och deras ACL matchade exakt `coverage/kan153-5V/delivery-b37e8d24-b690-4bff-9bc5-ec740ab6d775/functions.json`. Även aktuell regelhämtare, journalårsvakt, inventarietabellernas constraints/RLS/grants, körningens index och journaltriggers lästes. Ingen ny hosted kontroll eller hosted paritet påstås.

## Befintligt kontrakt – vad som redan finns

| Yta | Konstaterat beteende |
|---|---|
| Ekonomi | `inventory_depreciation_state(year)` stämmer av kollektivt register mot journalsaldo 1220–1249. Underlag högst halvt PBB skrivs av helt; annars `round(underlag * 0.30, 2)`. Regelparametrar hämtas för året. Inga individuella planer. |
| Kontering | En verifikation per 31/12: D7830 Avskrivningar på maskiner och inventarier, K1220 Inventarier, samma belopp. Källa `fixed_asset_depreciation`, amount = avskrivningen, type NULL, vat_rate 0. Körning, event och journal skrivs atomiskt. |
| Preview | `get_fixed_asset_depreciation_preview(integer)` tar delad årsgräns, därefter inventarielås. Returnerar ready/booked/empty/blocked, underlag, saldon, belopp, metod, halvt PBB och signatur. Ingen beständig skrivning eller nummerförbrukning; advisorylås innebär att anropet kan vänta. |
| Bindning | `book_fixed_asset_depreciation_checked(jsonb)` tar samma gränser och kontrollerar kalenderår/inköpsbekräftelse. Läser om state och jämför expected_signature och expected_amount efter låsväntan, före skrivkärnans nummer/INSERT. Efterkontroll kräver samma belopp/underlag, annars transaktionsrollback. |
| Signaturens innehåll | År, hela regelobjektet, underlag, anskaffningssumma, tidigare avskrivningssumma samt sorterade inventarie-ID/anskaffningsdatum/aktiverat belopp/status. Beskrivningar, kontonamn och full journalpresentation ingår inte. Preview returnerar inte själva inventarielistan. |
| Dubblett/replay | UNIQUE(user_id, fiscal_year), inventarielås och audit_snapshot.confirmedRequest. Exakt samma JSON återspelar befintlig körning med run-ID, transaction-ID och VER; annat underlag nekas. Gamla integer-RPC:n är replay-only. Detta är års-/requestidentitet, ingen separat försöksnyckel. |
| Återhämtning idag | Klienten har synkron väntespärr och bevarar bekräftad framgång vid senare läsfel. Den sparar inte avskrivningsrequest beständigt och har ingen exakt kvittoläsning för årsavskrivning. Historik/ny preview bevisar inte ensamma att just det oklara underlaget bokfördes. Ingen dubbelbokning har påvisats här. |

Befintliga spärrar behålls: känt normalt januari–decemberår och färdiga inköp; år från 2025, inte framtida år, verifierade regelparametrar krävs. Tidigare år måste vara slutförda, senare körning får inte kringgås. Osäkra/importerade öppningsvärden, register-/journalavvikelse, otillåtna källor även på 783x, inaktiva aktiverade inventarier och äldre overifierade körningar stoppas. Nollunderlag ger ingen ny körning.

READ COMMITTED krävs. Årsgräns och journalens faktiska datumvakt skyddar hela stängda årsintervallet, inte bara exakt årsraden i skrivkärnan. Inkommande relevanta journalrader tar inventarielåset och stoppas efter fastställt underlag. Sen aktivering/omklassning stoppas; säkra direktavdrag tillåts fortsatt. Momslås/deklarerad momsperiod hindrar inte denna momsfria årsavskrivning. Årsstängning kräver färdig avskrivning när underlag finns.

RLS är aktiverad med egen SELECT; authenticated saknar tabellskrivgrants. Effektiv EXECUTE för checked/preview finns för authenticated, inte anon/service_role. State/privat skrivkärna saknar effektiv app-EXECUTE. Befintliga privata gränser ska bestå.

## Minsta föreslagna B-komplettering

### Samma serverunderlag och skrivväg

Behåll preview-RPC, checked-RPC, native årskvitto och ekonomiska regler. Komplettera preview additivt med versionsmärkt presentationsobjekt, exempelvis `annual-depreciation-review-v1`: ägare, år/31 december, befintliga serverbelopp/metod/regelfakta, hela berörda inventarielistan (ID, beskrivning, datum, aktiverat anskaffningsvärde/status), namngiven journal och debet-/kredittotaler. Listan omfattar samma aktiverade anskaffningar till och med årsslutet som state använder, även tidigare år. Anskaffningsvärden får inte presenteras som individuella restvärden eller fördelad årsavskrivning.

Återanvänd state som enda ekonomiska underlag. Gemensam liten serverhjälpare för de två befintliga journalradernas presentations-/skrivmetadata kan återanvändas av preview och befintlig skrivkärna. Ingen andra avskrivningsberäkning i klient eller SQL, inga nya konton/källor/metoder. UI visar servervärden; befintlig resultatmotor får endast användas för presentation av dessa rader.

För nya granskade requests läggs explicit granskningsversion och exakt presentationsobjekt till det befintliga payloadet. Checked återbildar/jämför objektet efter befintliga lås före nummer/skrivning; ursprunglig signatur-/beloppskontroll behålls. Ändrad medlemslista, beskrivning eller annan visad sakuppgift kräver ny granskning även om totalen är lika. Relevanta metadata-/regelrader måste hållas stabila genom jämförelse och skrivning; verifiera befintliga skrivvägars låstäckning och använd avgränsade radlås där den saknas, utan ny generell låsmodell.

Gamla requests och confirmedRequest-replay bevaras exakt. Nya ofullständiga/okända granskningskontrakt avvisas utan legacyfallback. Ny klient kräver serverns annonserade granskningsversion; den äldre checked-funktionen ignorerar i dag extra payloadfält och får därför inte felaktigt räknas som stöd för det nya kontraktet. Ingen full C-motor, kvittotabell eller separat generell försöksmodell behövs.

### Granskningsdialog

**Granska årsavskrivning** öppnar skrivfri grön dialog enligt 5U.3/5V, före bokning. Alltid synligt: år/bokföringsdatum, underlag, metod/gräns, årets avskrivning och kollektivt kvarvarande bokfört värde; de två namngivna journalraderna med datum och egna debet-/kredittotaler. Berörda inventarier visas i kompakt tabell med namn/datum/anskaffningsvärde; hela listan ska kunna granskas utan kapning. Regelkällor och längre förklaringar kan ligga i fördjupning. Ingen individuell fördelning hittas på.

Kort konsekvenstext: årets resultat och inventarievärde minskar med avskrivningen; ingen bankbetalning eller momsändring. Underlaget fastställs och senare aktivering/automatisk rättelse stöds inte. Befintlig uttrycklig tolvmånaders-/inköpsbekräftelse krävs. Tillbaka/Escape bevarar den och uppgifterna. Separat scrollinnehåll, synligt åtgärdsfält, säker initial fokusplacering utan bokningsstandardval, full tangentbordsloop inklusive fördjupning samt fokusretur. Bekräfta och bokför är spärrad under sändning. Ägar-/profil-/årsbyte ogiltigförklarar granskningen och maskerar sena svar; återanvänd verifierad profilgeneration/pinnat token från godkända flöden.

### Exakt återhämtning med befintlig årskörning

Spara ägare, år och hela oförändrade checked-request före transport; lagringsfel stoppar sändning. Återanvänd avvisande Web Lock och befintliga resultatbesked. Tillför en avgränsad skrivfri kvittoläsning av egen årskörning som jämför hela audit_snapshot.confirmedRequest och återger körning/transaction/VER/faktisk journal. Återanvänd befintlig tabell och raderingslivscykel.

Exakt match ger bokförd/återfunnen årsavskrivning, även efter omladdning. Det tillskriver inte effekten en viss flik eller ny försöksnyckel. Annat request, ofullständigt kvitto, läsfel eller saknad körning ger inget framgångs-/avslutsbevis. En frånvarande rad bevisar inte att en sen sändning är avslutad. Behåll därför okänt underlag och spärra ersättningsförsök; ingen automatisk omsändning. Eventuellt uttryckligt återspel skickar endast samma sparade request till samma checked-väg, med befintligt års-/requestdubblettskydd. Äldre obundna okända försök adopteras inte genom gissning.

## Integration, senare verifiering och stoppunkt

Ingen ändring av journalregler, transaktionskälla, momsaggregat, betalning/reskontra, rättelser eller SIE-format föreslås. Befintlig D7830 påverkar resultat/NE R10; K1220 minskar balans B4 och motsvarande dashboardvärde. Moms, bank och fordran/skuld lämnas utan rörelse. Ingen ny skatteberäkning eller uttagsrekommendation. Generisk rättelse av inventariesystemverifikationer förblir spärrad; ingen avskrivningsångring eller återaktivering tillkommer.

Efter separat implementations-GO: återanvänd tidigare ekonomiska referenser och kör endast riktade före/efter-, stale-/sammabeloppsmetadata-, låsväntnings-, replay-/förlorat svar-/ägarbytes- och mobil/tangentbordsprov för ändrad yta. Representativ kedja före senare Staging/Production: befintligt aktiverat köp → årsavskrivning → exakt journal, oförändrad moms/bank/reskontra, NE R10/B4/dashboard → sen aktivering fortsatt spärrad och ordinarie årslås. Gräns/fullavskrivning, 30 procent, noll, äldre år och stängd/deklarerad moms återanvänder kända fixtures. Inga sådana prov har körts i 5W.1.

**Leverans: endast detta kontraktsförslag.** Ingen implementation, testkörning, DB-ändring, migration, commit, push, publicering eller Jira-mutation. Adminflaggan orörd/inte aktiverad och ska förbli avstängd; KAN-127 pausat. Ingen ändring av handofffiler eller samlad slutacceptans av etapp 5/6. Nästa steg är Pontus separata GO för det avgränsade kontraktet och eventuell implementation.
