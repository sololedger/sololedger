# KAN-153 – 9D.5 kvarstående testavvikelser

**PARTIAL. De fem ursprungliga avvikelserna är klassificerade: fyra föråldrade testförväntningar och ett verkligt layoutfel.** Fyra testfiler anpassade mot godkända kontrakt; inga produkt-, SQL- eller Edgeändringar. Tre berörda hela prov PASS. Standardprovets boknings-/återhämtnings-/årslåskedjor passerar, men hela kommandot stannar senare på en ny oklar kategoriguideavvikelse. [Analys, kontraktskällor och motivering för varje ändrad förväntan](ANALYS.md).

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte. Admin fortsatt av enligt godkända 9C.2-bevis utan ny DB-läsning; KAN-127 pausat.

## Verifiering

| Senaste relevanta prov | Resultat | Faktisk omfattning |
|---|---|---|
| `test-fixed-asset-panel.mjs` | **PASS** | Samtliga köp-/grupp-/belopps-/moms-/års-/hjälp-/registerstatusassertions, dubbelklick, exakt id/datum/anropsantal, fokus och avbryt. Synlig kvittotext följer godkänt gemensamt resultatbesked. |
| `test-ui-round.mjs` | **PASS**, 1440/390 px | Alla ursprungliga ekonomiska fall och tangentbords-/utkast-/datum-/årsgräns-/betalnings-/återförings-/momsstatuskontroller. Aktuell obligatorisk datumförklaring och granskningsdialogens fokusordning. Både direkt UI-submit-spärr och det äldre syntetiska tjänsteavslaget bevaras som separata kontroller. |
| `test-invoice-booking-browser.mjs` | **PASS**, fyra hela kedjor | Befintlig lagrings-/replay-/ägar-/protokolltäckning samt utökad förlorad-återföringskontroll: synlig unknown-status efter stängd granskning, nytt försök spärrat även vid direkt aktivering, exakt markerare/request kvar, replay med samma nyckel utan andra syntetiska skrivningen. |
| `test-standard-booking-browser.mjs` | **FAIL som helt kommando** | Fyra boknings-/återhämtnings-/ägar-/läsfelsscenarier, två skuldåterhämtningsfall och fyra kalender-/årslåsfall **PASS**. Senare kategoriguideassertion vid rad 400 hittar inte textfältet för förväntat fokus efter Kontoplan→Dashboard/Enter. **Oklar ny avvikelse**; följande guidefall är inte körda eller borttagna. |
| Inventariebredd, avgränsad mätning | **FAIL, bekräftat produktlayoutfel** | Samma ursprungliga 160-px-assertion behålls. Vid 1440 px mäts 168,171875 px. Avsedd CSS-selector matchar noll eftersom Rensa formulär blivit sista barn. Ingen faktisk mobilmätning efter detta stopp. |

Totalt sparat: åtta hela browserförsök och ett instrumenterat diagnosförsök. Slutresultat för fyra berörda hela kommandon **3 PASS/1 FAIL**; diagnosen räknas separat. Mellanresultat, provkällor och loggar bevaras. Enskilda fel stoppade sitt kommando men inte oberoende prov. Godkända hela prov kördes inte om. Ingen bred regression, TypeScript-, build- eller lintomkörning.

De fyra ändrade testfilerna är de fyra första i tabellen. Inventariepresentationens originalprov/CSS-assertion är **oförändrat**; instrumenteringen finns bara i unik lokal artefakt. Inga testmatriser tas bort. Tidigare native-dialog-/ordvalsförväntningar ersätts uttryckligen med aktuella synliga tillstånd och dokumenterade kontrakt; ekonomiska belopp, exakta request-/nyckel-/ägar-/anropsassertions och säkerhetsgränser kvarstår. Ingen falsk UI-alert tillverkas och ingen alltid-sant-spärr eller generell lyckad fallback införs.

## Beslut som återstår

1. **Produktfel:** åtgärdsradens CSS är beroende av `:last-child`, trots att godkända Rensa formulär nu ligger sist. Föreslagen minsta rättning och verifieringsgräns finns i analysen. Ingen produktändring är utförd; separat GO krävs.
2. **Oklar ny guideavvikelse:** bevarat utkast syns men guidefältet hittas inte för fokus efter navigationssekvensen. Ingen slutsats om produktfel eller testfel utan avgränsat fortsättningsbeslut. Hela standardkommandot får inte räknas som godkänt för att den ursprungliga alert-avvikelsen är löst.

Ingen dubbel bokföring har påvisats i de riktade syntetiska klientproven. De är inte nya DB-/konkurrensbevis. Godkända 3E-/5N-/9C.2-bevis återanvänds inom oförändrade produkt-/SQL-/Edge-/migrationsbytes; 9D.4:s guide-/purchase-PASS och tidigare mekanism-/isoleringsbevis körs inte om. Accepterad UDPv6-begränsning kvarstår.

## Isolering, bevis och manifest

Alla verkliga tester kördes innanför samma tidigare verifierade temporära MXC/proxyprofil `kan153_9d2b_86d05973`, med oförändrat profilhash, loopback och endast de två godkända externa fontdomänerna. Ingen ny nätverksverifiering, Windows-/brandväggs-/paketändring eller DB-/hostedprojekttjänstkontakt. Registret kontrollerades tomt och 445 skyddade filer oförändrade före/efter varje kommando. Alla launcherprocesser returnerade; browsers stängs av respektive finally. Ingen server startades eller äldre process avslutades.

Unik rot: `coverage/kan153-9D5/9c3f6739-e424-42c0-a839-37319d349aad/`. Där finns förebytes, fasernas källkopior, råhashar, planer, loggar, exitkoder, diagnosmätning och `closure.json`. UI-/standardbilder använder nya kataloger. Inventory-/invoiceprovets egna unika resultat bevaras på deras ursprungliga sökvägar. Browserprofilers interna auth-/credentiallagring läses eller hashas inte; enbart uttryckliga syntetiska toppnivåresultat/bilder binds. Ingen tidigare databas, fixtur eller bevisfil raderas/skrivs över.

V3-manifestet förnyas **en gång efter avslutade rättningar/prov/status**. Gamla `dc3765…`-manifestet och gamla indexbytes bevaras. Samma 121 produkt-/SQL-/Edgeposter, 98 migrationsposter inklusive alla 21 KAN-153 samt fasta baser/migrationslås bindas exakt. Bara fyra uttryckligt ändrade testhashar och nödvändiga status-/bevis-/indexbindningar förnyas. Exakt ny SHA256, filantal och läsande efterkontroll finns i [verification.json](verification.json) och `manifest-sha256.txt`. Dessa slutkvitton ligger utanför sin egen kedja för att undvika cirkulära hashkrav.

**Ingen kandidataktivering, full regression, DB-anslutning, Staging-/Productionkontakt, permanent referensövergång, commit/push/deployment/publicering eller Jira-mutation.** Registret förblir tomt och riktig kontroll ska ge kandidatavslag. Kandidaten är förberedd men inte godkänd eller redo för slutregression. Inväntar separat GO för de två kvarstående besluten. 9E har inte startats.
