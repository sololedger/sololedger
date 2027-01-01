# KAN-157 · prioriterade fynd

Avser 440aceb med samma produktkod som f1d2b0b och eb580ae. Filvägar från reporoten. SQL anges med unikt versionsprefix i supabase/migrations. Provnamn avser denna katalog. All faktisk körning av ekonomiflöden gäller syntetiska data lokalt. Koppling till driften bygger på jämförda definitioner och kod, aldrig på kunddata. High betyder att något måste lösas eller uteslutas för det berörda flödet före stängning. Bedömningen avser konsekvensen om villkoret är uppfyllt.

## 157-01 · High · Bekräftat fel · Ångrad betalning över årsskiftet

En decemberfaktura på 1 250 kr inklusive 250 i moms har av misstag markerats betald. Banken fick ingenting. Vid ångring efter nyår i ännu öppna perioder får speglingen dagens datum. Bokslutsfordran den 31 december bokar då försäljningen en gång till. I [faktura.mjs](faktura.mjs#L120) blir R1 och R11 2 000 i stället för 1 000, B9 1 250 i stället för 0 och moms 500 i stället för 250. B7 är korrekt 1 250. Balansen går ihop och även momsavslut accepterar 500. Nästa år får motsatt fel. Första provet gällde 2025/26. Omkört 1 januari 2027 för exakt 2026/27 med samma fel och spegling den 1 januari 2027.

SQL 20261227070314 r. 541–585, 625–649, 673–687 och 927 samt 20261227075807 r. 153–235. src/components/CustomerInvoiceReview.tsx:77–78 visar datum men förklarar inte dubbelräkningen. scripts/test-kan153-5n-integration.mjs:7,13–17 antar noll under samma kalenderår. Kräv avstämning av original, bank, fordran och spegling per år, stopp vid avvikelse och en spårbar bokslutsrättelse. Slutsatsen gäller totalsummorna i öppet år. Hur redan avslutade perioder ska rättas kräver separat bedömning.

## 157-02 · High · Bekräftat fel · För tidigt momsavslut kan blockera bokslut

[faktura.mjs:134–slut](faktura.mjs#L134) stänger moms till noll med en känd obetald decemberfaktura. Därefter nekas både bokslutsfordran och januaribetalning. Vid separat låsprov stoppar oreglerad faktura året. För 1 250 kr saknas då 1 000 i försäljning, 250 i moms och 1 250 i fordringar. Ingen vanlig återöppning hittad. Låsprovet isolerar fakturakravet med annan momsstart. Det är ingen genomförd återställning.

src/components/Momsrapport.tsx:302–332,828–831, YearEndGuide.tsx:35–45,75–85. SQL 20261227204232 r. 59–78,595–690,1457, 20261227075807 r. 206–219, 20261018190000 r. 99–127 och 20261227070314 r. 295–304. Stäm av fakturor före sista momsperioden, kontrollera kända hinder på servern även vid samtidig registrering och utred en spårbar återhämtningsväg. Även externa leverantörsskulder behöver stämmas av manuellt.

## 157-03 · High · Bekräftat fel · Kundförskott och leverans nästa år

[faktura.mjs:101–119](faktura.mjs#L101) använder decemberfaktura för en helt opåbörjad engångstjänst i januari. Vid betalning i december av 7 500 inklusive moms blir 2026 års R1/R11 6 000 och B16 noll. K1 kräver här en skuld på 6 000 och ingen intäkt ännu. Momsen 1 500 stämmer. Alternativ betalning 20 januari 2027 fastnar mellan krav på fordran och tidigaste datum för den, 31 december 2027. Gäller just dessa förutsättningar, inte vanliga decemberleveranser.

src/components/CustomerInvoicesPanel.tsx:321–328,528–532,719–722 och src/lib/customerInvoiceUi.ts:103–104,161–197. SQL 20261005210000 r. 1–13, 20261227070314 r. 186–212,289–339,403–407 och 20261227075807 r. 153–192,227–235. scripts/test-kan153-5p-review.mjs:34 nöjer sig med det senare fordringsåret. Flagga eller stoppa ej stödda förskott före bekräftelse. Testa även betalning under leveransåret. Se [BFN K1 p. 6.72 och 7.1](https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf#page=49).

## 157-04 · High · Bekräftat fel · SIE kan lagra obalans

[sie.mjs:81–89](sie.mjs#L81) visar två debet på 10,005 och kredit 20,01. Summan före lagring stämmer. Med numeric(15,2) blir debet 20,02 mot 20,01. IB 100,005 mot 100 ger 100,01 mot 100. Båda accepteras och blockerar senare export. Även en enda öres differens bryter likheten. Om filformatet inte medger denna precision behöver importen neka den.

src/lib/sieParser.ts:412–415,631–643,681–706, SQL 20261015120000 r. 406–440,510–538,564–576 och src/lib/sieExportBalances.ts:16–20. scripts/test-kan153-5v-opening.mjs:6–13 godtar avrundningen. Avvisa osäker precision och kontrollera exakt balans per verifikation efter lagringsavrundning, även för IB 2027.

## 157-05 · High · Bekräftad kontrollbrist · Överlappande SIE

[sie.mjs:70–79](sie.mjs#L70) importerar A1 och sedan A1+A2 utan IB samma år. Samma fil två gånger stoppas men olika filer ger bank 300 i stället för 175, försäljning 200 i stället för 100 och moms 50 i stället för 25. Momsrapporten kräver ingen efterkontroll. Villkorlig för 2026 och IB 2027 om flera filer innehåller samma händelse.

src/lib/sieImportPayload.ts:39–60, SQL 20261015120000 r. 218–273,464–466,544–561, src/components/SieImportModal.tsx:305–309 och känd gräns docs/reviews/KAN-74-single-year-guard.md:135 ff. Jämför företag, år, serie, nummer och innehåll innan import. Kräv beslut vid möjlig överlappning. Slå inte ihop lika belopp automatiskt.

## 157-06 · High · Bekräftat fel · Ingående balans blir ny moms

[sie.mjs:108–130](sie.mjs#L108) och [moms.mjs:90–112](moms.mjs#L90) visar att en tidigare momsskuld på 2611 om 250, IB bank 1 250, kapital 1 000 och en vanlig egen insättning utan försäljning ger ruta 05/10/49 på 1 000/250/250 mot 0/0/0 i det nya året. Ingen historik- eller avstämningsspärr. Förutsätter en sådan IB, gäller även inför 2027. Oklara omvända momsbelopp på 2614/2645 stoppades däremot.

src/lib/legacyVatInference.ts:1–6, vatReportService.ts:270–284 och vatReportAggregation.ts:885–902,949–970. SQL 20261227204232 r. 158–179 summerar också saldona. scripts/test-vat-report-aggregation.ts:259–288 räknar IB på 2641 som nytt avdrag. Bevara IB i balans, särskilj periodens aktivitet och kräv manuell utredning när tidigare redovisning är okänd.

## 157-07 · High · Bekräftat fel · SIE-valuta ignoreras

[sie.mjs:101–106](sie.mjs#L101) med uttrycklig #VALUTA EUR passerar strikt parser och lokal import utan varning. Export anger samma 50 som SEK. src/lib/sieParser.ts:600–606,681–706 och src/lib/sieExport.ts:326. Stoppa andra redovisningsvalutor än de som stöds innan import. Gäller hela årets och nästa års saldon om sådana underlag används. Ingen bedömning av växelkurs.

## 157-08 · Medium · Bekräftat fel · SIE tappar verifikation vid export

En vanlig A1 den 1 januari med texten ”Öppningsbalans” och en A2 ger en enda exporterad verifikation och falsk IB 125. [sie.mjs:91–99](sie.mjs#L91), src/lib/sieExport.ts:186–195,263–272, SQL 20261015120000 r. 546–560 samt 20261228082406 r. 13. Gäller spårbarheten vid årsövergång, ingen visad radering i databasen. Bind till verklig posttyp och serie/nummer och jämför återimport med ursprunglig journal.

## 157-09 · High · Bekräftat fel · Betald kostnad flyttas till 31 december

[helar.mjs, --edges](helar.mjs#L139) bokar en svensk tjänst helt avseende januari 2027, förskottsbetald 15 september 2026 med full avdragsrätt och kvartalsmoms. Bank −7 500, förskott +6 000 och ingående moms +1 500 hamnar alla 31 december. Före årsslutet visas 7 500 för hög bank, ruta 48 blir 1 500 för låg i Q3 och lika mycket för hög i Q4. Samma årsbelopp vid årsmoms. Vändningen 1 januari är riktig i detta fall.

src/app/page.tsx:629–641, src/components/TransactionForm.tsx:1717–1723 och PeriodizedBookingReview.tsx:52,68–69. SQL 20261224103112 r. 73,213–216,331–338,486–514,553–606. scripts/kan153-5h-db.mjs:15 och scripts/test-kan153-5h-review.mjs:13,16 kräver uttryckligen det felaktiga första datumet och jämför därefter med samma plan. Separera betalning och moms från bokslutsdisposition, kontrollera respektive period och knyt förslaget om nästa år till betalningsdatumet. Enligt [Skatteverket om förskott](https://www.skatteverket.se/foretag/moms/deklararamoms/narskajagdeklararamoms.4.6d02084411db6e252fe80008988.html) och [BFN K1 p. 6.59 och 7.7](https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf#page=45) är denna förskottsbetalning över 5 000 kr exklusive avdragsgill moms. Ingen generell slutsats för mindre förskott.

## 157-10 · High · Bekräftat presentationsfel · Minus försvinner i momsrapporten

[moms.mjs:50–59](moms.mjs#L50) kör rapport och den verkliga formateraren i minnet. En separat inköpsrättelse ger ruta 48 −250 men visar 250 som avdrag. Räkneraden visar 0 minus 250 trots att ruta 49 är +250. Återförd försäljning −1 000 och utgående moms −250 visas som positiva i 05 och 10. Ruta 49 har egen riktningstext. Journalens tecken är kvar. I --edges gav en faktisk rättelse av decemberköp den 1 januari +250 på 2641 i december och −250 i januari. Påverkar alltså även 2027.

src/components/Momsrapport.tsx:113–115,1148,1185,1214–1230,1247–1257. SQL 20261227223312 r. 781,1049 och 20261031204304 r. 82–112. scripts/test-vat-report-aggregation.ts:500–521 provar negativt belopp men inte visningen. Visa signerade belopp, korrekt riktning och begriplig räknerad per fält. Ingen faktisk inlämning eller hel webbläsarkörning.

## 157-11 · High · Bekräftat fel · Momsavräkning stämmer inte med deklarationen i hela kronor

[helar.mjs](helar.mjs#L174) ger faktiskt momsavslut 20,10 vid utgående 25 och ingående 4,90. [moms.mjs:65–84](moms.mjs#L65) visar att klienten då nekar 21, vilket är 25 minus 4 efter att ören fallit bort i deklarationsfälten. I motsatt exempel 25,90 minus 4 ligger 0,90 kvar efter registrering av 21. Den exakta journalen är riktig som bokföringsunderlag. Felet är att den också styr gränsen för avräkning utan hantering av skillnaden.

[Skatteförfarandeförordningen 22 kap. 1 §](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/skatteforfarandeforordning-20111261_sfs-2011-1261/) och [Skatteverkets fält 49](https://www.skatteverket.se/foretag/moms/deklareramoms/fyllaimomsdeklarationen.4.3a2a542410ab40a421c80004214.html). src/lib/vatReportAggregation.ts:465–477 och vatSettlementUi.ts:179–215,298–304. SQL 20261227204232 r. 158–179,201,317–320,1004,1057–1062,1313. Visa separat deklarationsunderlag i hela kronor och hantera avrundningsdifferens spårbart. Avräkningsdelen är ett klientprov, inte en utförd skattebetalning. Kan lämna fel rest över årsskiftet.

## 157-12 · High · Bekräftad spärr · Fullt nollad momsaktivitet stoppar avslut

En syntetisk bokning på 1 250 och en balanserad historisk spegling i samma period ger två 2641-rader +250 och −250. Alla rutor är noll. En period med sådan aktivitet nekas i momsgranskningen med 23514, vilket i sin tur hindrar lås av ett momsregistrerat år. [helar.mjs, --edges](helar.mjs#L154) och [moms.mjs:86–88](moms.mjs#L86). Den andra verifikationen är en direkt journalfixtur. Rättelseknappen över nyår testades separat. En helt tom period gick att stänga enligt 157-02.

SQL 20261227204232 r. 158–187,676–704,1420–1422 och 20261026090000 r. 57–66 via 20261031133758 r. 139. Avsiktlig spärr mot oklara nollsaldon. Skatteverket medger nolldeklaration. Inför en granskad väg för fullt avstämda par med dokumenterat nollavslut. Skapa inga fiktiva journalrader. Inget belägg för att Jessika har en sådan period.

## 157-13 · Medium · Bekräftat beräkningsfel · Försäljningsbas från avrundad moms

100 direkta försäljningar à 125 med 6 procent ger 117,92 i intäkt och 7,08 i moms per köp. [moms.mjs:61–63](moms.mjs#L61) ger 11 800 i ruta 05 mot journalens 11 792. Ruta 12 blir rätt 708. Avser periodens deklaration även 2026, ingen påvisad skillnad i NE för samma journal. SQL 20261223185830 r. 140–143, src/lib/vatReportAggregation.ts:885–902,949–970. scripts/test-vat-report-aggregation.ts:375–388 täcker fakturans särskilda väg. Använd styrkt intäktsbas, med granskning när säkert samband saknas. Provet använder konstruerade journalrader.

## 157-14 · Medium · Bekräftad avvikelse · Omvänd moms vid halvöre

[moms.mjs:114–146](moms.mjs#L114) ger 32,03 på båda momssidorna för irländsk programtjänst 128,14. Exakt 25 procent är 32,035, vilket ger 32,04 med serverns avrundning. Kontrollbeloppen 128,15 och 228 stämmer. Klienten gör underlaget klart medan SQL kräver likhet. Avslag i granskningen även vid årsskiftet, ingen visad felbokning.

src/lib/vatTreatmentDecision.ts:124,446–451, vatRuntimeBooking.ts:314,347–360, accountingService.ts:1077–1085, vatReportAggregation.ts:333–343 samt SQL 20261224110914 r. 120–139,479–498. Använd samma exakta öresberäkning hela vägen. [helar.mjs, --edges](helar.mjs#L189) verifierar att den riktiga granskningsfunktionen nekar 32,03 och accepterar 32,04 för samma underlag. Ingen genomförd utlandsbokning.

## 157-15 · High · Bekräftat driftshinder · Inventarier 2027

Både 31 december och 1 januari fanns i båda driftmiljöerna endast 2025 och 2026 av de tre efterfrågade regelåren. SQL 20261007160000 r. 39–83,106–116 stoppar saknad regel med 23514. [helar.mjs, --edges](helar.mjs#L179) bekräftar stopp och blockerad avskrivningsförhandsvisning medan vanlig egen insättning 2027 fungerar. Testdatabasen saknar alla regelrader, även 2026. Positivt lokalt inventarieprov 2026 kan därför inte härledas ur den. Inga regler installerades.

src/lib/accountingService.ts:759–772 och src/components/FixedAssetsPanel.tsx:237–258,633–649. Ett misslyckat regelanrop innebär generiskt återförsök för hela panelen i valt år. SQL 20261224120220 r. 80,620 kräver regeln för köp, 20261228110000 r. 309–313,708–711,752 för avskrivning. Vid lås av **2027** anropas inventariekontrollen om det finns aktiverade inventarier eller historik på 1220–1249, även tidigare år, enligt 20261031133758 r. 139–146. Det framtida låset är kodbedömt. **2026-lås och IB 2027 kräver inte i sig regel för 2027.** Att stoppa osäkra belopp är korrekt. Verifiera och installera separat beslutad årsregel före berörda köp och visa verklig orsak. [Regeringen har fastställt 59 600 för 2027](https://www.regeringen.se/artiklar/2026/09/prisbasbelopp-for-2027-faststallt).

## 157-16 · Medium · Bekräftat fel i felhanteringen · Utloggning

[session.mjs:5–18](session.mjs#L5) kör den verkliga händelsehanteraren med ett simulerat felvärde från signOut. Den laddar ändå om sidan. src/hooks/useAuth.ts:119–142,219–233 rensar vyn men läser inte felvärdet. Installerad node_modules/@supabase/auth-js/src/GoTrueClient.ts:3794–3819 kan returnera ett server- eller nätfel innan den lokala sessionen tas bort. På en delad dator kan samma användare därmed komma tillbaka vid omladdning. Inget faktiskt röjande påvisat. Indirekt för bokslutet. Hantera felvärdet, visa spärrat läge och verifiera utloggning före omladdning. scripts/test-auth-focus.mjs:139 täcker inte detta förlopp.

## 157-17 · Medium · Bekräftat fel · Misslyckad prenumerationsändring kvitteras

[session.mjs:19–slut](session.mjs#L19) kör POST-logiken med simulerad verifierad uppsägning. Databasfel och noll träffar ger båda 200 och received=true. src/app/api/webhook/route.ts:50–58,71–79,92–98,109–115,123–132. PostgrestBuilder.ts i node_modules/@supabase/postgrest-js/src r. 82,534–545 returnerar fel som värde. scripts/test-stripe-server-config.ts:22–50 avser konfigurationen. Felaktig åtkomst eller prenumerationsstatus kan bestå utan normalt omförsök. Ingen verifierad betalningsskada. Indirekt för bokslut. Verifiera varaktig uppdatering och antal träffar, särskilj förväntat ignorerade händelser och säkra omförsök samt dubbletter enligt [Stripe](https://docs.stripe.com/webhooks#automatic-retries). Inga riktiga händelser eller nycklar användes.

## 157-18 · Medium · Sannolik risk · Profiländring skriver tillbaka gamla momsval

src/components/ProfileSettings.tsx:99–111,251–295 skickar alla momsval även när bara namnet ändras. Villkoret är ägar-ID, utan kontroll av tidigare version. src/lib/profileWriteGuard.ts:6–13 skyddar identitet. Två samtidiga sessioner med samma ägare kan båda ha full avdragsrätt i vyn. Om den ena väljer ingen och den andra därefter sparar namnet från gammal vy kan full avdragsrätt återställas. Kontroll av kolumnbehörigheter i drift bekräftar att fälten är redigerbara. SQL 20261223185830 r. 16–28,144–146,159–161 kan då ge 25 kr på 2641 för nästa godkända standardinköp om 125 kr i stället för hel kostnad. Gäller även årsskiftet. Spara avsiktliga fält med versionskontroll. Ej reproducerat i två fönster, beror på omläsning och godkännande av nästa bokning.

## 157-19 · Medium · Känd vilande risk · Administrativ radering

Avstängt i båda miljöerna enligt aktuell teknisk flagga. SQL 20261222144535 r. 98–127,152–191 jämför underlaget vid reservation. supabase/functions/delete-user/protocol.ts:46–75 arbetar i flera steg över separata system. Underlaget kan ändras efter reservation, och ett senare fel kan lämna delvis genomförd radering. Se även docs/reviews/KAN-153-2D/README.md:74. Indirekt påverkan genom dataförlust om funktionen aktiveras. Behåll avstängt tills kontrollerad samtidighet och återhämtning verifierats. Ingen körd radering. Architecture.md:363–372 och AGENTS.md:s hänvisning till delete_user_data_atomic behöver särskilja den spärrade äldre vägen från admin_delete_core_v1. KAN-127 är redan känt.

## 157-20 · Low · Bekräftad härdningslucka · Databasfunktion

SQL 20260925000000 r. 1473–1485. is_admin() är den enda av 138 SECURITY DEFINER-funktioner i public utan fast search_path i båda driftmiljöerna. Funktionen kvalificerar public.profiles och auth.uid(), PUBLIC EXECUTE är återkallad och anon/authenticated saknar CREATE på public. Ingen visad behörighetsöverträdelse eller direkt årspåverkan. Följ [Supabases vägledning](https://supabase.com/docs/guides/database/functions#security-definer-vs-invoker) vid separat härdning, behåll KAN-145-rättigheterna och prova rollgränserna igen.

## 157-21 · Low för produkten · Bekräftad beroendevarning · Utveckling

npm audit med projektets låsfil 31 december gav fyra berörda utvecklingspaket. ESLint → @eslint/eslintrc → js-yaml 4.3.2 har [High enligt GitHub](https://github.com/advisories/GHSA-2xrw-5p2q-h55j). minimatch, @isaacs/nonrecursive-glob-match och semver har måttliga varningar via lintverktygen. package-lock.json:1517,2536–2553,4896,5279,5772,6507. Utan utvecklingspaket gav samma kontroll noll. Ingen visad exponering i bokslutet eller behandling av obetrodd YAML i appen. Verifiera utvecklingsuppdatering separat med båda audit-urvalen. .github/workflows/npm-security-audit.yml:31–44 visar allt men stoppar på hög eller kritisk nivå i produktionsurvalet.
