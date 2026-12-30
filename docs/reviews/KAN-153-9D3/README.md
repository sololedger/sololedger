# KAN-153 – 9D.3 testkompatibilitet

**PARTIAL. Hjälpcentrets blockerande testdubbel är rättad och dess browserprov PASS. Auth-fokus PASS. Årsguidens interface är rättat, men dess oförändrade scrollassertion stoppar provet vid 1024 px.** Förväntad scrollposition 0, faktisk 3; orsaken är inte fastställd. Ingen ny produktdefekt eller ofarlig fluktuation påstås verifierad. Enligt GO:s stoppregel görs inga fler testanpassningar, omkörningar eller produktutredningar före projektledarbeslut.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte. Ingen produkt-, SQL- eller Edgeändring. Admin fortsatt av enligt tidigare 9C.2-bevis utan ny DB-läsning; KAN-127 pausat.

## Rättningar och faktiskt resultat

| Ändrad fil | Avgränsad rättning | Isolerat prov |
|---|---|---|
| `scripts/test-help-center-browser.mjs` | Sex aktuella tjänsteexporter pekar på befintlig kastande, loggande write-deny | PASS, 1440/390/320 px |
| `scripts/test-auth-focus.mjs` | Samma sex exporter pekar på befintlig kastande No writes-funktion | PASS, 1280/390 px |
| `scripts/test-year-end-guide.mjs` | Samma sex kastande exporter; valfri KAN112_OUTPUT för unik output utan överskrivna tidigare bevis | FAIL vid 1024 px; 1440 px hann PASS |

De sex exporterna är `previewForeignBooking`, `previewPeriodizedBooking`, `previewOrdinaryBooking`, `bookPurchaseBookingAttempt`, `closePurchaseBookingAttempt`, `buildForeignPurchasePayload`. Samtliga finns i aktuell produktservice. Dessa bokningsvägar ingår inte i help/auth/guide-provens tillåtna handlingar och ska därför kasta vid oväntad användning. Inga lyckade bokningssvar infördes. Originalassertions, testfall, selektorer och transportspärrar är oförändrade. Förkopior och exakt reversibel ändringskontroll sparas i artefaktroten.

Tre riktade hela kommandon har körts: **två PASS, ett FAIL**. Browserbredder är inte separata regressionskommandon. Årsguidens stdout visar 1440 PASS; nästa iteration är 1024. Felet är `assert.equal(scrollY, 0, 'desktop group selection keeps overview')`, rad 155, efter gruppval och fokusassertion. Förväntad 0/faktisk 3. Inga assertions ändras till toleranser och ingen omkörning görs för att få grönt. Senare bredder/återstående moment i kommandot är inte verifierade. Ingen slutregression godkänns genom dessa delprov.

## Inventering och avgränsning

[INVENTERING.md](INVENTERING.md) redovisar 14 avgränsade kompileringsvarianter före rättningarna: nio varianter med saknade exporter, fem kompilerings-PASS. Efter de tre rättningarna kvarstår **sex andra konstaterade interfacefel**: inventariepanel, inventariepresentation, UI-round, standardbokning, purchase-browser och invoice-browser. Dessa rättades inte efter stoppet. KAN-141 inventerades endast läsande; dess kandidatspärr bevarades och ingen gatefri testmotsvarighet kördes. Accounting-loads annorlunda byggstruktur gav inget kompileringsresultat och räknas inte som PASS. Inventeringen är riktad, ingen garanti att varje framtida kompatibilitetsfel hittats.

## Isolering, tidigare bevis och bevarande

Samtliga kompileringar och tre browserkommandon kördes inom samma tidigare verifierade tillfälliga MXC-profil `kan153_9d2b_86d05973`, med oförändrade engångsargument, hanterad proxy, loopback och endast två tillåtna externa fontdomäner. Inga nätverksprov upprepades. Befintlig browsercache användes; inga paket hämtades. Browsernas egna syntetiska transporter nekar externa anrop. Inga DB-/hostedprojekttjänster kontaktades. Inga bestående profil-, Windows- eller brandväggsändringar. Tre launcherprocesser returnerade; browserinstanser stängs av respektive tests finally. Ingen Next-server startades.

Tidigare tre giltiga 9D.2-resultat, 9B-mekanismbevis, 9C.2:s migrations-/samverkansbevis och 9D.2B:s isoleringsbevis bevaras. Deras relevanta produkt-/testunderlag ändrades inte; de ska återanvändas där förutsättningarna fortsatt gäller. De räknas inte som nya körningar. Accepterad UDPv6-begränsning kvarstår. Ingen tidigare databas, testoutput eller fryst referens skrivs över.

Unik artefaktrot: `coverage/kan153-9D3/204ac42b-c167-405c-af96-86a9a77de86b/`. Där finns förebytes, råhashinventering, kompileringskopior/loggar, varje kommandos logg/exitkod och unik help-/guideoutput. Auth-fokusets ursprungliga unika output `coverage/kan105-auth-focus-1798556426054/` bevaras och binds separat.

## Manifest och nästa beslut

Manifestversion 3 förnyas i denna katalog, med indexet `scripts/kan153-candidate-context.json`. Endast tre tillåtna testsupporthashar samt nödvändiga status-/bevis-/indexbindningar ändras. Alla 121 produkt-/SQL-/Edgeposter, 98 migrationsposter inklusive 21 KAN-153, fasta baser och migrationslås bevaras exakt. Gamla d25-manifestet och indexets förebytes sparas; ingen permanent referensövergång. `manifest-sha256.txt` och [verification.json](verification.json) redovisar ny exakt hash, antal och läsande efterkontroll. De två slutkvittona ligger utanför sin egen bindningskedja för att undvika cirkulära hashkrav.

Detta är en **förberedd PARTIAL-kandidat, inte redo eller godkänd för fortsatt regression**. Registret förblir tomt; riktig kontroll ska ge kandidatavslag. Inga godkännanden överförs eller aktiveras. Fortsättning behöver separat GO för scrollavvikelsens avgränsade analys och återstående fixturer; därefter ny exakt kandidat-GO och rätt manifestargument i körplanen. Inga produktändringar, DB-anslutningar, commits, push, deployment eller Jira-ändringar. 9E har inte startats.
