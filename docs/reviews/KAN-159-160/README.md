# KAN-159 / KAN-160 – gemensamt lokalt arbetsunderlag

## Slutgodkänt och avslutat

Projektledaren och produktägaren har slutgodkänt båda ärendena och samtliga
sex auditfynd med **PASS inom verifierad omfattning**. Jessikas momsrapport
för 2026 visar förväntade belopp, korrekt momsperiod och korrekt presentation
av deklarationens hela kronor. Jira är verifierat Done / resolution Done:
KAN-159 slutkommentar 11813, KAN-160 slutkommentar 11814.
[Slutacceptans](final-acceptance.json). Äldre öresavslut och NE-granskning av
konto 3740 följs upp inför slutlig bokslutsverifiering. **Inget GO för verkligt
momsavslut eller årslåsning.** Ingen ny implementation, testkörning eller
publicering gjordes vid avslutet. Nedanstående verifieringshistorik bevaras.


Utgångspunkt 07b0051, branch codex/KAN-159-vat-rounding. Produktmål och
prioriteringar enligt AGENTS.md gäller: korrekt, begripligt och spårbart för
Jessikas enskilda firma. KAN-158 är avslutat; dess verifieringar upprepas inte.
Ingen hosted-skrivning, publicering, kunddataändring eller Kontrollcenterändring.
Äldre ospårat och ignorerat material bevaras.

## Verifieringsväg och integrationsyta

Kritisk väg för ändrade ekonomiska belopp och momsavslut; riktade prov,
inte full systemregression. Återanvänd auditens syntetiska reproduktioner
i KAN-157/moms.mjs, helar.mjs, sie.mjs och jämförda definitioner. Auditens
assertions beskriver felen och ändras inte till nya acceptanskrav.

Berörd yta: momsrapportens journaladapter, summering och presentation;
momsavslutets granskning/native skrivkärna samt avräkningens restbelopp;
utlandsköpets beslutsunderlag/runtime/snapshotvalidering. Kontrollera journal,
momsrutor, resultat/NE, dashboard/skuld, avräkning, rättelse, lås och replay där
ändringen berör dem. Ingen ny transaktionskälla eller raderingsdomän planeras.
Kontantmetod, årsmoms, EU-inköp och ingen avdragsrätt ingår i riktade fall.
Historiska migrationer och ekonomiska säkerhetsspärrar bevaras.

## Löpande fyndstatus

- 157-06: IB utesluts från periodens moms, historikgranskning visas och servern
  stoppar nytt avslut vid ingående momsbalanser. Riktade rapport-/DB-prov PASS.
- 157-10: signerade belopp, minskat avdrag och korrekt räknerad. Modellprov
  och Playwright av ändrad faktisk JSX/review-body på 1280/390 px PASS.
- 157-11: hela kronor per fält, ruta 49 räknas därefter; 3740 dokumenterar
  skillnaden. Fyra faktiska avslut/avräkningar på ±21 kr PASS utan rest.
  Befintlig NE-granskning av 37xx bevaras; ingen automatisk R1/R2-gissning.
- 157-12: fullständigt parvis avstämda nollverifikationer kan avslutas utan
  fiktiva journalrader/nummer. Omatchade verifikationer stoppas. DB-prov PASS.
- 157-13: fullständig balanserad journal med styrkt försäljningsbas används;
  osäkra underlag stoppas både i rapport och serveravslut. 100 försäljningar
  à 125 kr med 6 % ger 11 792 kr i ruta 05 och 708 kr i ruta 12. PASS.
- 157-14/KAN-160: gemensam heltalsberäkning ger 32,04 för 128,14 × 25 %.
  30 000 oberoende facit samt klientkedja över årsskiftet/fullt-inget avdrag
  PASS. Faktisk lokal EU-bokning, replay, rapport och avslut full/none PASS.

## Återupptagning efter kvotavbrott

Inga pågående tool-processessioner återstår. Samtliga ändringar är ännu
okommitterade från 07b0051. Sparat `coverage/kan159-160/db.json` innehåller
12 PASS-scenarier i ROLLBACK; ursprungliga funktioner återställda exakt,
5 användare/26 journalrader/215 public-funktioner bevarade. Inga bestående
lokala migrationer eller hosted-skrivningar har gjorts.

`coverage/kan159-160/focused.json`: 13/14 provgrupper PASS. Dashboard-provet
har äldre ofullständiga försäljningsfixturer; deras intäkts-/bankrader är nu
kompletterade men just det provet behöver köras igen. Övriga gröna grupper
återanvänds där produkt-/testberoenden är oförändrade. Typecheck och det
nya riktade browserprovet passerade efter senaste sparade sammanställning;
skärmbilder finns som report-1280.png/report-390.png i samma coverage-katalog.

Efter återupptagning är avrundningen knuten till dashboardens momsnetto och
befintlig uttagsberäkning. Riktat nytt prov visar fyra signerade avslut och
avräkningar utan dubbel reserv, bevarad RPC-kompatibilitet och stopp vid felaktig
avrundningsrad. Den befintliga uttags-RPC:n saknar closing_transaction_id;
läsande adapter binder därför till en unik inhemsk momsavslutstransaktion i
samma signerade underlag. Ingen RPC ändras för detta. Befintliga kontroller
av oförklarade 265x-förändringar bevaras och utökas med exakt 3740-avstämning.

`db-final.json` utökar de tolv ursprungliga scenarierna med verklig uttags-RPC,
dashboard och NE-källsnapshot. Kontantbetald EU-tjänst 128,14 kr, årsmoms och
ingen avdragsrätt: utgående moms 32,04, avdrag 0, avslut 32 kr,
resultat −160,14 efter dokumenterad öresavrundning, bank −128,14 och ingen
kundfordran. Befintlig NE-granskning bevaras. Alla provändringar rullas tillbaka.

Slutliga berörda prov är gröna. Det inledande röda dashboardprovet bevaras i
initial-focused.json; dess kompletta journalfixturer är rättade utan ändrade
ekonomiska förväntningar. final-focused.json visar berörda omprov och nya
uttagsprov. Övriga initialt gröna prov återanvänds: beslut/journalplan/runtime,
snapshotvalidering, ren rapportaggregering, avräkningsmodell och kvittoprotokoll
har oförändrade relevanta produkt-/test-/fixtur-/runtimeberoenden efter sina
PASS. Inga gamla FAIL eller avbrutna körningar räknas som PASS.

## Lokal leverans och kompatibilitet

- Ny regression `npm run test:vat-rounding` ingår i befintlig domänsvit. Den
  kör bara skrivfria reproduktioner. DB-provet är separat och ROLLBACK-skyddat.
- Oförklarad eller blandad försäljningsbas stoppas, inte rekonstrueras.
  Parvis noll betyder fullständiga speglade verifikationer i samma period;
  enbart noll på momskontot räcker inte. Ägar-, lås-, replay- och stale-skydd
  är bevarade; bokning efter det nya nollavslutet nekas i faktiskt DB-prov.
- Äldre avslut och journaler skrivs aldrig om. Om ett äldre öresavslut skiljer
  sig från deklarationens hela kronor utan dokumenterad avrundning krävs
  separat historikgranskning. Deklarationsbekräftelse/avräkning ska då inte
  ske automatiskt från den nya klienten. Ingen historisk återställnings-RPC
  eller ändring av redan registrerade skattehändelser ingår.
- Nya avsluts journaler har samma källa `vat_closing`, samma atomiska kärna,
  bevarade lås och befintligt kvittoprotokoll. Migreringen avvisar annan exakt
  funktionsförbild. Avräkningskärnan behöver ingen ändring eftersom 2650 och
  closing_amount nu redan motsvarar deklarationen.
- Bokförd öresdifferens påverkar resultatet men inte ny moms. Befintlig
  37xx-granskning i NE bevaras och förklaras före avslut. En automatisk
  R1/R2-klassning har inte lagts till. R11 och bokförd resultatpåverkan har
  verifierats; berörd NE-granskning måste hanteras före verklig deklaration.
- De två ärendena lämpar sig för gemensam publicering: gemensam rapportkod
  och samma riktade EU-fall. KAN-160 kräver ingen separat serverändring.
  KAN-159:s nya SQL och klient ska ingå i samma granskade releaseplan; en äldre
  klient känner inte till den nya avslutsinformationen. Ingen publicering nu.

## Verifieringsgränser och nästa kontrollpunkt

Tolv faktiska lokala ekonomiska DB-scenarier samt riktade klient-/uttagsprov
är gröna enligt economic.json och verification.json. Typecheck och lint av
berörda produktfiler PASS. Browserprovet använder ändrad faktisk rapport-JSX,
review-body och översiktskomponent med syntetisk transport på 1280/390 px.
Det verifierar de berörda presentationerna, inte full app/Auth/HTTP eller en
ny fullständig samtidighets-/systemregression. Oförändrade KAN-153-lås och
kontroller återanvänds med exakt bevarade funktionsområden i live-originals.json.
Migrations-, RLS-/tabell-/index-/grants-gränser är bevarade; nya hjälpare har
ingen effektiv app-/PUBLIC-EXECUTE. Ingen ny raderingsdomän införs.

Nästa kontrollpunkt är projektledarens granskning av lokalt resultat och
förberett V3-manifest enligt PRODUCT-INTEGRITY.md. Ingen exakt kandidat har
aktiverats och ingen permanent referens har flyttats. Registret är tomt och
ordinarie/kandidatgrind ska fortsatt neka. Produktägarens visuella acceptans
och eventuell framtida Staging-migration/publicering kräver separata beslut.
**Fortsätt i samma chatt**, utan att upprepa giltiga prov.

## Källor och fortsatt arbete

Officiella sidor verifierade 2027-01-01 före berörda rättningar:
[Skatteverket, Fylla i momsdeklarationen](https://www.skatteverket.se/foretag/moms/deklareramoms/fyllaimomsdeklarationen.4.3a2a542410ab40a421c80004214.html)
anger faktisk försäljning exklusive moms i fält 05, avdragsgill ingående moms
i fält 48, fältsumman för 49 samt nolldeklaration.
[Skatteförfarandeförordningen 22 kap. 1 §](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/skatteforfarandeforordning-20111261_sfs-2011-1261/)
anger hela kronor med öretalen borttagna. PostgreSQLs faktiska NUMERIC-regel
är läst i driftsatta foreign_booking_plan_v1 och skrivkärnan: round(base*0.25,2).
Samma testade halvöresregel används nu i klienten. Ingen annan ekonomisk
regel eller personalrelaterad hantering ändras.

Fortsätt i samma chatt, ett fynd i taget. Spara provkommando och faktiskt
utfall här. Exakt kandidataktivering/permanent referens kräver separat GO
enligt docs/PRODUCT-INTEGRITY.md; registret ska förbli tomt tills dess.
