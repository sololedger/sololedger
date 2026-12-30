# KAN-153 – 9D.4 samlad testkompatibilitet

**PARTIAL. Sex identifierade interfacefel är rättade; sex slutliga kompileringskontroller PASS. Av sju riktade hela browserprov är två PASS och fem FAIL. Scrollavvikelsen är förklarad och årsguiden PASS vid samtliga fem bredder.** Kvarstående avvikelser samlas nedan för projektledarens bedömning. Ingen produktändring eller ändring av förväntade assertions för att få grönt.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte. Admin fortsatt av enligt godkänt 9C.2-bevis utan ny DB-läsning; KAN-127 pausat.

## Faktiska slutresultat

| Prov | Resultat | Vad återstår |
|---|---|---|
| Inventariepanel (`asset-panel-v2`) | FAIL efter köp-, belopps-, grupp-, årsavskrivnings-, spärr- och hjälpassertions | Förväntad kvittotext ”Utrustningen markerades …” hittas inte. Faktisk synlig text är ”Utrustningen är markerad som inte längre i bruk. Bokföringen är oförändrad.” Den gamla texten finns fortfarande i produktens interna message, men den nya ekonomiska statusen visas. Efterföljande assertions i kommandot är inte körda. |
| Inventariepresentation | FAIL vid 1440 px | Befintligt krav på 160 px knappbredd uppfylls inte av knappen ”Granska inventarieköp”. Ingen ny tolerans, borttagen kontroll eller CSS-ändring. Senare bredder är inte verifierade. |
| UI-round (`ui-round-v3`) | FAIL efter KAN-64-, KAN-85-, disclosure-/utkast- och fakturabeloppskontroller vid 1440 px | Befintlig assertion väntar ”Ange ett giltigt betalningsdatum”. Faktisk status vid tomt datum är ”Datum krävs.” Knappen är avstängd. Senare betalnings-/återföringskontroller och 390 px är inte körda. |
| Standardbokning (`standard-booking-v4`) | FAIL efter verklig granskning/bekräftelse och återhämtningsknapp | Äldre prov förväntar text från ett nativt browser-alert; inget sådant event kom och `notices.at(-1)` är undefined. Aktuell produkt använder inline-resultat/ekonomisk status. Ursprunglig regexassertion behålls. Ingen slutsats om senare replay-/årslås-/guideassertions. |
| Purchase-browser (`purchase-browser-v3`) | **PASS** | Sju hela kedjor: utlandsköp och inventarier med lagringsfel, förlorat svar, omladdning/browseromstart, ändrat utkast, två flikar, ägarbyte, pinnad bearer, dolt sent A-svar under B, exakt replay, serveravslut och äldre försök. |
| Invoice-browser (`invoice-browser-v2`) | FAIL efter flera persistens-/replay-/ägar-/protokollkontroller och första återföringen | Vid förlorat återföringssvar saknas förväntad synlig `[data-economic-state="unknown"]` **inne i granskningsdialogen**. Den gamla modalassertionen behålls. Ett faktiskt osäkert försök får inte beskrivas som godkänt. Senare modal-/återhämtningsassertions inte körda. |
| Årsguide | **PASS** | 1440/1024/768/390/320 px, samtliga ursprungliga assertions. |

Detta är fem observerade skillnader mellan nuvarande UI och äldre provförväntningar, inte fem fastställda produktdefekter. Projektledaren behöver bedöma vilka förväntningar som ska gälla, särskilt informationen om osäkert återföringsresultat i modalen. Ingen ekonomisk felberäkning, databasskrivning eller säkerhetsläcka har påvisats i dessa avvikelser. Hela slutregressionen är fortfarande inte godkänd.

Räkneenheter hålls isär: sju senaste hela browserkommandon **2 PASS/5 FAIL**, sex sista **kompilerings-PASS** utan browserassertions. Under arbetet sparades totalt 16 hela browserförsök, ett avgränsat diagnostiskt scrollförsök och sex slutliga kompileringskontroller. Tidigare mellanresultat ersätts inte eller räknas som godkända slutprov. Omkörningar gjordes bara efter konkreta fixturändringar; årsguiden och godkända purchase-kedjor kördes inte om efter PASS.

## Scrollanalys: 3 px kontra 0 px

Den enda avgränsade diagnostiken återanvände årsguidens ursprungliga prov och 0-px-assertion vid 1024 px. Före klicket hade gruppknappen nederkant **1002,75 px** i ett fönster med höjd **1000 px**. Playwright rullade **3 px före pointerdown/mousedown/click** för att få in hela knappen. Därefter anropade produkten fokus med `{preventScroll:true}`; positionen var 3 både före och efter fokus. Inga produktanrop till scrollIntoView registrerades i detta steg. Felet kom alltså från testverktygets förberedande rullning.

Testklicket använder nu en synlig punkt `{x:16,y:16}` på samma riktiga knapp. Ingen force-klickning, syntetisk dispatch, större viewport, försvagad tolerans eller ändrad produktkod. Den ursprungliga exakta 0-px-assertionen och resten av matrisen passerar. Originalkällan, diagnostiska händelser och omprovets fem resultat bevaras.

## Fixturrättningar och assertions

- De sex skripten är `test-fixed-asset-panel.mjs`, `test-fixed-asset-presentation.mjs`, `test-ui-round.mjs`, `test-standard-booking-browser.mjs`, `test-purchase-booking-browser.mjs` och `test-invoice-booking-browser.mjs`. Samtliga saknade exporter finns nu och kompilerar i slutliga källversioner.
- Gemensamma små fixturmoduler återanvänder aktuella tjänsteexporter, riktiga parsers, profilkontext och befintlig rena inventariebedömning. Syntetiska svar är bundna till respektive gamla scenario. Oväntade anrop, saknade planer och ej stödda scenarier kastar; inga generella lyckade svar, fallbackgodkännanden eller verkliga SDK-transporter införs.
- Granskning och bekräftelse är separata steg, med extra kontroll att granskning inte skickar skrivning. Kvitton binder rätt ägare, försök, begäran och granskningskontrakt. Köp-/fakturafixturerna och standardbokningen använder riktiga återhämtnings-/ägarskydd. Inga produktspärrar ersätts av alltid-sant-funktioner.
- `fixedAssetsPresentation.mjs` får explicit syntetisk profil. `purchaseBooking.mjs` följer aktuellt handlerinterface, riktiga review-hooks/dialoger och tokenpinnad syntetisk transport. Ett sent ägarbyte under modal simuleras som en extern Auth-händelse, eftersom en riktig modal korrekt hindrar klick på bakgrundens testnavigation.
- UI-/inventariepresentation använder fullständigt routad syntetisk HTTPS-origin så att riktiga Web Locks kan användas. Endast initialt lokalt uppfyllda dokument undantas från listan över oväntade förfrågningar; allt övrigt nekar och ursprungliga nätassertions består. Ingen verklig nätkontakt behövs för dessa origin.
- Inventariepanelens fristående scenarioremounts får separata syntetiska ägarcohorter. Ett avsiktligt stoppat årsavskrivningsförsök och dess markerare bevaras under sin ägare; det raderas inte för att låsa upp nästa oberoende scenario. Kända ej bokförda inventarieköp får ett exakt bundet syntetiskt terminalavslag, inte ett påhittat lyckat kvitto.
- Unika miljöstyrda outputkataloger skyddar tidigare bilder/bevis. Ursprungliga radslut bevaras; tillagda rader följer respektive fil. Inventariepanelens redan befintliga blandade radslut bevaras.

`assertion-preservation.json` visar statiskt att samtliga **699 ursprungliga assertions** finns kvar i ordning med oförändrade kontrollmetoder och argument; några extra skyddskontroller har tillkommit. Locatorernas aktuella knapplabels och dokumenterade uppsättningsanpassningar är inte ett påstående att alla produktassertions har passerat. Ingen assertion eller testmatris tas bort. KAN-141 och dess kandidatspärr ändras eller körs inte.

## Isolering, återupptagning och bevarande

Alla verkliga kompilerings-/browserprocesser kördes i samma tidigare verifierade temporära MXC/proxyprofil `kan153_9d2b_86d05973`. Loopback och endast de två godkända fontdomänerna kvarstår. Profilens råhash och alla 445 skyddade filer kontrollerades mellan kommandon. Tidigare 19 isoleringsbevis och accepterad UDPv6-begränsning återanvändes; ingen ny nätverksutredning, Windows-/brandväggsändring eller paketinstallation.

Vid återupptagningsmeddelandet kontrollerades samtliga resultatfiler och sista kommandosessionen hämtades: purchase-browser-v3 hade slutförts med PASS. Inget prov var kvar igång från avbrottet. Registret var tomt och 445 skyddade filer oförändrade. Godkända guide-/purchase-resultat återanvändes. Därefter kördes bara kvarvarande standardfixtur och sex slutliga kompileringskontroller. Samtliga launcherprocesser returnerade; browserinstanser stängs av respektive finally. Ingen server eller DB-anslutning startades, och inga äldre processer avslutades.

Unik rot: `coverage/kan153-9D4/b6ee1893-8797-424d-8831-c6c229a9e073/`. Förebytes, fasernas källkopior, råhashar, planer, loggar, exitkoder, scrollspår och delresultat bevaras. Purchase-PASS-output finns kvar i `coverage/kan153-3E/purchase-browser-2026-12-29T15-31-25.505Z/`. Genererade browserprofiler bevaras lokalt; deras interna auth-/credentiallagring läses eller hashas inte. Endast uttryckliga syntetiska toppnivåresultat och bilder binds som bevis. Tidigare giltiga 9D.2-/9D.3-/9B-/9C.2-/9D.2B-resultat bevaras och återanvänds där relevanta beroenden är oförändrade.

## Samlad manifestförnyelse

Manifestversion 3 förnyas **en gång, efter avslutade rättningar/prov/status**. Gamla 8e46…-manifestet och gamla kontextindexet bevaras. Nytt manifest binder samma 121 produkt-/SQL-/Edgeposter, 98 migrationsposter inklusive alla 21 KAN-153, samtliga fasta baser och migrationslås. Endast uttryckligt ändrade test-/fixturhashar, fyra nya små testfixturmoduler samt nödvändiga status-/bevis-/indexbindningar tillkommer. `PROJECT_STATE.md` är uppdaterad före frysningen.

Exakt ny SHA256, filantal, källhashar och läsande efterkontroll finns i [verification.json](verification.json) och `manifest-sha256.txt`. Slutkvittot/hashfilen ligger utanför sin egen kedja för att undvika cirkulära hashkrav. Den riktiga kandidatkontrollen ska neka utan godkännande; förberedelsekontrollen är inte kandidataktivering eller slutregressions-PASS.

**Registret förblir tomt. Ingen kandidataktivering, full regression, DB-anslutning, Staging-/Productionkontakt, produkt-/SQL-/Edgeändring, permanent referensövergång, commit/push/publicering eller Jira-mutation.** Nästa steg är projektledarens bedömning av fem kvarstående avvikelser och separat GO; ingen automatisk omtolkning av assertions eller fortsatt slutregression.
