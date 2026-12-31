# KAN-153 9G.2 – samlad lokal korrigering

**Lokal implementation och riktade användarflöden PASS. Samlad verifieringsstatus PARTIAL:** den äldre bekräftelseregressionen stoppar vid sin bevarade frysta dialogreferens. Ingen integritetsaktivering eller publicering har genomförts. Praktisk Production-acceptans kvarstår PARTIAL. Produktmålet och prioriteringarna i AGENTS.md gäller; Adminaktivering NO-GO, KAN-127 pausat.

## Rättning och gemensamma användningsställen

- **Profil/sessionskontroll:** samma ägares SIGNED_IN/TOKEN_REFRESHED suspenderar skrivbehörighet, men behåller biljett och visning tills färsk profil är kontrollerad. Alla valda profilkolumner jämförs; identiska fakta behåller sakgeneration, ändrade fakta får ny biljett. Separata laddnings- och identitetssekvenser stoppar gamla svar och A→B→A. Misslyckad/ofullständig profil avvisas, gammal generation upphävs. Överlappande profilsparande/flikåtergång väntar på senaste säkra läsningen utan falskt sparfel.
- **Granskningar:** tillfällig readiness ingår inte längre som ändrade sakuppgifter i vanlig/utländsk/periodiserad granskning. Presentationens tidigare verifierade blockerare bevaras under kontrollen, medan aktuell skrivbehörighet kontrolleras separat. Vanlig, utländsk, periodiserad och rättelsegranskning binder dessutom sin ursprungliga profilbiljett vid assertCurrent. Elva granskningsdialoger, den gemensamma bekräftelsen och SIE-import spärrar bekräftelse under profilkontroll; de visar inte felaktigt att bokföring pågår. Avbryt fungerar fortsatt.
- **Faktura:** samtliga berörda verifieringsanrop använder en separat verifierad owner-kontroll. verifyProfile returnerar fortsatt token; den jämförs aldrig med owner-id. Varje kontroll fångar biljett, verifierar sessionen och kontrollerar biljett/ägare igen. Befintliga bilage-, review-, kvitto-, försöksoch återhämtningskontroller kvarstår. Testdubblar använder token≠id; invoice-preview returnerar också token enligt faktiskt interface.
- **Profilvy/notis:** ProfileSettings nycklas på ägare, inte laddningsgeneration. Sparande väntar på verifierad återläsning, och knappen spärras vid pågående kontroll. Lokal draft och sparbekräftelse överlever normal återvalidering. Ny ägare/ogiltig profil återställer fortfarande tillträdet.
- **Läsande återhämtning:** SIE-ångring, moms, årsavskrivning, inventariestatus och fakturaförsök läser om rätt ägares sparade status när profilen åter är redo. Tillfällig väntan skriver inte över tidigare markörer eller visar bestående profilfel. Olösta försök förblir blockerade; ingen automatisk bokföring/ångring, återupptagning eller upplåsning.
- **Scroll:** gemensam `html:has(dialog:modal)` låser dokumentets scroll. Den gäller samtliga 19 inventerade native-modalägare, inklusive den gemensamma dialogramen. Nästlade dialoger behåller låset till sista stängningen; tidigare scroll och fokus återställs utan manuellt skrivna globala stilar. Dialogens egen scroll och tangentbordsstöd bevaras.

[Användningskarta och ursprungsjämförelse](mechanism-inventory.json): 38 direkta profilkontextkonsumenter, fyra verifyProfile-konsumenter, 19 native-modalägare. Inga alternativa role=dialog-modalvägar hittades i berörd app-/komponentyta. Vanlig, utländsk, periodiserad, inventarie-, faktura-, kundfordringslista-, leverantörs-, rättelse-, moms-, årsavskrivnings- och SIE-yta är kartlagda. Kundfordringslistan använder samma fakturacontroller/assertCurrentBatch och separat spärrad dialog. SIE:s ingående balans/verifikationer presenteras inne i den bevarade importramen; importbekräftelsen spärras separat. Bokslutschecklistan hade redan suspend/resume på contextReady och kräver ingen försvagning. Andra ekonomiska tjänster behåller verifierad server-/tokenkontroll.

## Vad infördes i KAN-153?

Jämförelse mot tidigare Production **68989a7b24f1281918f6da3e6101b1f6824292c4** och publicerad KAN-153 **0f49cc78dc0c038ced81572e62dc4278967c3b76**:

| Observation | Ursprung |
| --- | --- |
| Småföretagarbekräftelse | Avsedd och redan tidigare befintlig. Hela startOrdinaryReview inklusive villkor och payload är oförändrad av rättningen. |
| Försvinnande granskning/kvarliggande ändringsmeddelande | Granskningshook/scope/meddelande infördes i KAN-153 och kopplades till en äldre profilgenerationsmekanism. useAuth före KAN-153 är byteidentisk med den publicerade KAN-153-versionen. |
| Bakgrundsscroll | Ny granskningsyta i KAN-153 saknade scrollås; det gemensamma native-modal-låset saknades även i äldre kod. |
| Fakturans token/id-fel | Infört i KAN-153:s nya gransknings-/försöksvägar. Tidigare fakturakod inväntade tokenkontrollen utan denna felaktiga id-jämförelse. |
| Sparbekräftelse tappas | Historiskt profil-null/nyckelommonteringsproblem, redan före KAN-153. |
| SIE:s kvarliggande profilfel | Ny owner-bunden återhämtningshook i KAN-153, utlöst av historisk profilåtervalidering. |

Ingen verklig kundprofil eller Production-data lästes för jämförelsen.

## Riktad verifiering

Alla browser-/buildkommandon kördes inom samma tidigare verifierade **MXC-profil**, SHA256 `60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925`: loopback och två byggfontdomäner, övrig extern trafik spärrad. Ingen kandidat aktiverad. Byggprocessen överlagrar relevanta miljövärden med avsiktligt ogiltiga syntetiska strängar; inga hemligheter eller miljöfiler lästes/ändrades av agenten. Inga API-handlers/hosted-/DB-tjänster anropades.

| Kommando/underlag | Slutresultat |
| --- | --- |
| test-auth-focus | PASS, faktisk installerad Supabase-SDK:s hidden→visible recovery, 1280/390 px, refresh/USER_UPDATED/utloggning/ägarbyte/fel. Återanvänt efter sista presentationsändringar som inte ändrar denna hookväg. |
| test-profile-context | PASS, sena och samtidiga läsningar, A→B→A, felaktig/ofullständig profil, spärrade skrivningar under behållen vy, tokenbindning, avmontering. |
| test-profile-drafts | PASS, verkliga profil-/authkomponenter och användarbundna utkast; gamla assertions bevarade, fixture-nyckeln följer rättad produkt. |
| test-profile-sie-presentation | PASS i berörda positiva presentationsgrenar. Tidigare genomförd körning återanvänd: samma verifierade kontext är konstant redo i denna fixture; ändrade väntelägesgrenar testas separat i nya flödesprovet. |
| test-kan153-session-revalidation | PASS, tio verkliga granskningscontrollers plus fem återhämtningskontroller. Oförändrad respektive ändrad profil, refresh, draftändring, granska/avbryt/granska igen, verklig fakturaägarkontroll med token≠id, invalid identity, profilsparande+överlappande refresh, SIE-status, olösta markörer, scroll/nästlade dialoger/fokus/Tab/Shift+Tab/Escape. Noll browserfel/oväntade nätverksanrop och ekonomiska dispatchar; enbart en syntetisk in-memory-profilsparning. |
| TypeScript | PASS över slutlig produktkod. |
| Produktionsbuild | PASS över slutlig produktkod, kompilering/TypeScript/datainsamling och 8/8 statiska sidor. Ingen verklig driftkonfiguration verifieras av detta. |
| Nya gemensamma hooks, riktad lint | PASS, noll fynd. Nytt render-ref-fynd rättades utan regelundantag. Ingen generell lintstädning/full lint. Tidigare accepterad lintskuld är inte omräknad. |
| Sex ekonomiska skrivkontrakt | PASS, samma payload-/argumentassertions som befintlig bekräftelseregression. SQL/Edge/ekonomisk kärna oförändrade. |
| test-confirmations | **FAIL vid förväntad bevarad råhashspärr**, först OrdinaryBookingReview. Föregående skrivkontrakts-/riktade lintkontroller passerade, men hela browserdelen kördes inte. Ingen automatisk hashuppdatering, assertionförsvagning eller säkerhetsbypass. |

Tidiga typ-/fixture-/lokatorfel och alla delkörningar bevarade i separata artefakter. Oavslutade prov återupptogs med rätt förutsättningar; oförändrade godkända prov återanvändes. Kompletterade/asynkront ändrade ytor verifierades igen. Tidigare ekonomiska beräknings-/SQL-/kvitto-/serverbevis från 9C–9G återanvänds; ingen ny full regression eller DB-körning.

## Exakt förberett integritetsgodkännande

[Kandidatmanifest V3](candidate-manifest.json), SHA256:

**67d194192e4eb4f0b70f21d5ab9b4b5512f6a4bc2e4ff5a737cf58f8ab61b9a1**

**31 produktändringar**, **448 skyddade kandidatfiler**, **517 direkta kontroll-/testbindningar**, samtliga **99 migrationer/22 KAN-153** i exakt oförändrad råhash-/versionsordning. Fast produktreferens **66e0434b2dd85959aafdb8e81ef739f6161da630**, träd `5c4fb5cbfc8ef3f0bb4b41a0a195388b202470dc`, permanent manifest `eaa3aead53733e9ecb31142b1a4276ea8dfb63f6b17c90fd25df1bc8d4ba068f`. Arbetsbas **2fd83518c925dd4e63fe64042aa7fe15d5e028d1**. Fasta kontrollpinnar, V3:s append-regel och migrationslås orörda.

[Förslag och råhashinventering](integrity-proposal.json), [åtta exakta frysta bekräftelsereferenser som behöver separat beslut](frozen-confirmation-reference-proposal.json). Originalreferenser/assertions är bevarade. Bindningarna och baserna är läsande förkontrollerade; full kandidatvalidator är fortfarande avsiktligt spärrad före ägargodkännande. Registret är byteexakt tomt och verklig kandidatkontroll nekar `Candidate has no project-owner approval`. Ingen syntetisk/in-memory-approval injicerades för den verkliga kandidaten. Äldre kontextindex i supportmaterialet förblir historiskt underlag, ingen permanent referensövergång görs här.

Git-förkontrollen normaliserade enbart CRLF till LF i två redan ändrade filer, useAuth.ts/profileContext.ts. Staged bytes och kandidatbytes är därefter identiska. TypeScripts emitterade JavaScript före/efter är byteidentisk; riktade resultat, typer och build återanvänds utan onödig omkörning. Föregående förslag och ursprungsbytes finns bevarade i råbevisens before-git-normalization; kvitto git-normalization.json. Inga migrationer, källtextinnehåll eller kontrollpinnar ändrades av normaliseringen.

**Nästa beslut:** exakt integritets-/referensgodkännande och fortsatt riktad kontroll, därefter separat publicerings-GO enligt projektets protokoll. Detta är inte ett nytt slutgodkännande av Production-acceptansen.

## Bevarande och leveransgräns

Råbevis: `coverage/kan153-9G2/84fed692-d692-4105-b047-a57bcb7d3283/`; nya browserprov i separata `coverage/kan153-9G2/session-<UUID>/`. [Samlat kvitto](verification.json). Produktionsmain, Staging, permanent referens, godkännanderegister och tidigare arbetsmaterial är bevarade. Ingen Production-skrivning, DB-anslutning, användarradering, push, deployment, full regression eller Jira-ändring. Lokal checkpoint omfattar endast rättningen, relevanta fixtures/tester och 9G.1/9G.2-dokumentation; den innebär ingen referensaktivering eller publicering.
