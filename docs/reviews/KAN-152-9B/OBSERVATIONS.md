# KAN-152 – 9B avgränsade observationer

Inga kandidatbundna produkt-, kontroll-, test- eller fixturfiler ändras i 9B. Råa körresultat behålls även när orsaken ligger i äldre testantaganden. Slutliga antal och integritetsstatus redovisas i README efter avslut.

## Testuppsättning för Moms

`scripts/test-accounting-panel-loads.mjs` godkänner först sina loaderprov för fakturor, inventarier, historiska år och Moms (inklusive städning, gamla svar, fel och återförsök). Därefter avbryts `reportGuards` med `ReferenceError: declarationDateField is not defined`. Den avgränsade läsande diagnosen visar att skriptets VM-kontext inte tillhandahåller det datumfältsobjekt som den slutgodkända Moms-komponenten använder.

Detta är en verifierad brist i testuppsättningen. Det avbrutna testets återstående assertions är inte verifierade av den körningen. Separata datum-/Momsprov redovisas med sina egna resultat; de ometiketterar inte detta steg till PASS. Ingen ekonomisk assertion tas bort och ingen omkörning med ändrade kandidatbytes görs.

## Befintligt offentligt röktest

Originalet `tests/e2e/public-auth.spec.ts` körs mot den faktiskt byggda Next-appen. En av tre tester godkänns. Två underkänns på texten `Fleranvändarsystem`, som inte längre visas efter den slutgodkända Auth-designen. Den läsande diagnosen är begränsad till testets förväntningar och faktisk presentation.

Ett separat kompletterande syntetiskt röktest av aktuell presentation verifierar inloggnings-, registrerings- och återställningsnavigation, etiketter, tangentbord, bevarad frågelänk och bredd vid 1440/390/320 px. Två autentiseringslösa API-prober nekas med 401. Inga formulär skickas och inga verkliga inloggningar, mejl eller betalningar sker. Originalets två underkända resultat kvarstår.

## Tidsberoende datumprov för Moms

`scripts/test-vat-presentation.mjs` godkänner presentations-/periodstatusdelen vid 1440/768/390/320 px. Den delen sätter uttryckligen testklockan till 2026-12-21. Datumdelen skapar därefter nya sidor utan denna klockinställning och förväntar sig att `22/12/2026` ska nekas som framtida datum. Körningen sker 2026-12-22, då datumet är tillåtet enligt befintlig regel (högst dagens datum). Assertionen på rad 77 får därför en aktiv deklarationsknapp. UTC-datumet bekräftades separat till 2026-12-22; komponentens `todayIso`, maxdatum och datumregel är lästa.

Detta är ett konkret tidsberoende testantagande, inte belägg för att tom/ogiltig datumtext kan använda dolt tidigare datum. Resten av den avbrutna datumdelen har inte slutförts i 9B. Tidigare accepterade datumprov kvarstår som historiskt underlag; ett grönt nytt slutprov påstås inte. Ingen klockpatch, teständring eller produktändring görs för att dölja utfallet. Nästa avgränsade rättning bör låsa testdatum även för datumdelen och behålla samtliga ekonomiska spärrassertions.

## Äldre singular-/pluralförväntning i SIE-prov

`scripts/test-ne-chart-review.mjs` avbryts på rad 153 eftersom det söker `Importera 1 verifikationer`. Den faktiska dialogens tillgänglighetsträd visar knappen `Importera 1 verifikation`, enligt den uttryckligen godkända singularrättningen i etapp 6. Samma äldre locator finns även på rad 158. Tidigare assertions för NE-granskningsvarningar har passerat fram till denna punkt, men återstående steg/bredder i det avbrutna kommandot får inte räknas som godkända.

Det verifierade felet är här testets textförväntning. Testets krav på granskningsvarningar, bibehållna belopp, årslås, aktiveringsvillkor och noll externa anrop ska bevaras vid en separat godkänd uppdatering. Inga bundna test- eller produktfiler ändras i 9B.

## Äldre rubrikantagande i Årsavslutsprov

`scripts/test-year-end-guide.mjs` stannar i navigationshjälparen, rad 59, innan Årsavslut öppnas. Den kräver att varumärket SoloLedger har rollen heading. I den godkända gemensamma navigationen är varumärket ett kraftigt/kursivt stycke och sidans namn, här Bokföring, är huvudrubrik. Körningens tillgänglighetsträd och `Layout.tsx` bekräftar denna struktur. Det är ett konkret föråldrat presentationsantagande i testets startvillkor.

Årsavslutsguidens efterföljande navigations-/checkliste-/spar-/fokusassertions har inte körts i detta steg och får inte räknas som godkända. Separata årsavslutsdomän-/checklisteprov och det aktuella Auth-/ägarkontextprovet har egna gröna resultat. Vid separat godkänd testanpassning ska startvillkoret följa den aktuella rubrikhierarkin medan samtliga efterföljande funktionella krav behålls.

## Infällda fakturaåtgärder i KAN-141-provet

`scripts/test-kan141-client.mjs` kördes med det verkliga godkända kandidatläget, inte harness-/baseline-läge. Det passerar inledande val av år/NE och kontrollen att en obetald faktura blockerar årslås, men avbryts på rad 121 när det söker en direkt tillgänglig knapp `Bokför kundfordran` efter navigation till Fakturor.

Den läsande diagnosen visar att provet inte öppnar någon av den godkända designens infällningar: den gemensamma kundfordransknappen ligger i `details.invoice-year-end`, och den individuella knappen i fakturadetaljen med `hidden={!expanded}`. Rollocatorn hittar därför ingen synlig knapp. Detta är ett konkret saknat interaktionssteg i testet; samma bokningshandlers och disabled-villkor finns kvar i produkten. Det är inte ett nytt bevis för att hela kedjan faktura → NE fungerar.

Provets efterföljande boknings-/återinläsnings-/sena-svar-/fel-/ägare-/år-/öresgränskontroller är alltså inte slutverifierade i denna körning. De ska behållas, med ett uttryckligt val och öppnande av avsedd fakturaåtgärd i separat godkänd testanpassning. Ingen riktig bokföring eller bundet filingrepp har skett.

## Build och miljö

Produktbuild sker i en separat kopia under `coverage/`, med byteidentiska produktkällor och syntetisk konfiguration utan kopierade miljö-/credentialfiler. Installerade Nexts fonttesthook ersätter externa Google-fonts med lokal syntetisk CSS. Leverans av verkliga fontfiler verifieras därför inte. Slutlig webpack-build är grön; föregående försök med otillräcklig fontfixtur respektive saknad syntetisk servernyckel bevaras som miljödiagnostik.

Det kompletterande röktestets första start saknade föräldraprocessens lokala Playwright-cacheinställning. Den rättades enbart i lokal testmiljö. Originalets redan körda tre tester återanvändes vid kompletteringen. Tillfällig Next-server och nätproxy stängdes av testets finally-block; tidigare previewservrar lämnas kvar.

## Befintliga statiska begränsningar

Full TypeScript-kontroll har fyra kända fel i den genererade artefakten `test-results/kan114-production-public-1797798086399/public-auth.spec.ts` (saknad fixture och tre implicita any). Produktkontroll med befintlig avgränsad konfiguration är grön. Inga produktfiler undantas och ingen genererad evidens tas bort.

Lintjämförelsen för 33 berörda källfiler visar 24 fel och två varningar, inga nya diagnoser mot HEAD. Detta är inte full lint-PASS. Separat beslut behövs för hantering av kvarstående test-/artefaktproblem före en grön samlad verifiering; varje ändring i bundna källor kräver nytt manifest och uttryckligt GO.
