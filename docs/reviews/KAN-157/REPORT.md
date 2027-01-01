# KAN-157 · Bokslutsberedskap 2026 och övergång till 2027

**NO-GO för att stänga sista momsperioden och låsa Jessikas verkliga 2026 på befintligt underlag utan ytterligare avstämning.** Oberoende granskning 31 december 2026–1 januari 2027. [Fynd och reproduktioner](FINDINGS.md) · [Arbetslogg och migrationslista](README.md) · [Jira](https://sololedger.atlassian.net/browse/KAN-157).

## Vad Pontus behöver veta

Det går att låsa 2026 och få rätt ingående balanser 2027. Det fungerade i det sammanhängande lokala provet. Problemet är att flera fel också kan passera kontrollerna före låset. En decemberfaktura som av misstag markerats betald och sedan ångras i januari kunde ge **dubbla intäkter och dubbel moms**. Balansräkningen balanserade ändå. Om sista momsen stängs för tidigt kan programmet dessutom stoppa den bokslutsfordran som krävs för att komma vidare.

Inga verkliga bokföringsposter har lästs. **Det finns inget belägg för att Jessika har något av dessa fel.** Beslutet gäller hur säkert det är att förlita sig på flödet inför stängning. Det hindrar inte vanlig löpande bokföring i verifierade flöden. Den saknade inventarieregeln för 2027 stoppar berörda inventarieåtgärder men hindrade varken årslåset 2026 eller överföringen till 2027.

## Prioritering och villkor för ett nytt beslut

[FINDINGS.md](FINDINGS.md) innehåller 21 sammanförda fynd. 12 High, 7 Medium, 2 Low. Ingen Critical har belagts. High avser konsekvensen i det berörda flödet, inte sannolikheten att just Jessika har använt det.

| Prioritet | Vad som måste kunna visas | Fynd |
|---|---|---|
| Före sista momsavslut | Decemberbetalningar och ångringar stämmer per bankdatum. Obetalda fakturor finns som fordran eller skuld där det krävs. Förskott har rätt år och momsperiod. | 01–03, 09 |
| Före deklaration och lås | Signerade momsfält, hela kronor, eventuell nollperiod och saldo på 2650 går att stämma av. Försäljningsbasen kommer från rätt underlag. | 10–13 |
| Före tillit till importerade saldon | Om SIE används, jämför verifikationslista, valuta, IB, debet och kredit per verifikation med originalet. Utred överlapp och eventuell tidigare moms i IB. | 04–08 |
| Före nästa berörda köp | Verifiera regelunderlag för inventarier 2027 och halvöresfall vid omvänd moms. | 14–15 |
| Separat skydd och drift | Utloggning och prenumerationsfel, samtidiga profiländringar, fortsatt spärr för admin, härdning och utvecklingsberoenden. | 16–21 |

Projektledaren bör först avgränsa vilka av flödena som faktiskt används. Om en berörd situation finns måste resultatet stämmas av och rättas spårbart eller flödet skyddas och provas om före lås. Saknas en säker väg för en redan stängd period krävs ett separat beslut. Ändra inte gamla poster eller importera om på chans. En allmän markering i checklistan räcker inte. Underlag för ett nytt GO är styrkta belopp och frånvaro av kvarvarande hinder i det faktiska året. Ett sådant verkligt bokslutsbeslut ingick inte i auditen.

## Sammanhängande syntetiskt år

[helar.mjs](helar.mjs) använder den befintliga isolerade PostgreSQL 17-miljön KAN-153 9C med verifiering av adress, port, namn, OID, identitet och markör på varje anslutning via [local.mjs](local.mjs). En ny syntetisk ägare och en separat kontrollidentitet bevarades lokalt. Bokföring och årslås gjordes i var sin transaktion enligt 20261019120000 r. 16–38. Det svenska datumet var **1 januari 2027**. Inga tidsinställningar eller spärrar ändrades. Efter första låsningen tappade provet sina tillfälliga faktura-ID när anslutningen byttes. De hämtades om för samma syntetiska ägare. Samma lås lästes därefter tillbaka via get_ne_source_snapshot i en ny anslutning. Dubbellås och ny bokningsplan i 2026 nekades.

| Oberoende facit i kronor | Förväntat | Uppmätt |
|---|---:|---:|
| Bank 31/12 från insättning 10 000 + kontant försäljning 2 500 − uttag 500 − förskottsbetald försäkring 6 000 | 6 000 | 6 000 |
| Obetald kundfaktura inklusive moms, B7 | 1 250 | 1 250 |
| Förskott B8 som avser nästa år | 6 000 | 6 000 |
| Obetald leverantörsskuld B15 | 625 | 625 |
| R1 och momsbas från 2 000 + 1 000 | 3 000 | 3 000 |
| Moms 10 minus 48, 750 − 125, fält 49 och skuld B14 | 625 | 625 |
| R6 och R11, kostnad 500 och resultat 3 000 − 500 | 500 / 2 500 | 500 / 2 500 |
| Eget kapital B10, 10 000 − 500 + 2 500 | 12 000 | 12 000 |
| Tillgångar respektive eget kapital plus skulder | 13 250 / 13 250 | 13 250 / 13 250 |
| Efter båda januaribetalningarna, bank 6 000 + 1 250 − 625 | 6 625 | 6 625 |
| Januari, försäkringskostnad utan nya intäkter, eget kapital 12 000 − 6 000 | −6 000 / 6 000 | −6 000 / 6 000 |

**IB före 1 januari-rörelser** verifierad mot låst UB på 1510 +1 250, 1790 +6 000, 1930 +6 000, 2013 +500, 2018 −10 000, 2440 −625 och 2650 −625. Debet är positivt här. Föregående resultat ingår i beräknat eget kapital. Försäkringen vändes sedan 1 januari från 1790 till 6310. Betalning 15 och 20 januari, syntetiska framtida datum, nollade 1510 och 2440 utan ny försäljning eller inköpskostnad. Dessa betalningar och följdproven återställdes. Låset är kvar. Totalt 10 verifikationer och 24 journalrader i provet efter reglering, kontrollerade per datum, ägare och balans. Andra testidentiteten såg noll av ägarens journalrader och kundfakturor.

Beräkningen med src/lib/neSourceSnapshot.ts:62–145 kontrollerar beloppen från journalen mot saldon och kör NE-motorn. Momsrapport och momsavslut stämde, upprepning gav samma avslut i det återställda provet. Dashboardens beräkning gav bank 6 000, resultat 2 500 och reserv 750 med uttryckligt vald 30 procent. Det är en uppskattning enligt src/lib/calculations.ts:63–116. Ingen individuell slutskatt eller säker uttagsnivå har fastställts. Årslåset prövades separat från det återställda grundprovet. Tidigare utskrift av locked utifrån kalenderår är ogiltig. Nu krävs verkligt year_lock. Grundprovet visar false för båda öppna teståren, återkontrollen true för låst 2026.

## Bokslut och svenska regler

- **Normgivning.** [BFN:s K1-vägledning, uppdaterad 29 oktober 2026](https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf) p. 6.56, 6.59, 6.72, 7.1 och 7.7 ligger till grund för testfallen om fordringar, förskott och resultat. Bedömningen förutsätter att företaget får och väljer att använda K1. Personlig behörighet eller fullständighet har inte verifierats.
- **Deklarationskrav.** [Skatteförfarandeförordningen, 22 kap. 1 §](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/skatteforfarandeforordning-20111261_sfs-2011-1261/) reglerar hela kronor. Skatteverket beskriver [fält och beräkning av moms](https://www.skatteverket.se/foretag/moms/deklareramoms/fyllaimomsdeklarationen.4.3a2a542410ab40a421c80004214.html) samt [period och förskott](https://www.skatteverket.se/foretag/moms/deklararamoms/narskajagdeklararamoms.4.6d02084411db6e252fe80008988.html). Granskningen skiljer fälten i deklarationen från journalens ören.
- **Inventarier.** Normalt tolvmånadersår och full avdragsrätt. Direktavdrag för mindre värde kräver under 29 600 år 2026, medan K1:s hela avskrivningsunderlag får dras av vid högst 29 600. Naturligt sammanhörande inköp ska prövas samlat. [Skatteverket om värdeminskning](https://www.skatteverket.se/foretag/drivaforetag/foretagsformer/enskildnaringsverksamhet/avdragforvardeminskning.4.361dc8c15312eff6fd32110.html). src/lib/fixedAssets.ts:273–285,425–444 och 20261228110000 r. 356–364,570–576 har rätt gränsjämförelser i normalfallet. 2027 motsvarar ett halvt prisbasbelopp 29 800. Se 157-15.
- **Produktens omfattning.** R17 är ett mellanresultat. src/components/NEBilaga.tsx:289–305 och YearEndGuide.tsx:94,139 hänvisar till separata justeringar. [Skatteverket om justeringar efter R17](https://www.skatteverket.se/foretag/inkomstdeklaration/deklareraenskildnaringsverksamhet/fyllainebilagan/skattemassigajusteringar.4.361dc8c15312eff6fd2c7d1.html). Ett årslås intygar inte ett färdigt, undertecknat förenklat årsbokslut eller en färdig NE. Underskrift, bevarande och deklaration måste slutföras separat. Ingen elektronisk inlämning krävs av produkten. Inga slutsatser om personalkonton eller individuell skattebehandling.
- **Teknisk bedömning.** Spärrar, rekommenderad arbetsordning och NO-GO är revisionsbedömningar. Reglerna kräver inte en viss knapp eller implementation.

## Databas, migrationer och behörigheter

Läsande teknisk jämförelse 31 december med riktad uppföljning 1 januari. [Full inventering](README.md) av 99 unika, stigande filversioner. Den aktiva kedjan startar med 20260925000000. Varken äldre arkiv eller återställningsbas kördes. Katalogjämförelserna använder fingeravtryck för att identifiera definitioner som kräver närmare granskning. De bevisar inte fullständig beteendemässig likhet.

| Mål | PostgreSQL | Migreringshistorik | Funktioner i public |
|---|---|---|---|
| Production wbaxmuvudpnkvuliicuy | 17.6 | 99 − 2 + 1 = **98** | 218 |
| Staging fzxqiqenqjzhlyxxpvhg | 17.11 | 99 + 1 = **100** | 218 |
| Syntetisk lokal 9C | 17 | 21 egna registrerade steg ovanpå förberett schema | 215 |

**Historiken är förklarad.** Production saknar äldre KAN-62-versioner 20261012123000 och 20261012153000. [KAN-146](https://sololedger.atlassian.net/browse/KAN-146) är avslutat. PROJECT_ARCHIVE.md:266 och 20261020233000 samt 20261021120000 beskriver de ersättande definitionerna. Båda senare versioner finns registrerade. Nuvarande interna inköpsfunktion matchar mellan miljöerna och authenticated saknar EXECUTE. Miljöspecifika KAN-145-tillägg är 20261205142326 i Production och 20261205074651 i Staging. Ingen reparation eller omspelning rekommenderas.

Fem gemensamma **historikposter** har olika lagrad SQL-text. 20261020130000 och 20261103090840 blir lika utan CR. 20260925050113 har 1 respektive 20 lagrade satser, 20260925070346 har 1 respektive 1, 20261008170000 har 22 respektive 21. Dessa tre är fortfarande textmässigt olika. Ingen slutsats om full historisk likvärdighet. Äldre skillnader bevarades vid KAN-153 enligt docs/reviews/KAN-153-9G/README.md:19–26. Alla 22 KAN-153-versioner, inklusive krav på tidigare definitioner, bokningskvitton, rättelser, moms, SIE och inventarier, har samma versionsnamn och lagrade SQL-fingeravtryck i driftmiljöerna. Tidigare 9C.2-prov omfattade 21 steg. Det är inte en ny installation av 99 migrationer.

**De fem lokala funktionsskillnaderna är en annan jämförelse.** 213 av 218 definitioner är byteidentiska genom pg_get_functiondef i 9C och Production. De matchande omfattar funktionerna för årslås, NE-källa, saldon, fakturor, SIE, moms och bokningar som provades.

| Funktion | Förklaring och betydelse |
|---|---|
| kan117_vat_period_plan, get_vat_period_creation_plan, create_missing_vat_periods | Saknas i 9C. SQL 20261026210000 r. 3,84,88, 20261026220000 r. 13 och 20261026230000 r. 14,120. Finns i båda driftmiljöerna. Lokal fixtur skapade momsperioderna, så den kan inte intyga appens periodgenerering. |
| save_withdrawal_assessment | 20261104190000 r. 3–14. När felkoden 40001 i lokala definitionen jämförs som PT409 matchar hela definitionen drift. Konflikthantering kan därför inte godkännas från 9C. |
| handle_new_user | 20261108161158 r. 99–100. Drift har låst search_path till pg_catalog, pg_temp och indragna anropsrättigheter. Funktionskroppen stämmer och hela definitionen matchar efter att sökvägsraden utelämnats i jämförelsen. En aktiv profiltrigger per driftmiljö. |

**Mellan driftmiljöerna** matchar 217 av 218 definitioner exakt. Endast rls_auto_enable skiljer i radslut. Efter CR-normalisering matchar alla 218. Samma SECURITY DEFINER-status och effektiva EXECUTE för anon, authenticated och service_role samt samma PUBLIC-utfall i jämförelsen. Inget belägg för en ny felaktig installation.

- 36 tabeller i public samt storage.objects har RLS. I urvalet finns 53 policyer, 39 användardefinierade triggers, 118 index, 276 constraints varav 67 främmande nycklar. Inga ogiltiga index, ej validerade constraints eller avstängda triggers hittades i urvalet. För fem tabeller med olika katalogavtryck förklaras differensen av tio KAN-145-policyer för verksamhetsrollen. Kolumntyper, index, triggers och constraints jämfördes separat. Inga skillnader i de jämförda appreglerna.
- 9C saknar de tio policyerna. Tre CHECK-uttryck för år i inventarietabeller skiljer bara i parenteser kring AND-villkor. Lokala storage.objects har åtta färre index och två färre triggers. Syntetiska bilagor är metadatafixturer. Faktisk filåtkomst är inte nytestad.
- 138 SECURITY DEFINER, varav 66 exekverbara för authenticated. Anon har ingen jämförd tabellrätt på public-tabellerna. Authenticated saknar direkt generell skrivning till journal, transaktioner och lås. Profilens uppdateringsgrants avser nio företags- och momsfält, inte roll eller prenumeration. Storage har ägarmappsvillkor och restriktiva bevarandepolicyer för bilagor. Två funktioner med PUBLIC EXECUTE är triggerfunktionerna prevent_deleting_used_account och rls_auto_enable. De tre KAN-145-funktionerna saknar PUBLIC EXECUTE, har tolv avsedda direkta tilldelningar och saknar effektiv EXECUTE för metadatarollen. Se härdningspunkt 20.
- Granskning av SQL 20261019120000 r. 6–38 visar ett gemensamt lås per ägare vid skrivning och exklusivt lås vid årsstängning, med krav på egen transaktion. Provet bekräftade avvisad blandning och korrekt separat stängning. Repetition av momsavslut och identisk SIE-fil prövades. Ingen ny belastningskörning med oberoende parallella anslutningar eller avbruten nättrafik. Fynd 05 visar gränsen för skydd mot dubbletter.

## Säkerhet, drift och återhämtning

**Versioner vid kontrollen 31 december.** Arbetskopia 440aceb575f77859cdb28332b79b2e32a7b2ff7c på codex/KAN-156-simpler-development. Lokal Git och läsande GitHub ls-remote matchade för båda publicerade grenarna. Vercel CLI gav READY, rätt team sololedger1, projekt prj_chkSdedE06ppK2PlsqdtOhZfAKpT och verifierad aliasmappning utan aliasändring.

| Miljö | Commit och bygge |
|---|---|
| [Production](https://sololedger.vercel.app/), main | f1d2b0bdc7965314c976eff78b7a7623bced67a8 · dpl_FX3TShWg8fZkCFapSpyEVc8RUkNn |
| [Preview](https://sololedger-git-staging-sololedger1.vercel.app/), staging | eb580ae145ddfe88fcedf1df4ac730a29a2e90b8 · dpl_FmEFdX76iHkaU76qqJJRpzv1VgZS |

Tio JS-filer på Production-aliaset innehöll bara väntad av de två Supabase-referenserna. Staging och det unika produktionsbygget svarade 302 på publik kontroll. Ingen skyddspassage eller ny bytejämförelse där. Tidigare underlag finns i KAN-155-E/G. Grenarna skiljer bara i två GitHub-workflows på main. Lokalt skiljer dokumentation och tre KAN-156-kontrollskript från main, utan ändrad produktkod. Inget nytt bygge eller ändring av CI. Veckovis beroendekontroll och manuellt isolerat schemaomspel är inte en obligatorisk ekonomisk releasekontroll vid push.

**Session och dataskydd.** Checkout och portal verifierar användare servervägen, src/app/api/checkout/route.ts:19–32 och portal/route.ts:19–35. Profilsparning binder verifierad användare och token. Webhook kontrollerar signatur. Admin kontrollerar behörighet i supabase/functions/delete-user/index.ts:30–42. Edge-metadata visar aktiv version 25/30 i Production/Staging med verify_jwt. Radering är tekniskt avstängd i båda. Ingen aktiv attacktestning, inga autentiserade driftprov. Privata bilagor har historik och ägarskydd enligt 20261101213818 r. 41–84,115–176. Separat uppladdning i src/app/page.tsx:484–501,716–740 kan lämna orefererad fil efter avslag. Ingen verklig fil eller rest inventerades.

**Återställning.** Bevarat underlag i KAN-153-9G/README.md beskriver verifierad krypterad backup 30 december före senare driftsändringar. PROJECT_ARCHIVE.md:166–173 styrker äldre tekniskt återläsningsprov men inte komplett appåterställning eller oberoende reservåtkomst. Aktuell återställningspunkt, återställningstid och åtkomst från annan dator är inte verifierade. Kontrollera aktuellt backupkvitto före verklig låsning. KAN-126 kvarstår. Ingen backup, nyckel eller driftlogg med kundinnehåll öppnades.

## Testkvalitet, användbarhet och avgränsning

- Ordinarie integritetskontroll körd för 448 skyddade filer, inga godkända avvikelser och oförändrade KAN-122/124/145-lås. Fast referens 2ef5b15bc9aeb0915a23eae248c1f89d73dc72ef. KAN-156:s skript kräver reviewFiles i V2/V3, råbytes och två obligatoriska regeldokument, scripts/check-kan124-product-integrity.mjs:70–91,217–220. Olistade beslutsunderlag kan inte upptäckas av hasharna. Administrativt PROJECT_STATE är exkluderat. Tidigare 266 mekanismprov är historik. Ingen ny aktivering eller ändring av spärrar.
- De mest betydande testluckorna är förväntat 31 december trots septemberbetalning, IB som nytt momsavdrag, balans före öresavrundning, och fakturaprov som antar samma kalenderår. Ersätt respektive facit med oberoende daterad journal och jämförelse genom moms, NE och IB. En korrekt kopia av en felaktig plan kan få grönt resultat. Äldre KAN-137 avsåg 2025/26. KAN-153:s äldre problem med saknade exporter i 9D.2 gällde testmiljön och ersattes av senare resultat. Ingen generell ny regression bedömdes nödvändig för en läsande audit.
- Risker för felklick gäller framför allt ordningen mellan moms och fordran, osynliga minustecken, årtal i förskottsplanen och generiskt återförsök när regel saknas. Komponentkod och formatterare granskades. Tidigare fokus-, navigerings- och mobilunderlag från KAN-112/153/155 ger begränsad historisk täckning. Ingen ny visuell, skärmläsar- eller mobilacceptans.
- NE-källan kontrollerar samband, antal och högst 50 000 transaktioner respektive journalrader, src/lib/neSourceSnapshot.ts:75–79. Detta är en kapacitetsgräns, inte bevis på aktuell prestandaskada. Inga kundvolymer, driftloggar eller svarstider inspekterades. Stora SQL-funktioner med textbaserade beroenden till tidigare definitioner och tester som extraherar enstaka hjälpfunktioner höjer underhållsrisken. Prioritera prov av verkliga gränssnitt när fynd rättas.
- Analysen täcker hela centrala kedjor med olika bevisstyrka. UI och API huvudsakligen lästa eller provade i utdrag. Årslås, deklarationskälla, journal, saldon, moms och fakturaåtgärder prövades mot riktig lokal databas. Script använder även kompatibla direktanrop, inte varje bekräftelsedialog. Ingen ny fullständig provning av NE-arkivskrivning, samtliga kreditvarianter, inventarieår med faktiska tillgångar, avvikande räkenskapsår, Stripe eller verklig skatteinlämning. Begränsningarna är inte godkända provresultat.

**Leverans.** Endast nytt lokalt revisionsunderlag och isolerade syntetiska prov. KAN-157 kvar i In Progress. Projektledaren väljer uppföljning. Inga nya ärenden, ingen ändring av produkt, befintliga tester, migreringar, referenser, Kontrollcenter eller drift.

## Projektledarens slutgodkännande

Auditen är slutgodkänd med **PASS inom verifierad granskningsomfattning**. Detta innebär inte GO för verkligt bokslut 2026. De 21 fynden är accepterade som utvecklingsunderlag. Projektledaren har skapat KAN-158–KAN-167, med samordning av 157-17 i KAN-79 och 157-19 i KAN-127. [Godkännande, ärendekopplingar och avslut](ACCEPTANCE.md). Auditens observationer och begränsningar ovan bevaras som granskningshistorik.
