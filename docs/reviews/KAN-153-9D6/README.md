# KAN-153 – 9D.6 avslutande riktade rättningar

**PASS inom godkänd riktad lokal omfattning. Båda berörda hela regressionskommandon är slutförda med PASS.** Inventarieknappens layoutkoppling är rättad och kategoriguidens fokusorsak entydigt fastställd/rättad. Ingen ekonomisk logik, SQL, Edge, säkerhetsspärr eller återhämtningsfunktion ändras. Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Inventarieknapp och Rensa formulär

Tidigare 9D.5-mätning återanvänds: 168,171875 px mot befintligt 160-px-krav och noll matchande CSS-regler. Rensa formulär hade blivit sista barn efter åtgärdsraden, vilket bröt `form>.mt-5:last-child`.

Åtgärdsraden i `FixedAssetsPanel.tsx` får den uttryckliga klassen `asset-purchase-actions`. Samtliga **13** befintliga desktop-/mobilselectors som avsåg denna rad knyts till klassen i `globals.css`. Alla deras deklarationer, mått, brytpunkter, färger, paddings och validerings-/ActionReason-/Rensa-markup är oförändrade. Ingen generell CSS-ombyggnad och ingen ny breddförväntan.

Det befintliga hela presentationsprovet passerar nu **1440/1280/1024/768/390/320 px**: 160 px på desktop, högerplacering, full mobilbredd, jämnhöga kort när avsett, kompakt stängt kort, naturlig innehållshöjd, registerbredd och inga överflöden. Extra kontroller visar att granskningstexten ryms utan klippning och att Rensa formulär återställer datum/beskrivning/belopp/samband, behåller separat årsbekräftelse och inte skickar tjänsteanrop. De ursprungliga lås-/valideringsassertions består.

När kommandot för första gången kom vidare till registerdialogens efterföljande del hittades den äldre ”markerades”-förväntan och ett andra `about:blank`-dokument. Samma godkända 9D.5/3B.1/7B-ordval ”Utrustningen är markerad …” och samma helt routade syntetiska HTTPS-origin används nu i båda delarna. Därmed används riktigt browserstöd/Web Locks; inget säkerhetsstöd fejkas. Inga assertions för ekonomisk effekt, dubbelklick, exakt id/datum/anropsantal, väntan, Escape, fokus eller avmonterad gammal bekräftelse tas bort.

## Kategoriguidens fokuskontrakt och orsak

Den tidigare godkända [hela KAN-114/106 1E.6-körningen](../KAN-114-106-1E6/README.md) omfattade detta exakta KAN-9-flöde, utkastbevarande och tangentbordsfokus. Det befintliga provet kräver ny sökning/fokus efter **Gå till Kontoplan → Dashboard → öppna guiden**. KAN-153:s godkända bevarande av påbörjade bokningsuppgifter motsäger inte att en uttrycklig överlämning avslutar själva hjälpguiden.

Aktuell Dashboard ligger kvar monterad (`hidden`) vid huvudflikbyte. `PurchaseCategoryGuide` lämnade guiden öppen i resultatläget när just ”Gå till Kontoplan” aktiverades. Efter återgång stängde Enter därför guiden i stället för att öppna sökningen. De befintliga överlämningarna till Utlandsinköp/Inventarier anropar redan `close(false)` före navigering.

**Entydig lokal UI-rättning:** även Kontoplan-knappen använder `close(false); onOpenChart()`. Detta stänger och återställer endast guidens sökning/svar, utan att flytta fokus tillbaka till en trigger på den vy som just lämnas. Ingen vanlig huvudflikhantering, kontoplan/kategorival, momsbedömning, bokningsdata eller fil ändras. Den ursprungliga fokusassertionen behålls och tre extra kontroller verifierar öppen före överlämning, stängd vid återgång samt tom sökning med fokus efter Enter. Det oförändrade bokningsutkastet kontrolleras fortfarande före och efter.

## Faktiska verifieringsresultat

| Kommando | Resultat |
|---|---|
| `node scripts/test-fixed-asset-presentation.mjs` | **PASS**, sex layoutbredder och fyra registerdialogbredder (1440/768/390/320). Hela ursprungliga provet inklusive senare registerdel slutfört, extra textpassnings-/Rensa-kontroller PASS. |
| `node scripts/test-standard-booking-browser.mjs` | **PASS i sin helhet**. Fyra boknings-/återhämtnings-/ägar-/läsfelsscenarier, två skuldåterhämtningsfall, fyra Stockholm-midnatt-/årslåsfall samt **hela kategoriguiden 1280/390 px**: sökning/osäkerhet/förslag, kontoplanskonflikter, moms-/avdragsbekräftelse, utkast-/hjälpflikbevarande, utlands-/inventarieöverlämning och tangentbordsfokus. |
| Exakt produktavgränsning | **PASS**, samtliga tre produktpatchar kan inverteras till exakta förebytes: 13 CSS-selectors, en JSX-klass, en navigeringscallback. Alla andra produktbytes, ekonomiska handlers, säkerhets-/återhämtningsfunktioner och alla migrationsbytes bevarade. |
| Testtäckning | **PASS statiskt**, tidigare kontrollmetoder/argument finns kvar i ordning med endast den dokumenterade 9D.5-kvittotextmappningen. Extra regressionassertions tillagda; inga testfall eller breddmatriser borttagna. |

Två senaste hela kommandon **2 PASS/0 FAIL**. Totalt tre hela försök: första inventariekommandot passerade layoutdelen men stoppade på äldre kvittotext; detta underlag bevaras och omskrivs inte till PASS. Omkörningen gjordes efter den konkreta fixturrättningen. Det godkända hela standardkommandot kördes inte om. Ingen full projektregression, build, bred lint eller TypeScript-omkörning; riktiga TSX-komponenter kompileras och körs i de berörda browserproven.

## Integritet, isolering och tidigare bevis

Alla tester kördes inom samma tidigare verifierade temporära MXC/proxyprofil `kan153_9d2b_86d05973`, med samma profilhash, loopback och endast godkända fontdomäner. Inga nya nätverksprov, paket, globala profiler eller Windows-/brandväggsinställningar. Lokal kommandovakt kontrollerar före/efter varje test 445 produktfiler: exakt tre uttryckligen godkända UI-filhashar från den reversibla patchlistan och alla övriga oförändrade. Detta är inte ett undantag i produktens KAN-124-kontroll, som lämnas oförändrad; kandidatregistret förblir tomt.

Giltiga tidigare mekanism-, migrations-, samverkans- och isoleringsbevis återanvänds. 9D.4/9D.5:s riktade ekonomiska-/återhämtningsbevis bevaras inom oförändrad relevant funktionell omfattning; de tillskrivs inte nya körningar eller en generell visuell verifiering av den nya kandidaten. De ändrade CSS-reglerna är avgränsade till inventariernas åtgärdsrad. Tidigare accepterad UDPv6-begränsning kvarstår. Ingen ny DB-/konkurrens-/hosted verifiering behövs eller påstås för dessa två UI-rättningar.

Unik bevisrot: `coverage/kan153-9D6/45abc3dc-e236-4a23-b4d7-1ab93cad5bf9/`. Där finns råhashar/förebytes, exakt patchlista, fasernas provkällor, planer, loggar, exitkoder, nya bilder/resultat, täckningskontroll och `closure.json`. Tidigare underlag, databaser och processer lämnas kvar. Alla egna launcherprocesser returnerade; browsers stängs av respektive finally. Ingen server startades. Ingen auth-/credentialfil läses, kopieras eller hashas.

## Ett förnyat manifest, utan aktivering

V3-manifestet förnyas en gång efter avslutade rättningar, prov och status. Samma 121 produktposter behåller fasta before-hashar/operationer; bara de tre godkända UI-posternas after-hashar uppdateras. Alla 98 migrationsposter inklusive 21 KAN-153, SQL-/Edgeposter, fasta baser/träd/basmanifest och lås är oförändrade. Endast två berörda testhashar samt nödvändiga status-/bevis-/indexbindningar förnyas. Gamla `c82d7e…`-manifestet och indexets förebytes bevaras.

Exakt ny SHA256, filantal och läsande efterkontroll finns i [verification.json](verification.json) och `manifest-sha256.txt`. Dessa slutkvitton ligger utanför sin egen kedja för att undvika cirkulära hashkrav. Förberedelsekontroll är inte godkännande eller full slutregression: riktig kandidatkontroll ska neka när registret är tomt.

**Inga kvarstående avvikelser i de två godkända UI-rättningarna.** Ingen kandidataktivering, full regression, DB-anslutning, Staging-/Productionkontakt, permanent referensövergång, commit/push/deployment/publicering eller Jira-mutation. Admin fortsatt av enligt 9C.2 utan ny DB-läsning; KAN-127 pausat. Inväntar separat GO för nästa steg. Slutregression/9E är inte därmed godkända.
