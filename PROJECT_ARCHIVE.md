# SoloLedger Project Archive

This file is for compact long-term summaries of completed or superseded workstreams.

Do not archive active work here prematurely. Current active work remains in `PROJECT_STATE.md`.

## Archived Workstreams

## KAN-163 – SIE-integritet slutgodkänd 2027-01-02

Projektledarens slutgodkännande **PASS inom verifierad omfattning** från
checkpoint 6065176. Production och produktägarens praktiska slutacceptans
godkända. Fynd 157-04/05/07/08 godkända inom levererad omfattning:
exakta belopp/balans, överlapp/konflikter, explicit valuta och exportens IB.
Dokumenterade SIE-begränsningar accepterade; inga historiska kundimporter
rättas automatiskt. KAN-83 och övriga auditfynd ingår inte.

Production/main 245c1f74876029310f22dc2dd4a186b09bd22fe3, READY
dpl_5QiBA5p5DbQSQfAvJpVGoNocAQxV; exakt Staging-produktinnehåll 39a0807
med Productions workflows bevarade. Migration 20270102125412 installerad
före klienten i båda miljöerna; äldre migrationshistorik/lås och säkerhetsgränser
bevarade. Permanent referens 62e7848, manifest
8b62b9e298f20c3b6a6456631ef3b42a898aa14c12e857c5a02cdab7f913c545,
455 skyddade filer och 104 repomigrationer; kandidatregister tomt vid leverans.

Jira **Done / resolution Done**, [slutkommentar 11817](https://sololedger.atlassian.net/browse/KAN-163?focusedCommentId=11817).
[Slutacceptans](docs/reviews/KAN-163/final-acceptance.json),
[Production-bevis](docs/reviews/KAN-163/PRODUCTION.md). Lokala, integritets-,
Staging-, Production- och dator-/mobilbevis bevaras och återanvänds.
Ingen ny implementation, testkörning, drift-/DB-kontroll, push eller deployment
vid avslutet. Kunduppgifter och Kontrollcenter orörda. **Verkligt momsavslut
och årslåsning fortsatt NO-GO.** Produktmål/prioriteringar enligt AGENTS.md
och KAN-156 gäller. Nästa avgränsade uppdrag i ny chatt efter projektledarbeslut.

## KAN-162 – förskottsbetalda kostnader slutgodkända 2027-01-02

Projektledarens slutgodkännande **PASS inom verifierad omfattning**; Production
och produktägarens visuella slutacceptans godkända. Fynd 157-09 levererat:
betalning/bank/moms på faktiskt betalningsdatum, separat kostnad/återföring
nästa år. Dokumenterade K1- och historiska rättelsebegränsningar accepteras.
Historiska kundjournaler ändras inte automatiskt. KAN-168 ingår inte.

Production/main d9f13eda76e73fab1a459a7d8f67474f36661e40, READY
dpl_53hefiRNsfxvPXj2oZtbGH7D8Cwf. Staging f89a6abb2b3b4e94410efc5aa9244f8b502987b7,
READY dpl_4cM72g35C58vGHM5FRb5Nh1c5M3H. Identiskt godkänt produktinnehåll med
Productions två workflows bevarade. Migration 20270102075647 installerad före
klienten och verifierad i båda miljöerna; äldre migrationshistorik/lås och
säkerhetsgränser bevarade. Permanent referens 4fd6b1b, manifest
bc1379db3c070fc5f56771ff98b6abdc1a3f206b19b72c8e3619b13357003654,
454 skyddade filer och 103 repomigrationer; kandidatregister tomt vid leverans.

Jira Done / resolution Done verifierat,
[slutkommentar 11816](https://sololedger.atlassian.net/browse/KAN-162?focusedCommentId=11816).
[Slutacceptans](docs/reviews/KAN-162/final-acceptance.json),
[Production-bevis](docs/reviews/KAN-162/PRODUCTION.md). Godkända ekonomiska,
integritets-, Staging-, Production- och dator-/mobilunderlag bevaras och återanvänds.
Ingen ny implementation, testkörning, DB-/driftkontroll, push eller deployment
vid avslutet från checkpoint 784b78d. Kunduppgifter och Kontrollcenter orörda.
**Verkligt momsavslut och årslåsning fortsatt NO-GO.** Produktmål och
prioriteringar enligt AGENTS.md gäller. Nytt avgränsat uppdrag i ny chatt.


## KAN-161 – kundfakturor och årsskifte slutgodkända 2027-01-01

Production och produktägarens praktiska slutacceptans godkända med **PASS inom
verifierad omfattning**, liksom fynd 157-01–03 inom levererad omfattning.
Automatisk ångring över årsskiftet stoppas; kända kundfordringar måste hanteras
före sista momsavslutet; osäkra kundförskott/flöden med datum i olika år stoppas.
Konservativ spärr accepteras tills vidare. Fullständig hantering blir separat
framtida Jira-ärende som projektledaren skapar; inget nytt ärende skapades här.

Production/main 8e121957da248bf3e74a5ddc91cdef865db5d4e8, READY
dpl_9rhCGDPc1UpmVHYQkHKUHxcLJPVu. Staging 34137b4ec5d07d2471d263435679ef588774cd3b,
READY dpl_Boge38Tp1d9KJBLVSL4tqGNZ9adu. Samma godkända produktinnehåll med
befintlig workflowseparation. Migration 20270101180000 installerad/verifierad i
båda miljöerna; rättigheter och historiska migrationsundantag/lås bevarade.
Permanent referens b389bdd, 453 skyddade filer och 102 repomigrationer.

Jira Done / resolution Done verifierat, [slutkommentar 11815](https://sololedger.atlassian.net/browse/KAN-161?focusedCommentId=11815).
[Slutacceptans](docs/reviews/KAN-161/final-acceptance.json),
[Production-bevis](docs/reviews/KAN-161/PRODUCTION.md). Alla lokala, Staging-,
Production- och integritetsbevis samt praktiska/visuella acceptanser bevaras.
Ingen ny implementation, testkörning, DB-/driftkontroll, push eller deployment
vid avslutet. Kunduppgifter och Kontrollcenter orörda. **Inget GO för verkligt
momsavslut eller årslåsning.** Produktmål och prioriteringar enligt AGENTS.md gäller.


## KAN-159/160 – Momshantering och avrundning slutgodkända 2027-01-01

Båda ärendena och samtliga sex auditfynd 157-06/10/11/12/13/14 slutgodkända
med **PASS inom verifierad omfattning**, inklusive praktisk Production-acceptans.
Jessikas momsrapport 2026 visar förväntade belopp, rätt period och hela kronor.
Jira verifierat Done / resolution Done; slutkommentarer KAN-159: 11813,
KAN-160: 11814. [Slutacceptans](docs/reviews/KAN-159-160/final-acceptance.json),
[publiceringsbevis](docs/reviews/KAN-159-160/PRODUCTION.md).

Levererad produktversion ffa1a90d3aab006161c3c4ea459e38b18a4ccb6a,
Production/main 3e009223bc3584b3aa20da4cd089fe7aaf0b08fc,
READY dpl_Dnn6A9Uq1FNihmgddZ4m8TzFCrfx. Samma godkända produktbytes som
Staging; Productions två befintliga GitHub-workflows bevarade. Migration
20270101130000_kan159_vat_closing_rounding.sql installerad/verifierad i båda
miljöerna, med historiska migrationsundantag/lås och rättigheter bevarade.
Permanent produktreferens faddc5b, 452 skyddade filer och 101 repomigrationer.

Godkända lokala ekonomiska prov, tre Staging-ROLLBACK-fall, presentation på
1280/390 px och tre skrivfria Production-röktester återanvänds. Kontantmetod,
årsmoms, EU-inköp och ingen avdragsrätt ingår. Alla bevis bevaras i respektive
review-underlag och befintligt coverage-material. Profilmeddelandet är ingen
påvisad KAN-159/160-regression; förnyad inloggning fungerar enligt produktägaren.

Accepterade begränsningar om äldre öresavslut och NE-granskning av konto 3740
bevaras inför slutlig bokslutsverifiering. **Inget GO för verkligt momsavslut
eller årslåsning.** Ingen ny implementation, testkörning, DB-/driftkontroll,
push eller deployment vid avslutet. Kunduppgifter och Kontrollcenter orörda.

## KAN-158 – Inventarieregler 2027 slutgodkända 2027-01-01

Projektledaren har slutgodkänt Production och hela KAN-158 med **PASS inom
verifierad omfattning**. Produktägarens praktiska visuella acceptans är
godkänd. Jira är verifierat **Done / resolution Done**, slutkommentar 11812.
[Slutacceptans](docs/reviews/KAN-158/final-acceptance.json),
[Production-rapport](docs/reviews/KAN-158/PRODUCTION.md).

Levererad Production/main `c48150afc989c5bd53736053b161f09f88c8870b`, READY
`dpl_5cC31BiAiYqftzgCYh6hZJmU6z3C`, https://sololedger.vercel.app/.
Accepterad Staging `7c1314b48891df124d501731fb4914682ea30522` har samma
produktbytes. Endast ny årsregel 2027 och begriplig saknad-regeltext;
migration `20270101103000_kan158_fixed_asset_rules_2027.sql` installerad
i båda miljöerna med bevarade äldre regler, historik och rättigheter.
Prisbasbelopp 59 600 / halvt 29 800 kr; officiella källor och oberoende
ekonomiskt facit finns i [lokalt underlag](docs/reviews/KAN-158/README.md).

Godkända lokala 24 köpgränser, Stagings sex fall/fyra granskade årsavskrivningar
med journal/moms/NE/dashboard/replay/isoleringsprov samt 3/3 skrivfria
Production-röktester återanvänds. Klientkontrollens textkodningsavvikelse är
löst som kontrollmetod; inget produktfel bekräftades. Permanent referens
`60c997a`, 449 skyddade filer och 100 repomigrationer bevaras med KAN-122/124/145
och tomt register. Alla bevis och syntetiska kohorter lämnas kvar.

Avslutet gör endast dokumentation, Jira Done/slutkommentar och en opublicerad
lokal administrativ checkpoint från `80cf6ba`. Ingen ny implementation,
testkörning, drift-/DB-kontroll, push, migration, deployment eller
Kontrollcenterändring. Övriga auditfynd, tidigare verifieringsbegränsningar
och KAN-127:s paus kvarstår. Ingen worktree eller äldre lokalt material tas
bort; appens automatiska rensningsrisk är fortsatt inte löst. Produktmålet
och prioriteringarna i AGENTS.md gäller; nästa avgränsade uppdrag tas i ny chatt.

## KAN-157 – slutgodkänd oberoende audit 2027-01-01

Projektledaren har slutgodkänt auditen med **PASS inom verifierad granskningsomfattning**. Det innebär inte GO för verkligt bokslut 2026. [Godkännande och uppföljning](docs/reviews/KAN-157/ACCEPTANCE.md), [rapport](docs/reviews/KAN-157/REPORT.md) och [21 fynd](docs/reviews/KAN-157/FINDINGS.md) bevaras med sex granskningsskript och syntetiskt testunderlag. Verkligt lokalt syntetiskt 2026-lås och IB 2027 verifierades under auditen. Inga nya ekonomiska prov kördes i avslutet.

Projektledaren har skapat KAN-158–KAN-167. Fynd 157-17 samordnas med KAN-79 och 157-19 med KAN-127. Produktmålet och arbetsprinciperna i AGENTS.md gäller. Uppföljningsarbetet ligger i Jira. KAN-157 har verifierad Done / resolution Done och slutkommentar 11811. Auditcheckpoint 8f1669d350db555e9604334835661e1171f386de följs av separat slutkvitto i ACCEPTANCE.md. Ingen produkt-, DB-, Kontrollcenter- eller driftsändring. Underlaget sparas lokalt utan push.

Historiska lägen, versionsantal och instruktioner gäller angiven tidpunkt och dåvarande branch. De är inte aktuell driftstatus eller tillstånd att köra återställning, migration eller publicering. Aktuellt arbetsläge finns i [PROJECT_STATE.md](PROJECT_STATE.md). Historiska KAN-137-fixtures/kvitton ligger kvar på bevarad branch. Fyra verifieringsskript och körinstruktionen överfördes senare i steg D enligt nedan.

## KAN-156 – slutgodkänd och avslutad

Projektledaren har godkänt **PASS inom lokalt verifierad omfattning**, accepterat dokumenterade begränsningar och beslutat att de nya arbetsreglerna gäller framöver. [Jira KAN-156](https://sololedger.atlassian.net/browse/KAN-156) är verifierat **Done**. [Slutgodkännande och leverans](docs/reviews/KAN-156/README.md), [verifieringskvitto](docs/reviews/KAN-156/verification.json). Godkänd lokal implementation: **9cea57ad2ae6ee84a30bcef61492e409b4c52987**.

Levererat: tre riskbaserade testvägar, samlat exakt kosmetiskt integritets-/referensbeslut, direkt bindning av beslutsunderlag med enbart administrativ PROJECT_STATE-handoff undantagen, självständiga logiska/fysiska mekanismprov och privata syntetiska klockor samt CLI först och tydligare rollfördelning. 266 redovisade mekanismprov och strikt skydd för 448 filer/migrationslås PASS; riktad lint/syntax PASS. Testförsök och begränsningar bevaras. Mänsklig granskning av beslutsinventering/statusinnehåll krävs fortsatt; ingen hosted-paritet eller uppmätt tidsvinst påstås.

Avslutet återanvänder verifieringen och omfattar endast dokumentation, Jira Done och opublicerad lokal checkpoint. Ingen ny implementation, testkörning, push, deployment, DB-/miljö- eller Kontrollcenterändring. Produktreferens och kritiska skydd bevarade; 252 äldre ospårade filer och ignorerat material lämnas kvar. Inget arbete återstår inom ärendet. Produktmålet och arbetsprinciperna i AGENTS.md gäller; nästa uppdrag och chattval inväntar projektledaren.

## KAN-155 – slutgodkänd och avslutad 2026-12-31

Projektledaren har godkänt Production och hela KAN-155 med **PASS**; produktägarens praktiska slutacceptans är godkänd. [Jira KAN-155](https://sololedger.atlassian.net/browse/KAN-155) har genom verifierad övergång fått **Done / resolution Done**. [Slutacceptanskvitto](docs/reviews/KAN-155-G/final-acceptance.json). Inget återstår inom ärendet.

- Levererat: enhetliga muspekare och tydligare Mer-meny på dator/mobil, med bevarad navigation, tangentbord, fokus och Admin-synlighet. Kontrollcenter, ekonomi, DB, auth-/behörighetslogik och integritetsspärrar är orörda.
- Production **f1d2b0bdc7965314c976eff78b7a7623bced67a8 / dpl_FX3TShWg8fZkCFapSpyEVc8RUkNn**; Staging **eb580ae145ddfe88fcedf1df4ac730a29a2e90b8 / dpl_FmEFdX76iHkaU76qqJJRpzv1VgZS**. Miljöernas produktbytes är samma, Productions två workflows bevarade som avsiktlig skillnad. [Production](docs/reviews/KAN-155-G/README.md), [Staging](docs/reviews/KAN-155-E/README.md).
- Riktade lokala UI-prov, TypeScript och relevant lint godkända. Lokal acceptans 6/6 PASS, därefter godkänd praktisk Staging- och Production-acceptans. Production 3/3 skrivfria röktester PASS; Staging 3/3 sammanlagt efter ett enda riktat omprov av CLI-transportfel. Begränsningar och tidigare försök bevaras i releasekvittona. Ingen ny full regression eller DB-verifiering.
- Uttryckligen godkänd förenklad väg enligt punkt 7: permanent referens **2ef5b15**, träd **fda59ad500f1bd76a88e95577e13c37ec2303a25**, manifest **7d5446ecfd5f3f90e94638ffb1d7444d709507cff9912e2a713c192a26c009b3**, fortsatt 448 skyddade filer/99 migrationer. Ingen tillfällig kandidataktivering. [Referensprov](docs/reviews/KAN-155-D/permanent-reference.json): självtest avvisar alla 448 ändrade/saknade filer, V1/V2 119 PASS, V3 118 PASS och KAN-122/124/145 bevarade. Enbart fasta kontrollvärden ändrades; V3:s syntetiska framtidstid rättades med oförändrad assertion/tidskontroll. Äldre kandidatmanifest bevaras som historik och registret är tomt.

Detta slutsteg återanvänder giltiga bevis och genomför endast dokumentationsavslut, Jira Done och opublicerad lokal checkpoint. Ingen implementation, testkörning, push, deployment eller ny drift-/DB-/miljökontroll. 252 äldre ospårade filer bevaras; ingen worktree tas bort och appens rensningsrisk är fortsatt inte löst. Tidigare accepterade begränsningar består; Admin fortsatt av enligt tidigare underlag och KAN-127 pausat. Produktmålet och prioriteringarna i AGENTS.md gäller; nästa avgränsade uppdrag och chattval beslutas av projektledaren.

## Projektledning 2.0 – erfarenhetsåterföring efter KAN-153 2026-12-31

Projektledaren godkände den läsande granskningens åtta förbättringsförslag och tio särskilda beslut. Införandet gäller endast samordnade dokumentationsregler i AGENTS.md, docs/PRODUCT-INTEGRITY.md, PROJECT_STATE.md och detta arkiv, med uttryckligen godkänd lokal commit. KAN-153 förblir slutgodkänt och avslutat; historiska rapporter och resultat skrivs inte om.

- **Infört/förtydligat:** små uppdrag med användarresultat, stoppvillkor och acceptans; sammanhängande lokalt GO för normala kod-/test-/fixturrättningar; tidiga användarprov av flikbyte, sessionsförnyelse, omladdning, profilsparande, dialoger och felåterhämtning. Enkelhet och Jessikas faktiska behov styr framför hypotetisk framtida komplexitet.
- **Ersatt/förenklat:** det generella kravet på grön säker regressionssvit före In Review ersätts av motiverad riskbaserad verifiering med giltiga återanvända resultat. Full regression är inte standard. Publiceringskontroller styrs av faktisk påverkan och bevarar alltid exakt release-/miljökontroll. Överlappande handoff/checkpoint/retention samlas; lokal checkpoint räcker för chattbyte utan push/deployment. Projektledaren ska begränsa dubbelarbete, rapportlängd, onödiga delgodkännanden och kvotförbrukning samt alltid ange samma eller ny chatt. Vid tekniska problem återupptas arbetet från senaste verifierade läge.
- **Integritetslärdom:** [9G.3](docs/reviews/KAN-153-9G3/README.md) band den planerat ändrade referensfilen till gamla bytes och krävde nytt exakt manifestbeslut. [9G.3.1](docs/reviews/KAN-153-9G31/README.md) stoppade därefter på saknad hjälpfunktion i testfixturen. Testberoenden, referenser och slutliga råbytes ska därför vara färdigställda och läsande kontrollerade före manifestgodkännande. Exakta godkännanden, återkallelse, tidsgränser, migrationslås och separata permanenta referensbeslut består.
- **Användar-/testlärdom:** [9G.2](docs/reviews/KAN-153-9G2/README.md) visar vikten av verkliga sessionsförlopp, korrekt skillnad mellan token och ägar-id samt dialogers scroll/fokus. [9D.18](docs/reviews/KAN-153-9D18/README.md) och [9G.3.2](docs/reviews/KAN-153-9G32/README.md) visar att giltiga prov kan återanvändas utan omkörning av oförändrade delar. Syntetiska resultat bevisar fortsatt inte full hosted-paritet.
- **Framtida, inte tekniskt genomfört:** översyn av kandidatbindning för löpande projektdokumentation; mer självständiga testgrupper där tillståndsberoenden tillåter det; effektivare integritetsgodkännanden utan försvagat skydd. Nuvarande mekanism, bindningskrav och skyddade referenser gäller oförändrat. Framtida produktönskemål bevaras i PROJECT_STATE.md, utan implementation eller nya Jira-ärenden.

Införandet verifieras genom dokumentens samstämmighet och Git-diff/status, inte testregression. Ingen produktkod, integritetsmekanism, skyddad referens, databas, miljö, Jira eller Kontrollcenter ändras; ingen push/deployment. Admin förblir av, KAN-127 pausat. Bokföringssäkerhet, kunddataskydd, autentisering, ekonomiska beräkningar och användar-/miljöisolering har samma säkerhetsgränser som tidigare.

## KAN-153 – slutdokumentation och avslut 2026-12-31

**PASS inom verifierad omfattning.** Projektledaren har godkänt 9G.4 och hela KAN-153. Produktägaracceptans: **Staging 6/6 PASS, Production 6/6 PASS**. Produktmålet/prioriteringarna i AGENTS.md gäller. [9H-slutrapport](docs/reviews/KAN-153-9H/README.md); [samtliga tidigare statusar bytebevarade](docs/reviews/KAN-153-9H/previous-project-state.md). Äldre NO-GO/PARTIAL/väntelägen gäller respektive tidpunkt och är ersatta av slutgodkännandet; Adminaktivering är fortfarande NO-GO. **Jira [KAN-153 slutkommentar 11810](https://sololedger.atlassian.net/browse/KAN-153?focusedCommentId=11810), status Done och resolution Done återlästa/verifierade**. Första lokala dokumentationscommit **1fddff9f1006d8126b0b81735dcaa71683bb3754**; därefter separat lokal kvittocommit utan omskrivning av tidigare commits. [Slutkvitto](docs/reviews/KAN-153-9H/verification.json).

- **Levererat och accepterat:** säkrare åtgärdsgranskning/bekräftelser och återhämtnings-/ägarkontroller inom KAN-153:s godkända etapper. Admin/delete-user har granskat protokoll, server-/DB-spärrar och spårbara operationsutfall, men verkställighet hålls av. 9G.1–9G.4 rättade profil-/sessionsåterkontroll vid flikbyte, falska ändringsmeddelanden, fakturans token/ägarkontroll, profilsparnotis, SIE-status och dialogernas scroll/fokus. Ingen generell ekonomisk regeländring ingick i den sista rättningen. Detaljer: [9G.2](docs/reviews/KAN-153-9G2/README.md), [9G.32](docs/reviews/KAN-153-9G32/README.md), [9G.4](docs/reviews/KAN-153-9G4/README.md).
- **Slutlig Production:** main **c0edc0d6193af03005977204feb7e1cbfee87b5c**, träd **b83d21f70c742d7efe34f8402a078ee510d0e68e**, READY **dpl_3vLp6uJjsu3DvScHwwXaLvnQEey1**, https://sololedger.vercel.app/, unikt bygge https://sololedger-4w5xvy9f4-sololedger1.vercel.app/. Projekt **prj_chkSdedE06ppK2PlsqdtOhZfAKpT**, team **team_0Mrj7LMvSEfpbV8y5juQ5IiL / sololedger1**, repo/main/SHA/Production-anspråk och faktisk aliasmappning verifierade i 9G.4. Tre Production-alias flyttades automatiskt, övriga fem alias oförändrade. Tio JavaScript-filer byteidentiska mellan fast adress och unikt bygge, endast rätt Production-Supabase **wbaxmuvudpnkvuliicuy**.
- **Slutlig Staging:** **dc8c767197bab42fc27c1884570620eb9400b66e**, READY **dpl_2APX7KYe3MBcHwwZ8Wdf5E4GGD61**, https://sololedger-git-staging-sololedger1.vercel.app/, Supabase **fzxqiqenqjzhlyxxpvhg** verifierade i 9G.32. Produktbytes identiska med Production; bara två befintliga Production-workflows skiljer träden. Miljöernas historik/workflows bevarade. Ingen synkpush eller driftåtgärd i 9H.
- **Permanent integritet:** referens **53e2f9afddc348dc1ea12208f42d40629529e17c**, träd **a4db5c7767a40e423eed6f192357953a09d0ef80**, manifest **67b63d697c4e3ecb434d81918e3abe02a904e1f1b86c6fbfcadb17e7fe04014d**, **448 skyddade filer**. 9G.32:s ändrad-/saknadfilsprov PASS för alla 448; 9G.4:s ordinarie integritet PASS. KAN-122/124/145-lås och V3:s append-/valideringsmekanism bevarade. Register byteexakt tomt efter återkallelse, verkligt kandidatavslag verifierat; inget aktivt godkännande. Fasta referenspinnar ändrades endast genom separat godkänd permanent övergång. [Referenskvitto](docs/reviews/KAN-153-9G32/permanent-reference.json).
- **Återanvänd verifiering:** ursprungliga 140/140 regressioner, hela KAN-141, TypeScript, full lokal produktionsbuild och skrivskyddsprov PASS enligt 9E/9G. 9G.2:s riktade profil-/sessions-/fakturaflöden, dialogtangentbord/scroll och sex ekonomiska skrivkontrakt PASS; 9G.32:s **87 bekräftelsegrupper PASS**. Staging och Production hade vardera **3/3 utloggade skrivfria smoke PASS**; GET/HEAD på rätt origin, externa/skrivande anrop och WebSockets blockerade, inga kunddata/inloggningar/ekonomiska skrivningar/raderingar. Produktägarens slutliga praktiska accepter 6/6 per miljö tillkommer enligt 9H-GO. Inga prov omkörda i avslutet.
- **Historisk DB-/Edge-installation:** 9F.6/9G installerade exakt **22/22 KAN-153-migrationer**. 99 repomigrationer, Staging-ledger 100 och Production-ledger 98 enligt accepterad KAN-146-historik; gamla namn/statement-hashar bevarade utan reparation/omspelning. **130 definitioner/ACL/säkerhet** matchade godkänt underlag i båda miljöerna, Admins tabeller RLS/postgres-grants och KAN-145-metadataåtkomst verifierade. delete-user: Staging version 30, Production version 25, verify_jwt=true, exakt godkänd kod; OPTIONS 200/admin-delete-v1 och GET utan auth 401. Admin false verifierades vid installation/slutkontroll. Detta återger tidsbundna bevis, ingen ny DB-/Edge-kontroll i 9H. [Staging](docs/reviews/KAN-153-9F6/verification.json), [Production](docs/reviews/KAN-153-9G/verification.json).
- **Rollbackpunkter:** närmast före 9G.4: **0f49cc78dc0c038ced81572e62dc4278967c3b76 / dpl_BK9Wn9ZLwRNqr78PsMT4NRjJAZzY**, https://sololedger-rbtvbgrp6-sololedger1.vercel.app/. Sista rättningen ändrade ingen SQL/Edge/migrationslås/ekonomisk beräkningskälla och är kompatibel med befintligt DB-/Edge-underlag. Före ursprungliga KAN-153-publiceringen: **68989a7b24f1281918f6da3e6101b1f6824292c4 / dpl_GTnZB3XCvXfbtun1ZENeCjji13iS**, med föredefinitioner/ACL/Edge i 9G-råbevis. Äldre rollback över schemaändringar kräver särskild kompatibilitetsbedömning. Ingen rollback utförd eller automatiskt godkänd; separat explicit GO krävs, aldrig blind återställning/force-push.
- **Accepterade begränsningar:** lint **FAIL 43 fel/118 varningar**; känd moderate semver-advisory i dev-beroenden enligt 9G, ingen identifierad runtime-exponering och beroenden oförändrade. Syntetiska/lokala prov bevisar inte full hosted Auth/DB/Storage/Stripe-paritet; Checkout/portal/webhook och autentiserade ekonomiska Production-skrivflöden är inte heltäckande verifierade. MXC:s junction-uppsättning stoppades av EPERM; befintliga fysiska fixturer återanvändes med ursprungliga assertions. Separat UDPv6-paketspår saknas enligt accepterat beslut. Lokala coverage-råbevis följer inte automatiskt med en ny klon.
- **Backup/dränage:** 9G återanvände tidsbunden VERIFIED-backup **52719676601**, 2026-12-30 09:20:07 UTC, krypterad SHA256 **e3ea47ab682aeb1564c9c400cb71d8bd0fca94f6dddd3f958dcf5aada91b1442**. Morgonbackup, inte exakt cutover-snapshot; ingen ny backupdriftgaranti. Full appåterställning/oberoende reservåtkomst kvarstår separat i KAN-126. Godkänd praktisk 480-sekunders drain-riskreducering ger ingen formell dräneringsgaranti; fördröjda/ofullständiga loggar och externa operationer kvarstår som accepterade begränsningar.
- **Admin förblir avstängt, framtida aktivering separat GO.** Retentionstid, åtkomst/personuppgiftshantering av kvitton och granskad manuell hantering av reserved/executing/needs_review kräver separat beslut före aktivering. Ingen automatisk frigöring, rensning, återupptagning eller purge. **KAN-127 fortsatt pausat.** Avslutet startar inga nya Jira-ärenden eller arbetsområden.
- **Bevarande/avslutsgräns:** lokal dokumentationscommit på **codex/KAN-153-admin-delete-safety**, därefter uttryckligen godkänd slutkommentar och Done i KAN-153. Alla tidigare commits/brancher, 252 äldre ospårade filer, ignorerade miljö-/runtimeunderlag och lokala bevis bevaras. Ingen worktree skapas/raderas; appens automatiska rensningsrisk är inte löst. Ingen ny implementation, testkörning, push/deployment eller DB-/Edge-/miljöändring i 9H. Historiska rapporter och kvitton skrivs inte om till nya testresultat.

## KAN-152 – slutdokumentation och avslut 2026-12-22

**PASS, Done.** Projektledaren har godkänt hela 9E. Produktägaren: **Staging 8/8 PASS, Production 6/6 PASS**. Jira [KAN-152 slutkommentar 11809](https://sololedger.atlassian.net/browse/KAN-152?focusedCommentId=11809), status/resolution Done. [Slutunderlag och etappkarta](docs/reviews/KAN-152-9F/README.md); tidigare detaljer/väntelägen i [bevarad projektstatus](docs/reviews/KAN-152-9F/previous-project-state.md). Själva 9F-avslutsleveransen inväntar projektledarens slutgodkännande.

- **Levererat:** gemensam designgrund med Bokföring som referens; Fakturor (detaljer/betalning/rättelser), Moms, Inventarier, Profil/betalningskonton/SIE, Admin, Bokslutsskulder, Auth/återställning, Premium/kvot och navigation/sidhuvud. Etappernas syntetiska jämförelser och visuella accepter föregick produktimplementation. Utredningar i 8A bekräftade att Bokföringskategorier, Årsavslut, NE-bilaga och Hjälp & FAQ skulle lämnas oförändrade. Inventarie- och SIE-dialogerna är kompletterande designreferenser. Ekonomiska funktioner/regler, historik, behörigheter och säkerhetsspärrar bevarade inom verifierad omfattning.
- **Verifiering:** 113/113 logiska regressionssteg PASS, 0 FAIL/0 BLOCKED, utan dubbelräkning; 112 giltiga resultat återanvända och hela KAN-141-kedjan slutförd i 9B.4. TypeScript/build PASS; känd lintbaslinje 24 fel/två varningar. Tre publika röktester per release, verklig fontleverans och utloggad layout 390/768/1440 px PASS. Tidigare riktade funktions-/tangentbords-/responsivitetsprov och visuella accepter återanvända; ingen ny regression i avslutet.
- **Integritet:** KAN-124 utökades enligt separat GO med versionsstyrt manifest för ändrade/nya produktfiler, CSS/paketkonfiguration, exakta baser/sökvägar/hashar, bundna kontroll-/test-/fixturkällor och högst 24 timmars godkännandefönster. Uttryckligt godkännande/återkallande och separat permanent övergång bevarade. 119 kandidatprov och permanenta ändrad-/saknadfilsprov PASS. Slutreferens **74af580db7f8367848c71a8c220d64c52e65fc0c**, träd **cf36e813d4daf649884e421e1551a21d632f18cb**, manifest **c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3**, **358 skyddade filer**, migrationsspärrar KAN-122/124/145, tomt register och obrukbara gamla godkännanden. Slutliga release-Git-träd verifierade med samma ordinarie kontrollförfarande.
- **Staging:** **e63097fb2d6ba40d85eeb97555bf9b2fd97d47b6**, READY **dpl_D96DBE3YDcX5GSPf1kWqw55kBhcd**, fast alias och Supabase **fzxqiqenqjzhlyxxpvhg** verifierade. **Production:** **68989a7b24f1281918f6da3e6101b1f6824292c4**, READY **dpl_GTnZB3XCvXfbtun1ZENeCjji13iS**, Production-alias och Supabase **wbaxmuvudpnkvuliicuy** verifierade. Miljöspecifika workflows/inställningar bevarade; Staging orörd vid Production-release. [9D.2](docs/reviews/KAN-152-9D2/README.md), [9E](docs/reviews/KAN-152-9E/README.md).
- **Backup inför Production:** körning **51015132845**, **2026-12-22 08:51:09–08:52:53 UTC**, VERIFIED efter kryptering och versionsbunden Backblaze-verifiering. Tidigare Production **6cfd34f9…** / **dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF** bevarad återställningspunkt. Detta är tidsbundet underlag; KAN-126:s fulla appåterställning/reservåtkomst är fortsatt separat pausad.
- **Accepterade begränsningar:** Checkout/kundportal/webhookkedja ej verifierade; saknad Stripe-konfiguration i Preview/Staging och oförändrad Production-konfiguration, inga verkliga betalningar. Känd lintbaslinje, accepterad historisk förlust av genererade testartefakter och ingen ny heltäckande hosted Auth/RPC/RLS-/Production-skrivverifiering. KAN-146:s migrationshistorikavvikelser kvarstår. Ingen databasändring eller migration i denna release.
- **Framtida möjlighet:** Bokslutsskulders sex fasta kategorier (Kontorsmaterial, Mobiltelefon, Företagsförsäkring, IT-tjänster, Annonsering, Programvara) stöder vissa tjänsteinköp men inte godtyckliga tjänster/egna konton. Inget konstaterat fel; framtida behovs-/ekonomisk översyn kräver separat GO. [Detaljer](docs/reviews/KAN-152-8C/README.md#möjlig-framtida-funktionell-översyn--kategoristöd).
- **Uppföljning:** [KAN-153](https://sololedger.atlassian.net/browse/KAN-153), ID 11265, Task, **High / To Do**, skapat efter dubblettkontroll för helhetsgranskning av användaråtgärder/bekräftelsedialoger/ångra, inklusive spårbar återaktivering av direktkostnadsförda inventarier och Admin-previews/saknade räknare/partiella utfall. Första etappen läsande inventering/riskbedömning/etappplan; ingen implementation godkänd/startad. Tidigare [säkerhetsnoteringar](docs/reviews/KAN-152-7B/USER-SAFETY-NOTES.md) återanvänds och KAN-127 samordnas.
- **Avslutets gräns:** lokal dokumentationscommit på codex/KAN-152-invoices, inga produktändringar, testomkörningar, pushar, deployments eller miljö-/databasändringar i 9F. Alla brancher/checkpoints/kvarvarande provartefakter och Kontrollcenter bevarade. Jira-ändringarna är uttryckligen godkända. Extra manuella godkännandeförfrågningar **0**. Aktuella lokala commits och nästa steg finns i PROJECT_STATE.md och slutrapporten.

## KAN-141 – godkänd lokal analys och regression 2026-12-13

- Projektledaren godkände hela etapp B med PASS inom verifierad omfattning. Tre bekräftade klientproblem rättades: kundfakturans samtidiga statuskällor/sena svar, negativt 19xx-belopp över 0 kr och NE-differens över 0,01 kr. Journal, serverregler, ekonomiska beräkningar och migrationsfiler ändrades inte.
- Etapp B:s exakta slutmanifest: **ceb86585c15daa38eeac48b757c67026d07cdba707e2331b6be0ce9a6a6c814b**. Hela kandidatregressionen **106/106 PASS**, noll FAIL/skip. B.8 körde 72 kommandon och återanvände 33 tidigare godkända kommandon samt ett riktat bank-/NE-browserprov efter exakt hashjämförelse. Funktionellt browserprov, tre publika lokala röktester, TypeScript och syntetiskt produktionsbuild PASS. [Slutkvitto](docs/reviews/KAN-141-B8/result.json).
- **17/17** isolerade rollback-RPC-gränsprov PASS, med kontrollerade testrester noll. Lokal inre funktion matchade exakt serverdefinitionen från steg A; lokal ytterfunktion är äldre. Full hosted Auth/HTTP-paritet är inte styrkt. [Begränsning](docs/reviews/KAN-141-B8/RPC-LIMITATION.md).
- B.2–B.7:s stopp och misslyckade försök bevaras som historik i respektive granskningskatalog; de räknas inte som godkända fullständiga prov. Harnessfel rättades samlat i B.6. I B.8 ändrades endast en föråldrad exakt textförväntning. Alla tillfälliga kandidatgodkännanden återkallades.
- C:s separat godkända lokala produktcheckpoint: **96c32748acf0136a47f7201566b87919c6812397**, direkt från godkänd main **a3f335318d930abad6913ae119b4874339701d5d**. Den innehåller exakt 13 granskade produkt-/kontroll-/testfiler. Därefter etableras en separat permanent kontroll-/dokumentationscheckpoint; [aktuell status](PROJECT_STATE.md) och [C-underlag](docs/reviews/KAN-141-C/README.md). Ingen push/publicering följer av lokalt PASS.
- Ny fast referens binder produktcheckpointen: träd **e9bd99ece096b4fb338a4595d2e9d2f1909ca78d**, manifest **9ba282dad0d8ca14ddd9532a28b65d84b2b63aef1981d812d9bae29ba8df1617**. Alla tidigare 351 skyddade sökvägar samt obligatorisk KAN-145-migration bevaras, nu 352 basfiler. KAN-122/124/145:s separata migrationslås består. Kandidatregistret förblir tomt. [Framtida arbetsordning](docs/PRODUCT-INTEGRITY.md).
- Senaste dokumentation från **codex/branch-sync-closeout / 181cd4e3c2f170add8c48dfd83e88895a494a909** återfördes före C-tilläggen; originalbranchen är oförändrad. Det föregående aktuella statusblocket bevaras i [C-underlaget](docs/reviews/KAN-141-C/preserved-closeout-state.md). Övrig arkivtext är bevarad, inte omtolkad som nytt GO. Staging, Production, Jira och Kontrollcenter har inte ändrats.

## Branchsynkronisering – slutleverans 2026-12-12

Samlat avslutsunderlag för steg A–H, godkända med PASS inom verifierad omfattning. Produktägaren har accepterat Staging och Production med **5/5 PASS vardera**. I sparar endast PROJECT_STATE.md och PROJECT_ARCHIVE.md på lokal **codex/branch-sync-closeout**, baserad på godkänd main. Ingen push eller ytterligare deployment ingår; slutgodkännande av I inväntas efter rapporten. AGENTS.md:s produktmål och säkerhetsgränser gäller fortsatt.

### Godkända checkpoints

| Steg | Checkpoint / release | Innehåll |
|---|---|---|
| A/B | 8ca933c13e319acdf4e3d90a35de4156649f9b22 | Inventering, main fast-forward och ny utvecklingsbas |
| C/C.1 | 7c10656a02f00e7b81c76f9d9f0289b548d19603 | Samordnade tre projektdokument |
| D/D.1 | 7cfc41b9ba29c96f304b2425fed756a7d44a7e38 | Fyra KAN-137-verktyg, körinstruktion och dokumentation |
| E/E.3 | c3491a93b13fc448a879d6f31e7ac42ff542b298 | Exakt KAN-145-migration, obligatorisk hashkontroll, LF-regel och dokumentation |
| F.1.1 | a3f335318d930abad6913ae119b4874339701d5d | Dokumentationsrättning, godkänd slutkandidat och efterföljande slutverifiering |
| G.1/G.2 | 987f630168aef85adfacd38cb7da6eae20fb881d | Avgränsad Staging-commit, förälder 68c5ad643adae160d5ebefe007527ba5e09759ce, publicerad med fast-forward |
| H.2 | a3f335318d930abad6913ae119b4874339701d5d | Main fast-forward från 8ca933c13e319acdf4e3d90a35de4156649f9b22; endast main publicerad |

Slutdiffen omfattade exakt elva godkända filer: .gitattributes; AGENTS.md; PROJECT_STATE.md; PROJECT_ARCHIVE.md; docs/KAN-137-STAGING-REGRESSION.md; scripts/check-kan124-product-integrity.mjs; scripts/kan137-staging-session.mjs; scripts/kan137-staging-rollover.mjs; scripts/kan137-staging-safety.mjs; scripts/test-kan137-staging-safety.mjs; supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql. G.1 verifierade identiska Git-objekt mot slutkandidaten för samtliga elva. Produktkod, beroenden och workflows är oförändrade relativt respektive miljöbas; KAN-147:s säkerhetsuppdateringar och KAN-148:s reparationer bevarades med E:s särskilt godkända integritetstillägg.

Migrationsversion **20261201072934**, SHA256 **1e3d75e7578d6d5e8a60bb725d27b5e8b97c156806d467b03235cfe4f501c64d**, 173 byte och LF bevarades. Alla **77 lokala versioner är unika**. Ingen SQL-körning, migrationsinstallation, DB-ändring eller historikreparation gjordes i synkroniseringen.

### Slutverifiering och publicering

- F.1:s statiska kontroller godkändes; en mindre dokumentationsavvikelse rättades i F.1.1. Därefter ordinarie regression **106/106 PASS**, TypeScript **PASS** och lokal produktionsbuild **PASS**, med godkända syntetiska processvariabler utan verkliga miljöuppgifter. D:s **8/8** isolerade säkerhetsprov och E:s positiva/negativa integritetsprov återanvändes där underlaget var oförändrat. F.2:s läsande miljökontroller och F.3:s avgränsade publiceringsplan godkändes. Inga nya tester eller externa inventeringar görs i I.
- **Staging:** 987f630168aef85adfacd38cb7da6eae20fb881d, deployment **dpl_9XG5xrNNymyvVCmKzAQ51WCjAPG8**, READY, Git staging, Preview. Ordinarie alias **sololedger-git-staging-sololedger1.vercel.app** flyttades med etablerad helper från dpl_29e7HyLEERN5YHF1mtgjWEpbUZuU; övriga alias inklusive Production bevarades. Klientkod verifierad mot **fzxqiqenqjzhlyxxpvhg**. Publika röktester **3/3 PASS**, noll skrivande anrop. Praktisk acceptans **5/5 PASS** enligt projektledarens beslut.
- **Production:** a3f335318d930abad6913ae119b4874339701d5d, deployment **dpl_j6TZEvvxMM6FbWFXieubaUXWb363**, READY, Git main, Production. **sololedger.vercel.app**, **sololedger-sololedger1.vercel.app** och **sololedger-git-main-sololedger1.vercel.app** pekade på nya deploymenten. Klientkod verifierad mot **wbaxmuvudpnkvuliicuy**, utan Staging-referens i kontrollerade filer. Publika röktester **3/3 PASS**, noll skrivande anrop/webbläsarfel. Praktisk acceptans **5/5 PASS** enligt GO för I. Stagings Git-revision, deployment, READY-status och alias var oförändrade efter H.2.
- Båda deploymenterna verifierades mot exakt SHA, Git-branch, projekt **prj_chkSdedE06ppK2PlsqdtOhZfAKpT**, team **team_0Mrj7LMvSEfpbV8y5juQ5IiL / sololedger1** och rätt miljö. De tre befintliga publika autentiseringsproven återanvändes utan inloggning eller bokföring. Ingen full regression upprepades vid publicering.

### Databasunderlag och kvarstående begränsningar

F.2:s läsande metadata visade version **20261201072934 exakt en gång per miljö**; public.is_admin(), public.enforce_domestic_sales_vat_treatment() och public.enforce_manual_equipment_purchase_redirect() fanns. Definitionerna matchade underlaget och var lika mellan miljöerna. PUBLIC EXECUTE var återkallat; direkta grants till postgres, anon, authenticated och service_role bevarade. Metadataåtkomsten saknade effektiv EXECUTE. Detta återger F.2, inte en ny DB-kontroll i I.

Staging hade **78 versioner**: alla 77 lokala plus **20261205074651 / kan145_business_report_staging_nologin**. Production hade **76**: saknade lokala **20261012123000** och **20261012153000**, med extra **20261205142326 / kan145_business_report_production_nologin**. Avvikelserna redovisades separat; **KAN-146 åtgärdades inte**. Inget automatiskt hosted migrationsflöde vid Git-publicering identifierades i F.2:s granskade integrationer/workflows; appbygget kör inga migrationer. Publiceringen krävde ingen DB-ändring. Framtida CLI-/installationsoperationer kräver separat mål-/versions-/rättighetskontroll och exakt GO. Ny fullständig installation med den återförda filen är inte provad.

- **KAN-126 In Review/pausat:** sammanhängande full appåterställning, oberoende reservåtkomst, uppmätt återställningstid och slutliga instruktioner/acceptans återstår. Föreslagna 24/36-timmarsgränser och åtta timmars återställningsmål är inte slutaccepterade. Dagens backup ersätter inte dessa prov.
- **KAN-135 In Review:** tidigare testutfall/miljöstatus behöver styrkas; bevislucka, inte identifierat driftfel. Ingen ny granskning eller Jira-ändring ingick.
- **KAN-137 In Review:** historiskt syntetiskt årsskifte godkänt inom sin omfattning. Modifierade verktyg har inte genomgått nytt fullständigt Staging-prov. Separat slutavstämning av Jessikas fullständiga 2026-underlag, verkligt årslås, övergång till 2027 och slutligt NE-underlag återstår. Releaseacceptansen ersätter inte dessa beslut.
- **KAN-146:** migrationshistorikavvikelser kvarstår utan reparation. Tidigare lint-/Stripe-/NE-begränsningar och worktree-rensningsrisk kvarstår enligt PROJECT_STATE.md och AGENTS.md. Kontrollcentrets separata avslutade 2.0.0-leverans är oförändrad.

### Backup, bevarande och nästa arbetsbas

Enligt projektledarens godkända observation **2026-12-12 kl. 19:30–19:31 svensk tid**: GitHub Actions **#49000213120 lyckad**, export- och verifieringssteg godkända, Healthchecks **Uppe** med senaste ping **17:54**, Backblaze **27 kompletta objektpar**. Ingen manuell reservkörning behövdes eller utfördes. GitHub Actions schemaläggningsförseningar är fortsatt en känd risk; dagens lyckade körning visar inte att förseningarna är lösta. Ingen schemaändring gjordes. Backupålder räknas från insamlingstid, inte ping. I återanvänder beslutet utan ny extern kontroll.

De ursprungliga 14 brancherna och åtta opublicerade commitsen bevarades. Totalt **17 lokala brancher** efter I, samtliga **16 tidigare brancher** kvar. Main flyttades med fast-forward, övriga tidigare spetsar bevarades. Källbranchernas fixtures och ignorerat material har inte raderats eller överförts generellt. Ingen worktree skapades eller togs bort. Main/Staging behåller skild historik och sina befintliga workflows; ingen bred merge eller rebase gjordes.

Framtida produktuppdrag börjar från aktuell main **a3f335318d930abad6913ae119b4874339701d5d** på egna Jira-brancher enligt AGENTS.md. Slutdokumentationen sparas endast lokalt på **codex/branch-sync-closeout**, inte som publicerad driftrevision. Ingen push, deployment, Jira-/Kontrollcenterändring eller backupschemaändring ingår i I. Manuella godkännandeförfrågningar i I: **0**.

## KAN-145 – lokal filåterföring och obligatoriskt integritetslås 2026-12-12

- D/D.1 godkändes med PASS. Verktygscheckpoint **7cfc41b9ba29c96f304b2425fed756a7d44a7e38** innehåller exakt fem KAN-137-filer och tre projektdokument; ren arbetskopia och oförändrade 14 tidigare branchspetsar verifierades. E.1:s läsande granskning godkändes med PASS.
- E.2 återförde supabase/migrations/20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql från **041ee5c8507f36a5fd581b48c8fb17752628982d**: version **20261201072934**, 173 byte, LF och SHA256 **1e3d75e7578d6d5e8a60bb725d27b5e8b97c156806d467b03235cfe4f501c64d**. SQL-innehållet är byteidentiskt. En exakt eol=lf-regel i .gitattributes bevarar filhashen vid framtida checkout. Alla 77 lokala migrationsversioner är unika.
- KAN-124:s integritetskontroll har ett obligatoriskt, hårdkodat sökvägs-/hashlås för denna enda tidigare godkända fil. Filen ingår i kraven även när den inte finns i Git-/arbetskopielistan. Ändrat SQL, tillagd kommentar eller byte till CRLF nekas; endast originalets exakta SHA256 accepteras. Inga generella tillåtelser infördes. Basrevision 6cbba7b8437d6424de408882408583054e0bd802, Git-träd, manifesthash, 351 basfiler, gamla KAN-122/124-hashar och scopes är oförändrade. Kontrollen redovisar 352 skyddade filer och separat obligatorisk migration; den gamla generella undantagslistan är fortfarande tom.
- Riktad syntaxkontroll och självtest PASS. Original accepterat; tre innehålls-/radslutsändringar, saknad migration, omdöpt migration och fel förväntad migrationshash nekade. 351 ändrade basfiler och 351 saknade basfiler nekade; 351 rena CRLF-varianter accepterade som tidigare; 351 blandade radslut och ensamt CR nekade; tio okända skyddade sökvägar nekade före innehållsläsning. Förfalskat manifest/basfilantal, förfalskad HEAD-bas och tre felaktiga äldre pins nekade. Självtestets mutationer gjordes i minnet, utan att ändra testfiler eller Git-objekt. Kontrollens läsande kodväg verifierades fortsatt.
- Tidigare godkända SQL-/ACL-/historikprov från 4F.5B–D återanvändes. Ingen ny SQL, inte ens lokalt; inga DB-anslutningar, historikändringar, KAN-146-åtgärder, Jira-/Kontrollcenterändringar, full regression, commit eller publicering. Vid E.2:s slut var ändringarna en lokal kandidat i väntan på godkännande. E.3 har därefter genomförts och godkänts: commit **c3491a93b13fc448a879d6f31e7ac42ff542b298**, exakt fem godkända filer, migrationshash kontrollerad direkt ur Git, ren arbetskopia och oförändrade 14 tidigare branchspetsar. Nuvarande live-status är inte verifierad på nytt.
- Framtida Git-återföring är inte tillstånd för SQL-omkörning. Vid ny isolerad installation kommer migrationskedjan att inkludera filen; ett nytt fullständigt installationsprov är inte gjort i E.2. Repositoryts ordinarie appbygge kör ingen migration. KAN-126:s manuellt startade isolerade replay-workflow inkluderar filen vid framtida körning; inget sådant prov startades. Externa integrationsinställningar är inte granskade. Inför hosted CLI-operationer krävs separat mål-/versions-/rättighetskontroll och godkänd exakt åtgärd; ingen historikreparation eller KAN-146-hantering följer automatiskt av filåterföringen.

## KAN-137 – lokal verktygsöverföring 2026-12-12

- Steg C/C.1 godkändes med PASS. Lokal dokumentationscommit `7c10656a02f00e7b81c76f9d9f0289b548d19603` innehåller endast AGENTS.md, PROJECT_STATE.md och PROJECT_ARCHIVE.md; ren arbetskopia och samtliga 14 tidigare branchspetsar verifierades efter commit.
- D överförde scripts/kan137-staging-session.mjs, scripts/kan137-staging-rollover.mjs, scripts/kan137-staging-safety.mjs och scripts/test-kan137-staging-safety.mjs byteidentiskt från `8a65221da6e7c785c1bc900c0ea0d2e042a3ae76`. Körinstruktionen docs/KAN-137-STAGING-REGRESSION.md överfördes med aktuell proveniens och hänvisning till bevarat historiskt testkvitto. Inga historiska fixtures behövdes; syntetiska PDF-underlag genereras av köraren.
- Produktkoden och Edge-funktionerna är oförändrade sedan källrevisionen. KAN-148:s samtliga sju reparerade testskript är oförändrade. Esbuild och Playwright kan lösas med befintliga installerade paket; inga beroendefiler eller funktionella verktygsändringar behövdes.
- Fyra Node-syntaxkontroller och åtta av åtta syntetiska säkerhetsprov PASS. Säkerhetssviten kördes i samma Node-process med nätverk och underprocesser blockerade, filskrivning nekad genom Node-behörigheter och en processmiljö utan tjänstekonfiguration. Noll transportförsök. Ingen browser eller databas användes. Positiva/negativa prov täcker projekt/deployment/commit, ägaridentitet, nätverksfilter, adminskydd, fullständiga räknare, oberoende förhandsvisning, bevarat kvitto/original, A före B, noll rester samt stopp vid ändrat underlag, diskfel eller osäkert utfall.
- Säkerhetsspärrar och assertions är oförändrade genom byteidentisk överföring. Inget Staging-/Production-anrop, migrationshantering, Jira-/Kontrollcenterändring, full regression, commit eller publicering i D. Vid D:s slut inväntade verktyg/dokumentändringarna godkännande före commit. D.1 har därefter genomförts och godkänts i **7cfc41b9ba29c96f304b2425fed756a7d44a7e38**. Ett fullständigt Staging-prov med modifierade verktyg återstår och kräver separat GO; historiskt PASS gäller fortsatt endast den genomförda körningen.

## Branchsynkronisering och Jira-städning – 2026-12-12

- Projektledaren godkände steg A och B med PASS. A inventerade 14 brancher och åtta opublicerade commits. Main/Staging har olika historik men identiska produkt-, test-, beroende- och migrationsfiler; skillnaden i publicerade träd gäller två workflows samt KAN-9-dokumentation som bara finns på main. KAN-137:s datumfix och KAN-144/147/148:s publicerade ändringar har motsvarande patchar med olika commit-ID. KAN-143:s dokumentation har identiska tillagda rader; KAN-9:s samlade produktinnehåll matchar mellan miljöerna. Ingen bred sammanslagning är beslutad.
- B uppdaterade lokal main genom strikt fast-forward från `a7d12a8f6a6b5f1d0862645787b229c3aea04477` till `8ca933c13e319acdf4e3d90a35de4156649f9b22` och skapade `codex/branch-sync-base` exakt där. Alla 14 tidigare brancher finns kvar, totalt 15. Övriga 13 branchspetsar och alla åtta opublicerade commits är bevarade; tidigare main är förfader. För 25 258 ignorerade filer matchade namn, storlek och ändringstid före/efter, utan innehållsläsning. Arbetskopian var ren efter B. KAN-147:s låsfil och KAN-148:s sju testskript verifierades mot publicerade commits utan nya regressionstester.
- Tidigare Git-statusfel kunde inte reproduceras i A; kontrollen av historikens sammanhängande objekt passerade. Tidigare felorsak är okänd. Manuella godkännandeförfrågningar rapporterades som noll i A/B; interna eskaleringar är en separat sak.
- Dagens redan genomförda Jira-städning återlästes i C: [KAN-44 Done, kommentar 11765](https://sololedger.atlassian.net/browse/KAN-44?focusedCommentId=11765) är dubblett av KAN-45; genomfört och publicerat där. [KAN-120 To Do, kommentar 11766](https://sololedger.atlassian.net/browse/KAN-120?focusedCommentId=11766): CODEX_ACCOUNT_SETUP.md och CODEX_ACCOUNT_HANDOFF.md hittades inte i tidigare granskad arbetskopia/historik; leverans ej verifierad. Framtida guide ska passa aktuellt arbetssätt och Kontrollcentrets AI-kontext. [KAN-135 In Review, kommentar 11767](https://sololedger.atlassian.net/browse/KAN-135?focusedCommentId=11767): migration `20261108161158_kan135_auth_profile_trigger.sql` och testkod identifierade i `33d127c11b693025ae0e42900b83e06a9eda542b`; tidigare testutfall och miljöstatus behöver styrkas. Bevislucka, inte konstaterat driftfel. KAN-126:s syntetiska återställningsprov är separat. Inga Jira-ändringar i C.

## KAN-144 – slutverifiering och avslut 2026-12-08

- [KAN-144, slutkommentar 11763](https://sololedger.atlassian.net/browse/KAN-144?focusedCommentId=11763) är Done med resolution Done, återläst 12 december. Projektledaren godkände PASS inom verifierad omfattning. Den äldre pausstatusen 26 november nedan är historik.
- Schemalagda npm security audit-körningar 30 november och [7 december, körning 2](https://github.com/sololedger/sololedger/actions/runs/47872762335) lyckades. Den senare granskade äldre `006830b3b3e9a52ffcc1c968c0974c2779767c7b` före KAN-147: ett Critical och ett High i utvecklingsberoenden, noll produktionsfynd. Success följde produktionsgränsen och innebar inte noll totalt.
- KAN-147 rättade fynden och gav noll totalt/produktion i godkänd audit. Dependabot hade noll öppna och en stängd varning vid slutverifieringen. KAN-148 gav 106/106 PASS. Tidigare accepterade begränsningar behölls. Avslutet gjorde inga nya tester, kod-/dokumentationsändringar, commits, pushar, deploymenter eller DB-ändringar. Samtliga brancher och commits bevarades.

## KAN-145 – separat Kontrollcenter 2.0.0 avslutat 2026-12-07

- [KAN-145, slutkommentar 11758](https://sololedger.atlassian.net/browse/KAN-145?focusedCommentId=11758) är Done med resolution Done, återläst 12 december. Kontrollcentret är en fristående lokal leverans, inte en SoloLedger-produktrelease eller del av branchsynkroniseringen. Alla åtta beslutade etapper godkändes: inventering/design; lokal grund/snapshotlagring; kod/Git; databaskarta/miljöjämförelse; drift/backup/design/systemkarta/nyckelguider; Användare/Bokföringshälsa; Projekt/säkerhet/AI-kontext/Offline; slutkontroll/återställning/dokumentation/version/checkpoint/USB-backup.
- Slutlig checkpoint i dess separata repo: `2583475b96a6067e39015d38b41adc54ed69a7ad`, main, ren arbetskopia, ingen remote och Git fsck PASS enligt slutkvittot. Version 2.0.0 utan beroendeändring. Kontrollcentrets arbetskopia har inte inspekterats eller ändrats i C.
- Etapp 7F: 190/190 Node, 57/57 genomförda Playwright, 10/10 PowerShell PASS; ett historiskt signerat Staging-prov omkördes inte, accepterat. 8B: produktägaracceptans 13/13 PASS och verklig AI-överlämning granskad. 8C: isolerad återställning av kod, Git, offlineinstallation, byggning och syntetisk observation PASS. 8D: TypeScript, båda byggmål, 5/5 demoprov, version och dokumentlänkar PASS; ingen separat visuell omkörning.
- USB-backup 7 december: 1 331 filer, 10 859 235 byte, varav program/Git 1 152 filer och lokal lagring 179. Filnamn, antal, byte, SHA-256, HEAD och Git-integritet verifierades. Inga autentiseringsuppgifter exporterades. Ny daterad kopia efter godkända förändringar; extra observationsbackup frivillig. Ingen veckorutin, Backblaze-kopia eller automatisk backup för Kontrollcentret.
- Begränsningar: React Flow-varning accepterad; Vercel och avancerad Supabase-rotation pausade; Jira Free garanterar inte projektisolering, insamlingen är KAN-avgränsad. Tidigare käll-/täckningsbegränsningar gäller. Verkligt datorbyte och DPAPI-återetablering är inte provade. AI-export kompletterar projektens dokument och utgör aldrig ett GO. Etapp 9 kräver separat beslut. Inga ändringar av SoloLedger, andra projekt, Staging eller Production ingick i slutleveransen.

## KAN-126 – godkända delmilstolpar november 2026

Detta avsnitt bevarar avslutade delverifieringar, inte ett avslutat KAN-126. Aktiv plan, kvarvarande acceptans och beslutet 8 december att senarelägga praktiska prov finns i [PROJECT_STATE.md](PROJECT_STATE.md#kan-126--återställningsplan-och-planerad-paus-2026-12-08). Produktmålet och prioriteringsreglerna i AGENTS.md gäller.

- **1 november, Jira-kommentar 11695:** portabel age-krypterad Production-backup, DB/Auth, Storage-metadata och 16 filer; komponent-/migrations-/filhashar och full dumpavkodning PASS. Lokal och USB-kopia identiska. Pontus bekräftade nyckelbilagan i USB-kopian av KeePass. Detta bevisar integritet/kopiering, inte öppning från annan dator/profil eller oberoende reservåtkomst.
- **15 november, kommentar 11732:** bevarad isolerad recovery `kan126-recovery-20261112-a91f`, slutkvitto `C:/SoloLedger/KAN-126-local-test/recovery-20261112-a91f/finish-preserved-report.json`, återläst i steg A. TECHNICAL_PASS: 39 tabeller utan dataavvikelse, sekvenser oförändrade, tre semantiskt likvärdiga constraints, fem lokalt återgivna PUBLIC EXECUTE-grants, 17 filer, 33 filreferenser utan saknad/ägaravvikelse och RLS för två aktörer/fyra tabeller. Åtta containrar stoppade; resurser/historik bevarade. `appFlows=NOT_RUN`. Detta var teknisk återställning av verkligt Production-arkiv, inte full appacceptans eller det återstående sammanhängande syntetiska provet.
- **25 november, kommentar 11741:** projektledaren godkände driftuppföljningen 16–25 november, verifierad backup till B2 10/10 dygn. GitHub-förseningar accepterades tills vidare; GitHub Actions/B2 behölls, Cloudflare pausades. Pontus hade ändrat Healthchecks tolerans till 12 timmar. Driftbeslutet ersätter äldre noteringar om inaktivt schema, men är inte slutacceptans av hela ärendet.
- **Källor och återanvändning:** [KAN-126 med beslut och bevisreferenser](https://sololedger.atlassian.net/browse/KAN-126), backuprepots `docs/KAN126-PRODUCTION-AUTOMATION.md`, `docs/KAN-126-production-execution-runbook.md` och `docs/KAN-126-integrated-supabase-restore-acceptance.md`. Instruktionerna innehåller historiska lägen och måste sammanställas innan de kan slutaccepteras. Äldre DPAPI-prov 26 oktober är avgränsad historik enligt befintligt STATE, inte bevis på portabel full återställning. Tidigare relevanta resultat ska återanvändas utan omotiverat nytt fullständigt Production-återställningsprov.

## KAN-148 – regression återställd och publicerad 2026-12-08

### Avgränsning och verifierade grundorsaker

KAN-147 hade 100/106 godkända testkommandon och sex reproducerade historiska begränsningar. KAN-148 återställde provens funktion utan ändring av applikationskod, bokförings-/moms-/NE-logik, databaser eller säkerhetsinställningar. Sju testrelaterade filer ändrades; det sjunde felet blev synligt först efter att integritetsspärren åter fungerade. Tidigare underkända/blockerade körningar behålls som historik, inte som godkända fullständiga prov.

| Fil under scripts/ | Grundorsak och godkänd korrigering | Bevarad verifiering/säkerhet |
|---|---|---|
| check-kan124-product-integrity.mjs | Föråldrad referens från de30bf7 plus gamla undantag avvisade senare godkänd produktkod. Hela skillnaden granskades: 35 ändrade och 30 tillagda filer jämfört med gamla Git-trädet; efter gamla tillåtelser 31 ändringar och 26 tillägg. Windows-CRLF gav också avvikande råhashar för KAN-122/124. Referensen låstes till uttryckligen godkänd Production-bas; tillåtelselistan tömdes. Endast exakta Git-bytes eller fullständig LF→CRLF-konvertering accepteras. | Samma skyddade sökområden; okända filer avvisas före läsning; ändrade/saknade filer och förfalskad referens nekas. Ingen automatisk godkänning av HEAD/arbetskopia. KAN-122/124:s fasta innehållslås bevarade. |
| test-annual-tax.mjs | Syntetisk guard saknade verifyProfileWrite. Ägarkontrollerad syntetisk export tillagd. En nyare historikimport nådde riktig Supabase-klient och gav process is not defined i browserfixturen; all sådan klientåtkomst spärrades i testgränsen. Kompaktkortets texter uppdaterades; värderingsdatum verifieras nu i detaljerat underlag även efter rapportårbyte. | Sparade årsprocenter/belopp, uttrycklig sparning, osparat utkast, ommontering, andra år/klienter, konflikt-/spar-/läsfel, sena svar, ägarbyte och NE-isolering kvar. Inga verkliga transporter; oväntade nätverksförsök underkänns. |
| test-withdrawal-guidance.mjs | Äldre text efter KAN-133 och förklaring flyttad från kompaktkortet. Öppnar Beräkning och underlag och verifierar att ingen skattekontokredit/finansiering tillgodoräknas utan avstämning. | Okänt är inte noll, 21 kr, exakta skattefält, sparspärrar, pausade utkast, FAQ-retur, inaktuella revisioner och ägarbyte kvar; fyra skärmbredder PASS. |
| test-auth-focus.mjs | page.setContent gav origin utan fungerande localStorage; isolerad .invalid-origin infördes. Efter KAN-133 ersattes dashboardmodalen av Säkert uttag-sidan; testet följer nu det verkliga buffertformuläret. | Installerad Auth-SDK:s synlighetsåterställning, samma ägares utkast, förnyad validering, inga onödiga omläsningar, skrivspärr under validering, identitetsändring, A→B/sena svar, utloggning och nekad profil kvar på 1280/390. Inga sparningar eller oväntade nätverksförsök. |
| test-ne-declaration-guide.mjs | Exakt rubriklokator var föråldrad efter KAN-115; ändrad till Vägledning – från NE-underlag till deklaration. | 18 scenarier med normalläge/avvikelse/import-zero, låst/öppet år och tre bredder; identiska R-/B-belopp/låsvillkor, fem steg, kontextbyte, tangentbord och läsfel. Noll nätverk/skrivningar/sidfel. |
| test-ui-round.mjs | Bred textfältsselektor träffade två fält. Väljer nu fältet i den behållare vars synliga etikett är Beskrivning. | Moms-/profilmatris, insättnings-ID:n/favoriter, osäkra underlag, datumvalidering, fakturabelopp, record/settle, återföring och layout på 1440/390 kvar. Inga fjärranrop. |
| test-ne-ux.mjs | Arkivstängning återställer fokus via requestAnimationFrame. Nästa automatiserade Enter kunde hinna fokusera genvägen innan den väntande återställningen flyttade fokus till arkivknappen. Kontrollerad schemaläggning reproducerade detta; efter avslutad återställning fungerade genvägen. Testet inväntar nu fokuserad Spara NE-underlag efter sista Stäng, före nästa genväg. | Ingen fast väntetid eller borttagen fokusassertion. Ursprunglig rapport-/låsjämförelse, alla 32 granskningsgrupper, tangentbord, arkiv/replay, export/utskrift, ägarisolering och sena svar på fem bredder kvar. Inget applikationsfel påvisat. |

Integritetsreferensens fasta värden:

- Production-bas: `6cbba7b8437d6424de408882408583054e0bd802` (inte senare HEAD eller arbetskopia).
- Git-träd: `54322902b8359a43af7b9e723b25ef408ea452d2`.
- Manifestets 351 filer, SHA-256: `7f9739eca9f2f11b4f88c392976484d211f782d0810964c582c0d148a4c478a6` över Git-sorterade poster `sökväg + NUL + filens SHA-256 + LF`.
- KAN-122 SHA-256: `ccea0bda6cad36470d81a1dfcf8613933eaf2c123525240ec5970863b0cf01de`; KAN-124: `b7bef556583827457303d6a129e0c618ef2de984378645b7e38d03f2d97d5e90`.
- Positiva/negativa prov i minnet: exakta Git-bytes och rena CRLF-varianter godkända för 351 filer; ändrat och saknat innehåll, blandade radslut och extra ensamt CR nekade för samtliga 351. Tio okända sökvägar nekades före läsning. Förfalskad referens, ändrat filantal samt fel revision/träd/manifest nekades. Tom tillåtelselista och läsande kontroll verifierade.

### Resultat och reproducerbart lokalt bygge

- Första steg C stoppade efter 2 av 106 kommandon (1 PASS, 1 fokusfel); 104 nåddes inte. Samtidigt startat bygge kompilerade men stoppade vid /api/checkout med supabaseKey is required. Dessa resultat räknades inte om till PASS. C.1 fastställde fokusorsaken och att KAN-147:s godkända bygge hade tillfälliga syntetiska processvärden som inte satts i C.
- Efter separat GO passerade riktat NE UX på fem bredder och **hela ordinarie npm run test:regression: 106/106 testkommandon, 0 FAIL och 0 överhoppade**. Alla tidigare blockerade prov nåddes. De två Node-testblocken rapporterade 81 + 52 PASS, 0 FAIL/skip/todo. Lokala publika browserprov 3/3 PASS. TypeScript PASS från C återanvändes enligt GO; även C.2-byggets interna TypeScript passerade. Produktionsbygge PASS.
- Nedanstående är exakt den syntetiska byggkonfigurationen från C.1. Kör i en **separat PowerShell-process** i produktkopians rot; inga .env-filer ändras. Processvärdena har företräde framför lokala miljöfiler. Inga verkliga Supabase-/Stripe-nycklar hämtas/används. Supabase-adressen går till lokal avvisad port 1; detta är en byggkontroll, inte en driftkonfiguration. Starta inte en tjänst eller skicka API-anrop med dessa värden.

```powershell
pwsh -NoProfile -Command {
  $env:NEXT_PUBLIC_SUPABASE_URL='http://127.0.0.1:1'
  $env:NEXT_PUBLIC_SUPABASE_ANON_KEY='synthetic-local-anon-not-a-secret'
  $env:SUPABASE_SERVICE_ROLE_KEY='synthetic-local-service-not-a-secret'
  $env:STRIPE_SECRET_KEY='sk_test_synthetic'
  $env:STRIPE_PRICE_ID='price_synthetic'
  $env:STRIPE_WEBHOOK_SECRET='whsec_synthetic'
  $env:NEXT_PUBLIC_SITE_URL='http://127.0.0.1:31947'
  $env:NEXT_TELEMETRY_DISABLED='1'
  npm run build
  exit $LASTEXITCODE
}
```

Byggprocessen avslutades efteråt. Regressionens lokala browserprov använde också syntetiska tjänstevärden, 127.0.0.1:31947, befintlig Playwright och avstängda skriv-E2E. Ingen kunddata/DB användes. Next.js uppdaterade automatiskt sitt markerade block i AGENTS.md under lokal serverstart; endast denna verifierade genererade skillnad återställdes. Projektreglerna bevarades; AGENTS.md ingick inte i produktcommiten.

### Publicering, acceptans och bevis

- Lokal/Production-commit: `8ca933c13e319acdf4e3d90a35de4156649f9b22`, direkt ovanpå godkänd `6cbba7b8437d6424de408882408583054e0bd802`, på bevarad `codex/KAN-148-regression-repair`. Endast de sju testfilerna; ingen app-/DB-diff.
- Staging fick endast samma commit via cherry-pick: `68c5ad643adae160d5ebefe007527ba5e09759ce`, från `92eb208d3c75037aa45f98b8e095bf641e332496`, bevarad branch `codex/KAN-148-staging-regression`. Alla sju filers innehåll identiskt med Production-kandidaten. Tidigare grenskillnader i dokumentation/workflows bevarades; ingen bred sammanslagning eller force-push.
- Staging `dpl_29e7HyLEERN5YHF1mtgjWEpbUZuU` READY, staging/Git/vanlig Preview/rätt projekt och team verifierade. Ordinarie alias `sololedger-git-staging-sololedger1.vercel.app` korrigerades med godkänd aliashelper från `dpl_34TSvkR2tZrELzfnBt7RbR5Xu1Vh` till nya deploymenten. Övriga alias oförändrade. Klienten verifierade endast Supabase Staging `fzxqiqenqjzhlyxxpvhg`. Publika UI-prov 3/3 PASS. Första extra nätverkskontrollen reagerade på Preview-toolbarens feedback.js; den identifierades och förblev blockerad. Inga andra externa försök eller skrivförsök accepterades. Produktägarens praktiska Staging-acceptans och projektledarens D.2-godkännande PASS.
- Production publicerades efter separat GO med normal fast-forward-push endast till main, exakt `8ca933c13e319acdf4e3d90a35de4156649f9b22`. Vercel `dpl_77KgWBmQyCrtb1arckPWFgq1rV4p` READY, main/Git/Production/rätt projekt och team verifierade. Ordinarie alias `sololedger.vercel.app` korrekt. Tio levererade klientfiler verifierade endast Supabase Production `wbaxmuvudpnkvuliicuy`, utan Staging-referens. Befintliga publika UI-prov 3/3 PASS utan sidfel, oväntade nätverksförsök, inloggning eller skrivning. Staging-revision, deployment, alias och tio klientfiler var oförändrade före/efter. Produktägarens praktiska Production-acceptans och projektledarens D.3-godkännande PASS.
- Korta projektspecifika OIDC-token användes endast i processminnet för skyddad Preview. Browserkontexterna var utloggade och fick bara göra GET mot exakt testad origin; övriga anrop blockerades. Inga inspelningar av autentisering, nyckelvärden eller kunduppgifter sparades. Inga DB-migrationer, kunddataändringar, Vercel-/miljö- eller säkerhetsinställningsändringar ingick.
- Sanerade lokala, Git-ignorerade bevis i `coverage/`: `kan148-c2-regression.log`, `kan148-c2-build.log`, `kan148-c2-ne-ux/result.json`, `kan148-d2-before.json`, `kan148-d2-alias.json`, `kan148-d2-verification.json`, `kan148-d3-before.json`, `kan148-d3-verification.json`. Äldre C-fellogg och C.1-diagnostik bevaras. Bevisen ligger lokalt och är inte automatiskt del av en Git-checkpoint.

### Arbetsmiljö, begränsningar och avslut

Produktägaren rapporterar **noll manuella godkännanden sedan övergången till den dedikerade Codex-vyn, med bibehållet sandboxskydd**. Uppgiften är produktägarens observation och ska inte förväxlas med frånvaro av interna verktygseskaleringar. Sandboxens skrivskydd för .git och separata Git-/nätverksgodkännanden gällde fortsatt; säkerhetsinställningarna ändrades inte inom KAN-148. Den äldre observationen om 5–6 förfrågningar under KAN-144 behålls som historik.

Historiska lintanmärkningar ligger fortsatt utanför KAN-148 (tidigare verifierade 59 fel och 5 varningar). KAN-144 och andra öppna uppdrag ändras inte. Full säker regression avser den ordinarie säkra svitens omfattning; inget nytt live-DB-/kunddataprov ingick.

Dokumentationsavslutet utgår från `codex/KAN-147-documentation` på `bd4f40fb96c47c855cc7764853fcb95058b60008`, på separat lokal `codex/KAN-148-documentation`. Tidigare opublicerat underlag och samtliga brancher/commits bevaras. Denna dokumentationsbranch innehåller äldre opublicerat arbete och får inte användas som produktpushkälla. Endast PROJECT_STATE.md/PROJECT_ARCHIVE.md ändras i steg E. Ingen ny testkörning, push, deployment, DB- eller säkerhetsändring i E. [Jira KAN-148](https://sololedger.atlassian.net/browse/KAN-148?focusedCommentId=11762) är verifierat Done med resolution Done och slutkommentar **11762** efter uttryckligt GO. Övriga Jira-ärenden lämnades orörda. Vid denna historiska checkpoint återstod projektledarens slutgodkännande av steg E. Dokumentationen samordnades senare i branchsynkronisering steg C och sparades genom godkänd C.1 i **7c10656a02f00e7b81c76f9d9f0289b548d19603**.

## KAN-147 – riktad säkerhetsuppdatering 2026-12-07

- Ursprungliga npm-fynd: 1 Critical och 1 High, inga i produktionsurvalet. Indirekta utvecklingsberoenden: cross-spawn via ESLint 7.0.6 → 7.1.2; minimatch via eslint-config-next/typescript-eslint 11.0.1 → 11.0.10; @isaacs/nonrecursive-glob-match 1.1.0. Versionsavvikelsen godkändes i B.1. Endast riktad package-lock.json-diff, inga overrides eller ändringar av produktionsberoenden. Låsfil SHA-256 `36DE6D23F43252FC58EDBFDD9923DBF7FA0E1726A1E6BACE588210DB849BB478`. npm audit totalt och omit-dev: 0 fynd vid godkänd verifiering.
- Basrevision Production `006830b3b3e9a52ffcc1c968c0974c2779767c7b`. Lokal säkerhetscommit och publicerad main `6cbba7b8437d6424de408882408583054e0bd802`. Separat Staging-commit `92eb208d3c75037aa45f98b8e095bf641e332496` från tidigare Staging `87b892d4f97cdb7c404fc8e524e92c76ba6697cb`. Normala pushar utan force; tidigare Staging-arbete bevarat och exkluderat från Production.
- Reproducerbar installation, TypeScript, Windows-kontroller och produktionsbyggning PASS. ESLint 59 fel och 5 varningar, identiska med ursprunglig bas avseende filer, regler, allvarlighetsgrad och anmärkningar. 100/106 regressionstestkommandon PASS. Sex begränsningar reproducerades mot ursprunglig bas med originalberoenden och accepterades uttryckligen; inga nya regressioner identifierades inom verifierad omfattning. Proven är inte fullständiga funktionstest där de stoppats.
- Historiska begränsningar (se [KAN-148](https://sololedger.atlassian.net/browse/KAN-148)): KAN-124-integritetskontroll blockerar CorrectionBlockedDialog.tsx som ny skyddad fil; test-annual-tax.mjs saknar verifyProfileWrite i syntetisk guard; test-withdrawal-guidance.mjs har äldre textkrav efter KAN-133; test-auth-focus.mjs nekas localStorage i page.setContent-miljö; test-ne-declaration-guide.mjs har äldre exakt rubrik efter KAN-115; test-ui-round.mjs har tvetydig textfältsselektor. Det då beslutade uppdraget slutfördes senare i KAN-148 utan att försvaga säkerhetskontroller. Befintliga lintproblem kvarstår.
- Staging: `dpl_34TSvkR2tZrELzfnBt7RbR5Xu1Vh` READY, fast alias sololedger-git-staging-sololedger1.vercel.app, Supabase fzxqiqenqjzhlyxxpvhg. Production: `dpl_7npN6Ni7GcJt75iLsRTdZJmXu3CF` READY, alias sololedger.vercel.app, Supabase wbaxmuvudpnkvuliicuy. Båda exakta Git-revisioner verifierade. Staging oförändrad vid Production-publiceringen. Publika röktester 3/3 per miljö; Pontus praktiska inloggning och acceptans i båda miljöerna PASS.
- D.1: Vercel API utelämnade value för den sensitive-klassificerade NEXT_PUBLIC_SUPABASE_URL. Den tidigare direkta jämförelsen gav därför falskt Production URL mismatch. Rätt metod när API-värdet saknas: verifiera deploymentidentitet, Git-revision, READY och alias; läs levererad HTML och publika JavaScript, kontrollera exakt förväntad Supabase-adress och avsaknad av motsatt miljö. Föregående Production `dpl_FZsha7SdN2VTCDNPLSqVs5eLL5Vs`, ny Production och fast alias vardera tio klientfiler: rätt Production-adress, ingen Staging-referens; aliasets filer identiska med nya deploymentens. Inga nyckelvärden eller serverkonfigurationens hemliga värden verifierades. Tre publika Production-prov PASS (hjälplänk, inloggningsvy, växling registrering/återställning), externa och icke-GET-anrop blockerade. Ingen miljöändring eller rollback.
- Dependabot efterkontroll 2026-12-07: 0 öppna och 1 stängd, senaste kontroll 20:16 svensk tid. Tidigare High-varning vid push kvarstod inte som öppen. Ingen manuell avfärdning. npm audit-resultaten återanvändes; ingen ny testkörning under slutdokumentationen.
- Jira KAN-147 Done, slutkommentar 11761. KAN-144 och KAN-148 oförändrade. Ingen databasändring, ytterligare paketuppdatering eller push i slutsteget. Dokumentationsgren från den senaste lokala checkpointen 041ee5c, inte en publiceringskandidat.

## KAN-145 – 4F.5D godkännande och lokal checkpoint 2026-12-01

Projektledaren godkände de isolerade ACL-proven, Staging med 77 matchande versioner, Production med 75 versioner och de riktade historikregistreringarna av KAN-123 och KAN-145. Funktionsdefinitioner, ACL och övriga jämförda kataloger bevarades. CLI-rollavvikelsen accepterades i det verifierade Staging-läget med passerad lösenordsgiltighet och noll sessioner. Rollen ska lämnas orörd.

Kontrollcentrets godkända åtkomstmodell för metadata kräver att dess metadataroller saknar effektiv `EXECUTE` på `public.is_admin()`, `public.enforce_domestic_sales_vat_treatment()` och `public.enforce_manual_equipment_purchase_redirect()`. Migration `20261201072934` versionshanterar återkallelserna från `PUBLIC` och bevarar de tolv direkta approllstilldelningarna. Vid nya eller återskapade funktioner ska behörigheterna verifieras enligt [AGENTS.md](AGENTS.md). 4F.5D är slutdokumentation och lokal checkpoint. Verifieringsresultaten för Staging och Production kommer från 4F.5B–C.

## KAN-145 – 4F.5C Production-synkronisering 2026-12-01

- Arbetskopian `codex/KAN-137-staging-closeout` låg kvar på `8a65221da6e7c785c1bc900c0ea0d2e042a3ae76`. Full Git-status visade endast den förväntade KAN-145-migrationen och föregående dokumentationsändringar. Indexet var rent. Migrationens SHA-256 matchade `1e3d75e7578d6d5e8a60bb725d27b5e8b97c156806d467b03235cfe4f501c64d`.
- Staging var aktivt och hade exakt samma 77 versioner som lokalt. Samtliga tre PUBLIC EXECUTE-återkallelser och tolv direkta approllstilldelningar kvarstod. `cli_login_postgres` har LOGIN och NOINHERIT. Lösenordets giltighet upphörde 1 december kl. 08.38.01 svensk tid. Noll sessioner. Rollen saknar egna SUPERUSER-, CREATEROLE-, CREATEDB-, REPLICATION- och BYPASSRLS-attribut. Den är medlem i `postgres` utan ADMIN eller INHERIT, med rätt att växla till `postgres` via SET ROLE i en etablerad session. Ingen medlem i CLI-rollen observerades. Det kvarvarande katalogobjektet och den tidsbegränsade autentiseringen stämmer med Supabases dokumenterade livscykel. Avvikelsen bedöms acceptabel i observerat Staging-läge och rollen lämnades orörd. [Supabase CLI-roll](https://supabase.com/kb/troubleshooting/permission-denied-when-deleting-the-cli_login_postgres-role-808bae)
- Production identifierades via kontrollplanet och projektets direkta databashost. Före körningen fanns 73 versioner. KAN-145 hade noll PUBLIC EXECUTE-poster och exakt tolv direkta EXECUTE-tilldelningar till `postgres`, `anon`, `authenticated` och `service_role`. För KAN-123 saknade PUBLIC och `anon` EXECUTE på `public.get_next_ver_nr(uuid)`. `postgres`, `authenticated` och `service_role` hade fortsatt direkt och effektiv EXECUTE. Definitionsavtrycken för alla fyra funktioner matchade Staging.
- Supabase CLI 3.4.0 verifierades först med `migration list` via en direkt TLS-anslutning över den etablerade Production-rutten med befintlig lokal `PGPASSFILE`. Samma väg användes för `migration repair 20261103090840 20261201072934 --status applied --remote=<verifierad-direkt-URL> --yes`. CLI initierade ingen inloggningsroll. Två och endast två historikposter tillkom, vilket gav 75 versioner. Alla 73 tidigare poster matchade före och efter, liksom funktionsdefinitioner och ACL, roller och medlemskap, RLS-policyer, scheman, tabeller, kolumner, index, constraints, triggers och standardrättigheter. Migrationsfilernas SQL kördes inte. [Supabase migrationshistorik](https://supabase.com/docs/guides/deployment/database-migrations)
- Vid separat återställnings-GO, verifiera samma Production-mål och använd samma befintliga `PGPASSFILE` med den verifierade direkta Production-URL:en och `sslmode=require`. KAN-123 avregistreras med `supabase migration repair 20261103090840 --status reverted --remote=<verifierad-direkt-URL> --yes`. KAN-145 avregistreras med `supabase migration repair 20261201072934 --status reverted --remote=<verifierad-direkt-URL> --yes`. Kör endast kommandot för den godkända posten och kontrollera att just den försvann, att övriga poster är oförändrade och att ACL och katalogavtryck kvarstår. [Supabase CLI-referens](https://supabase.com/docs/reference/cli/supabase-migration-repair)

### Underlag för separat Jira-ärende om KAN-62

Production saknar fortfarande `20261012123000` (`fixed_asset_gross_vat_rate`) och `20261012153000` (`fixed_asset_group_locking`). De är de enda återstående skillnaderna mot lokal och Staging-historik. Den tidigare läsande 4F.5B-utredningen fann att de äldre definitionerna av `public.book_fixed_asset_acquisition_atomic_unchecked_kan54(jsonb)` ersatts. Momshärledning och grupplåsning finns kvar i senare form. Dagens funktion följer `20261020233000_kan62_rule_contract.sql` och tillägget för avskrivningsunderlag i `20261021120000_inventory_k1_depreciation_contract.sql`, båda registrerade i Production. Senare definitioner ska bevaras. Ärendet behöver ett uttryckligt beslut om historikstatus för ersatta migrationer, med jämförelse mot de senare registrerade versionerna och dokumentation av den förväntade differensen. Återkör ingen äldre SQL. De två posterna registrerades inte och blockerar inte Kontrollcentrets etapp 4.

Två engångsgodkännanden användes, ett för den läsande direktkontrollen och ett för riktad Production-reparation. Ingen ytterligare Staging-ändring, kundradsläsning, commit, push, deployment eller Jira-ändring.

## KAN-145 – 4F.5B ACL-migration och Staging-historik 2026-12-01

- Arbetskopian var ren på `codex/KAN-137-staging-closeout`, HEAD `8a65221da6e7c785c1bc900c0ea0d2e042a3ae76`. Supabase CLI 3.4.0 skapade `20261201072934_kan145_revoke_public_execute_metadata_dependencies.sql`. SHA-256 `1e3d75e7578d6d5e8a60bb725d27b5e8b97c156806d467b03235cfe4f501c64d`. En atomär `REVOKE ... FROM PUBLIC RESTRICT`-sats omfattar `public.is_admin()`, `public.enforce_domestic_sales_vat_treatment()` och `public.enforce_manual_equipment_purchase_redirect()`.
- Lokalt verifierades PostgreSQL 17 i den isolerade syntetiska testdatabasen efter kontroll av databasidentitet och unik syntetmarkör. Det första provet stoppades av att databasen hade tre direkta tilldelningar. I det andra provet återskapades tre PUBLIC-poster och exakt tolv direkta tilldelningar i en transaktion med `ROLLBACK`. Migrationsfilens första körning tog bort alla tre PUBLIC-poster och bevarade de tolv direkta tilldelningarna samt fullständiga funktionsdefinitioner. Upprepad tillämpning gav samma resultat.
- Kontrollplanet bekräftade att SoloLedger Staging var aktivt. Före körning matchade alla 76 tidigare lokala versionsnummer, och hela den avsedda ACL-effekten fanns redan. `supabase migration repair 20261201072934 --status applied --remote=<verifierat-Staging-mål> --yes` lade till exakt en historikpost utan att köra migrationens SQL. Efteråt matchade alla 77 versionsnummer och de 76 tidigare historikposternas fingeravtryck. Katalogkontrollen bekräftade noll PUBLIC-poster, tolv direkta tilldelningar till `postgres`, `anon`, `authenticated` och `service_role`, oförändrade funktionsdefinitioner och fortsatt nekad EXECUTE för metadatarollen. Katalogavtryck för funktioner, tabeller, kolumner, scheman, constraints, index, triggers, RLS-policyer, standardrättigheter och rollmedlemskap matchade. Inga kundrader lästes.
- CLI rapporterade `Initialising login role...`. Rollkatalogens fingeravtryck ändrades och efterkontrollen visade en tidsbegränsad inloggning för den Supabase-hanterade rollen `cli_login_postgres`. Detta avviker från ändringsgränsen och stämmer med Supabases dokumenterade autentiseringsväg utan uttryckligt databaslösenord. Föreprovet sparade ett samlat rollavtryck, så en exakt differens per roll kan inte tas fram från det provet. Ingen manuell rolländring eller återställning utfördes. [Supabases dokumentation om CLI-rollen](https://supabase.com/kb/troubleshooting/permission-denied-when-deleting-the-cli_login_postgres-role-808bae)
- Efter separat GO och verifiering av Staging-identiteten kan historikposten avregistreras med `migration repair 20261201072934 --status reverted --remote=<verifierat-Staging-mål>`. Använd en verifierad autentiseringsväg med befintligt databaslösenord via säker lokal hantering för att undvika CLI:s tillfälliga roll. Kontrollera efteråt att de tidigare 76 posterna matchar och att samma ACL och katalogfingeravtryck kvarstår. Denna återställning ändrar endast historikposten. [Supabase CLI-referens](https://supabase.com/docs/reference/cli/supabase-migration-repair)
- Production ingick inte i körningen. De tidigare utredda Production-avvikelserna `20261012123000`, `20261012153000` och `20261103090840` kvarstod vid slutet av 4F.5B. KAN-123 hanterades i 4F.5C. Tre engångsgodkännanden användes, två för lokala prov och ett för riktad Staging-reparation. Ingen commit eller publicering.

## KAN-137 – tekniskt helhetsprov godkänt 2026-11-28

- **Miljö och beslut.** Pontus godkände steg 2D som PASS för det syntetiska årsskiftet 2025 → 2026. SoloLedger Staging `fzxqiqenqjzhlyxxpvhg`, Vercel Preview `dpl_H2tdUvdjmPt37wvxwQK1ksKWW934`, gren `staging`, exakt `87b892d4f97cdb7c404fc8e524e92c76ba6697cb`. [KAN-137 ligger kvar i In Review](https://sololedger.atlassian.net/browse/KAN-137?focusedCommentId=11743) inför verklig slutavstämning. KAN-138–141 bedömdes inte behöva ytterligare implementation utifrån detta prov. KAN-127 hanteras separat.
- **Underlag och belopp.** Egen insättning 2025 10 000 kr, kundfaktura 1 250 kr, leverantörsfaktura 625 kr, förutbetald företagsförsäkring 6 000 kr och januariinsättning 200 kr. Verifierat resultat 2025 +500 kr, momsskuld 125 kr, utgående tillgångar 11 250 kr, eget kapital 10 500 kr. Januari slutade på bank 4 825 kr, resultat −6 000 kr och eget kapital 4 700 kr. Balansdifferens 0 kr båda gångerna. Moms 05/10/48/49 var 1 000/250/125/125 kr. NE R1/R6/R11 var 1 000/500/500 kr i bokföringsunderlaget.
- **Verifiering.** Faktiska journalrader och rapportunderlag stämdes av mot förväntade konteringar. Januari kunde bokföras medan 2025 var öppet. Spärrarna för öppen momsperiod och ej avslutat kalenderår höll. Momsavslut, årslås, periodiseringsvändning, betalningar mot 1510 och 2440 samt omförsök passerade. En nekad efterhandsbokning rapporterades som ett affärsavslag i svaret trots HTTP 200. En vanlig rättelse hamnade i det öppna året och bevarade låst journal och rapporter. Januariresultatet beräknades med SoloLedgers motor på faktiska januarisaldon. Det är ett syntetiskt tekniskt prov för det verifierade bygget.
- **Auth, arkiv och städning.** Pontus skapade två syntetiska vanliga Auth-användare och angav lösenorden själv i tre tillfälliga separata Playwright-kontexter, inklusive sin permanenta Staging-admin. Skyddad Preview nåddes med tillfällig autentisering till verifierat Vercel-mål. Inga lösenord, tokens, sessionsfiler, spårningar eller inspelningar sparades som testunderlag. Två NE-versioner, oförändrad återöppning och HTML-export verifierades. B läste eget underlag och saknade åtkomst till A:s journal, privata bilagor och NE-versioner. De två syntetiska kontona förhandsgranskades, raderades och kontrollerades ett i taget. 36 restkontroller per konto gav noll i Auth, databasen och Storage. Admin undantogs från radering, den tillfälliga adminsessionen loggades ut och fönstren stängdes.
- **Testverktyg.** Testet behövde förbereda försäkringskategorin på de syntetiska kontona och använda ordinarie kundfordringsreglering mot 1510. Testkontrollen rättades även för räknarnamn med siffror, uttryckliga affärsavslag i framgångsrika HTTP-svar och rättelse i öppet år. `scripts/kan137-staging-session.mjs` och `scripts/kan137-staging-rollover.mjs` förblir lokala. De binder adminidentitet, kodversion och återupptagningskontroller till den genomförda körningen. Före återanvändning krävs separat GO för att göra identiteter och versioner konfigurerbara utan personuppgifter, verifiera exakt deployment före skrivning, ta fram återupptagningsbara körningskontroller och säkra att sparat underlag, matchande raderingsförhandsvisning och oberoende restkontroll faktiskt uppfyllts före nästa radering.
- **Underlag och godkännanden.** Sanerat test- och städkvitto (`docs/testing/kan137-staging-rollover-20261128/receipt.json`, på bevarad branch `codex/KAN-137-staging-closeout`), sanerad NE-export (`docs/testing/kan137-staging-rollover-20261128/synthetic-ne-v1.html`, på bevarad branch `codex/KAN-137-staging-closeout`) och verifierade syntetiska fakturafiler finns i samma katalog. Ursprungskvitton och testexport bevaras i den git-ignorerade körningskatalogen. Engångsgodkännanden för exekvering: steg 1 och 2A 0, steg 2B 4 för läsande nätverks- och Vercelkontroller, steg 2C 1 för tomt synligt Chrome-prov, steg 2D 5 för synliga fönster, Vercel-åtkomst och omstarter. En automatisk granskning stoppade den begärda metadataläsningen i steg 2C:s analysdel. Ingen permanent regel begärdes. Nuvarande säkerhetsinställningar behålls.
- **Verktygsuppföljning i steg 4.** Personliga konstanter ersattes med en körningskonfiguration för godkänt bygge, admin-ID och exakt två syntetiska Auth-ID:n. Köraren kräver verifierad deployment och matchande förhandsvisning mot oberoende skrivskyddad kontroll. Noll rester efter A krävs innan B kan raderas. Körningsspecifika återupptagningsvägar från det tidigare provet ersattes med engångs-ID och stopp vid osäkert utfall. Åtta isolerade kontroller passerade utan nätverk eller databas. Den modifierade versionen har ännu inte genomgått ett nytt fullständigt Staging-prov. Körinstruktioner (`docs/KAN-137-STAGING-REGRESSION.md`, på bevarad branch `codex/KAN-137-staging-closeout`)

## Historiska arbetskopior – arkivering och bortstädning 2026-11-26

- **Aktiv arbetsmiljö.** `C:\Users\Familjedator\Desktop\Sololedger-NY` är enda aktiva lokala utvecklingsmiljön. Den var ren före och efter bortstädningen med `ad14b79980fb316b948cf827aa7a900c8f0ea44e` som senaste commit. Den tidigare dokumentationscommiten är bevarad i historiken.
- **Historiskt arkiv.** Lokal kopia `C:\Users\Familjedator\Desktop\SoloLedger-Arkiv` och verifierad USB-kopia `D:\SoloLedger-Arkiv`. Arkivet används för referens och återställning. USB-grundkopian matchade alla 99 953 filer med SHA-256. Kompletteringen med steg 7 och 8 verifierade ytterligare 301 nya filer och den uppdaterade huvudrapporten med SHA-256. Git-kontrollen av grundkopian verifierade 18 repon och 45 arkiverade arbetslägen. Slutnotisen från bortstädningen finns i den lokala `ARKIVERINGSRAPPORT.md`.
- **Undantag och KAN-126.** Alla 104 arkivundantag hanterades. KAN-126-piloten har en åtkomstskyddad arbetskopia i `Steg-7-KAN-126-standalone-pilot\Skyddat\Arbetskopia`, med samtliga 25 arbetsfiler, inklusive de 18 unika lokala avvikelserna. 64 kopierade filer och Git-objekt matchade SHA-256 och `git fsck` passerade. Kodkartans två vendor-paket bevarades i steg 8 med 228 SHA-256-verifierade filer. Övriga undantag var 91 återskapbara poster och tio kataloglänkar.
- **Bortstädning.** De 15 externa Git-arbetskopiorna togs bort och avregistrerades via Git. Därefter togs `Sololedger%20Multi%20User%20App` och `SoloLedger-KAN-89-local` bort, följt av `Sololedger Multi User App` med den historiska KAN-126-piloten. Samtliga 18 exakta originalvägar i `Steg-8-Kodkarta-vendor\UNDANTAGSSTATUS.json` bekräftades borttagna. De tio kataloglänkarnas mål följdes aldrig. Ledigt utrymme på C: ökade från 228 498 427 904 till 248 185 036 800 byte, en uppmätt skillnad på **19 686 608 896 byte**.
- **Efterkontroll.** Det lokala arkivets fem delar och sex oförändrade kontrollfiler verifierades. Det fungerande backupsystemet är oförändrat. USB-kopian representerar arkivet till och med steg 8.

## KAN-144 - npm-säkerhetsrelease och förebyggande kontroller

- **Åtgärd.** Totalt 18 npm-fynd från KAN-143, varav 8 höga och 1 kritiskt. Första uppdateringen samordnade Next.js och `eslint-config-next` till `16.4.6` och lämnade 12 fynd. Riktade ändringar i bygg- och lintberoenden hanterade bland annat fynd i brace-expansion, browserslist, js-yaml och zod. Slutlig `npm audit` och `npm audit --omit=dev` gav 0 fynd. Endast `package.json` och `package-lock.json` ändrades i beroendereleasen. React, Supabase och Stripe behöll sina versioner.
- **Staging.** Säkerhetscommits `12f59f861bb93d043ebae0ae3dbfe00fdbbdd69c` och `87b892d4f97cdb7c404fc8e524e92c76ba6697cb` ovanpå `654da2c9db23a8bf802969e6e2075181777d83e0`. Godkänd kandidat `87b892d4f97cdb7c404fc8e524e92c76ba6697cb` på Vercel `dpl_H2tdUvdjmPt37wvxwQK1ksKWW934` (READY), [ordinarie Staging-alias](https://sololedger-git-staging-sololedger1.vercel.app) och verifierat Supabase-mål `fzxqiqenqjzhlyxxpvhg`. Publika Staging-kontroller omfattade inloggning, hjälpcenter, CSS och statiska resurser.
- **Production.** Endast de två godkända säkerhetsändringarna fördes över till Production. Commitkedja `b8d0fa041cd683730a3749cea42c2a3d4899bfa3` (föregående Production) → `a7dbbf07791740262ba340704879bd6c983879f6` → `2a59333688bf4dc07c7cd36c27ccc3e056848094`. Föregående Production-deployment `dpl_Aqr4T6m7s93MkF3hPEvq4a3eQ3HX` verifierades direkt i Vercel. Säkerhetsreleasen `dpl_GT3TeMddk5aHWAnBsNjX8p5qMqxD` nådde READY på [Production-aliaset](https://sololedger.vercel.app/). Vercels sensitive-variabel visade bara metadata före bygg. Efter uttryckligt godkännande verifierades det faktiska browser-målet `wbaxmuvudpnkvuliicuy` i levererad JavaScript. Smoke-test av publika autentiseringsvyer och statiska resurser passerade, och deklarationsarkivet svarade HTTP 401 utloggat.
- **Lokala kontroller och accepterade begränsningar.** Ren installation, de två audit-kommandona, TypeScript och Next.js-build ingick i den godkända lokala kontrollen. Äldre lint- och testproblem kvarstod utan identifierade nya regressioner. Staging saknade ett andra godkänt syntetiskt konto för tvåkontotest och saknade Stripe-konfiguration för ett säkert test. Fryst NE-underlag i deklarationsarkivet verifierades bara delvis. Pontus accepterade begränsningarna inför Production. Inga migrationer, miljöändringar, Stripe-anrop eller databasåtgärder gjordes i Production.
- **Förebyggande kontroll.** `006830b3b3e9a52ffcc1c968c0974c2779767c7b` publicerade enbart [npm security audit](https://github.com/sololedger/sololedger/actions/workflows/npm-security-audit.yml) till `main`. Auditflaggor, workflow-syntax och syntetiska allvarlighetsgränser verifierades lokalt. Kontrollen har `contents: read`, granskar alla beroenden och underkänns vid höga eller kritiska produktionsfynd. Veckoschemat är måndag 05.17 UTC, och pull requests triggar vid ändringar i npm-paketfilerna eller själva workflowen. GitHub registrerade workflow `430835517` som aktiv. Pushen utlöste ingen körning och manuell start saknas. Vid denna checkpoint återstod första riktiga körningen; avsnittet om slutverifieringen 8 december ovan stänger punkten.
- **Efter publicering av workflowen.** Vercels automatiska Git-bygge `dpl_FZsha7SdN2VTCDNPLSqVs5eLL5Vs` nådde READY på det ordinarie Production-aliaset med exakt `006830b3b3e9a52ffcc1c968c0974c2779767c7b`. Tio levererade JavaScript-filer visade enbart Production-referensen ovan. Utloggat browserprov passerade för inloggning, registrering, lösenordsåterställning, bevarad hjälplänk och CSS. Staging-commit och alias förblev oförändrade.
- **Beslut vid paus.** Pontus godkände Production och aktiverade Dependabot-varningar manuellt med automatiska säkerhetsuppdateringar avstängda. Vid pausen låg Jira KAN-144 kvar i In Progress enligt projektledarens beslut. Slutverifieringen 8 december ersätter pausstatusen. Pontus upplevde då cirka 5–6 godkännandeförfrågningar per prompt; orsaken var okänd. KAN-148 bevarar senare observation om noll manuella förfrågningar i dedikerad vy, utan ändrat sandboxskydd.

## KAN-143 – ny ordinarie lokal arbetsmiljö

- **Beslut.** Pontus godkände verifieringen och valde den fristående klonen `C:\Users\Familjedator\Desktop\Sololedger-NY` som ordinarie lokal arbetsmiljö. Lokal Windows PowerShell körde Git for Windows `2.54.0.windows.1` mot `https://github.com/sololedger/sololedger.git`. Den hanterade sandlådan hade `CODEX_SANDBOX_NETWORK_DISABLED=1` och skrivskyddad `.git`. Rotorsaken till den gamla miljöns problem är okänd.
- **Installation och lokal app.** Med Node `24.15.0` och npm `11.12.1` installerade `npm ci` 374 paket efter en omkörning utanför sandlådan. Playwright `1.63.0` och Chromium `153.0.8010.12` installerades, inklusive den fönsterlösa testversionen. `package-lock.json` och övriga spårade filer var oförändrade. De Git-ignorerade filerna `.env.local` och `.env.e2e.local` återskapades med den godkända Staging-konfigurationen `fzxqiqenqjzhlyxxpvhg`. Appen använde `SOLOLEDGER_LOCAL_DEV_TARGET=staging`. TypeScript och `npm run test:e2e:safety` passerade. Next.js kompilerade startsidan och gav HTTP 200 på `127.0.0.1:3000`. Samtliga tre publika Playwright-tester passerade när både app och webbläsare kördes utanför sandlådan. Ingen sparad session kopierades och verifieringen omfattade endast utloggat läge, utan databasskrivningar.
- **Git och Preview.** `git -c credential.https://github.com.username=sololedger ls-remote origin refs/heads/main refs/heads/staging` gav exitkod 0. På `codex/KAN-143-git-verification` skapades den tomma commiten `c441fbc63cd722cedfc9bf23089068580a731601` med föräldern `a7d12a8f6a6b5f1d0862645787b229c3aea04477`. Efter uttryckligt godkännande och läsande kontroll av Vercels grenar, alias och Staging-mål för Preview gav den exakta testpushen exitkod 0. GitHub bekräftade testgrenens commit. Den automatiska Git Preview-deploymenten `dpl_3NsQ3b1CAdSCFGnzzuqHkqpF3Jhn` nådde `READY` på exakt samma gren och commit. Vercel-kontrollerna lyckades via lokal CLI efter att anslutningen i Work Mode svarade 404.
- **Städning och slutläge.** Arbetskopian återgick till ren `main`. Endast testgrenen togs bort, först på GitHub med förväntad SHA som villkor och sedan lokalt med `git update-ref -d` och samma SHA. Efterkontrollen bekräftade att grenen var borta på båda ställena. GitHub `main` låg kvar på `a7d12a8f6a6b5f1d0862645787b229c3aea04477` och `staging` på `70eaf7e0e45c03cc1ee48aa2a9700fefc6f61cc3`. Production-aliaset pekade fortfarande på `dpl_2JTBm4NfgQvbCaBJiFbcCqvpuacX` och ordinarie Staging-alias på `dpl_AUJwqfWw6YwfXbtDSwak4Fng2hNW`. Inga manuella deployments eller databasändringar gjordes.
- **Inventering.** `Sololedger%20Multi%20User%20App` saknar Git-metadata och innehåller två KAN-112-filer med reproduktionsunderlag som saknas på motsvarande plats i den gamla ordinarie kopian. `SoloLedger-KAN-89-local` är en fristående klon. Produktcommiten `af0378ae0935518346360e3492c38175e2c270d2` finns redan i både `main` och `staging`, medan den lokala dokumentationscommiten `4ea064ad13a253736af781a58a7adb55a26b37b3` saknas i Sololedger-NY. Den gamla klonen har även ändrade dokument, ospårade filer och ignorerat testunderlag. Äldre arbetskopior och granskningsunderlag bevarades.
- **Kvarstående verifiering.** Autentiserade Staging-tester och riktiga Staging- och Production-publiceringar har ännu inte verifierats från Sololedger-NY. npm rapporterade 18 sårbarheter, varav 1 låg, 8 måttliga, 8 höga och 1 kritisk. Effekten för SoloLedger är ännu inte bedömd. Granskningen av beroenden och hanteringen av gamla arbetskopior följs upp separat.

## KAN-9 – inköpsguide och bokföringshjälp, avslutat 2026-11-22

- **Levererat.** Inköpsguiden klassar vanliga svenska inköp med följdfrågor och kontroller av bland annat ändamål, betalningskälla, moms, utlandsinköp och kontoplan. Tvetydiga och sammansatta inköp kräver förtydligande. Vid konflikt mellan aktuell och äldre kategori stoppas förslaget och användaren hänvisas till Kontoplan. Bokföringshjälpen skiljer primära träffar från relaterade lästips.
- **Sista förbättringarna.** Börja om nollställer endast guiden. ”Betala för utbildning” leder genom ordinarie frågor om bland annat fortbildning och moms. ”Egen insättning” leder till relevant FAQ i en ny flik med sökfrågan kvar när artikeln kan visas med det filtret. Bokföringsutkastet bevaras.
- **Tester.** Lokala regressions-, bokförings-, moms-, formulär- och FAQ-tester passerade för Production-kandidaten, liksom riktade Chrome-tester på dator och mobil och TypeScript. ESLint visade inga nya anmärkningar jämfört med `main`. Pontus godkände de tre sista förbättringarna i både Staging och Production. Ingen ny testomgång kördes vid dokumentationsavslutet.
- **Release och lärdom.** Godkänd Staging var `70eaf7e0e45c03cc1ee48aa2a9700fefc6f61cc3`. Eftersom grenarna hade olika historik stoppades direkt fast-forward från Staging. Den avgränsade KAN-9-diffen applicerades på ny arbetskopia baserad på `8a8e037b9b67f2ac175feef428b2f723ad5fa27e`. Samtliga 13 KAN-9-filer matchade Staging. KAN-126-arbetsflödet bevarades och KAN-137-fixen fanns redan på `main`. Publicerad Production-commit är `c7abee2985a4eedd370cf3c85e2690ab2be175b5`. Diffen innehöll inga migrationsfiler.
- **Slutläge.** GitHub `main` och `staging` lästes av vid dokumentationsavslutet och matchade referenserna ovan. Enligt Pontus verifierade slutläge är Vercel Production `dpl_6j3LZER7kw6bPjJgSYhFEozHwrNh` READY på [Production](https://sololedger.vercel.app/) och Jira KAN-9 är Done med resolution Done. Vercel-anslutningen kunde inte återläsa deploymenten i dokumentationssessionen. Administrerbar FAQ och kunskapsbas hanteras separat i KAN-142.

### KAN-117 – ersatt lokal kandidat och identifierad korsårslucka (2026-10-26)

- ac96638 hade gröna22 lokala kontrollgrupper men missade profilkonflikt mellan
  en fastställd delperiod2026 och skapande av helår2025. Riktad granskning4bf1acd
  blockerade Staging; alla reproduktionsdata var syntetiska och rullades tillbaka.
- Pontus godkände därefter minsta lokala rättning. Ursprunglig migration bevarad;
  följdmigration20261026220000 utökar helperns kontroll/avtryck över år och regressionen
  visar rött före/grönt efter. Det äldre kandidatbeslutet är historik, inte releasebevis.
- KAN-117 är fortsatt aktivt och opublicerat. Aktuell kandidat, kontroller och
  publiceringsgränser finns i STATE och KAN-117-CROSS-YEAR-FIX-20261026.md.

### KAN-75 – superseded readiness checkpoint (2026-10-19)

- The KAN-75 readiness-era PROJECT_STATE.md inherited by the KAN-78 worktree is superseded. A fresh GitHub main read for KAN-78 confirms released commit e7f1442921338bc3983a96ae75a4aaeca4bc8bcd.
- The Desktop handoff records KAN-75 Production PASS / Jira Done and preserves the full release evidence. KAN-78 does not repeat that release or modify its evidence, database state, or concurrency implementation. Existing KAN-75 review material remains historical.
- Current KAN-78 implementation/verification belongs in PROJECT_STATE.md and docs/reviews/KAN-78-accounting-load-safety.md. Other open workstreams and the deliberate Staging differences are not accepted or changed by KAN-78.

### KAN-48 Fakturor Search And Filtering Release

- KAN-48 reached Production release on 2026-10-11 at commit
  `609b902756046a467a241f497b38feb4339ac1a9`
  (`KAN-48 fix invoice filter search`).
- Final Vercel Production deployment:
  `dpl_BgMR9sNoQCrRqbJmd5qgthRhhpL9`,
  `https://sololedger-17gsffhcj-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build verified branch `main`, commit
  `609b902`, status `Ready`.
- `origin/main`, `origin/staging`, and local `main` were synchronized at
  `609b902` after release.
- Scope completed: Fakturor gained display-only search/filter/sort improvements
  for invoice number, customer phrase, invoice-date prefixes, amount search,
  paid/unpaid buttons, year-end status buttons, reset, empty result state, and
  a compact filter layout consistent with transaction history.
- Stripe checkout/portal/webhook initialization was made lazy so builds and
  environments without Stripe configuration fail with controlled route errors
  instead of crashing the app. Existing configured Stripe behavior was
  preserved.
- Verification included focused invoice-filter regression scripts,
  `npm run typecheck`, `npm run test:domain`, `npm run build`,
  `git diff --check`, Staging manual acceptance by Pontus, and non-destructive
  Production smoke checks for the start/login pages and Stripe route metadata.
- No database migration, Supabase write, Vercel environment change, Jira
  mutation, write-E2E run, or bookkeeping/VAT/year-end logic change was part of
  this release.

### KAN-35 / KAN-47 Complete Transaction History Release

- KAN-35 and KAN-47 reached Production release, Pontus manual Production
  acceptance, and Jira `Done` on 2026-10-10.
- Production `main`/`origin/main` release commit:
  `0f4e316f0db8f94942f229c6665a5875e3451d6b`
  (`docs: update KAN-35 KAN-47 release checkpoint`).
- Final Vercel Production deployment:
  `dpl_7ZbZuwLUavdQJReTvgNWJBzB5WPm`,
  `sololedger-6334acy49-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build log verified branch `main`, commit
  `0f4e316`, status `Ready`.
- KAN-35 scope completed: transaction history now loads through complete-safe
  `fetchAllRows`/chunked journal-row loading, verifies exact counts, preserves
  user/year scope, fails closed on incomplete history, and only shows history
  after a verified complete status for the currently selected year. Older
  overlapping loads and refreshes cannot overwrite newer history.
- KAN-47 scope completed: TransactionTable has compact search, category/source
  filter chips, sorting, show-more behavior, category/source regression
  coverage, and amount/date search. The work is presentation/read behavior and
  does not mutate bookkeeping data.
- Local verification before release included the focused transaction-history
  loader/state/filter scripts, `npm run typecheck`, `npm run test`,
  `npm run test:e2e:smoke`, and `git diff --check`.
- Production verification was non-destructive. Pontus manually accepted the
  released KAN-35 and KAN-47 behavior in Production on 2026-10-10.
- Full Staging-write-E2E and real browser E2E with over 1000 transactions were
  not verified for this release and remain documented limitations.
- KAN-60 was created separately as a future `Bug`, priority `Medium`,
  status `To Do`: historically linked customer invoices are missing from the
  `Kundfakturor` filter. KAN-60 concerns historical links between manual
  vouchers and customer invoices from earlier KAN-51 work, not ordinary
  `customer_invoice` transactions and not a confirmed double-booking problem.
- No database migration, Supabase write, data repair, backfill, new bookkeeping,
  deploy outside the approved release, or KAN-60 implementation was part of
  this closeout.

### KAN-59 Responsive Header / Adaptive Navigation Release

- KAN-59 reached Production release, Pontus manual Production acceptance, and
  Jira `Done` on 2026-10-10.
- Production `main`/`origin/main` release commits:
  `147fdb5` (`docs: close KAN-56 KAN-57 KAN-58 release`),
  `65d369c` (`KAN-59 fix responsive header navigation`),
  `4ca6bba` (`KAN-59 refine header more menu`), and
  `dc9efae` (`KAN-59 make header navigation adaptive`).
- Final Vercel Production deployment:
  `dpl_7QN9QZbudAtKVvJUUPUC6TEroDt7`,
  `sololedger-1z3ya3l3q-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build log verified branch `main`, commit
  `dc9efae`, status `Ready`.
- Scope completed: `src/components/Layout.tsx` now keeps the SOLOLEDGER brand
  and subtitle visible, preserves mobile hamburger navigation, keeps `Logga ut`
  separate on desktop, and uses adaptive one-line desktop navigation from
  `lg`/1024 px. Desktop navigation measures available width and actual button
  widths, shows as many items as fit in order, and moves only overflow items to
  `Mer`; if everything fits, `Mer` is hidden.
- Admin is included in the width calculation and is visible only for admins.
  Active-page indication works both for visible tabs and pages inside `Mer`.
  The dropdown preserves mouse/touch behavior, keyboard focus, Escape, outside
  click handling, close-on-navigation behavior, and relevant ARIA attributes.
- Local verification included `npm run typecheck`, `npm run test:e2e:smoke`,
  `git diff --check`, and isolated component fixtures for normal/admin users
  at 390, 768, 1024, 1280, 1440, and 1920 px, including resize both narrower
  and wider. Full write-E2E was not run for this UI-only release because it
  requires staging write credentials/configuration.
- Production verification was non-destructive: Vercel build was `Ready`,
  public auth/login smoke against `https://sololedger.vercel.app` passed 2/2,
  and Pontus manually accepted the Production navigation.
- No database migration, Supabase write, Edge Function change, authentication
  change, routing change, bookkeeping logic change, or data mutation was part
  of KAN-59.

### KAN-56 / KAN-57 / KAN-58 DB Regression Repair Release

- KAN-56, KAN-57, and KAN-58 reached Production release, Pontus manual
  Production acceptance, and Jira `Done` on 2026-10-10.
- Production `main`/`origin/main` release commits:
  `a74f03ddfb2bdbce4467271f599ea1ac04e6b7d67`
  (`docs: finalize KAN-55 closeout and project handoff`) and
  `68942aa7db73e1031ca2815d2908a2a2d58af996`
  (`KAN-56 KAN-57 KAN-58 repair delete and year-close regressions`).
- Vercel Production deployment:
  `dpl_8JzW66bPDMisHM3shaHhoNTjCm2p`,
  `sololedger-q4avp7aaz-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build log verified branch `main`, commit
  `68942aa`, status `Ready`.
- Supabase Production ref `wbaxmuvudpnkvuliicuy` received only the approved
  migrations in order: `20261009203900_kan56_kan57_db_regression_repair.sql`
  then `20261009220552_kan56_customer_invoice_booking_delete_context.sql`.
  Final Production migration head is `20261009220552`.
- Production DB post-check confirmed both migration versions, lifecycle-context
  rows `0`, RLS enabled on relevant tables, lifecycle table grants restricted
  to `postgres`, `delete_user_data_atomic(uuid)` executable only by `postgres`
  and `service_role`, and relevant immutability triggers still installed.
- KAN-56 scope completed: `delete_user_data_atomic` and lifecycle-context use
  the correct `backend_pid` path; admin/profile deletion protections and
  delete result counts are restored; fixed-asset, tax-account, VAT V2,
  customer-invoice, and related user-owned deletion ordering/parity are covered.
- KAN-57 scope completed: `close_year_atomic(integer)` again blocks unsafe
  year closing for unpaid/unfinished customer invoices while preserving the
  mandatory fixed-asset depreciation guard and other year-close protections.
- KAN-58 scope completed: local DB rollback regression guard, metadata and
  invariant checks, admin-delete dry-run contract tests, lifecycle postcheck
  harness, and documented run instructions were added. The write-capable DB
  regression guard refuses Supabase/non-local targets and was run against the
  verified isolated local database `sololedger_kan17c_test`.
- Edge Function `delete-user` was deployed to Supabase Production as version
  `10`, status `ACTIVE`, with `verify_jwt=true`. Downloaded Production source
  matched the approved local `index.ts` SHA-256 exactly.
- Automated release verification included local DB regression, invariant,
  admin-delete dry-run, typecheck, E2E safety, read-only E2E smoke, domain
  tests, `git diff --check`, Production DB read-only postchecks, Vercel build
  verification, HTTP `200`, and Production public-auth Playwright smoke 2/2.
- Pontus manually verified Production after release: login works, dashboard and
  existing bookkeeping display normally, customer invoices and fixed assets open
  without error, and no unexpected error messages appear.
- No real Production user deletion or Production bookkeeping mutation was used
  for final verification. Destructive admin-delete behavior was verified in
  Staging, not Production.
- Remaining non-blocking hardening follow-ups: full staging-write E2E has not
  been run as a complete suite for this closeout, and a fully fresh Supabase
  migration-chain build is not yet automated as its own release gate.

### KAN-55 Ordinary Purchase Input VAT Deduction Release

- KAN-55 reached Production release, Pontus owner acceptance, and Jira `Done`
  on 2026-10-09.
- Final Production `main`/`origin/main` release commits:
  `4dba2b47b7511332c95b268360c43782c3450da7`
  (`KAN-55 guard ordinary input VAT deduction`),
  `83da6f286461de972fdf8ba62f050b48bd66279e`
  (`KAN-55 clarify purchase VAT in transaction table`), and
  `f6696fa88f9ff730732ddc67e362fecf7ae68d68`
  (`KAN-55 keep purchase VAT profile guidance visible`).
- Final Vercel Production deployment:
  `dpl_8LXPsmEk6gB9o37iS6JiNpFZUWSn`,
  `sololedger-p9ntxvjzl-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build log verified branch `main`, commit
  `f6696fa`, status `Ready`.
- KAN-55 addresses ordinary Bokföring/V1 input VAT deduction entitlement for
  domestic purchases and periodizations, plus a VAT V2 guard for new
  full-deduction EU-service reverse-charge bookings.
- Product behavior: `none` and `unknown` profiles do not create automatic
  `2641`; `full` profiles default to full deduction but can choose no deduction
  for an individual purchase. Invoice VAT rate and deductible VAT remain
  separate concepts. No partial deduction rule was implemented.
- Final UI behavior: the transaction table separates invoice VAT
  (`Fakturamoms`) from actually booked deductible input VAT (`Momsavdrag`) by
  reading the transaction's journal rows. The bookkeeping form keeps profile
  guidance visible for ordinary Swedish cost purchases: `none` and `unknown`
  show guidance at both `0%` and positive invoice VAT; `full` keeps the
  existing deduction choice only when invoice VAT is positive.
- Production DB migration `20261008175927_kan55_purchase_input_vat_deduction`
  was applied to Supabase Production ref `wbaxmuvudpnkvuliicuy` on
  2026-10-08 before code release. Post-checks confirmed the migration ledger,
  `book_transaction_atomic(jsonb)`, `book_periodized_transaction_atomic(jsonb)`,
  internal helper/resolver functions, VAT V2 public wrapper, protected VAT V2
  delegate, grants, KAN-22 business facts, and KAN-54 fixed-asset guard.
- Staging verification covered rollback-safe SQL regressions for `none`,
  `unknown`, missing profile setting, `full`, per-purchase override to no
  deduction, ordinary purchases, periodizations, manipulated RPC attempts, VAT
  V2 full-deduction guard, VAT V2 no-deduction EU-service flow, and no
  persistent test data.
- Local release checks before commit: `npm run typecheck`, `npm run
  test:domain`, focused UI/domain scripts, and `git diff --check` passed.
  Read-only Production smoke passed 2/2 after deployment. Pontus manually
  verified Production behavior for the final UI adjustment.
- No existing verifications or bookkeeping data were changed. No Production
  accounting test transaction was created during final UI release.

### KAN-54 Fixed-Asset VAT Deduction Guard Production Release

- KAN-54 reached Production release on 2026-10-08 and is `Done` in Jira after
  Pontus product-owner acceptance.
- Production `main`/`origin/main` release commit:
  `4e90d1a487098c36f0608849fb315fde8fd61d35`
  (`KAN-54 guard fixed asset VAT deduction`).
- Vercel Production deployment:
  `dpl_68zo3FwhLxdNhHqevk8qDPhU91J1`,
  `sololedger-1msukfnht-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build commit verified as `4e90d1a`, status
  `Ready`.
- Supabase Production ref `wbaxmuvudpnkvuliicuy` received only the approved
  migrations in the controlled order:
  `20261008170000_kan54_fixed_asset_vat_deduction_guard.sql`, then
  `20261008173000_kan54_revoke_internal_delegate_service_role.sql`. The final
  Production migration ledger includes both versions.
- Production DB verification confirmed the internal fixed-asset acquisition
  delegate is executable by `postgres` only and denied for `anon`,
  `authenticated`, and `service_role`; the public wrapper remains executable by
  `authenticated` and `service_role`. KAN-54 functions are owned by `postgres`,
  run as `SECURITY DEFINER`, and use `search_path=public`.
- Production smoke was non-destructive: app loaded, an existing auth session
  worked, Inventarier loaded, a profile without deduction entitlement showed
  only `Inget momsavdrag` with the expected explanation, Bokföring/Moms/NE
  remained accessible, and browser console error count was zero.
- No artificial Production accounting transaction was created. Production UI
  states for `full` and `unknown` profiles were not tested because no such
  authenticated Production session was used and no Production profiles were
  changed; those server/RPC cases were covered in staging and focused SQL
  regressions.
- Remaining non-blocking risk/follow-up: ordinary Bokföring/V1 may still allow
  `2641` based on VAT rate without checking actual deduction entitlement. Jira
  search during KAN-54 found no exact existing issue; KAN-14/KAN-22/KAN-34/KAN-53
  are related but not the same scope. This was intentionally not implemented in
  KAN-54.

### KAN-36 K1 Fixed Assets Production Release

- KAN-36 reached Production release on 2026-10-08 and remains `In Review` in
  Jira for Pontus product-owner review; it was not marked `Done`.
- Production `main`/`origin/main` release commit:
  `3868ef19cbb927ed15a4d9ad15c8223d4082d50a`
  (`docs: record KAN-36 final staging guard verification`).
- Vercel Production deployment:
  `dpl_EEy4gDWNq9Ag99LeDtSrY1CdDdg1`,
  `sololedger-g9b8euw3k-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build commit verified as `3868ef1`, status
  `Ready`, and HTTP check returned `200`.
- Supabase Production ref `wbaxmuvudpnkvuliicuy` received the approved
  migrations in the controlled order:
  `20261007160000_kan36_fixed_assets.sql` before frontend deploy, then
  `20261008110000_kan36_redirect_manual_equipment_purchases.sql` after the
  frontend was confirmed live. Final Production migration ledger includes both
  versions, plus prior KAN-51 `20261007110000` and KAN-22 `20261007130000`.
- Production DB verification confirmed KAN-36 fixed-asset tables, RPCs,
  `get_tax_rule_parameters_for_year(2026)` returning half PBB `29600.00`, the
  `transactions_source_check` fixed-asset sources, and the final manual 5410
  guard trigger/function. The guard function was verified to skip non-manual
  sources and corrections and target only debit account `5410`.
- Production smoke was non-destructive: app loaded, existing auth session
  worked, Inventarier view loaded, ordinary Bokföring showed the 5410 redirect
  explanation, `Gå till Inventarier` navigated correctly, ordinary submit was
  disabled for 5410, initial fixed-asset assessment was neutral before amount,
  transaction history loaded, NE/report and Moms views loaded, and browser
  console error count was zero.
- No fictional Production accounting transaction was created. Inventory
  register value labels after depreciation were not visually testable in
  Production because no fixed assets existed there yet; this was the only
  smoke limitation.

### KAN-23 VAT V1 + VAT V2 Regression Acceptance

- KAN-23 reached `Done` in Jira on 2026-10-07 after leader acceptance and
  Production release verification.
- Production `main`/`origin/main` release commit:
  `a491afbc56a499b39a89df9908abc3e341a96955`
  (`test: add KAN-23 VAT V1/V2 acceptance coverage`).
- Vercel Production deployment:
  `dpl_5Rj6ha7MmrLsD8QhQPgt2m22YkxS`,
  `sololedger-pwytdpkdc-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build commit verified as `a491afb`, status
  `Ready`, and HTTP check returned `200`.
- Scope completed: bounded acceptance proved VAT V1 and native VAT V2 coexist
  correctly through booking, reporting, dashboard semantics, and VAT
  close/declare boundaries.
- Focused DB/RPC rollback acceptance file added:
  `supabase/tests/kan23_vat_v1_v2_acceptance_candidate.sql`. It books
  ordinary V1 sale/purchase, books VAT V2 EU service with no deduction through
  the current RPC, verifies KAN-22 `businessFacts` persistence, rejects missing
  and tampered business facts without side effects, closes the mixed period to
  expected net VAT `282` and 2650 payable balance, and declares the same
  period.
- Local verification: `npm run test:domain`, `npm run typecheck`,
  `git diff --check`, and the focused local DB/RPC rollback acceptance passed.
  Known Node module-type warnings were non-blocking.
- Existing domain/report/dashboard coverage supported V1 domestic reporting,
  VAT V2 full deduction, mixed aggregation, missing/broken VAT V2 snapshot
  fail-closed behavior, unsupported EU goods fail-closed behavior, and relevant
  SIE/correction/undo boundaries.
- No staging write testing, browser E2E, concurrency harness, Supabase
  migration, Production database write, or broad unrelated test rerun was
  performed for KAN-23.
- Real two-session concurrency remains not empirically tested. Pontus accepted
  this as a documented verification limitation, not a KAN-23 blocker.
- KAN-53 remains separate `To Do` future work for real EU-goods VAT V2
  accounting support.

### KAN-22 VAT V2 UX Fact Capture

- KAN-22 reached `Done` in Jira on 2026-10-07 after leader review, manual UI
  acceptance, Production Supabase migration, and Vercel Production deployment
  verification.
- Production `main`/`origin/main` release commit:
  `020fb099c1cb946b84a1cb624e5b12881e81f5b0`
  (`KAN-22 structure derived VAT field`).
- Vercel Production deployment:
  `dpl_8fkQGirnxE733DMmZ38qwdPBFsAN`,
  `sololedger-p5yq9vx5b-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build commit verified as `020fb09`, status
  `Ready`, and HTTP check returned `200 OK`.
- Supabase Production ref `wbaxmuvudpnkvuliicuy` migration
  `20261007130000_kan22_vat_v2_business_facts.sql` is live as version
  `20261007130000`.
- Pre-migration Production checks verified KAN-22 was not already applied,
  KAN-14 no-deduction and KAN-51 prerequisites were present, the VAT V2
  idempotency table and booking RPC existed, and the pre-KAN-22 RPC did not yet
  require `business_facts`.
- Post-migration Production read-only verification showed the migration version
  exists, the RPC requires `p_payload->'business_facts'`, persists
  `businessFacts` in the VAT audit snapshot, includes tamper validation for
  mismatched taxable base, keeps `authenticated` execute access, and has the
  audit/idempotency tables present.
- Product scope completed: the `Utlandsinköp` form now asks for observable
  business facts rather than BAS accounts, VAT report boxes, or VAT V2
  implementation categories. Supported choices remain
  `Programvara/prenumeration`, `Annan tjänst`, and `Vara`; EU-goods accounting
  remains intentionally unsupported in KAN-22.
- Jessika/Adobe acceptance path: EU software/subscription service with no
  supplier VAT and no deduction entitlement produces output VAT `57`,
  deductible input VAT `0`, and net payable `57` for a `228 SEK` base.
- Full-deduction reverse-charge path produces output VAT `57`, deductible input
  VAT `57`, and net `0` for the same base.
- Staging RPC validation on `fzxqiqenqjzhlyxxpvhg` verified valid no-deduction
  and full-deduction scenarios, persisted `businessFacts` evidence in audit
  snapshots, rejected contradictory/tampered facts, rejected missing
  `business_facts`, and cleaned synthetic staging test data to zero residual
  rows. The staging migration ledger was intentionally not advanced because
  staging had unrelated migration-history differences.
- Local verification before release included focused VAT audit snapshot tests,
  VAT transaction preflight tests, VAT runtime booking tests, transaction-form
  UI tests, `npm run test:domain`, `npm run typecheck`, and `git diff --check`.
- KAN-53 `VAT V2 – Stöd EU-varuinköp` was created as a separate `To Do`
  follow-up for real EU-goods VAT/accounting support. KAN-22 did not implement
  EU-goods accounting.
- No artificial bookkeeping transaction was created in Production, no staging
  write matrix was rerun against Production, and no broad Playwright/E2E suite
  was run during release.

### KAN-41 Dashboard VAT Correctness

- KAN-41 reached `Done` in Jira on 2026-10-07 after leader review, local visual
  acceptance, manual E2E/SIE cross-check, and Production release verification.
- Production `main`/`origin/main` release commit:
  `c2f4a0edd1e5fbbc6c22113a02b8038798bb2772`
  (`KAN-41 use VAT report semantics in dashboard`).
- Vercel Production deployment:
  `dpl_Gb2XLb4zKoNfcT6wKZVkSqYWP5vZ`,
  `sololedger-dwilkk3ta-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; build log verified branch `main`, commit
  `c2f4a0e`, and HTTP check returned `200 OK`.
- Scope completed: dashboard VAT overview now uses the same authoritative
  VAT-report aggregation semantics as the VAT report for the selected calendar
  year, including legacy VAT, native VAT V2, and VAT V2 audit snapshots.
- `Säkert uttag` now consumes the corrected VAT balance and enters a controlled
  review-required state instead of presenting a falsely safe amount when VAT
  cannot be calculated safely.
- No Supabase migration, Supabase write, accounting write-path change, VAT V2
  write-path change, audit snapshot change, journal-generation change, or
  existing accounting data change was made.
- Local verification before release: focused dashboard/VAT tests,
  VAT-report aggregation/service/presentation tests, `npm run test:domain`,
  `npm run typecheck`, and `git diff --check` passed.
- Pontus manual cross-check verified VAT V2 no-deduction contributes output VAT
  `57` and payable `57`, full-deduction reverse charge contributes output VAT
  `57` and deductible input VAT `57` with net `0`, and the dashboard/VAT/SIE/NE
  totals reconcile.

### KAN-52 Customer Invoice Year-End Receivable Wording

- KAN-52 reached `Done` in Jira on 2026-10-07 after Pontus local visual
  acceptance and Production release verification.
- Production `main`/`origin/main` release commit:
  `2040be360ebeea9fdc70d353472535d19f7db54b`
  (`KAN-52 clarify invoice year-end wording`).
- Vercel Production deployment:
  `dpl_FQH754uuhMDZJj4eo6LhF7g8fyj2`,
  `sololedger-oh0tkmg6l-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`; HTTP check returned `200 OK`.
- Scope completed: wording/UX only for customer-invoice year-end receivable
  semantics. The visible UI now uses `Kundfordran vid bokslut`,
  `Ingen kundfordran vid bokslut`, and `Bokför kundfordran` so same-year paid
  invoices are not described as excluded from the year's accounting.
- No Supabase migration, database write, schema change, RPC change, accounting
  behavior change, VAT behavior change, or existing invoice data change was
  made.
- Local verification before release: focused UI regression source check,
  `npm run typecheck`, and `git diff --check` passed. No Playwright, staging,
  or E2E was run, matching the approved low-risk wording-only scope.

### KAN-51 Historical Customer Invoice Linkage

- KAN-51 reached `Done` in Jira on 2026-10-07 after Pontus manual Production
  acceptance of the two historical customer invoices in `Fakturor`.
- Production `main`/`origin/main` release commit:
  `96409421dba19ecfdab9e7208152a95fae02c319`
  (`KAN-51 add historical invoice linkage support`).
- Vercel Production deployment:
  `dpl_zYehYHHC2TkaEXrFmGrXxHo4E1C4`,
  `sololedger-esinyxpxd-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`.
- Supabase Production migration:
  `20261007110000_kan51_historical_customer_invoice_linkage.sql`, live as
  version `20261007110000`.
- Scope completed: added a tightly scoped historical customer-invoice booking
  kind, `historical_payment_same_year`, so two pre-KAN-46 invoices could be
  represented in `Fakturor` while preserving the existing manual
  verifications, journal rows, attachments, and verification-number sequence.
- Approved Production repair created only two `customer_invoices` rows and two
  `historical_payment_same_year` linkage rows. It did not create transactions,
  journal entries, VAT/tax rows, corrections, or verification-number changes.
- Production acceptance verified both invoices are paid, historical payment
  labels display correctly after refresh, normal undo is hidden, and no further
  KAN-51 data repair is required.
- Model clarification from acceptance: current `Med i bokslutet` /
  `Inte med i bokslutet` labels refer specifically to whether a
  `year_end_receivable` booking exists. Same-year paid invoices correctly have
  no `year_end_receivable`. The wording can still be misunderstood; KAN-52
  was created as a separate wording/UX follow-up.

### KAN-50 Profile UX Polish

- KAN-50 reached `Done` in Jira on 2026-10-06 after Pontus manual Production
  visual acceptance.
- Scope completed: Profile `Företagsinformation` hierarchy/readability polish
  only. The final accepted layout uses a subtle `Företagsuppgifter` card and
  side-by-side `Momsregistrering` / `Momsbehandling` cards on desktop, with
  clean responsive stacking on smaller screens.
- Production Git commit:
  `64367a6a9a210534c46130ff05b82638d5361a78`
  (`KAN-50 refine profile card layout`).
- Vercel Production deployment:
  `dpl_3yHfVPwxRCA72Lq3HUuEP78pYMxP`,
  `sololedger-ab3n8jb93-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`.
- Verification followed the low-risk UI budget: TypeScript and diff checks,
  no Playwright/E2E, no staging DB, no schema or behavior changes.
- Future follow-up preserved: a broader UI/UX consistency pass may later align
  areas such as `Betalningskonton` with the newer Profile card language.

### KAN-49 Company VAT Number Field

- KAN-49 reached `Done` in Jira on 2026-10-06 after Pontus manual Production
  acceptance.
- Scope completed: a nullable company profile `VAT-nummer` field, Swedish VAT
  number format validation, profile load/save support, and no coupling from the
  identifier field to VAT policy semantics.
- Production Supabase ref `wbaxmuvudpnkvuliicuy` migration
  `20261006143000_add_profile_vat_number.sql` is live; final migration head:
  `20261006143000`.
- Deployed Production Git commit:
  `0162654e08d24780ef8ab5da8118dcfd04463fec`
  (`docs: record KAN-49 production release`).
- Vercel Production deployment:
  `dpl_35vXDLXKjkY7QgRv2XmCeaUmKraU`,
  `sololedger-gfm0d7o75-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`.
- Verification included staging write acceptance, Production read-only schema
  verification, Vercel Ready/alias verification, and Pontus manual Production
  acceptance that the field saves, survives reload, and leaves VAT-policy
  settings intact.
- Follow-up captured separately as KAN-50: Profile page information hierarchy,
  readability, and neutral VAT help text.

### KAN-14 + KAN-46 Production Release And Acceptance

- KAN-14 and KAN-46 reached `Done` in Jira on 2026-10-06 after Pontus manual
  Production acceptance.
- Production Supabase ref: `wbaxmuvudpnkvuliicuy`; final migration head:
  `20261006120000`.
- Deployed Production Git commit:
  `28868fafb395d266227b47b10bbbc9f8a789495d`
  (`docs: record KAN-14 production DB gate`).
- Vercel Production deployment:
  `dpl_EK2hQxEMwMXNsAirgGnHtgNbXVQA`,
  `sololedger-hxq6vopry-sololedger1.vercel.app`, aliased to
  `https://sololedger.vercel.app`.
- Automated non-destructive Production smoke passed:
  `npx playwright test tests/e2e/public-auth.spec.ts --project=chromium
  --reporter=list` against `https://sololedger.vercel.app` passed 2/2.
- KAN-46 completed scope: external customer invoice lifecycle for unpaid
  customer receivables at year end; customer invoice registry/UI; mandatory
  attachment handling; explicit paid/unpaid and year-end booked status; 31/12
  controlled receivable booking; later settlement against 1510; safe payment
  undo; edit-before-booking only; Swedish date entry and clearer invoice UI.
- KAN-46 accounting remained server-side through the reviewed RPCs. Verified
  flows include `1510 D / 3010 K / 2611 K` for year-end receivable,
  `1930 D / 1510 K` for next-year settlement, no duplicate revenue/VAT, and
  undo that preserves traceable journal history.
- KAN-14 completed scope: Jessika VAT profile support where VAT registration
  does not by itself imply taxable Swedish sales; ordinary manual domestic
  3xxx income follows `domestic_sales_vat_treatment`; exempt/not-registered
  sales cannot carry ordinary domestic VAT; unknown/mixed fails closed; EU
  service reverse charge supports no normal input-VAT deduction.
- KAN-14 228 SEK EU service / 25% / no-deduction acceptance: journal
  `4535 D 228`, `4535 D 57`, `2614 K 57`, payment account `K 228`, no `2645`;
  VAT return field 21 = 228, field 30 = 57, field 48 = 0, field 49 = 57
  payable.
- Production DB gates were completed before frontend release. KAN-46 Production
  DB migrations live: `20261005193000`, `20261005203000`, `20261005210000`,
  `20261005213000`. KAN-14 Production DB migration live:
  `20261006120000_kan14_vat_v2_no_deduction.sql`.
- Pontus Production acceptance evidence: in Jessika Foto & Media's real
  Production company profile, Pontus configured VAT registered, annual VAT
  reporting, SoloLedger VAT-period handling from `2026-06-02`, domestic sales
  small-business exempt, foreign purchases in VAT return required, and normal
  input VAT deduction entitlement none. Manual Production verification
  confirmed `Försäljning (Intäkt)` locks VAT to 0% with clear small-business
  exemption explanation; KAN-46 `Registrera kundfaktura` entry point is present;
  `Utlandsinköp` entry point is present; no obvious Production UI issue was
  found; no test bookkeeping transaction was created.
- Separate follow-ups preserved: VAT number / VAT ID field is not implemented;
  Jessika's two historical customer invoices predate KAN-46 and need careful
  future backfill without duplicate revenue/VAT; historical Adobe invoices
  remain a separate unresolved correction task; KAN-47/KAN-48 remain future
  work.

### KAN-39 Clearer Bookkeeping Form and VAT V2 Blocked Submit UX

- KAN-39 reached `Done` in Jira on 2026-10-05 after Pontus final-smoked the
  Production flow.
- Production `main`/`origin/main` checkpoint:
  `bb739642c6fca4faad96751cd8d891eacb69b226`
  (`KAN-39 clarify blocked VAT V2 submit feedback`).
- Scope completed: UX-only improvements to the bookkeeping form. `Datum` and
  `Beskrivning` now have clearer input affordance, VAT V2 no longer shows the
  previous duplicate red missing-role submit error, and a blocked VAT V2 submit
  updates the existing status panel to `KAN INTE BOKFÖRA ÄNNU` with a
  deterministic, deduplicated list of current blockers.
- No bookkeeping logic, RPC, Supabase migration, or KAN-38 server-side
  enforcement behavior was changed.
- Verification included targeted UI regression coverage, `npm run typecheck`,
  `npm run test:domain`, targeted lint, `npm run build`, `git diff --check`,
  Vercel Production deployment verification, and Pontus Production smoke.

### KAN-38 VAT V2 Server-Side Payment Role Enforcement

- KAN-38 reached `Done` in Jira on 2026-10-04 after Pontus IRL-accepted the
  Production flow on a separate test account.
- Production `main`/`origin/main` checkpoint:
  `8740c4dadc135433ad27826a04b8dc61799c0c74`
  (`KAN-38 enforce VAT V2 payment roles`).
- Live Supabase migration:
  `supabase/migrations/20261004152057_kan38_vat_v2_payment_role_enforcement.sql`,
  registered live as version `20261004152057`.
- Scope completed: `book_vat_v2_eu_service_reverse_charge_atomic(jsonb)` now
  treats payment role as the authoritative client/server contract for new VAT
  V2 EU-service bookings. The RPC resolves the actual payment account from
  `company_payment_account_roles` for `auth.uid()`, validates role semantics
  and the user's account plan, rejects new client-supplied
  `payment_account_number`, and records both role and server-resolved account
  in booking-time audit/idempotency metadata.
- Legacy idempotency behavior was preserved: exact old account-number replay
  remains stable, and a role-based replay of an old successful operation only
  succeeds when immutable canonical fields match and the role matches the old
  account class. Role match alone is not enough.
- Automated verification included rollback SQL regression on
  `sololedger_kan17c_test`, VAT V2 runtime tests, `npm run typecheck`,
  `npm run test:domain`, targeted ESLint, `npm run build`, `git diff --check`,
  pre-deploy read-only live review, live migration verification, and Vercel
  Production deployment verification.
- Production IRL acceptance verified business role `1930` created
  `VER-4 / TEST V2` with `2614 K`, `1930 K`, `2645 D`, `4535 D`; private role
  `2018` created `VER-5 / TEST V2 PRIVAT` with `2614 K`, `2018 K`, `2645 D`,
  `4535 D`; and missing business role blocked before booking with no `VER-6`
  or observed partial write. `business_payment_account = 1930` was restored on
  the test account afterward.
- UX follow-up from acceptance was captured separately as KAN-39: clearer
  Date/Description input affordance and non-duplicated VAT V2 missing-role
  validation text. KAN-39 is UX-only and must not change bookkeeping logic or
  security rules.

### KAN-37 Central Payment Account Settings

- KAN-37 reached `Done` in Jira on 2026-10-04 after Pontus IRL-verified the
  local and Production flows.
- Production `main`/`origin/main` checkpoint: `db93f2d` (`KAN-37 fix payment
  account loading race`).
- Scope completed: central `Betalningskonton` in Profil backed by
  `company_payment_account_roles`; non-blocking Bokföringssidan prompt; VAT V2
  and Momsrapport guidance to Profil; preserved 2013 semantics for private
  withdrawal from tax account; and explicit account-plan load-state handling so
  saved roles do not flash as missing while the account plan is still loading.
- Verified behavior included Profile selection/persistence, reminder removal,
  VAT V2 business/private paths, missing-2018 blocking, Momsrapport
  pre-submit guidance, and the payment-account loading race fix.
- KAN-37 intentionally did not change the VAT V2 RPC contract. KAN-38 remains
  the separate follow-up for server-side payment-role enforcement/hardening.

### External Audit #1 Final Closeout

- External Audit #1 was closed on 2026-10-01 after KAN-33 reached `Done`.
- Production sanity at final closeout: local `HEAD` matched `origin/main`,
  production returned HTTP 200 from `https://sololedger.vercel.app`, and live
  Supabase migrations were in sync through `20261001120000`.
- Canonical audit package files `SOLOLEDGER_AUDIT_*.md` were intentionally
  left untouched. They remain the original external audit snapshot rather than
  the mutable closeout record.
- Jira audit work status verified at closeout:
  KAN-29, KAN-30, KAN-31, KAN-32, and KAN-33 were all `Done`.
- KAN-34 remains `To Do` as a parked future UX feature for completing VAT facts
  on ambiguous legacy/SIE rows. It is not an audit blocker because KAN-32
  already fixed the audit risk by blocking/flagging ambiguous inference rather
  than guessing.
- KAN-35 remains `To Do` as a low-priority UI transaction-history pagination
  follow-up. It is not an audit blocker because KAN-33 removed known silent
  row-limit risk from economic report/calculation paths.
- Finding disposition:
  F1-F6 were fixed/verified by the P0 remediation in KAN-29; F7 was documented
  as a false positive/design decision; F8 was fixed/verified by KAN-30; F5 and
  F10 were fixed/verified by KAN-31; F9 was fixed/verified by KAN-32; the
  query-completeness follow-up was fixed/verified by KAN-33.
- No known External Audit #1 finding remains open without an explicit
  non-blocking disposition.

### KAN-33 External Audit #1 Query Completeness

- KAN-33 reached production IRL verification on 2026-10-01.
- Implementation commit:
  `d3dd79943572f3760607e04914907faa835d417f`.
- Live migration:
  `supabase/migrations/20261001120000_kan33_account_balance_rpcs.sql`.
- Migration SHA-256:
  `995578DB38841CC4CA031573C9F62182D96B1DDDA6BAB804885C41D93CA73A76`.
- The migration is live in Supabase production project `wbaxmuvudpnkvuliicuy`
  as version `20261001120000`.
- Root cause: several accounting/report read paths could depend on
  PostgREST/Supabase default row limits or `.in(...)` list limits, which could
  silently truncate large user datasets and make economic figures look
  complete when they were not.
- Phase 1 added `src/lib/supabaseFetchAll.ts`, a strict fetch-all helper that
  requires exact counts, pages until the verified count is reached, rejects
  query/count drift/mismatch/missing count, and deduplicates chunk input values.
- VAT report reads were moved to strict fetch-all/chunked fetch while
  preserving VAT V2 and KAN-32 semantics.
- Phase 2 added read-only server-side saldo aggregation RPCs:
  `get_period_account_balances(date,date)` and
  `get_cumulative_account_balances(date)`.
- The RPCs derive tenant from `auth.uid()`, use `SECURITY INVOKER`, explicitly
  filter both `transactions.user_id` and `journal_entries.user_id`, grant
  execute only to `authenticated`, and do not weaken RLS.
- Dashboard, result, balance, and NE paths now use complete server-side
  aggregation instead of client-side journal-row loading.
- Phase 3 made SIE export complete-safe for current-year transactions,
  current-year journal rows, prior-year transaction/journal data used for
  `#RES -1`, account rows, and opening-balance candidates. `#VER`, `#RES`,
  `#IB`, and `#UB` now fail closed if source completeness cannot be verified.
- Dashboard VAT breakdown and available VAT years were also moved to complete
  fetch-all paths.
- Automated evidence included:
  `node scripts/test-supabase-fetch-all.ts`, `npm run test:domain`,
  `scripts/test-sie-export-completeness.ts`, `scripts/test-vat-report-service.ts`,
  local SQL regression `scripts/test-account-balance-rpcs.sql`,
  `npm run typecheck`, scoped ESLint, and `git diff --check`.
- The >1000-row regressions verify complete fetches, correct VAT/SIE/account
  sums, and multi-user isolation. These tests are the evidence for exact
  completeness and amounts.
- Full repo lint still has old unrelated debt; scoped KAN-33 lint was green.
- Production DB post-apply verification showed migration registered exactly
  once; both RPCs existed with expected signatures; both were `SECURITY
  INVOKER`; `PUBLIC` and `anon` lacked execute; `authenticated` had execute;
  RLS policy fingerprint and pre-existing public-function fingerprint were
  unchanged.
- Production IRL on Pontan AB after F5 verified that Ekonomiöversikten,
  NE-bilagan, Momsrapport, and SIE-export 2026 load/work normally after the
  migration, with no new observed errors, empty economic views, or obvious
  regressions. Exact amounts were not manually validated in IRL because Pontan
  AB contains many test verifications.
- Code/product view mapping verified: there are no separate result/balance
  report UI views beyond existing Ekonomiöversikt, NE-bilaga, Momsrapport, and
  SIE export paths.
- Remaining non-economic/UI-only completeness follow-up:
  KAN-35 `UI transaction history completeness beyond PostgREST row limits`,
  low priority, `To Do`.
- External Audit #1 implementation work is complete through KAN-33. Final
  audit-level closeout was completed after this workstream.

### KAN-32 / F9 Legacy/SIE Reverse-Charge VAT Safety

- KAN-32 reached final production IRL verification on 2026-10-01.
- Root cause: legacy/manual/SIE VAT inference treated some BAS VAT accounts
  broadly enough that reverse-charge-shaped rows such as `2614`, `2624`,
  `2634`, and `2645` could be interpreted as ordinary Swedish VAT even when
  no authoritative VAT return base field existed.
- Safety principle preserved: account `2614` or `2645` indicates VAT account
  shape, not enough by itself to infer fields such as ruta 21.
- Safety fix commit:
  `a1bdbb508c0ebd187ac51b6abc0ec3794e2f6a54`.
- The safety fix blocks/flags ambiguous legacy/manual/SIE reverse-charge
  indicators instead of guessing, while ordinary Swedish VAT that can be
  inferred safely and native VAT V2 snapshot-backed reporting continue to work.
- No migration, DB-write, historical correction, backfill, or manual deploy was
  needed for the safety fix.
- IRL test file `KAN-32-IRL-legacy-reverse-charge.se` was imported manually in
  test company Pontan AB / Testfirma SoloLedger and created an active
  ambiguous SIE case.
- Production IRL before cleanup: Momsrapport Q3 2026 stopped correctly with a
  clear warning; dashboard 2026 showed `MOMS — Kontroll krävs`; VAT detail
  explained that an imported SIE row with reverse-charge indicator lacked a
  controllable VAT return field.
- The larger UX feature for completing VAT facts after SIE import was parked
  separately as KAN-34:
  `Komplettera momsuppgifter för tvetydiga legacy/SIE-bokningar`.
- Undo follow-up root cause: after normal `Ångra import`, the original
  `sie_import` and generated `sie_import_undo` economically neutralized each
  other, but KAN-32 evaluated both individually and ignored the authoritative
  `import_batches.status = 'undone'`.
- Undo follow-up commit:
  `5520536af23a29fabaa57b6eb5b3afc46568f697`.
- The undo fix uses existing SIE batch status as the authoritative signal. It
  does not net journal rows and does not affect other completed SIE imports or
  native VAT V2.
- Production deploy for `5520536af23a29fabaa57b6eb5b3afc46568f697` was
  verified through GitHub/Vercel as `success`, and
  `https://sololedger.vercel.app` returned HTTP 200.
- Final IRL after undo fix: Pontan AB dashboard 2026 showed normally again and
  no longer `Kontroll krävs`; Momsrapport Q3 2026 worked normally after the
  KAN-32 test import was undone; active ambiguous SIE import had already been
  verified to block safely.
- Local verification for the undo follow-up included targeted VAT report,
  service, dashboard tests, `npm run typecheck`, targeted ESLint,
  `npm run test:domain`, and `git diff --check`.
- KAN-32/F9 is complete. The later KAN-33 query-completeness investigation is
  also complete, so no KAN-32 audit blocker remains.

### KAN-31 / F5 + F10 Durable VAT Operation Idempotency

- KAN-31 reached production IRL replay verification on 2026-10-01.
- F5 fixed: VAT V2 now has durable protection against duplicate booking on
  retry through `vat_v2_booking_idempotency`.
- F10-A fixed: VAT V2 retry identity survives reload within the same browser
  session for the same operation intent.
- F10-B fixed: an already completed operation can be reconfirmed by exact
  same-key replay even if the year is later locked, while a new operation is
  still blocked by the mutable guards.
- Main implementation commit:
  `ea08d9b8c98b254b73dd933f4fd6dcab9ebc25f1`.
- ACL fix commit:
  `37230c6a5e4c65395e87f5bded0011f6f7104c23`.
- Main migration live: `20260930190000`.
- ACL migration live: `20261001060000`.
- The ACL fix leaves `service_role` with SELECT-only access to
  `vat_v2_booking_idempotency`; ordinary app roles have no direct table access
  and RLS remains enabled.
- `delete-user` Edge Function v9 is live with `verify_jwt: true` and includes
  `vat_v2_booking_idempotency` in dry-run counting.
- Production IRL used disposable test company `TESTNAMN AB`.
- First booking: date `2026-10-01`, description
  `KAN-31 idempotency IRL 2026-10-01 001`, amount `100`, created VER-18.
- Controlled replay used the same idempotency key and canonical payload and
  returned the same transaction/snapshot/VER-18 with `idempotent_replay: true`.
- Post-replay production verification: still exactly 1 matching transaction,
  1 VAT audit snapshot, 1 idempotency row, and 4 journal rows; no duplicate
  booking or new verification was created.
- F5 + F10 are complete. Later closeouts completed F9 through KAN-32 and the
  query-completeness investigation through KAN-33.

### KAN-30 / F8 Atomic User Deletion Lifecycle Coverage

- KAN-30 / F8 reached `PRODUCTION IRL VERIFIED` on 2026-09-30.
- Root cause: stale `delete_user_data_atomic` omitted modern VAT/lifecycle
  tables, so accounts with tax-account lifecycle rows could leave RESTRICT FK
  blockers and immutable lifecycle rows outside the deletion scope.
- Implementation commit:
  `076a6fa45dae2edd4881f85c92b760351d0529d2`.
- Live migration:
  `supabase/migrations/20260930163000_kan30_delete_user_data_vat_lifecycle.sql`.
- Migration SHA-256:
  `9494FC49991F572CBE8AB667A0285174130245FB1F03880AAB000AF66C7D110B`.
- The migration is live in Supabase as version `20260930163000`.
- KAN-30 introduced a private
  `delete_user_data_atomic_lifecycle_context` table and controlled lifecycle
  DELETE context for `delete_user_data_atomic`, without weakening ordinary
  lifecycle immutability. UPDATE remains immutable, and ordinary app roles did
  not gain lifecycle write/delete/bypass capability.
- The authoritative deletion order now removes `tax_account_movements`,
  `tax_account_events`, `vat_audit_snapshots`, `vat_periods`,
  `company_payment_account_roles`, then legacy application data in dependency
  order.
- Dry-run parity commit:
  `d3e9ea8d0e29116ab97cc6e6daab805febea58d7`.
- `delete-user` Edge Function version `8` is live with `verify_jwt: true`.
- Production dry-run matched the DB snapshot for the strong F8 fixture.
- The disposable production fixture exercised both former blocker classes:
  `1` `tax_account_movement`, `1` `tax_account_event`, `3` `vat_periods`,
  `1` `company_payment_account_roles`, `32` `transactions`, and `89`
  `journal_entries`.
- Normal Admin permanent deletion succeeded.
- Post-delete verification: auth user absent; all 13 known application-table
  counts were `0`; former blocker rows and associated lifecycle transactions
  were absent; `delete_user_data_atomic_lifecycle_context` had `0` target rows
  and `0` global rows.
- Security post-verification passed: KAN-30 migration remained live,
  `delete-user` remained active v8 with JWT verification, lifecycle
  immutability triggers remained installed/enabled, RPC/function ACLs remained
  restricted to `service_role`/`postgres`, and relevant RLS stayed enabled.
- External Audit #1 status after KAN-30: F1/F2/F3/F4/F6 fixed/verified,
  F7 false positive/closed, F8 fixed/production IRL verified. Remaining:
  F5 -> KAN-31, F9 -> KAN-32, F10 -> KAN-31, query-completeness
  investigation -> KAN-33.
- Separate follow-up candidate: the VAT tax-account movement flow can require
  `business_payment_account`, while the available UI for configuring suggested
  `1930` is discoverable through the VAT V2/foreign-purchase booking flow
  rather than a general settings surface. The VAT UI warning can therefore
  point users toward settings that are not actually available there.

### External Audit #1 P0 Remediation Batch 2

- External Audit #1 P0 Batch 2 reached `IRL VERIFIED` on 2026-09-30.
- Checkpoint/deployed commit:
  `0d8a4c891b418f8195a9f9cd2863fbf4e28048e2`.
- Live migration:
  `supabase/migrations/20260930120000_audit1_p0_vat_lifecycle_semantics.sql`.
- Migration SHA-256:
  `B321142E53B4906B1ED448254799907C5415C9C78683D5AB4C4F021B5371B1DF`.
- Production deployment was tied to the exact checkpoint commit.
- F1/F2/F3/F4/F6 scoped regressions passed.
- RC-A existing Q1 lifecycle/report production smoke passed.
- RC-C configured `1930` VAT V2 payment-source production UI path passed.
- RC-B production negative IRL passed: declared Q2 2026, event date
  `2026-06-30` exactly at period end, attempted settlement `1.00`, correctly
  rejected.
- RC-B post-attempt DB verification showed registered `0.00`, remaining
  `1640.00`, event count `0`.
- No cleanup was required because the rejected operation produced no settlement
  event.
- Jira was not modified as part of acceptance recording; Jira remains a
  separate explicit approval gate.
- RC-D was not started.
- Deferred/non-P0 findings remain deferred; this acceptance does not mark
  F5/F8/F9/F10 or RC-D complete.

### KAN-18 VAT Treatment Decision Engine

- KAN-18 `VAT V2-3 - VAT treatment decision engine` is Done in Jira as of read-only verification on 2026-09-26.
- KAN-18 added pure TypeScript/domain work only: `VatFactsInput -> VatTreatment` through a typed ready/blocked decision result.
- KAN-18 extended the facts contract with `companyProfile`, explicit `calculationRate`, and transaction-level `deductionEntitlement`.
- KAN-18 kept `calculationRate` as an input fact, not the whole VAT treatment, and returned `treatment: null` for blocked decisions.
- KAN-18 blocked unknown/material facts when they can change VAT treatment and blocked unsupported first-slice scenarios rather than guessing.
- Implemented first-slice ready paths: domestic taxable sale, domestic deductible purchase with full deduction and supplier-charged VAT, EU service reverse charge with no deduction, and EU service reverse charge with full deduction.
- Verified blocked/unsupported paths included unknown rate/countries/supplier VAT/deduction/profile facts, invalid profile invariants, invalid amounts, partial deduction, supplier-charged foreign VAT, domestic no-deduction purchase, non-Swedish sale, and domestic purchase without supplier-charged VAT.
- KAN-18 final verification: `npm run test:domain`, `npm run typecheck`, targeted lint, `git diff --check`, and `npm run test:regression` passed.
- KAN-18 preserved boundaries: no BAS account mapping, no journal/debit/credit plan, no DB/RPC/Supabase/migration/live data change, no frontend/runtime integration, no K1/NE implementation, no partial deduction formula, no import VAT implementation, and no partial first VAT period implementation.

### VAT V2 Foundation Through KAN-17

- KAN-16 `VAT V2-1 - Domain/profile model` implemented the pure TypeScript VAT foundation: `CompanyVatProfile`, `VatFactsInput`, `VatTreatment`, explicit unknown states, profile validation, and representation tests.
- KAN-16 established that domestic small-business exemption can coexist with VAT registration and required foreign-purchase reporting; company-level default deduction is context only and transaction-level VAT treatment decides deduction.
- KAN-16 kept `VatTreatment` representational only: no decision engine, journal plan, account mapping, RPC payload, or runtime integration.
- KAN-17 `VAT V2-2 - Central VAT account roles` was completed through KAN-17A/B/C and then frozen for later VAT V2 work.
- KAN-17A added the central DB-safe VAT account classification primitive and wrappers for period-guard relevance, close-balance participation, and close manual-review relevance.
- KAN-17B migrated the P1 VAT period guard/concurrency compatibility helper to delegate through the KAN-17A classifier path.
- KAN-17C migrated `close_vat_period_atomic(uuid)` P2/P3 account-role predicates to the central KAN-17A wrappers while preserving VAT V1 business semantics.
- KAN-17 live rollout and migration-history reconciliation were completed before KAN-18 work. No KAN-17 design should be reopened unless new evidence proves incompatibility with the next architecture.
- VAT account semantics are capability-based, not a one-role/one-boolean model.
- VAT V1 remains the locked regression baseline. KAN-17 did not introduce VAT V2 booking/report/runtime behavior.

### VAT V1 Production Baseline Locked

- Manual IRL/Production test completed 2026-09-20 for real VAT period `2026-04-01` to `2026-06-30`.
- Before close, VAT report showed taxable sales excl VAT `8,560.00 SEK`, outgoing VAT 25% `2,140.00 SEK`, input VAT `500.00 SEK`, VAT payable `1,640.00 SEK`.
- Close moved the period `open -> closed` and created `VER-81`, transaction `23f91b08-dac2-4f77-b253-f2c5bd7b1aad`, date `2026-06-30`, source `vat_closing`, description `Momsavslut 2026-04-01 - 2026-06-30`.
- Read-only live DB verification of closing journal entries: `2611` debit `2140.00`, `2641` credit `500.00`, `2650` credit `1640.00`; total debit and credit both `2140.00`.
- VAT period after close: status `closed`, source `sololedger`, closing amount `1640.00`, closing transaction ID `23f91b08-dac2-4f77-b253-f2c5bd7b1aad`, `declared_at NULL`; VAT report remained `8,560 / 2,140 / 500 / 1,640`.
- Production UI close flow verified correct close eligibility, confirmation, atomic close success, `STÄNGD` state, closing amount `1,640 SEK ATT BETALA`, `VER-81` shown as `MOMSAVSLUT / SYSTEMBOKNING`, no ordinary edit/delete behavior for the system booking, and unchanged VAT report.
- Production declaration moved the period `closed -> declared`; confirmation correctly explained that declaration should only be marked after submission to Skatteverket and that no new accounting verification/payment is created.
- After declaration, UI showed status `DEKLARERAD`, source `SOLOLEDGER`, period type `KVARTAL`, closing amount `1,640 SEK ATT BETALA`, declaration timestamp `2026-09-20 13:45`, and no Declare action. Re-running VAT calculation returned unchanged sales `8,560`, outgoing VAT `2,140`, input VAT `500`, payable `1,640`.
- KAN-7, KAN-8, and KAN-12 were manually moved to `Done` in Jira after Production validation.

### KAN-5 3B.5 Undo SIE VAT Guard

- Completed checkpoint commit: `2efdfa1 KAN-5 add undo SIE VAT concurrency guard`.
- Jira KAN-5 was moved to `In Review`; Pontus final IRL/review remains before `Done`.
- Permanent live migration installed: `supabase/migrations/20260917_add_vat_guard_to_undo_sie_import.sql`.
- Migration SHA-256: `6176E76A30A9A38E010260542B299036B457FE1607C17BB2532D148C27EA3597`.
- Live `public.undo_sie_import_atomic(uuid)` now includes VAT pre-scan, transaction fingerprint revalidation, VAT advisory locks, deterministic transaction and journal-entry locks, authoritative VAT-date recompute, and SoloLedger `closed`/`declared` VAT period guard.
- Functional rollback DB tests against live: 10/10 PASS; post-test live verification clean.
- Permanent post-install read-only verification: PASS for live definition, function grants, VAT helper grants, relevant RLS/policies, constraints, indexes, and absence of unexpected KAN-5 schema objects.
- Concurrency A/B tests were designed and adversarially reviewed but not empirically run; they are deferred to an isolated Supabase branch/test environment and must not be marked PASS.

### KAN-6 3B.5 Import SIE VAT Guard

- Completed checkpoint commit: `8ee64fc KAN-6 add import SIE VAT guard`.
- Jira KAN-6 was moved to `In Review` and assigned to Pontus; Pontus final IRL/review remains before `Done`.
- Permanent live migration installed: `supabase/migrations/20260918_add_vat_guard_to_import_sie_batch.sql`.
- Migration SHA-256: `096E0825DFF11B7744C8024AF1BD64E0108AD720C54A0D1554C1913FD06BF611`.
- Live `public.import_sie_batch(jsonb)` now includes read-only VAT pre-scan, VAT advisory locks, SoloLedger VAT-period state guard before writes, duplicate check after VAT guard, and `get_next_ver_nr` only after protective locks/state guard.
- Functional/regression rollback DB tests against live: 14/14 PASS; atomicity/negative cases, outer rollback, and fixture cleanup PASS.
- Permanent post-install read-only verification: PASS. Live function md5 `13ce699a75462ce1e97cc52755a79376`, length `18408`, and grants/metadata verified.
- Empirically executed rollback test artifact before final `\ir` rename-reference SHA-256: `E807AB1BAFC6C19F19BE2DE50881A5B8B8564C0794F22036A50218EB841EFCC6`; final test file differs only by pointing `\ir` to the permanent migration filename.
- KAN-6 concurrency is DEFERRED / NOT EMPIRICALLY TESTED.
- KAN-5 concurrency remains DEFERRED / NOT EMPIRICALLY TESTED.

### KAN-7 3B.5 close_vat_period_atomic Foundation

- Completed checkpoint commit: `d3427f9 KAN-7 add atomic VAT period closing`.
- Jira KAN-7 was moved to `In Review` and assigned to Pontus; Pontus final IRL/review remains before `Done`.
- Permanent live migration installed: `supabase/migrations/20260918_add_close_vat_period_atomic.sql`.
- Migration SHA-256: `07EA138C427D07AAAF2E073E9CC3092B60C9A0042CBA56F6FBA605D7EA00B269`.
- Test file: `supabase/tests/kan7_close_vat_period_atomic_candidate.sql`; final SHA-256 after permanent `\ir` rename: `14FB0A6C52B26947B28BDCBBC583A96457EBA2C53270BCDED4E7139BCA50840E`.
- Live `public.close_vat_period_atomic(uuid)` creates atomic VAT closing transactions with `source='vat_closing'`, uses `journal_entries.date` for period membership, closes exact scope `261x/262x/263x/2641`, blocks 265x activity for manual review, does not set `declared_at`, and sets `transactions.amount = total debit`.
- Rollback DB tests against live: 18/18 PASS; rollback postflight CLEAN.
- Permanent post-install read-only verification: POST-INSTALL VERIFIED; live normalized `pg_get_functiondef()` matches the migration function definition exactly.
- Test-user `ver_nr_sequences.last_ver_nr` remained `22`; no fixtures or unexpected schema/data changes were found.
- True two-session concurrency remains DEFERRED / NOT EMPIRICALLY TESTED.
- UI/app integration caveat: before exposing VAT close to users, `vat_closing` must be treated as a system booking in TransactionTable/app flows so ordinary edit/delete/correction controls are not offered for VAT closing transactions.

### KAN-12 7B App Integration And VAT Closing Integrity

- Completed checkpoint commit: `8311ee4 KAN-12 add VAT period close app integration`.
- Jira KAN-12 was moved to `In Review`; Pontus final IRL/review remains before `Done`.
- KAN-12 7B.1 DB-integrity guard was installed live and checkpointed in commit `bb52c91`.
- 7B.1 behavior: `create_correction_transaction_atomic` blocks `source='vat_closing'` in pre-scan and authoritative post-row-lock paths; `update_transaction_safe` blocks all updates to `source='vat_closing'`, including `file_url`.
- 7B.1 rollback DB test against live: 55 assertions PASS, explicit ROLLBACK, clean postflight; permanent post-install read-only verification passed.
- 7B.2 app protection presents `source='vat_closing'` as `Momsavslut` / `Systembokning`, hides ordinary edit/correction/delete/file actions for VAT closing rows, and adds defense-in-depth page handler guards.
- 7B.3 VAT periods read model adds typed `VatPeriod`, `ensureVatPeriods(throughDate)`, and read-only `getVatPeriods(startDate,endDate)`, with `Momsrapport.tsx` using DB-backed period dates/status/source.
- 7B.4 close flow adds typed `closeVatPeriod(periodId)` over live `close_vat_period_atomic`, exposes close only for eligible open SoloLedger-managed periods, requires confirmation, avoids optimistic close, refreshes central bookkeeping, reloads `vat_periods`, and handles refresh-failure warnings.
- KAN-12 app verification: `npm run typecheck` PASS; `npm run test:domain` PASS, 81/81; targeted ESLint introduced no new debt beyond existing baseline; `git diff --check` PASS with CRLF warnings only; `npm run build` PASS after approved network access for Next/Google Fonts.
- Full close UI/E2E against an isolated staging/test environment remains pending. No destructive close test was run against ordinary/live user data.


## KAN-87 — completed Production release (2026-10-17 closeout)

- Final accepted Production commit: 172f3a138874e587122ba500c8791a2ab9ac3a45; sole parent 7467143e3221b012b3d0e49397e2b0c8d3b6f445. Main exact SHA rechecked at start of KAN-85/64/67/68 round.
- KAN-87 Done / Pontus verified from Jira on 2026-10-17. Prior worktree checkpoint still says In Review; current Jira status supersedes that wording. No KAN-87 Jira mutation here.
- Preserved KAN-87 post-release checkpoint records Production PASS, Vercel dpl_3qo6dpN7Dqb78BqqeNrj1fzJkMe1 READY, public HTTP/browser smoke and exact Production binding. Those are prior release receipts, not a deployment re-audit in this UI round.
- Delivered readable Adobe transaction labels/search, positive refunds, neutral reclassifications and preserved originals. Review and detailed tests remain in docs/reviews/KAN-87-local-verification.md and Git history; no accounting semantics changed.
- Production/Preview evidence remains in the preserved KAN-87 worktree and its referenced ignored evidence locations. Its uncommitted PROJECT_STATE.md is untouched.
- Existing Staging PDF privacy finding remains separate: do not copy/reuse it as synthetic evidence. KAN-85/64/67/68 uses newly generated synthetic data only.
- Superseded KAN-87 preparation/publication steps from inherited PROJECT_STATE are replaced by this completed navigation entry; no deployment or bookkeeping operation repeated.


## KAN-63 old test worktree — accepted historical risk B (2026-10-17)

- Pontus accepted class B and explicitly closed the investigation. No further investigation or restoration is needed now. No lost product code or other important work was demonstrated; possible ignored local-file loss remains an acknowledged historical uncertainty.
- App automatic cleanup triggered after creating kan85-68-ui removed kan63-staging-base-test on 2026-10-17 11:25:44–45 CEST. The saved source snapshot refs/codex/snapshots/4188b821a228a469f229c8ec6a7dbd181b8743a9 exactly matches prior HEAD 13e6a0a8160f7ca2cfd65d204c9b4853562bfaf0/tree efbc659349569454d217f7502658dbee8d07e556.
- Bounded checks covered exact parent directory, known app/snapshot logs, Git snapshot metadata and original-chat summaries. No verified inventory/backup of ignored contents or known unique ignored work/configuration/test material was identified; this is not proof that none existed.
- Detailed evidence and previous STOP decisions remain in docs/reviews/KAN-85-64-67-68-local-verification.md, superseded by this explicit acceptance for checkpoint purposes. No cleanup/restore was performed during the investigation.
- Permanent prevention rule now in AGENTS.md: explicit approval and tracked/untracked/ignored inventory before removal; do not trigger managed-worktree creation if automatic cleanup protection cannot be verified. App cleanup is NOT verified disabled; that environment limitation remains.


## KAN-85/64/67/68 — technical Production PASS (2026-10-17)

- Pontus accepted final Staging UI and explicitly approved release 2423f4b3f090a7f2f7d0e1b19bdc83aeaaf64340. Verified exact history: 172f3a138874e587122ba500c8791a2ab9ac3a45 -> d7825e6918dad83f21e94ea39fd7d31a75d3f7f9 -> 2423f4b3f090a7f2f7d0e1b19bdc83aeaaf64340; pushed exact SHA non-force to GitHub main only. No rebase/squash/cherry-pick or old staging/KAN-62/65 integration.
- Delivered: KAN-85 deposit Belopp/no VAT/zero guard; KAN-64 verified existing profile text, no product code; KAN-67 empty validated date/full amount/neutral invoice header; KAN-68 receivable/year-end/settlement/exempt help. No shared date/RPC/report/NE/DB semantics changed. Ten-path release manifest retained in Git history and release receipt.
- Automatic Vercel main integration produced dpl_HqcZejtMKu2z3SirE2dBeNfnGZmA READY/PROMOTED, same exact GitHub main SHA. Canonical https://sololedger.vercel.app/ HTTP 200. Nine observed deployed client scripts: Production wbaxmuvudpnkvuliicuy present, Staging absent, new amount/deposit/year-end code present. No manual Production deploy or environment/config changes.
- Public browser smoke login/registration-view/reset-view PASS, all observed requests GET and responses 200, no failed requests/console errors or requests from view switches. No login/form submission/DB request/positive payment/booking/migration/Storage write. Bookkeeping data was not touched by release actions; no full global DB comparison or concurrent-user audit claimed.
- Local supporting evidence: typecheck/UI-round 1440/390/all profile/VAT variants/deposit IDs and favorites/date invalidation/record-settle-undo/amount header statuses/layout PASS; targeted invoice filters/VAT-policy/tests lint PASS. Two prior component lint errors remain; original safe-regression wrapper had known Turbopack junction failure, prior constituents and bounded webpack public smoke passed. Earlier synthetic local rollback journal/VAT/NE/balance/dashboard lifecycle preserved; no Production DB test repeated. Detailed evidence remains in docs/reviews/KAN-85-64-67-68-local-verification.md.
- Initial Preview dpl_7eu5z6K5cW1JXisFRhqunccRNgdL at d7825e6 and updated Preview dpl_5cresudSvQUDU9yVfiK5BKcRm24N at 2423f4b were clean archives (330 committed files/329 uploaded hashes matched) with explicit Staging binding and no Production client ref. Earlier dirty Preview review evidence preserved. Pontus initial partial KAN-67/68 acceptance and final full UI approval remain distinguished from absent hosted positive lifecycle tests.
- Remote staging 5809094dd3ce808dba35986c65e772b842f0d0e1 and updated Preview unchanged by release; other 16 worktree HEAD/status/changed-untracked file metadata unchanged. Local main ref remains stale 0bc166de68f7989f6a3d1483c062f4b4b1570629, untouched. No worktree cleanup/creation.
- After technical PASS, Jira KAN-85/67/68 assigned Pontus and moved to In Review, comments 11633/11634/11635. KAN-64 remains To Do/unassigned, already-working verification comment 11636. This was the immediate post-release snapshot. Final acceptance/Done verification below supersedes it.
- KAN-88 remains separate/unimplemented, observed exempt 3010 -> R1; expected R1/R2 EJ FASTSTÄLLT. Historical old-worktree risk B accepted/CLOSED, earlier archive/detail preserved; automatic-cleanup disablement not verified. Existing private Staging PDF never accessed/reused here.
- Release receipt: C:/Users/Familjedator/.codex/visualizations/2026/10/17/01a14929-cdaf-7f42-be41-c37f69ea04b4/kan85-68-production-release/release-result.md; exact deployment/push/public-client/smoke/other-worktree evidence adjacent. Post-release state/archive edits are local/uncommitted; prior dirty review retained; no documentation commit/push or staging synchronization authorized at that point. The later account-switch decision below authorizes a local documentation checkpoint only.


## KAN-85/64/67/68 — final acceptance and local account-switch handoff (2026-10-17)

- Pontus gave final Production acceptance. Jira read-only recheck: KAN-85 Done/Pontus; KAN-64 Done/unassigned; KAN-67 Done/Pontus; KAN-68 Done/Pontus. No Jira write in this handoff. KAN-64 remains a verified-already-working closeout with no new product implementation.
- Production/GitHub main remains 2423f4b3f090a7f2f7d0e1b19bdc83aeaaf64340; base 172f3a1 -> d7825e6 -> 2423f4b. Prior verified automatic Vercel Production dpl_HqcZejtMKu2z3SirE2dBeNfnGZmA READY, public HTTP/browser smoke, Production binding and unchanged data/write boundaries retained above. No new deploy, database operation or tool-auth experiment for account switch.
- KAN-88 To Do/unassigned remains a separate unresolved NE investigation; observed exempt 3010 -> R1, expected R1/R2 EJ FASTSTÄLLT. KAN-89 To Do/unassigned newly requests per-user hiding/showing categories for new bookings while preserving history, safe favorites/defaults/legacy IDs and accounting/VAT behavior. Neither is implemented or automatically selected as the next task.
- Active continuation path: C:/Users/Familjedator/.codex/worktrees/kan85-68-ui/sololedger_multi_user, branch codex/KAN-85-64-67-68-ui. Read AGENTS.md, PROJECT_STATE.md, Architecture.md, then relevant archive/review/Jira. Open this existing checkout directly; do not create a managed worktree. The Desktop checkout is an older dirty staging context, not current Production.
- Authorized local documentation checkpoint: PROJECT_STATE.md, PROJECT_ARCHIVE.md and prior uncommitted docs/reviews/KAN-85-64-67-68-local-verification.md Preview evidence. Parent 2423f4b3f090a7f2f7d0e1b19bdc83aeaaf64340; final SHA is reported after commit. New commit changes documentation only and is intentionally not pushed. No product/test/lockfile/env/auth/migration changes or Jira status changes.
- Retention: accepted UI publication/verification/previous partial and final acceptance navigation now archived; detailed original review and historical worktree-risk findings retained without deleting history. Risk B remains accepted/CLOSED, AGENTS protection rule present, automatic cleanup-off control still unverified. No cleanup/removal/restore/prune/reset.
- Tool/account continuity is not proven by repository continuity. Existing ignored local credentials/configuration/test material remain on the same computer, not stored/copied into Git or chat; next account may need its own normal connector/login access. No secrets read/hashed/copied and no external access setup attempted.

### Preserved worktree inventory before local documentation checkpoint

All 17 registered directories exist. For named managed worktrees below, absolute path is C:/Users/Familjedator/.codex/worktrees/<name>/sololedger_multi_user; Desktop has the explicit original repository path in current state. Counts cover Git tracked changes plus untracked files, excluding ignored contents. No content inspection of credentials/ignored files. Full HEAD/status/file-size/mtime receipt: C:/Users/Familjedator/.codex/visualizations/2026/10/17/01a14929-cdaf-7f42-be41-c37f69ea04b4/account-switch-handoff/worktrees-before.json.

| Worktree | Branch | HEAD before checkpoint | Changed/untracked files |
|---|---|---|---:|
| Desktop (original repository) | staging | 11d830644232 | 7 |
| kan63-production-candidate | codex/KAN-63-production-candidate | 357c980fba8a | 0 |
| kan63-staging-integration | codex/KAN-63-staging-integration | 30e82adf9d28 | 0 |
| kan63-staging-migration-prep | codex/KAN-63-staging-migration-prep | 01ae664f12e0 | 2 |
| kan71-production-release | codex/KAN-71-production-release | 1d297c1fd387 | 1 |
| kan71-sie-vat-periods | codex/KAN-71-sie-vat-periods | 69f928ac0208 | 0 |
| kan71-staging-release | codex/KAN-71-staging-release | a47a57d07fd7 | 0 |
| kan72-journal-index | codex/KAN-72-journal-user-ver-index | d67db203c0d2 | 0 |
| kan72-staging-integration | codex/KAN-72-staging-integration | 9ff22b45cc7b | 1 |
| kan72-standard-amount-guard | codex/KAN-72-standard-amount-guard | 5ae670c32693 | 0 |
| kan74-release-checkpoint | codex/KAN-74-release-checkpoint | 8692f0566fea | 0 |
| kan74-sie-opening-guard | codex/KAN-74-sie-opening-guard | 1d297c1fd387 | 26 |
| kan74-staging-release | codex/KAN-74-staging-release | 5809094dd3ce | 5 |
| kan84-adobe-oneoff | codex/KAN-84-adobe-oneoff | 9756abca8ac2 | 18 |
| kan85-68-ui | codex/KAN-85-64-67-68-ui | 2423f4b3f090 | 3 |
| kan86-shared-attachments | codex/KAN-86-shared-attachments | 7467143e3221 | 1 |
| kan87-history-presentation | codex/KAN-87-history-presentation | 172f3a138874 | 1 |

Dirty files outside the selected UI checkout (preserve; not included in handoff commit):

- Desktop: ` M PROJECT_STATE.md`; `?? audit-packages/2026-10-independent-product-technical-audit/01_PRODUCT_OVERVIEW.md`; `?? audit-packages/2026-10-independent-product-technical-audit/02_ACCOUNTING_FLOWS.md`; `?? audit-packages/2026-10-independent-product-technical-audit/03_ACCOUNTING_RULES.md`; `?? audit-packages/2026-10-independent-product-technical-audit/04_TECHNICAL_ARCHITECTURE.md`; `?? audit-packages/2026-10-independent-product-technical-audit/05_TESTS_AND_KNOWN_RISKS.md`; `?? scripts/create-kan63-staging-user.mjs`.

- kan63-staging-migration-prep: `?? supabase/migrations/20261012123000_kan62_fixed_asset_gross_vat_rate.sql`; `?? supabase/migrations/20261012153000_kan62_fixed_asset_group_locking.sql`.

- kan71-production-release: ` M PROJECT_STATE.md`.

- kan72-staging-integration: ` M PROJECT_STATE.md`.

- kan74-sie-opening-guard: ` M PROJECT_STATE.md`; ` M package.json`; ` M scripts/check-db-regression-invariants.mjs`; ` M src/components/SieImportModal.tsx`; ` M src/lib/adminDeleteDryRun.ts`; ` M src/lib/sieImport.ts`; ` M src/lib/sieParser.ts`; ` M supabase/functions/delete-user/index.ts`; `?? docs/reviews/KAN-74-P1-blocker.md`; `?? docs/reviews/KAN-74-P2-period-blocker.md`; `?? docs/reviews/KAN-74-company-lock-followup.md`; `?? docs/reviews/KAN-74-server-import-design.md`; `?? docs/reviews/KAN-74-server-import-implementation.md`; `?? docs/reviews/KAN-74-sie-opening-guard.md`; `?? docs/reviews/KAN-74-single-year-guard.md`; `?? docs/reviews/KAN-74-staging-release-plan.md`; `?? scripts/test-sie-import.mjs`; `?? scripts/test-sie-opening-guard.mjs`; `?? src/app/api/sie/import/route.ts`; `?? src/lib/sieImportPayload.ts`; `?? src/lib/sieImportServer.ts`; `?? supabase/migrations/20261015115900_kan74_sie_verified_inputs.sql`; `?? supabase/migrations/20261015120000_kan74_sie_opening_balance_guard.sql`; `?? supabase/migrations/20261015121000_kan74_sie_receipt_deletion.sql`; `?? supabase/tests/helpers/kan74_receipt_fixture.sql`; `?? supabase/tests/kan74_sie_opening_guard.sql`.

- kan74-staging-release: ` M PROJECT_STATE.md`; `?? docs/reviews/KAN-74-production-publication.md`; `?? docs/reviews/KAN-74-production-release-plan.md`; `?? docs/reviews/KAN-74-staging-publication.md`; `?? docs/reviews/KAN-74-staging-release-result.md`.

- kan84-adobe-oneoff: ` M package.json`; `?? docs/reviews/KAN-84-B-pid-retest-pass.md`; `?? docs/reviews/KAN-84-B-timeout-diagnosis.md`; `?? docs/reviews/KAN-84-local-candidate.md`; `?? docs/reviews/KAN-84-staging-execution-stopped.md`; `?? docs/reviews/KAN-84-staging-run-ready.md`; `?? scripts/kan84/adobe-plan.mjs`; `?? scripts/kan84/adobe-sql.mjs`; `?? scripts/kan84/b-pid-retest.mjs`; `?? scripts/kan84/staging-kit.mjs`; `?? scripts/kan84/staging-migrate.ps1`; `?? scripts/kan84/staging-run.mjs`; `?? scripts/kan84/test-b-pid-monitor.mjs`; `?? scripts/kan84/test-local.mjs`; `?? scripts/kan84/test-plan.mjs`; `?? scripts/kan84/test-staging-kit.mjs`; `?? supabase/migrations/20261015180458_kan84_explicit_first_vat_year_period.sql`; `?? supabase/oneoff/kan84_adobe_body.sql`.

- kan86-shared-attachments: ` M PROJECT_STATE.md`.

- kan87-history-presentation: ` M PROJECT_STATE.md`.


### KAN-97 – ersatt verifierings-/releasechronologi inför kontobyte (2026-10-20)

- Detta arkiverar endast ersatta delsteg, inte den aktiva KAN-97-uppgiften. Nuvarande release, kvarvarande hostad acceptans, faktura-/UI-uppgift och inventarieberoenden står i PROJECT_STATE.md och docs/reviews/KAN-97-INVOICE-INVENTORY-DEPENDENCIES.md.
- Tidig kritisk granskning fann fyra P1; lokala test-first-rättningar följdes av isolerad PG17-verifiering, gemensam årsprocent och ny full checkpointregression/build. De tidiga smoke-/infrastrukturstoppen är historiska och ersätts av senare godkända slutkörningar, utan att gamla FAIL/BLOCKED räknas om till PASS. P1/DB/UX-rapporter och coverage-bevis bevaras på ursprungliga platser.
- Äldre full lint 75 fel/6 varningar ersattes efter UX av 74 befintliga fel/6 varningar; ingen bred lintstädning. Tidigt test-results-bevarandeavsteg kvarstår redovisat i aktiv state och P1-rapport; originalråloggar påstås inte återställda.
- Checkpoint 430842c → integrationscommit 504ee839 (staginghistorik bevarad, exakt checkpointträd) → tom identitetscommit 585c894. GitHub staging har fast-forwardats; ingen omskrivning/force-push. KAN-62/65:s pausade produktkod återinfördes inte.
- Godkända Staging-installationer: C installerade endast migration 20261019200000, 52→53 versionsrader, och D1 publicerade enbart delete-user v5→v6 med JWT-skydd. Fulla definition-/inventarie-/bevarandebevis finns i ../KAN-97-staging-integration-20261020/KAN-97-STAGING-MIGRATION-C.md respektive KAN-97-STAGING-EDGE-D1.md. Hostad användarfunktionalitet var inte provad genom dessa installationskontroller.
- Första manuella D2 dpl_EhqAia9ZTJnpcNaK7wVS5d3rNTYV blev BLOCKED på nolare-författarens behörighet, ingen app/acceptansadress. Inga teamrättigheter ändrades. Lokal rätt SoloLedger-identitet och en godkänd tom releasecommit gav senare ett nytt separat godkänt Preview-försök READY. Första försöket är inte retroaktivt PASS.
- Detaljrapporter, releasekommandon, lokala diagnostikbegränsningar och exakta SHA/manifest finns bevarade under ../KAN-97-staging-integration-20261020/. Pre-retention PROJECT_STATE och filmanifest bevaras i account-handoff-20261020/ där. Inga befintliga bevis/filer raderades eller flyttades under handoffen.

## Superseded local inventory UX checkpoint (retained 2026-10-22)

Previous PROJECT_STATE described codex/inventory-ux-profile-drafts, local code 261147c,
base ad0f54c, and local verification recorded in docs/reviews/INVENTORY-UX-LOCAL-PASS.md.
Subsequent root release audit records accepted Production/Staging 3e7aa0c; that root audit,
not this old clone state, governs external release claims. KAN-98 starts from 3e7aa0c.
Existing inventory fixtures and older evidence remain preserved; no reset or replay.

## 2026-10-22 – avslutat plansteg inför KAN-99 Etapp A

- Pontus godkände konkret åttastegsplan efter återanvänd kartläggning och verifierad bas 53b9c82.
- KAN-98 har därefter accepterad Production PASS/Done; dess produktkopia bevaras oförändrad.
- Lokal A-implementation ligger nu på separat KAN-99-gren; aktiv status/testgränser i PROJECT_STATE.md
  och docs/reviews/KAN-99-ETAPP-A-LOCAL-PASS.md. Hela KAN-99 är inte avslutad; B/C inte godkända.

## 2026-10-22 – KAN-99 ursprunglig lokal A-checkpoint ersatt av lokal navigationsrättelse

- Ursprunglig A-kandidat81ea7e9 publicerades efter Pontus godkännande och fick separat godkänd aliasrättning.
- A:s historiska 8 browsergrupper och bredare verifieringsgränser finns i LOCAL-PASS/kan99-local-a;
  aktiv rättelse, riktade10 grupper och hosted delprov ligger i STATE och KAN-99-NAVIGATION-FIX-20261022.md.
- KAN-99 är fortsatt aktiv In Review/Pontus; ingen B/C eller ny Production-release.

## 2026-10-22 – föregående KAN-99 returknappsfel accepterat i Staging

- Kandidat41ad08f publicerades separat och Pontus bekräftar manuellt att kvarhängande returknapp är löst.
- Sista UX-detaljen (öppna kontroller vid återgång) fick separat lokalt godkännande; aktiv lokal verifiering i STATE
  och KAN-99-OPEN-CONTROLS-LOCAL-PASS-20261022.md. Ingen ny Staging/Production-release här.

## 2026-10-22 – KAN-99 Etapp A manuellt accepterad på Stagingf7

- Pontus bekräftar navigation, förbrukad retur och bevarade öppna kontroller på exaktf7da31d.
- Före Production begärdes endast neutralt fiktivt EU-momsexempel. Aktiv liten lokal textkandidat i STATE
  och KAN-99-FICTIONAL-VAT-LOCAL-PASS-20261022.md; ingen ny publicering eller Done.

### KAN-110/KAN-111 – ersatt lokalt checkpoint (2026-10-26)

Denna kopias ärvda PROJECT_STATE beskrev LOCAL PASS före publicering. Produktbas
6ad27f1 innehåller de två färdiga säkerhetsändringarna; KAN-110/111 är Done enligt
återläst Jira. Den tidigare release-/test-/docsgrenen
codex/KAN-110-111-vat-year-safety är bevarad. KAN-112 fortsätter på separat gren
från produktbasen och upprepar ingen release eller ändrar befintliga fixtures.
Äldre lokala bevis finns i coverage/kan110111-local och respektive reviewrapport.

## KAN-112 + KAN-113 – avslutad readiness-analys 2026-10-26

- Lokal docs-checkpoint8de0944 dokumenterade gemensam Staging-accepterad kandidat e992e4f,
  exakt tre migrationer och delete-user; inga externa skrivningar. Officiell read-only CLI-plan PASS.
- Readiness-rapporten lämnade tillgänglig backup/återhämtningsväg till obligatorisk releasepreflight.
  Historiskt READY är därför inget bevis på genomförd Production-release eller backupverifiering.
- Aktiv release och senare preflightstopp kvarstår i PROJECT_STATE.md och
  docs/reviews/KAN-112-KAN-113-PRODUCTION-PREFLIGHT-20261026.md; inte arkiverad som färdig.

## KAN-112 + KAN-113 – ersatt backupstopp 2026-10-26

- Production-preflight stoppades före första migrationen på docs-checkpoint2b86dda när
  hanterad backup/PITR inte kunde verifieras. Ingen extern skrivning utfördes. Stopprapporten bevaras.
- Separat backupuppdrag gav aktuell DPAPI-krypterad full pg_dump och faktiskt avgränsat lokalt
  struktur-/funktions-/Auth-isolationsprov. Backupkravet för exakt e992e4f/tre migrationer
  bedöms nu uppfyllt med dokumenterade begränsningar; se aktuell BACKUP-RECOVERY-rapport/STATE.
- Production-release är fortfarande aktiv/ej genomförd och kräver nytt beslut. Ingen full
  Supabase-/kunddata-/Storage-tjänsteåterställning har certifierats. Äldre backuper/fixtures bevarade.

## KAN-112 + KAN-113 – verifierad Production-release 2026-10-26

- Produkt e992e4f97e1d74c91b24947d61f1774596340bc1, GitHub main/staging lika. Vercel
  dpl_DkAV5rsNfKxtvyijW7jG2QYY6nf9 READY, Production/main/rätta alias. Staging/övriga alias och env bevarade.
- Endast SQL20261026092741/20261026110015/20261026162305 installerade via CLI, ledger61→64.
  delete-user ACTIVE v17/verify_jwt=true; källa exakt kandidat, oinloggad GET401.
- Fulla före/efter-digester för67 tidigare public/Auth/Storage-tabeller oförändrade. Nya
  checklistkontrakt/RLS/grants och autentiserad läsning PASS;0 pågående/framtida lås.
  Läsande browser/klientkoppling/API-smoke PASS; inga Production-testskrivningar.
- Krypterad backup/DPAPI verifierad före skrivning, avgränsat lokalt restoreprov tidigare PASS.
  Begränsningar och plats i aktuell STATE/backup-/releaserapport. Ingen automatisk restore.
- Lokal Prepare Handoff sparas, inte pushad. Jira båda To Do/otilldelade; ingen mutation/Done.
  Pontus Production-granskning och separat avslutsbeslut kvarstår i STATE.

## Historisk överlämning och verifieringsunderlag – oktober 2026

Flyttat från PROJECT_STATE.md vid samordningen 12 december. Detta bevarar beslut, gränser och verifieringsbevis utan att påstå att dåvarande brancher, blockerare eller publicerade SHA är dagens läge. Ingen ny status för KAN-117 fastställs här; dess dåvarande öppna frågor får inte betraktas som lösta utan relevant senare underlag.

2026-10-26 – **KAN-117 P1 lokal rättning PASS för nytt Staging-test.**
Publicerad Staging-version eacdc5b är fortsatt BLOCKED. Production inte godkänd.
KAN-112/KAN-113 Production PASS och Done. KAN-117 separat aktivt uppdrag.

### Dåvarande KAN-117 P1 – lokal rättning av fördröjd bekräftelse

- Pontus godkände lokal utredning/rättning/verifiering, inga nya fjärrskrivningar.
  Gren codex/KAN-117-vat-period-preview; checkpoint enligt git log efter c3d84b1.
- Rotorsak: eget40001-avslag utlöser dokumenterad omkörning i PostgREST14.18.
  En browser-POST, ingen klientomsändning. Profilvärden som återställdes gav samma
  gamla planavtryck och tillät fortsatt serveranrop att skapa4 perioder senare.
  Originalets exakta antal interna omkörningar/PID är inte spårat.
- Ny lokal migration20261026230000_kan117_final_rejection_and_plan_revision.sql
  kräver exakta förbilder. Slutligt23514 för inaktuell plan/överlapp; profilvärden
  och xmin läses ihop, profil-/periodrevision ingår i avtrycket. Signaturer, ägar-/
  profillås, RLS/grants och dubblettskydd bevarade. Ingen tabell/kolumn/beräkningsändring.
- UI/klient sparar ägarbunden lokal status före bekräftelse. Stäng visning avbryter
  inte accepterat serverarbete. Osäkert resultat spärrar ny bekräftelse även vid
  årbyte/återbesök tills faktiskt DB-utfall eller ny profilrevision är verifierat.
  Ingen automatisk omsändning eller timeoutfrigivning. Osäkerhet kan kräva manuell hjälp.
- Reproducerat rött5→9 med gammal kod, grönt5→5 efter rättning: riktiga lokala RPC:er,
  begränsad HTTP-modell av dokumenterad PostgREST14-omkörning, frånkopplad klient,
  återställd profil. Ingen lokal PostgREST-binär eller ny hosted-reproduktion påstås.
- Lokal DB identitetsverifierad: sololedger_kan62_disposable_20261021,
  127.0.0.1:5432/PG17/OID57199/unik syntheticOnly-markör.6 P1-kontroller,
  28 befintliga DB-grupper och obligatorisk korsårsregression PASS; äldre dataavtryck lika.
- Verifierat profil-/periodunderlag A→B→A, färsk uttrycklig bekräftelse, återförsök,
  samtidighet och både väntande respektive redan giltigt accepterad skrivning.
  Faktisk panel/klient med syntetisk transport1280/390 PASS: fördröjt svar, stängd vy,
  årbyte, reload, ägarbyte, lagringsfel och okänt utfall. TypeScript/lint/invarianter,
  build och full säker regression PASS, inklusive2 publika lokala smokeprov.
- Färsk Staging READ ONLY:8 konton/35 periodrader (inkl4 oväntade) bevarade,
  ledger68/schema/definitioner oförändrade. Inga nya testinloggningar eller skrivningar.
  Eventuella kvarhängande gamla PostgREST-anrop behöver kontrolleras inför nästa
  publicering; ingen backend terminerades. Stage-acceptans är ännu inte godkänd.
- Rapport docs/reviews/KAN-117-DELAYED-CONFIRMATION-FIX-20261026.md och sanerat
  kvitto docs/testing/kan117-delayed-fix-20261026.json. Tidigare Stage-fynd och
  tidsstämplar i KAN-117-STAGING-20261026.md bevarade. Alla fixtures/auth/env bevarade.
- Jira KAN-117 läst To Do/otilldelad, inga Jira-ändringar. Ingen fjärrmigration,
  deployment eller push. Endast lokal kandidat/checkpoint; fysisk mobil återstår.
- **Nästa steg:** Pontus beslutar separat om exakt kandidat för nytt Staging-test,
  migration230000 och hantering av eventuella identifierade gamla omkörningar.
  Ingen automatisk fortsättning eller Production-publicering.

### Historisk kontoöverlämning – 2026-10-26

Sökvägarna och startanvisningarna nedan hör till överlämningen i oktober. För aktuell utveckling gäller PROJECT_STATE.md och AGENTS.md.

- Produktkälla L = audit-packages/KAN-100-app-release-20261024 under root
  C:/Users/Familjedator/Desktop/Sololedger Multi User App/sololedger_multi_user.
- Läs root/L AGENTS.md, detta STATE, KAN-112-KAN-113-PRODUCTION-RELEASE-20261026.md
  och KAN-112-KAN-113-BACKUP-RECOVERY-20261026.md i L/docs/reviews/.
- Kort startprompt: docs/reviews/KAN-112-KAN-113-NEXT-CHAT-20261026.md.
- Historisk KAN-112/113-gren codex/KAN-113-year-lock-analysis; ren på120fcd8 före release/handoff.
  Efter produktcommit e992e4f finns lokala rapportcommits; aktuell handoff-checkpoint enligt git log.
- L-origin är lokal KAN62-kopia, INTE GitHub. Lokala main/staging-refar är äldre6ad27f1.
  Extern GitHub https://github.com/sololedger/sololedger.git: main e992e4f, staging eacdc5b.
- Root staging är äldre docs/verktygskopia, aldrig produktpushkälla. Alla orelaterade
  M AGENTS/ARCHIVE/STATE och untracked audit-packages/KAN96/KAN110111-rapporter/verktyg bevarade.
- Bevara alla worktrees, fixtures, backuper och ignorerade auth/env/coveragefiler. Ingen rensning.
  Bara genererad .temp/cli-latest (8 byte) i L verifierad via metadata; ingen källkodsavvikelse.

### Faktisk verifierad Production-release

- Exakt produkt **e992e4f97e1d74c91b24947d61f1774596340bc1**, accepterad KAN112-bas1e4a32a ingår.
  Vid Production-releasen var GitHub main/staging samma SHA; nu KAN-117 i Staging enligt ovan.
- Vercel Production **dpl_DkAV5rsNfKxtvyijW7jG2QYY6nf9 READY**, main/production/exakt kandidat.
  https://sololedger.vercel.app; projekt prj_chkSdedE06ppK2PlsqdtOhZfAKpT/
  team_0Mrj7LMvSEfpbV8y5juQ5IiL. Alla Production-alias rätt; Staging/övriga alias/envmetadata bevarade.
- Supabase Production wbaxmuvudpnkvuliicuy: **64 ledger-versioner/33 tabeller/106 funktioner**.
  Installerat i ordning SQL20261026092741 →20261026110015 →20261026162305 via officiell CLI.
  Exakta filhashar, tidigare definitioner/preconditions och per-steg dry-run/efterkontroller PASS.
  Två äldre Staging-only KAN62-versioner exkluderade; ingen baseline/replay/repair/seeds/roller.
- delete-user **ACTIVE v17, verify_jwt=true**, hämtad källa exakt kandidat; oinloggad GET401.
- Före/efter varje steg och efter READY: **67 tidigare public/Auth/Storage-tabeller** har
  samma fulla radantal/digester. Tidigare konton/bokföring/moms/årslås/deklarationshistorik bevarade.
  Checklistan tom vid efterkontroll. Befintliga61 ledgerposter och övrigt schema/ACL/RLS bevarade.
- Verklig authenticated READ ONLY checklist-läsning av2025 PASS, ägare/år/formatskydd rätt.
  Kalenderwrapper hash09839e674ce07177d774fe23bfe1608e exakt granskad Stockholmsregel.
  **0 pågående2026-/framtida lås/berörda användare**. Inga Production-testskrivningar eller raderingar.
- Browser Production/Staging HTTP200,9 JS-resurser/rätt Supabase-ref/ingen korskoppling
  eller pageerror; skyddat deklarationsindex401. Inga inloggningar/sparningar i live.
- Historisk KAN-113 Staging-acceptans på e992e4f/dpl_3eVEv5x5fxQnHJYztofWZbEePSfn/ledger66
  bevarad. Publicerad KAN-117 eacdc5b/ledger68 är fortsatt blockerad; lokal P1-rättning överst.
- Jira vid releasen båda To Do/otilldelade; färskt återlästa Done 2026-10-26 efter Pontus avslut.
  Ingen Jira-mutation gjord i denna läsande granskning.
- Rapport docs/reviews/KAN-112-KAN-113-PRODUCTION-RELEASE-20261026.md; sanerat kvitto
  docs/testing/kan112113-production-release-20261026/release.json. Råbevis root/audit-packages/KAN112113-release-20261026/.

### Backup och faktisk lokal återställning 2026-10-26

- BACKUP VERIFIED; rapport docs/reviews/KAN-112-KAN-113-BACKUP-RECOVERY-20261026.md.
  Sanerat kvitto docs/testing/kan112113-backup-20261026/verification.json.
- C:/SoloLedger/Backups/KAN112113-20261026/production-20261026T182848Z.zip.dpapi,
  skapad19:28:34–19:28:48 svensk tid. Krypterad storlek1 280 502 byte, pg_dump custom inuti1 272 788 byte.
  SHA2560365cc2b1621e4e9906b00455203bebbd462961a5e6cf6fd9685647480d04620.
- Beprövad KAN97/98-metod: verify-full/READ ONLY, hel DB inklusive Auth/Storage-metadata,
  ägare/ACL och separat rollexport utan rollösenord. DPAPI CurrentUser före disk,
  bara aktuellt konto/SYSTEM. Utanför Git/synkad Desktop, inga reparse-länkar.
- Full pg_restore-avkodning före/efter kryptering och separat process PASS.1220 TOC-poster;
  TABLE DATA public32/auth27/storage8/vault1/realtime2/ledger1. Partitionerad realtime.messages
  har0 partitioner och korrekt ingen egen datafil. Samtliga103 funktionsförbilder finns.
- Ny lokal DB sololedger_kan112113_recovery_20261026,127.0.0.1:5432,PG17.11,OID66958,
  unik markör/identitetsvakt. Verkligt återställd struktur public/Auth/ledger,61 ledgerrader
  och opersonliga tax_rule_parameters.32 tabellkontrakt/103 funktioner/33 policyer matchar.
- Dokumenterade lokala anpassningar: postgres-ägarmappning,37 plattformsgrants utelämnade,
  befintliga extensions och färskt verifierad Auth-schema-USAGE. Inga globala rolländringar.
  Syntetisk Auth-profiltrigger/ägarläsning/isolation PASS; rollback gav0 rest-rader.
- Full återställning av riktiga kund-/Auth-rader eller Supabase-tjänster är INTE provad.
  Storage-filbytes/extern konfiguration/nycklar ingår inte. DPAPI kräver samma Windows-profil;
  ingen portabel/offsite-kopia. Full katastrofåterställning certifieras inte.
- Backupkravet godkändes för denna genomförda release. Äldre managed-backup/PITR-stopp är historik.
- Prov-DB, äldre backuper/fixtures och nya recovery-tools bredvid backupen bevaras.
  Backupuppdraget var läsande mot hosted miljöer; den därefter godkända releasen redovisas ovan.


### Stopp, begränsningar och handoff

- KAN-112/113-releasen slutförd. KAN-117 publicerad endast i Staging, ej accepterad.
- Ingen Production-migration/deployment/main-push/Jira Done godkänd eller gjord här.
  Production-alias och main verifierat oförändrade; ingen Production-DB-anslutning använd.
- Ingen automatisk restore/rollback/repair. Bevara nyare data och blockeringsbevis.
- Retention: äldre lokala KAN-117-prov komprimerade här; detaljrapporter bevarade.
  KAN-117 är aktivt och ska inte arkiveras som slutfört.
- Publicerad kandidat är eacdc5b. Ny P1-kod/migration/tester/docs är lokala, inte pushade.
  Ingen full HANDOFF READY deklareras. Nästa steg är ledarbeslut om blockeraren.


## KAN-114 / KAN-106 – godkänd lokal slutverifiering och Staging 2026-12-20

Godkända designetapper 1B–1D inklusive kategorihjälp 1C.2. Slutverifiering 112/112 körsteg inklusive 106/106 regression PASS via riskbaserad samlad körning och riktade omkörningar; historiska stopp/testanpassningar bevarade i underlaget. Produktcheckpoint/permanent referens `ba24113c5e5794f3b42de317cd828a0383221d50`, kontrollcheckpoint `c3e995fbf96189b1d66af5b00adc71c4bbdbfb8d`. Staging `9b297ebbb7089396745d2f58b35de7f4ea137501`, READY `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e`, alias/Preview/Staging-Supabase verifierade, 3/3 publika röktester PASS. Fjärr-main/Production oförändrade. Praktisk produktägaracceptans återstår; ingen Production-, DB-, kunddata- eller Jira-ändring. Se [2A-slutunderlag](docs/reviews/KAN-114-106-2A/README.md). Produktmålet och prioriteringarna i AGENTS.md gäller; nästa beslut och faktisk leveransstatus finns överst i PROJECT_STATE.md.


## KAN-114 / KAN-106 – Production-publicering etapp 3, 2026-12-20

2A/2B och praktisk/visuell Staging-acceptans godkända enligt projektledarens GO. Production `6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e`, READY `dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF`, tre Production-alias och publik Supabase wbaxmuvudpnkvuliicuy verifierade. 3/3 publika röktester PASS, 112/112 tidigare lokala steg återanvända efter bytejämförelse. Permanent referens ba24113c5e5794f3b42de317cd828a0383221d50, 352 filer och migrationslås PASS, tomt kandidatregister. De två godkända KAN-70-testfilerna ingår; Production-workflows bevarade. Staging `9b297ebbb7089396745d2f58b35de7f4ea137501` och dess deployment/alias oförändrade. Inga DB-, kunddata- eller Jira-ändringar. Ett manuellt GO, inga extra beslut. Se [etapp 3](docs/reviews/KAN-114-106-3/README.md). Produktmålet och prioriteringarna i AGENTS.md gäller; nästa beslut och faktiskt leveransläge finns överst i PROJECT_STATE.md.


## KAN-114 / KAN-106 – slutdokumentation och avslut etapp 4

Projektledaren har enligt etapp 4-GO godkänt Production-etapp 3 med PASS och produktägarens visuella Production-acceptans. Praktisk/visuell Staging-acceptans är godkänd sedan tidigare. Leveransen omfattar Bokföringens sidhuvud/år/SIE, kompakta nyckeltal och nollpresentation, verifikationslista med konto-tooltipar, tydligare debet/kredit/låsstatus, Utlandsköp med teknisk detalj, bilagegruppering samt moderniserat registreringsformulär och kompakt kategorihjälp. KAN-106 flyttar befintlig årsprocentredigering till Profil med direktnavigation och tydligare sparad/osparad uppskattning. Befintliga beräknings-/spar-/validerings-/isolerings-/konflikt-/uttagsregler och revisionshistorik bevarade. Ingen generell modernisering av övriga applikationssidor ingår i denna beslutade leverans.

Produktcheckpoint/permanent referens `ba24113c5e5794f3b42de317cd828a0383221d50`, Staging `9b297ebbb7089396745d2f58b35de7f4ea137501` (READY dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e), Production `6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e` (READY dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF). Respektive alias och publik Supabase verifierade; 3/3 publika röktester i båda miljöerna. Staging förblev oförändrad under Production-publicering. 112/112 lokala körsteg inklusive 106/106 regression, TypeScript och build godkända med riktade omkörningar och återanvändning; tidigare stopp/testanpassningar bevarade i underlaget.

Accepterade begränsningar: lintbaslinjen har 31 befintliga fel och två varningar utan nya fynd. Lokala syntetiska tjänster ersätter inte full hosted Auth/RPC-paritet; inga autentiserade Production-bokföringsskrivprov genomfördes och serverhemligheters värden verifierades inte. Visuella acceptanser är produktägarens enligt projektledarens GO. Två redan godkända KAN-70-testfiler inkluderades uttryckligen: scripts/test-dashboard-vat.ts och scripts/test-vat-report-service.ts; ingen ny ekonomisk produktlogik.

Jira-avslut i etapp 4 genomfört och verifierat: KAN-114 slutkommentar [11807](https://sololedger.atlassian.net/browse/KAN-114?focusedCommentId=11807), KAN-106 slutkommentar [11808](https://sololedger.atlassian.net/browse/KAN-106?focusedCommentId=11808), båda status/resolution Done via transition 41. Endast dessa två ärenden ändrade; beskrivningar, prioritet och assignee lämnades orörda. Endast KAN-114 och KAN-106 omfattas av kommentar/statusändring. Ingen ny produktkod, full regression, push, deployment eller databas-/kunddataändring i avslutet. Ett manuellt GO och inga extra beslut. [Slutunderlag och Jira-kvitton](docs/reviews/KAN-114-106-4/README.md). De äldre statusblocken från PROJECT_STATE.md har bevarats i slutunderlaget och ersatts med ett samlat aktuellt överlämnande. Produktmålet och prioriteringarna i AGENTS.md gäller; nästa beslut och faktiskt slutläge står överst i PROJECT_STATE.md.

## KAN-153 – godkända lokala delmilstolpar 1–9D (2026-12-30)

KAN-153 är fortfarande aktivt inför lokal checkpoint och separat Staging-beslut. Endast avslutade lokala delmilstolpar sammanfattas här. Projektledaren har godkänt etapp 1–8, integritetsmekanism V3 (9B), gemensam 21-migrationsinstallation (9C inklusive exakt LF-rättning före 20261227070314) och hela 9D.

Slutunderlag [9D.18](docs/reviews/KAN-153-9D18/README.md): 140/140 ordinarie kommandon, hela KAN-141, TypeScript, full produktionsbuild, skrivskydd och offline-smoke godkända inom dokumenterad lokal omfattning. Tidigare giltiga resultat återanvändes. Lint fortsatt FAIL, 43 historiska fel/118 varningar, uttryckligen accepterade inom KAN-153. Fixtur-/lokatorrättningar behöll säkerhetskontroller och funktionella assertions; riktade layout/fokusändringar godkändes i 9D.6.

Slutgodkänd kandidat bc332b9f07d800f33cac6751c697d12400eddfcca4ec76b71d6e6d3aeaf050ee: 713 direkta/2 977 kedjade bindningar; 445 skyddade filer och 98 migrationer inklusive 21 KAN-153. 9D.18:s godkännande återkallat, register tomt. Tidigare MXC-bevis gäller med accepterad separat UDPv6-paketspårsbegränsning. Inget KAN-153 har publicerats i dessa etapper. Admin av, KAN-127 pausat.

Detaljerade tidigare rapporter och bevis ligger kvar under docs/reviews/KAN-153-* och coverage/. Den tidigare långa PROJECT_STATE.md bevaras byteexakt lokalt i coverage/kan153-9E/4383cf2d-dff3-414a-8875-5823b8835798/before/PROJECT_STATE.md. Den ersätts som aktuell navigation av kompakt status, inte som historiskt bevis. Lokala runtime-artefakter/äldre arbetsmaterial inkluderas inte automatiskt i leveransen. [Aktuellt checkpointunderlag](docs/reviews/KAN-153-9E/README.md).
