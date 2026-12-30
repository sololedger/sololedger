# KAN-153 7C – tekniskt underlag och verifiering

[Rapport och visuellt prov](README.md), [slutavstämning](closeout.json), [ursprungligt verifieringskvitto](verification.json). Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: korrekta och begripliga årsvisa arbetsflöden för Jessika; bokföringshistorik, användarisolering och dataintegritet först. Osäker → SoloLedger gissar inte. 7B är slutgodkänt inom lokalt verifierad omfattning enligt aktuellt GO. 7C är genomförd inom godkänt lokalt GO; produktägaren har enligt aktuell återupptagningsinstruktion visuellt godkänt de provade dialogerna på 3197. Detta utökar inte acceptansen till oprövade flöden eller publicering.

## Avslut efter avbrott

Implementation och riktad verifiering var redan färdiga när användningsgränsen avbröt avslutningen. Vid återupptagandet matchade samtliga 20 sparade filbindningar och tolv skyddade filavtryck det ursprungliga verifieringskvittot. Samtliga refererade bevis fanns kvar; sparade resultat och lint återlästes. Inga tester kördes om, ingen produktkod eller testkod ändrades och ingen provserver startades om. Endast aktuell statusdokumentation och ett nytt slutavstämningskvitto tillkom/uppdaterades. Föreversionerna och det ursprungliga verifieringskvittot bevaras; dess dåvarande väntestatus är historisk. Etapp 9:s dokumenterade uppföljning kvarstår.

## Arbetsläge och bevarande

- Verifierad arbetskopia `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt fortsatt okommitterat; inget staged, commit, push, publicering eller Jira-mutation.
- Förekopior/Git-status: `coverage/kan153-7C/start-858f307e-379a-460c-81e4-4fb65261bcda/`. Befintliga källor, provföretag, DB, migrationer och verifieringsbevis bevarade. Inga credentialfiler lästa/kopierade/hashade, inga installationer, inga worktrees skapade/raderade. Äldre 7B-provserver lämnas kvar; endast denna etapps egen preliminära 3197-server ersattes av slutversionen. Tidiga artefakter ligger kvar.
- Ingen DB-anslutning, DDL, databasskrivning eller DB-test. Ingen Staging/Production, verklig kunddata, Auth/Storage/Stripe- eller miljöändring. Adminflaggan orörd/inte aktiverad enligt tidigare underlag, ingen ny DB-kontroll. KAN-127 fortsatt pausat.
- Jira KAN-153 läst: High/To Do, inte ändrat. Användarens aktuella GO styr lokal etappstatus; inga Jira-statusförändringar antas.

## Återanvänd presentation, behåll domängränser

`ConfirmationDialog` återanvänder befintlig `SieImportDialogFrame` med valfria etiketter, CSS-klass, fokusmål och fokusretur. SIE-standardvärdena och det befintliga SIE-innehållet behålls. Ny bekräftelse har grön SoloLedger-rubrik, separat innehållsrullning och synlig footer; Avbryt är initialt fokus. Kontoradering/årslås har röda tydligt namngivna åtgärdsknappar, övriga gröna.

`useConfirmation` är en liten presentationshjälpare: ingen serveråtkomst, lagring, försöksnyckel, generell transaktionsmotor eller automatisk återförsökspolicy. Den tillåter en aktiv förfrågan, ingen kö. Byte av renderad scope eller avmontering avslutar väntande bekräftelse med nej. Gammal callback får inte bekräfta en senare förfrågan. En redan öppen modal hindrar en andra bekräftelse. Befintliga åtgärdsspärrar gäller även efter att dialogen stängts och operationen startat.

Fokusretur använder tidigare kontroll. Kontoradering fångar den före sin första läsning/väntespärr. Om kontrollen tillfälligt är inaktiv görs ett avgränsat nytt fokusförsök efter nästa render; en ny öppen modal får inte få sitt fokus stulet. SIE:s ursprungliga användning får ingen sådan extra schemaläggning utan uttryckligt returnFocus.

| Bekräftelse | Bindning och bibehållen effekt |
|---|---|
| Småföretagarundantaget | Befintlig kategori-/profil-/form-/fil-/årskontext. Samma uttryckliga uppgift om vanlig svensk försäljning och undantag på datumet; samma `ne_sales_basis`/`ne_sales_basis_confirmed` till befintlig preview. Profilen kontrolleras igen efter medgivandet. Därefter den redan godkända ekonomigranskningen, aldrig överlappande modaler. Medgivandet bokför inget. |
| Årslås | Samma valda år, permanenta konsekvens, datumregel och befintligt `runCorrectionYear`-/försöksprotokoll. Datum och väntespärrar kontrolleras igen efter bekräftelse. Ingen ny låsregel eller upplåsning. |
| Oanvänt konto | Samma konto-ID/egen användare, befintlig H6-användningskontroll och backend-trigger. Efter den nu asynkrona dialogen krävs samma profilgeneration, ny identitetskontroll och ny användningsläsning. Okänt/felaktigt andra underlag eller användning nekar DELETE. En lokal synkron spärr hindrar parallella raderingsförberedelser. Samma DELETE-filter; inga ändringar i historik eller server. |
| Rensa betalningskonto | Samma roll, nuvarande konto, profil och befintliga tillgänglighetsvillkor. Beskedet förklarar stoppade beroende flöden och oförändrad bokföring. Samma `onClearPaymentAccountRole(role)`. |
| Inlämnad momsdeklaration | Period, datum, profil, rapportunderlag och tillåtlighet binds. Samma datumkontroll och refs återkontrolleras efter bekräftelse. Samma RPC-argument. De etablerade texterna om redan inlämnad deklaration, ingen Skatteverket-inlämning, ingen ny verifikation och ingen betalning bevaras. Samma 7B-resultat/omläsningsvarning. |
| Fakturaredigering | Befintlig obokförd faktura, redigeringsfält, verkligt File-objekt, behållen bilaga, register, ägare, år, momsprofil och försöks-/lagringsspärrar binds. Native formulärvillkor återkontrolleras. Avbryt laddar inte upp fil och skapar ingen begäran. Efter uppladdning/profilkontroll krävs fortfarande samma bekräftade kontext. Befintligt payloadbygge, `update_customer_invoice_unbooked_atomic`, försöksprotokoll och resultatbesked återanvänds. Inget VER eller ny ekonomisk granskning/serverplan läggs till. |

Klientkontrollerna gäller bekräftad renderad kontext och befintliga servergränser. De skapar ingen ny servergaranti för atomärt granskad fakturaversion eller kontots läs-/raderingsmellanrum; backendens befintliga regler och skydd förblir avgörande. Ingen sådan serverutökning påstås.

### Riktat bekräftat fel i betalningskontots väntespärr

Föreversionens `handleClearPaymentRole` satte `rolePending.current=true` men släppte aldrig ref-spärren i finally. Två syntetiska avsiktliga anrop mot exakt förekälla gav ett anrop och kvarhållen spärr. Efter den avgränsade rättningen ger de två anrop och slutligen false. `coverage/kan153-7C/role-guard-d70c8a97-83c7-4c1e-860d-6c60bd835ff0/result.json`. Upprepade operationer och dubbla klick provas också i browser. Ingen server-/betalningskontoregel ändrades.

## Ekonomisk integrationskontroll

Endast presentationsbeslut och deras nödvändiga nya återkontroller ändras. Verifikationer, journalrader, källor, moms/NE/resultat/balans, dashboard, uttag, fakturabetalningar/fordringar, rättelser, SIE och bokslutsregler har ingen ny beräknings-/skrivväg. Årslås och deklarationsmarkering använder sina befintliga servervägar. De verkliga skrivuttrycken, fakturapayloadbygget och småföretagarflaggorna jämförs exakt före/efter i sex filer. Tolv godkända gransknings-/resultat-/modellfiler binds med oförändrade avtryck.

UI-gränsen kräver riktade skrivfria/syntetiska kontroller, inte ny ekonomisk DB-/rapport-E2E. Ingen ekonomisk helkedja har körts i 7C. Tidigare accepterade etapp 3–6-bevis och [7B:s resultat-/återhämtningsverifieringar](../KAN-153-7B/TECHNICAL-NOTES.md) återanvänds inom dokumenterade gränser. Hosted kompatibilitet/publicering eller verkligt årslås/deklaration är inte verifierade av provvyn.

## Genomförd verifiering

| Kontroll | Bevis |
|---|---|
| **86 browsergrupper + en käll-/lintgrupp PASS** | `coverage/kan153-7C/check-55e1203f-3748-4232-bb61-1cb551d3613d/`. Alla sex verkliga handlers, gemensam riktig dialog/hook/frame och riktiga rena formatterare/payloadbygge med syntetiska tjänster. 320/390/1440 px, 390×480, säkert Enter/Avbryt/Escape/Tab, fokusretur, bevarade fält/native filval, noll skrivningar före/vid avbrytande, exakt en sändning vid dubbelklick, väntespärr och frigiven rollspärr. Ändrad scope/ägare/profilgeneration i alla sex flöden; ändrad kontoanvändning/aktör; ändring under filuppladdning; en modal/ingen kö; avmontering; befintliga tillgänglighets-/låsregler. Noll browserfel/externa anrop. |
| Käll-/payloadbevarande och lint | Samma katalog: `lint.json`, `bindings.json`, `result.json`. Inga nya lintanmärkningar. Page har samma sex fel/en varning, Profil samma åtta fel; övriga fyra befintliga berörda moduler och två nya produktmoduler rena. `tests/fixtures/confirmationWrites.json` bevarar förekällans skrivuttryck och tolv skyddade filavtryck. |
| TypeScript | Slutlig `tsc --noEmit --incremental false` PASS, `coverage/kan153-7C/typecheck-final.txt`. Avgränsad före-/efter-whitespacekontroll PASS. Ingen full projektlint, build eller regression. |
| Befintlig browserregression | **24 grupper PASS**, `coverage/kan153-3B/browser-2026-12-28T19-05-44.994Z/`. Ekonomiska resultat, väntan, dubbelklick, stängning, kvitto och SIE-/inventariedialoger på fyra bredder. |
| Befintliga resultat-handlers | **Elva grupper PASS**, `coverage/kan153-7B/handlers-3e9ba6cf-662e-4bf7-b6bc-9a98a644a741/`. Standardbokningens beständiga kvitto/omläsnings-/lagringsproblem, abonnemang och bilagefel. |
| Exakt slutlig provvy | HTTP 200, sparad/serverad HTML och alla bundna källor matchar. **Tolv läsande browsergrupper PASS** på 390/1440 px samt kort mobilvy; alla sex dialoger öppnade/avbrutna, noll simulerade skrivningar/uppladdningar och noll browserfel/externa anrop. `coverage/kan153-7C/live-preview-50c357e6-ce9f-477b-b9a6-308b2b87d62b/`. Slutlig sparad vy: `coverage/kan153-7C/preview-e4b2bf2d-74f6-4c88-b57c-95df355776e2/`. |

Desktop-/mobilbilder, tydliga knapptexter, fokusmarkering och den korta vyns rullning/footer har granskats. Tidiga förekällor/felunderlag bevaras. Under utvecklingen rättades två fragmentstängningar och scope-memoobjekt innan slutlig grön TypeScript/lint. Ett test räknade först även modellens `economicAction.confirm` som browser-confirm; kontrollen skiljer nu anropen åt. Den första syntetiska http-domänen saknade webbläsarens `crypto.randomUUID`; testet kör nu på betrodd loopbackadress med verklig UUID-generator. Testet för ändring under uppladdning inväntar att den ändrade React-vyn är commitad innan uppladdningssvaret släpps, så samma renderade kontext som produktens kontroll verkligen provas. Detta utökar inte garantin till ocommittade renderövergångar eller serverversioner.

## Samlad provvy och nästa chatt

[http://127.0.0.1:3197/](http://127.0.0.1:3197/). Sex knappar. Fakturaredigering öppnar först ett syntetiskt formulär; ändra fält/välj valfri lokal provfil och välj Spara ändringar. Efter bekräftelse finns Slutför simulerat svar. Knappar för en ny operation är spärrade medan svaret väntar. Småföretagarsteget visar att befintlig ekonomigranskning är nästa steg; denna provvy visar inte en fabricerad ekonomisk serverplan och bokför inget.

`npm run test:confirmations` kör endast den riktade syntetiska verifieringen. `node scripts/preview-confirmations.mjs` startar den lokala statiska provvyn; starta inte en andra server om 3197 redan lyssnar. Inga tidigare DB-/prepare-/installationsskript behövs eller får omköras här.

Etapp 9 följer upp [7B:s dokumenterade import-/mockbegränsningar](../KAN-153-7B/TECHNICAL-NOTES.md#äldre-verktygsbegränsningar). Dessutom är 7B:s frysta källreferens i `test-result-notices.mjs` inte en giltig PASS-referens för de fem nu uttryckligen ändrade föräldrafilerna. Originalreferensen och verktyget har bevarats, inte skrivits över eller kringgåtts. 7C har en separat oförändrad-skrivpayloadkontroll och sina riktade browserprov. Fullkedjans referens-/testsamordning hör till etapp 9; ingen full regression eller testverktygsombyggnad ingår nu.

Nästa steg: separat GO. Produktägarens visuella godkännande av de provade dialogerna är dokumenterat ovan. Ingen följdetapp, Jira-, commit-, Staging- eller Productionåtgärd är förhandsgodkänd.
