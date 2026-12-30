# KAN-153 5T.1 – momsavslut och skattekonto

## Status, mandat och källor

**Läsande teknisk analys och föreslaget kontrakt, inte implementation eller nya provresultat. Invänta separat GO.** Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

5R/5R.1 och praktiska acceptanstester är slutgodkända enligt Pontus GO för 5S. 5S:s läsande bedömning och klassificeringar är godkända enligt 5T.1-GO: **momsavslut C, momshändelse B, pengaflytt C**. Fortsatt indelning är 5T moms/skattekonto, 5U generiska rättelser, 5V SIE-import/ångring och 5W årsavskrivning/samlad avstämning av etapp 5 och 6. Endast dessa tre 5T-åtgärder bedöms här; deklarationsmarkering och periodskapande behöver ingen ny granskningsmotor.

Arbetskopia `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Tidigare okommitterat arbete bevaras. Endast denna granskningsfil tillkommer i 5T.1.

Inspekterad applikationskod: `Momsrapport.tsx`, `accountingService.ts`, `vatSettlementUi.ts`, `taxAccountMovementUi.ts` och respektive felklassificering. Jämförelsegrund: [etapp 5-kontraktet](../KAN-153-5E/TECHNICAL-CONTRACT.md), [3F.1:s försökskvitton](../KAN-153-3F1/README.md), [5R:s avgränsade återanvändning](../KAN-153-5R/README.md).

Aktuella lokala definitioner lästes med `pg_get_functiondef()` via etablerad **read-only**-anslutning. Identitet: `sololedger_kan153_5d_20261223_9eb8acbc`, 127.0.0.1:5432, OID 111848, PostgreSQL 17/postgres, exakt markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`, inga foreign servers/subscriptions. De tre RPC:erna och inspekterade lås-/rörelsehjälpare/ACL matchade 5R:s sparade definitioner byte för byte. Berörda tre tabellers 27 constraints, elva index, tre SELECT-policies, fyra triggers och tabellrättigheter matchade tidigare katalogunderlag. Inga affärsrader lästes i denna analys. Ingen ny hosted kontroll eller hosted paritet påstås.

## Befintlig ekonomi – ska bevaras exakt

### 1. Momsavslut, C

`close_vat_period_atomic(uuid)` använder journalradernas datum inom den ägda periodens datumgränser. Endast `source=sololedger`, känd status och avslutad period tillåts. Deklarerad period avvisas; redan stängd period returnerar befintligt avslut utan omräkning. Befintligt årslås, SIE-/rättelsehistorik och osäker omvänd SIE-moms kan blockera. Relevant ordinär aktivitet på 265x kräver manuell kontroll.

Balansdeltagare hämtas från `vat_account_is_close_balance_participant`/`vat_account_classification`: **261*, 262*, 263*, 2641, 2645**. Inte hela 26-klassen eller alla 264-konton; 265x ingår inte i avslutsbeloppet.

För varje konto är balans B summan debet minus kredit. Avslutet vänder respektive icke-nollsaldo: negativt B ger debet −B, positivt B ger kredit B. `closing_amount = −sum(B)`: positivt ger kredit 2650, negativt debet 2650. Bokföringsdatum är **period_end**, källa `vat_closing`, transaktionsbelopp är **hela journalens debetsumma**, inte nödvändigtvis absolut nettomoms. Samma befintliga beskrivningar, NULL type/vat_rate, journalbalans- och radantalskontroller bevaras.

Tre olika nollfall får inte slås samman:

- Inga balansdeltagande journalrader: endast periodstatus stängs; belopp 0, ingen transaktion eller VER-förbrukning.
- Aktivitet men samtliga deltagande kontosaldon noll: avslag/manuell kontroll, ingen fabricerad nolljournal.
- Icke-nollkontosaldon som nettar till 0: verklig omföringsjournal, ingen 2650-rad, `closing_amount=0`.

Låsordning: delad årsgräns → läsning av periodens låsdomän → alla berörda momsmånader kronologiskt → periodrad FOR UPDATE → ny kontroll av datum/ägare/status → skyddade läsningar → nummer/skrivning. Inget separat försöks-ID finns. Periodens status, belopp och transaktionslänk är det infödda avslutsbeviset. Ett sådant bevis säger inte vilken tidigare mänsklig granskning som bekräftades.

**Lucka:** klientens bekräftelse skickar bara period-ID. Den skyddade serverberäkningen kan vara korrekt men avse nytillkommen bokföring som användaren aldrig granskade. Rapportfält 49 får inte ensamt ersätta serverns faktiska avslutsunderlag.

### 2. Momshändelse på skattekontot, B

`record_vat_settlement_atomic(uuid,date,numeric,uuid)` kräver ägd deklarerad SoloLedger-period, icke-noll avslutsbelopp och giltig ägd/bokförd `vat_closing`-transaktion. Belopp är positivt med två decimaler; **delregistrering är tillåten**, men tidigare händelser plus nytt belopp får inte överstiga absolut avslutsbelopp. Händelsedatum krävs och får inte ligga i framtiden, låst räkenskapsår eller en stängd/deklarerad SoloLedger-momsperiod. Ingen ytterligare datumrelation till deklarationsdagen ska införas här.

| Fastställd moms | Händelse | Debet | Kredit |
|---|---|---|---|
| Skuld, closing_amount > 0 | vat_debit | 2650 | 2012 |
| Fordran, closing_amount < 0 | vat_credit | 2012 | 2650 |

Radernas belopp är exakt inmatat händelsebelopp, datum är `p_event_date`, källa `vat_settlement`. **Ingen banköverföring, ny kostnad eller ny fakturamoms skapas.**

Låsordning: delad årsgräns → händelsens momsmånad → befintligt ägar-/nyckellås `sololedger:vat_settlement_idem` → exakt tidigare händelse → periodrad FOR UPDATE → kontroller/summering → nummer, journal och händelse atomiskt. `tax_account_events` har unik ägare/nyckel och unik transaktionslänk. Replay matchar exakt period/datum/belopp och returnerar originalets event/transaction/VER. Ackumulerat/återstående belopp i replay räknas däremot från aktuell historik och är inte ett fryst historiskt kvittofält.

**Tillräcklig ekonomisk grund:** fastställd period/riktning plus exakt belopp/datum bestämmer de två fasta raderna. Det behövs ingen ny aggregatmotor eller full historiksnapshot för att bevisa denna kontering. Komplettera synlig granskning och gemensamt försöks-/avslutsskydd; befintlig restbeloppskontroll förblir auktoritativ.

### 3. Pengaflytt till/från skattekontot, C

`record_tax_account_movement_atomic(text,date,numeric,uuid,uuid)` bevarar fyra befintliga varianter:

| movement_kind | Debet | Kredit | Hur motkontot bestäms |
|---|---|---|---|
| business_to_tax_account | 2012 | konfigurerat företagskonto | business_payment_account |
| owner_private_to_tax_account | 2012 | konfigurerat privat betalningskonto | owner_private_payment |
| tax_account_to_business | konfigurerat företagskonto | 2012 | business_payment_account |
| tax_account_to_owner_private | **2013** | 2012 | Fast eget uttag; ingen betalningsroll |

Motkontot måste uppfylla befintlig rollvalidator och finnas i ägarens kontoplan. **Hårdkoda inte 1930, 2018 eller en ny 19xx-begränsning.** Uttaget från skattekontot använder redan fast 2013, inte det konfigurerade privata inbetalningskontot. Ingen ny kontotyp/personalfunktion eller generell skattebetalningsmotor tillkommer.

Belopp positivt/två decimaler; datum krävs, inte framtida eller låst år. Periodkoppling kräver ägd SoloLedger-period i closed/declared med icke-noll avslutsbelopp, rätt in-/utriktning och separat rörelsesumma inom absolut avslutsbelopp. **Delöverföringar tillåts.** RPC:ns befintliga NULL-periodvariant ska bevaras för kompatibilitet, men inte exponeras som nytt flöde; nuvarande moms-UI skickar vald period. Rörelsesumman och avräkningssumman är två skilda förlopp.

Datum `p_movement_date`, källa `tax_account_movement`. Endast redan inträffad pengaflytt bokförs; programmet genomför ingen banktransaktion och skapar ingen ny kostnad/moms. Originalbeskrivningar/type/vat_rate bevaras.

Låsordning: delad årsgräns → befintligt `sololedger:tax_account_movement_idem` → exakt tidigare rörelse → nuvarande roll-/kontoval → eventuell periodrad FOR UPDATE → restbeloppskontroll → nummer/journal/rörelse. Denna RPC tar inte själv moms-månadslås. Lägg inte till momsperiodsförbud på vanlig 2012-pengaflytt genom kopiering av avräkningsvägen; befintliga journal-/kontoskydd kvarstår.

Native replay binder kind/datum/belopp/period och returnerar **sparat** motkonto/roll, transaction/VER. Nyckeln ska aldrig omtolkas mot dagens kontoinställning vid replay. `validate_tax_account_movement_consistency` kontrollerar ägarlänkar, periodriktning, källa/datum/belopp och exakt balanserade två rader. Händelse-/rörelsetabellerna har ägar-RLS/SELECT för klienten och skyddad historik; skrivningarna sker genom RPC. Raderingslivscykelns kontrollerade undantag ska bestå.

**Lucka:** ett giltigt konto kan bytas efter visningen. Dagens nya anrop binder inte det förhandsvisade kontot, utan löser rollen vid skrivning utan uttryckligt rollradslås. En kontering kan därför skilja sig från användarens granskning trots korrekt belopp och giltigt konto.

## Föreslaget minsta tekniska kontrakt

Följande är design för ett senare GO, inte skapade API:er eller godkänd migration.

### Delat underlag, olika granskningsdjup

- **Avslut C:** bryt endast ut befintliga förhandskontroller, kontosaldon, nollfallsval och journalrader till en privat skrivfri plan. Samma hjälpare används av preview och befintlig ekonomisk skrivkärna. Ingen klientberäkning av nettomoms, transaktionsbelopp eller kontourval.
- **Pengaflytt C:** privat skrivfri normalisering/rollupplösning och radbyggare delas med befintlig ekonomisk kärna. Ny granskning binder det faktiska motkontot samt roll/kontoplanfakta och periodkoppling. Ingen ny regel för kontoval.
- **Momshändelse B:** återanvänd befintlig fastställd period och inmatat datum/belopp. De två deterministiska raderna kan delas i en liten ren radbyggare mellan visning och skrivning. Ingen ny bokföringsaggregation, full kontohistorik eller ny ekonomisk modell. Likvärdighet följer av exakta indata, oförändrade periodfakta, native periodlås och befintlig radvalidering.

Ett litet domänspecifikt `vat-action-review-v1` kan ha tre fasta actionvärden (`close`, `settle`, `move`), en skrivfri preview och en bekräftelseadapter framför befintliga kärnor. Det är ingen generell bokningsmotor. B-åtgärden ska inte tvingas bära avslutets kompletta snapshot bara för att återanvända adapter/UI. Namn/signaturer fastställs i en senare migrationsgranskning; nuvarande tre publika signaturer och legacy-kontrakt bevaras.

Planen ska innehålla version/ägare/action, exakt input, period-ID/datum/status/källa, faktiskt bokföringsdatum, belopp/riktning, relevanta fasta period-/kontofakta, journalrader med debet/kredit/totalsummor samt `transaction_created`. Kontonamn använder befintlig kontohjälp; kontonumret styr ekonomin. Ingen reservation, nummerförbrukning, uppladdning eller kvittoskrivning i preview.

Preview ska vara STABLE och kunna köras i en READ ONLY-transaktion. Rena radbyggare ska vara IMMUTABLE där deras indata räcker; tabellberoende fakta läses skrivfritt i samma snapshot, utan rad-/advisory-lås eller anrop till ekonomiska skrivfunktioner. Ägaren härleds alltid från verifierad `auth.uid()`, aldrig från ett fritt klientargument.

**För avslut binds dessutom** hela relevanta bokförings-/journalunderlaget, befintliga klassnings-/SIE-spärrfakta och låsstatus som faktiskt avgör planen. Identitets-/innehållsfingeravtryck kan användas för stora underlag, med hela den ekonomiskt relevanta informationen inkluderad. Två olika underlag med samma nettobelopp får inte behandlas som samma granskning. Kontosaldon från enbart rapportvyn räcker inte.

**För pengaflytt binds dessutom** faktiskt motkonto, relevant rollrad/kontoplanfakta och giltig periodriktning. Slutlig jämförelse sker efter relevanta radlås, och ingen ny rollupplösning får byta konto mellan jämförelse och journalskrivning. Både befintlig och saknad rollrad måste hanteras säkert genom befintlig föräldralåsning eller annan avgränsad, verifierad konfigurationsgräns; en saknad rad skyddas inte av ett tomt FOR SHARE-resultat.

**För momshändelse räcker** exakt ägd period/avslutslänk/fastställt belopp och tecken samt uttryckligt händelsedatum/belopp och den därav fasta journalen. Hela tidigare avräkningshistoriken behöver inte bli ett nytt granskningskrav. Visa total/registrerat/kvar, men skilj aktuella informationsräknare från det exakt bekräftade händelsebeloppet. Om en samtidig registrering gör beloppet otillåtet ska befintlig låst restbeloppskontroll stoppa det.

### Bekräftelse, lås och kvitton

1. Verifierad ägare och protokoll; fullständigt, känt kontrakt utan tyst legacyfallback. Endast nödvändig syntax-/låsdomänläsning före lås. Årsgränsen behålls först. För avslut/avräkning måste relevanta momsmånader tas **före** nyckel-/andra advisory-lås och periodrader. Kopiera inte 5N:s låsordning rakt av till momsdomänen. Pengaflytt behåller sin befintliga ordning.
2. Återanvänd nativa ägar-/nyckellås för avräkning/pengaflytt; avslut behöver ett avgränsat försöksnyckellås. Exakt tidigare försökskvitto ska vinna före ny affärsvalidering. Aktuell periodstatus är inte ett bevis för att just denna försöksnyckel lyckades. Olika nycklar för samma period får aldrig tillskrivas samma historiska framgång genom gissning.
3. Behåll moms-/period-/årsgränser, lås relevanta konfigurationsrader före skyddade läsningar, läs om efter låsväntan och jämför C-planernas hela relevanta underlag **före nummer och första ekonomiska skrivning**. B-vägen verifierar de minimala fasta fakta/indata som gör dess journal ekvivalent. Ändrat ekonomiskt beslut kräver ny granskning.
4. Journalen använder den delade serverberäkningen. Alla native transaktions-/händelse-/rörelse-/periodskrivningar och fullständigt requestbundet framgångskvitto sparas atomiskt. Avslut utan transaktion ska kunna kvitteras som en verklig statusändring utan fabricerad VER.
5. Föreslagen liten utökning av befintlig privat `standard_booking_idempotency` för granskningsförsök (`vat_action_review`, föreslaget namn), i stället för en ny kvittotabell. Befintliga native händelser/rörelser behålls som ekonomiska bevis. Återanvänd deras transaction/event/movement-ID och VER; skilj fryst försöksresultat från senare uppdaterade informationsräknare.
6. Ett terminalt avslag sparas först **efter full ekonomisk rollback**, med kvarhållet nyckellås och bindning till ägare/nyckel/action/exakt request/kontrakt. Kontrollera typen av fel: deadlock, serialization, låstimeout, transportfel eller okänt/obundet svar är inte terminala kvitton. Ingen statusändring eller nummerförbrukning får överleva ett ekonomiskt avslag.
7. Samma avslutade nyckel ska stoppa sena anrop även genom berörda äldre publika ingångar. Native framgångsreplay och äldre sparade försök ska fortfarande fungera enligt sitt ursprungliga kontrakt; inga granskningsfält injiceras. En legacy-key utan kvitto får inte antas vara avvisad. Detta kräver en avgränsad kvittokontroll i berörda ingångar, inte nya ekonomiska regler.

Ingen ny tabell eller bokföringskälla föreslås. Eventuella små CHECK-utökningar i privata kvittotabellen ska behålla alla gamla fall. Privata hjälpare får inte app-/PUBLIC-EXECUTE; nya publika läs-/bekräftelse-API:er endast avsedda authenticated/service_role-rättigheter. Befintliga RPC-grants/RLS/historiktriggers och kontroller mot direkt tabellskrivning består. Verifiera befintlig atomisk radering, dry-run/count och residualkontroll för återanvända kvitton; det återupptar inte KAN-127.

### Klient och begriplig granskning

Återanvänd godkänd grön granskningsdialog/typografi/knappplacering och etapp 4:s faktiska spärr med synlig förklaring. Visa period, åtgärdsdatum, total/registrerat/kvar, bekräftat belopp, faktiskt konto, namngiven kontering och ekonomisk påverkan. För avslut ska statusändring utan journal tydligt skiljas från verklig omföring. Förklara separat: avslut deklarerar/betalar inte; momshändelse är Skatteverkets registrerade dragning/kreditering utan banköverföring; pengaflytt är separat från momshändelsen och gör ingen faktisk banköverföring. Tillbaka bevarar fält/datum/val. Inga nya fakturatyper, allmänna skattetyper, bilagekrav eller dialogmoderniseringar i etapp 7.

Nuvarande klient sparar sessionStorage-intent/nyckel under globala v1-namn; samma intent återanvänder nyckeln, men ändrat intent kan skapa ny. Läsfel/korrupt innehåll behandlas som tomt, och alla strukturerade RPC-fel kan klassificeras som avslag som rensar intent. Lokal synkron spärr är inte ett fliklås. Detta är inte ett komplett etapp 5-försökskontrakt.

Minsta komplettering för nya granskade försök: återanvänd 5N/5R:s verifierade profilgeneration/pinnade token och ägarbundna beständiga exakta request, fliklås utan sen automatisk sändning, strikt kvittoparsning och uttrycklig återhämtning. Lagring måste fungera före sändning; olöst försök får inte ersättas när formuläret ändras. Saknat kvitto betyder okänt, aldrig säkert avslag. Endast exakt verifierad framgång eller serverbundet terminalt avslag frigör försöket. Äldre sessionmarkörer läses utan omtolkning; oklar ägarbindning får inte lösas genom gissning eller automatisk rensning. Ingen automatisk nyckel eller omsändning efter användarbyte.

## Verifieringsplan efter framtida implementations-GO

Inga följande prov är körda i 5T.1. Återanvänd oförändrade bevis först; komplettera endast ändrade ytor:

- Etablera reproducerbara föreutfall för skuld/fordran, delavräkning/delöverföring, fyra rörelsetyper/konfigurerade konton och avslutets tre nollfall. Bevara datum, beskrivningar, transaktionsbelopp/källor, journaler, status och nummer. Jämför native och granskad väg exakt.
- Skrivfrihet utan reservations-/nummer-/kvittorader. Ändra momsunderlag med samma respektive annat netto, rollkonto, period/lås och användar-/profilkontext. Ny granskning krävs där C-planens faktiska underlag ändrats.
- Verklig konkurrens: bokning/rättelse/SIE mot avslut, samma/olika försöksnycklar, parallella avräkningar och rörelser, konfigurationsändring, deklaration och årslås. Observera låsväntan; verifiera befintlig moms-låsordning, ingen uppgradering/deadlock skapad av omslaget och full rollback efter sent fel.
- Förlorat svar, omladdning, två flikar, lagringsfel, sent svar/ägarbyte, native legacyreplay och terminalt avslag följt av sen sändning. Avslutsstatus eller annan nyckels native händelse får inte felaktigt bli ett exakt kvitto.
- Liten sammanhängande kedja: representativ momsgrund → avslut → befintlig deklarationsmarkering → momshändelse → separat pengaflytt. Kontrollera journal/VER, momsrapport/period, NE/balans, dashboard, uttagsunderlag, betalnings-/fordrings-/skuldstatus samt relevanta rättelse-/SIE-/årslåsspärrar. Ingen ny intäkt/kostnad eller moms från själva avräkningen/pengaflytten. Inga nya klassificeringar av `vat_closing`, `vat_settlement`, `tax_account_movement`.
- Befintliga rapport-/domänprov i `test-vat-lifecycle-ui.ts`, `test-vat-settlement-ui.ts`, `test-tax-account-movement-ui.ts`, KAN-75:s låsbevis och etapp 3B:s resultat-/handlerbevis återanvänds endast inom deras faktiska omfattning. 5N/5R ger försöks-/dialogmönster, inte redan genomförda 5T-ekonomiprov. Riktade nya prov och visuell acceptans först; full regression och hosted verifiering kräver senare separat beslut.

## Leveransgräns

5T.1 ändrar endast denna granskningsfil. Ingen implementation, testkörning, migration, databas-/Staging-/Production-ändring, commit, push, deployment, Jira eller worktreehantering. Inga hemligheter eller verkliga kunddata hanteras. Adminflaggan orörd/inte aktiverad; KAN-127 pausat. Nästa steg är projektledarens granskning av detta kontrakt och separat avgränsat implementations-GO. Befintliga provmiljöer, källändringar och bevis bevaras.
