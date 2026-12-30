# KAN-153 5U.1 – tekniskt granskningskontrakt för rättelser

## Mandat och faktisk status

Läsande analys och **förslag**, ingen implementation eller ny testverifiering. Invänta separat GO. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

Verifierad arbetskopia: `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Omfattande tidigare modifierade/ospårade filer och bevis finns; inget staged. Endast denna fil tillkommer genom 5U.1. **5R och 5T är slutgodkända lokalt enligt aktuellt GO.** Äldre acceptanstext i PROJECT_STATE.md/5T-rapporten är därmed passerad; ingen omprövning görs.

## Återanvända källor och läsande kontroll

- [3F.1:s rapport](../KAN-153-3F1/README.md), [verifieringskontrakt/bevis](../KAN-153-3F1/verification.json), sparade hosted-definitioner/katalog samt migration `20261223072138_kan153_correction_year_receipts.sql`.
- [Etapp 5:s serverkontrakt](../KAN-153-5E/TECHNICAL-CONTRACT.md), [periodiseringsflödet](../KAN-153-5H/README.md), [5R](../KAN-153-5R/README.md) och [5T.1](../KAN-153-5T/5T1-TECHNICAL-CONTRACT.md). Tidigare giltiga prov återanvänds inom dokumenterade gränser.
- Aktuell kod: `page.tsx` (handleDelete/runCorrectionYear), `TransactionTable.tsx`, `TransactionCorrectionHistory.tsx`, `transactionSourceUi.ts`, `correctionYearAttempt.ts`, `correctionYearService.ts`, `useCorrectionYearAttempt.ts` och `PeriodizedBookingReview.tsx`.

Aktuella lokala SQL-definitioner lästes med `pg_get_functiondef()` via etablerad anslutning med `default_transaction_read_only=on`. Kontrollerad identitet: `sololedger_kan153_5d_20261223_9eb8acbc`, **127.0.0.1:5432**, OID **111848**, PostgreSQL 17/postgres, markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions. Inga affärsrader lästes.

Tio relevanta definitioner och deras ACL matchade exakt sparat 5T-underlag i `coverage/kan153-5T/prepare-186b8ea8-e2a1-4b82-81dd-68862b1b125e/functions-before.json`: rättelsekärnan, försökskärnan, legacyvakten, terminalvakten, momsgrinden, årsgränsen, SIE-kedjan, källpolicyn, källvakten och NE-arvet. Rättelsekärnan matchade även 3F.1:s sparade hosted-definition. Aktuella unika index, relevanta triggers, kvittovillkor/FK, RLS och tabellgrants lästes. Detta styrker den lokala kandidatens analysgrund, **inte aktuellt hosted tillstånd eller hosted paritet**. Ingen produktändring görs utifrån antagen databasstruktur.

## Befintlig ekonomi och datum – oförändrat kontrakt

`create_correction_transaction_atomic(uuid)` spegelvänder faktiska originalrader: samma konto, debet blir kredit och kredit blir debet. Ingen omräkning av moms, avdrag, kategorier eller betalningskonto. Ny transaktion är bokförd, `is_correction=true`, har `corrects_ver_nr` och befintlig källa `manual`; originalets amount/type/vat_rate och befintliga beskrivningsregler bevaras. Originaltransaktionen och journalhistoriken skrivs inte om.

| Del | Datum | Vad skapas? |
|---|---|---|
| Vald originalverifikation | `greatest(current_date, original.date)` enligt servern | En ny rättelseverifikation med originalets samtliga rader spegelvända. |
| Kopplad periodiseringsvändning, när vald transaktion är huvudbokningen | Vändningens **eget befintliga datum**, även framtida | En andra rättelseverifikation med vändningens samtliga rader spegelvända, i samma databastransaktion. |

Servern söker vändningen genom ägare, `periodization_group_id` och `is_periodized_reversal=true`. Saknad vändning ger i befintlig kärna ingen fabricerad extrajournal. Direkt rättelse av en vändning drar inte automatiskt med huvudbokningen. Detta är inte ett nytt erbjudet UI-flöde. Flera möjliga vändningar får inte presenteras som ett säkert identifierat paket; den nya granskningen ska stoppa med begriplig granskningsorsak i stället för att gissa eller reparera gruppen.

Huvudrättelsens faktiska år och eventuell vändnings år kontrolleras. Ingen ny regel om att båda rättelserna måste ligga samma år eller på dagens datum. Befintliga journal-/inventerings-/årslåstriggers gäller dessutom. Verifikationsnummer tilldelas först vid skrivning; preview får visa antal nya verifikationer, aldrig reserverade framtida VER-nummer.

Varje originals journal måste finnas och ha entydigt VER. En befintlig direkt rättelse stoppar ny rättelse av samma VER; `transactions_one_correction_per_original(user_id, corrects_ver_nr)` är sista dubblettskyddet, även om andra paketdelen felar sent. Hela paketet rollbackas tillsammans.

Kedjor följs genom `corrects_ver_nr` och ägarbundna journalnummer. Befintlig SIE-kedjehjälpare avvisar cykler, saknade och tvetydiga föräldrar. Momsrättelsekedjor begränsas av KAN-124. UI-historikens separata läsning är presentation, inte auktoritativt beslutsunderlag. Inga nya kedjeoperationer, redigeringar eller ångringar införs.

## Befintliga spärrar och lås

Årsgräns tas först; rättelse använder delat lås, återhämtning/legacyavslut exklusivt. READ COMMITTED krävs. 3F.1 tar därefter användar-/nyckellås och kontrollerar exakt tidigare kvitto. Ekonomikärnan förläser låsdomänen, tar samtliga relevanta momsmånader kronologiskt och därefter original/vändning, kedja/journal och relevanta periodrader. Underlaget läses om efter låsväntan. Utökad momsdomän efter radlås avvisas med `40001`, utan sena månadslås.

KAN-124 granskar verkliga momsnetton per konto/period för manualunderlag: entydig ursprungsperiod och rättelseperiod, SoloLedger och öppet; stängt/deklarerat, oklar historik, vissa omvända momskonton/265x, negativa/icke-finita underlag och momsrättelsekedjor kan kräva separat hantering. Exakta befintliga fel och `KAN124_*`-detaljer bevaras. Övrig momsperiodskontroll och SIE:s särskilda års-/period-/omvänd-momsspärrar gäller fortsatt.

Källpolicy och `prevent_disallowed_generic_correction_insert` skyddar systemverifikationer, inklusive VAT V2/momsavslut. Fakturor, bokslutsskulder, inventarier och SIE-ångring behåller sina separata gränser. 5U utökar inte vilka åtgärder som erbjuds. Personalrelaterade importerade rader får ingen ny skattebedömning eller personalfunktion.

## Konstaterad granskningslucka

Nuvarande confirm i `handleDelete` visar ett original-VER och ett generellt påstående om nollning. Det visar inte datum, hela periodiseringspaketet, namngivna journalrader eller effekten per år/period. 3F.1 binder **användare, nyckel, åtgärd och mål**, men inte en tidigare visad ekonomisk plan. Detta är en lucka mot etapp 5-kontraktet; ingen ny konstaterad felkontering eller brist i godkänd återhämtning påstås.

## Minsta föreslagna komplettering

### Skrivfri plan och synlig granskning

Ny avgränsad `preview_correction_review(p_target jsonb)` och kontrakt `correction-review-v1`. Ingen ny tabell eller generell bokningsmotor. Preview är STABLE/skrivfri: ingen nummerförbrukning, reservation, kvitto, uppladdning eller klientförsök. Förslaget delar en privat rättelsespecifik faktainsamling/plan med bekräftelsen och återanvänder befintliga valideringar.

Planen innehåller exakt mål, version, serverns beräknade datum, paketmedlemmar och deras original-UUID/VER/datum/beskrivning/källa/grupp, originaljournalernas radidentiteter/konton/debet/kredit/datum/beskrivningar, relevanta kedjelänkar/direkta rättelser, NE-klassning som kan ärvas samt relevanta år-/momsperiodfakta. Frånvaro av vändning/rättelse är också ett bindande faktum. SIE-anor döljs inte om ett redan tillåtet mål har sådana; dess befintliga gränser ändras inte.

Varje planerad ny verifikation visar vilket original den rättar, eget datum, alla spegelrader och separata debet-/kredittotaler. Kontonummer kombineras med befintliga kontonamn/BAS-hjälp och radbeskrivning. Saknat namn anges öppet; inget BAS- eller skatteantagande görs. Bilage-/historikreferens kan visas läsande utan ny uppladdning eller kopiering.

Dialogen återanvänder etapp 5:s gröna dialog, fokus/footer och Tillbaka. Förklara att historiken bevaras och att detta är en bokföringsrättelse, inte en bankbetalning. Visa kontoändringar per bokföringsdatum/år och berörda momsperioder. Säg inte generellt att ett tidigare års rapport blir noll: huvudrättelsen kan hamna ett annat år, medan vändningen rättas på sitt eget datum. Rapportförklaringar ska använda befintlig klassning; saknat säkert skatteunderlag ger granskningsnotice, aldrig gissade deklarationsbelopp.

### Bindning efter lås och före skrivning

Ny granskningsmärkt bekräftelse bär **hela oförändrade planen**, version, exakt mål och försöksnyckel. Behåll gamla RPC-signaturer/3F.1-protokoll; använd separata versionsmärkta granskningsanrop och ny klientförsöksversion för rättelser. Årslås och sparade version 1/2-försök behåller sina kontrakt. Nya klienträttelser kräver granskning; äldre försök får aldrig kompletteras retroaktivt med en nytagen plan.

Placera kontrollen **inne i den befintliga rättelsekärnans skyddade del, efter samtliga relevanta lås/omläsningar och före första `get_next_ver_nr`/INSERT**. En wrapper som jämför före anropet till kärnan räcker inte. Minsta föreslagna struktur är en privat rättelsekärna med granskningsargument och en bibehållen legacywrapper; ekonomiska grenar, låsordning och metadata bevaras. Gemensam serverplan styr raderna; klientrader accepteras aldrig som skrivinstruktion.

Skydda dessutom de fakta den nya planen tillför, särskilt relevanta NE-klassningar och kedjelänkar. Befintliga originalrads-/unikhets-/skrivskydd måste täcka samtidiga tillägg och frånvaro, inte bara låsa befintliga rader. Före implementation ska detta visas för berörda skrivarvägar; vid en otäckt ändringsväg kompletteras endast dess avgränsade låsdomän. Inga nya lås får tas i strid med befintlig ordning. Hela planen beräknas om med färskt snapshot och jämförs exakt före skrivning. Ändrat datum, paket, journal, klassning eller relevant periodstatus kräver ny granskning även om totalbeloppet är samma. Serverdag över midnatt gör gammal datumplan inaktuell.

### Kvitton och återhämtning

Återanvänd privat `standard_booking_idempotency` och 3F.1:s årsgräns → nyckellås → exakt kvitto. Granskad request lagras separat från historiska requestformer men inom samma nyckelnamnrymd; ingen kollision får behandlas som framgång. Tidigare exakt kvitto vinner före ny dags-/planvalidering.

Behåll privat reservation, `authorized_ver_nrs`, legacyfence och uppskjuten terminalkontroll. Granskad rättelse använder fortsatt `correction_year`, så befintliga skrivvakter fungerar. Reserverat tillstånd får aldrig committas. Framgångskvittot binds även till granskat underlag och **alla** skapade transaction-ID/VER/originalkopplingar, inklusive eventuell vändningsrättelse. Klienten måste verifiera hela paketet, inte bara huvudkvittots VER.

Ändrad plan ger beständigt exakt bundet terminalt avslag först efter full ekonomisk rollback, under fortsatt nyckellås. Sena anrop med samma nyckel replayar avslutet. Transportfel, deadlock, serialisering eller obundet svar förblir okänt. Återhämtning sänder aldrig ekonomin igen: exakt kvitto återges eller nyckeln avslutas säkert. Version 1 avslutas fortsatt med separat legacybesked utan historisk framgångstillskrivning.

Klienten sparar hela granskade begäran ägarbundet före sändning under befintligt avvisande Web Lock. Behåll profilgeneration/verifierad session, lagringsfelspärr, omladdningsstöd, ägar-/år-/målbindning och spärr mot nya rättelser/årslås vid okänt försök. Ny granskning/ny nyckel först efter verifierat avslut och ny uttrycklig bekräftelse. Förlorad lagring eller nyckel kan inte återskapas genom gissning.

## Integrationsyta, behörigheter och senare riktade prov

Ingen ny transaktionskälla: samma journal/metadata och NE-arv ger befintliga indata till moms, resultat/NE, balans, dashboard och uttagsunderlag. Fakturors betalnings-/fordrings-/skuldstatus ändras inte genom ett nytt generiskt flöde. SIE-export ska fortsatt få samtliga rättelseverifikationer/originalkopplingar; SIE-import/ångring och årsstängning behåller sina spärrar. Detta är integrationskrav, inte nya verifierade utfall.

Behåll privat kvittotabell, RLS, ägar-FK, atomisk användarradering och antal/restkontroller. Nya hjälpare saknar PUBLIC/anon/authenticated/service_role-EXECUTE; bara avsedda publika RPC:er får appgrants. Befintliga ACL, constraints och terminaltrigger får inte försvagas. Ingen ny beständig datadomän behövs. En framtida migration ska vara liten/ny och utgå från då aktuella målmiljödefinitioner; ingen historisk migration eller baseline skrivs om.

Efter separat implementations-/prov-GO behövs avgränsade prov för skrivfri preview, exakt legacy/granskad ekonomiparitet, ordinary/periodiserat helt paket och datum, KAN-124/käll-/årsspärrar, verkliga låsväntningar med ändrad journal/kedja/klassning/period, samma/olika nycklar, andra journalens rollback, replay/förlorat svar/avslut/sen sändning, äldre försök, ägarisolering och privat ACL/raderingsgräns. Återanvänd 3F.1:s 15 DB-/54 modell-/19 browsergrupper och 5H:s paketbevis där oförändrade; kalla dem inte nya prov.

Sammanhängande riktat ekonomiprov ska följa original och båda rättelserna över relevanta år: journal, moms, NE/resultat/balans, dashboard/uttagsunderlag samt fortsatt oförändrat betalnings-/fordringsläge och lås. UI-prov visar hela paketet på dator/mobil, Tillbaka, stale preview, kvittobindning, omladdning och två flikar. Full regression/build och hosted kompatibilitet inför publicering beslutas separat. Ingen ny testkörning har gjorts i 5U.1.

## Leveransgräns och nästa steg

Endast denna kontraktsfil är skapad. Ingen implementation, testkörning, databasändring, migration, commit, push, publicering eller Jira-ändring. Tidigare arbete, provdatabaser och bevis har lämnats orörda. Adminflaggan har inte ändrats/aktiverats och förblir avstängd enligt uppdragets status; ingen ny flaggläsning påstås. **KAN-127 förblir pausat. Invänta separat GO.**
