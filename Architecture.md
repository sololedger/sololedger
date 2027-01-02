## KAN-163 – SIE-integritet, slutgodkänd i Production

Parsern validerar decimaltext före konvertering och summerar i hela ören.
Serveradaptern skickar SEK och kontraktet `sie-sek-ore-v2` i det ägarbundna
importkvittot. Ny migration behåller importens lås/atomiska gräns och avvisar
överlapp eller innehållskonflikt på företag/år/ursprunglig serie/nummer;
lagrad journal/IB måste balansera exakt. Ingen automatisk sammanslagning.
Exportens legacy-IB kräver även null i båda ursprungliga identitetsfälten;
vanliga #VER med texten Öppningsbalans bevaras. Befintliga källor,
rapportmotorer, ångringskärnor och historik är oförändrade.
[Lokal verifiering och gränser](docs/reviews/KAN-163/README.md).
Staging och samtliga tre visuella SIE-fall är accepterade. SQL installerades
före klienten även i Production. Production och produktägarens praktiska
slutacceptans godkända med PASS inom verifierad omfattning; Jira Done.
[Production-kvitto och slutacceptans](docs/reviews/KAN-163/PRODUCTION.md).

## KAN-159/160 – lokal momsrättning

Momsrapporten använder fullständiga, ägarbundna journalverifikationer för
styrkt försäljningsbas; osäker bas stoppas. SIE:s ingående momsbalanser ingår
inte i periodaktiviteten och kräver historikgranskning. `vatOre.ts` beräknar
omvänd moms med hela ören som gemensam grund för beslut, journalplan, runtime
och rapportvalidering. Historiska journaler/snapshots skrivs inte om.

Ny migration `20270101130000_kan159_vat_closing_rounding.sql` har exakt
funktionsförbildskontroll, privata läshjälpare för försäljningsbas/parvis noll
och bevarad avslutskärna/låsordning. Nya avslut omför exakt moms från 261–264,
lagrar deklarationens fältvisa hela kronor på 2650/closing_amount och bokför
skillnaden på 3740 inom samma transaktion. Parvis avstämd nollaktivitet stängs
utan fiktiv verifikation. Befintliga avslut och avräkningskontrakt bevaras.

Avslutsavstämning kontrollerar även 3740-radens exakta differens. Dashboard
och uttagsunderlag använder bokförd avrundning utan dubbel momsreserv.
Uttags-RPC:n är oförändrad; dess signerade journal binder till en unik
avslutstransaktion när closing_transaction_id saknas i det äldre läskontraktet.
Befintlig NE-granskning av 37xx kvarstår. Endast lokalt verifierat, ingen
bestående installation, integritetsaktivering eller publicering.
[Gemensamt underlag och nästa kontrollpunkt](docs/reviews/KAN-159-160/README.md).

## Aktuell leveransstatus – KAN-153 etapp 1–8

Projektledaren har slutgodkänt samtliga etapper 1–8, inklusive 8C.1, med PASS inom lokalt verifierad omfattning. Historiska väntetexter i delavsnitt nedan är ersatta av detta beslut; deras tekniska beskrivningar och bevisgränser bevaras. Ingen hosted publiceringsklarhet eller full gemensam slutregression påstås. [9A:s inventering och separata fortsättningsgrindar](docs/reviews/KAN-153-9A/README.md), [beroenden/kompatibilitet/publicering/återställning](docs/reviews/KAN-153-9A/PREPARATION.md). Adminverkställighet förblir avstängd; KAN-127 pausat.

## KAN-153 – spårbar återaktivering (8C, lokalt slutgodkänd)

8C är funktionellt godkänd inom lokalt verifierad omfattning. 8C.1 flyttar händelse-ID till native-details i dialog/kvitto/historik och visar registreringstid på svenska i webbläsarens lokala tidszon via `FixedAssetStatusPresentation`. Exakta ID och originaltidsstämplar bevaras; endast JSX/presentation ändras. Skrivfri provvy 3201 och riktade presentationsprov; [slutgodkännande av etapp 8 återstår](docs/reviews/KAN-153-8C1/README.md).

`FixedAssetStatusPanel` använder oförändrad etapp 7-bekräftelse/resultatpresentation, `useFixedAssetStatus` och `fixedAssetStatus`/`fixedAssetStatusService` för ägar-/profilbundna beständiga försök, avvisande Web Lock och exakt kvitto. Fristående direktkostnadsförd utrustning får återgå från retired till expensed, med obligatorisk orsak och oföränderlig reactivation-händelse; ingen ekonomisk skrivning. Åtta nya serverfunktioner delar strikt statuskontrakt, historikkedja och exklusiv befintlig årsgräns. Gamla avslutsingången nekar inventarier som återaktiverats; nytt avslut är cykelbundet. Befintliga händelser innehåller kommandot/kvittot; granskningsprojektionen utelämnar nästlade historiska underlag för linjär storlek. RLS, äldre ACL och raderingsdomän bevaras. Årslås från anskaffningsåret skyddar historiska checklistunderlag. Framtida paketköp/omklassning går fortsatt separat genom befintlig köpgranskning. Endast isolerad lokal installation/verifiering, praktisk acceptans återstår. [Rapport och bevisgränser](docs/reviews/KAN-153-8C/README.md).

## KAN-153 – ekonomiöversiktens detaljdialoger (7D, slutgodkänd lokalt)

OverviewCards använder OverviewDetailDialog ovanpå befintlig SieImportDialogFrame för bank, skatt, moms och resultat. Dialogramens nya valfria focusableSelector låter innehålls-/bankregioner ingå i fokusloopen; tidigare standardvärde/logik är exakt bevarade. Innehållet rullar separat från rubrik/Stäng-footer och fokus återgår till öppnande kort. Befintliga beräkningsuttryck, bankhistorik, granskningsbesked och kortdesign oförändrade. Fakturasammanfattningens två rubriker förtydligas utan andra källändringar i fakturapanelen. Native-dialogkontroll av 242 produktfiler ger noll fynd. Riktad lokal verifiering klar; visuell acceptans återstår. [Rapport/bevis/gränser](docs/reviews/KAN-153-7D/README.md).

## KAN-153 – bekräftelsedialoger (7C, lokalt genomförd)

ConfirmationDialog återanvänder SieImportDialogFrame med valfria etiketter/stil/fokusmål och bibehållna SIE-standardvärden. useConfirmation äger endast en asynkron presentationsförfrågan, ingen kö, lagring eller ekonomisk återhämtning. Scopebyte/avmontering ger nej; stale callbacks kan inte bekräfta en senare förfrågan. Fem browser-confirm och fakturaredigering använder samma säkra Avbryt/fokus/footer. Befintliga handlers återkontrollerar kontext före oförändrade skrivargument; kontoradering läser identitet/användning på nytt. Ingen serverversionsgaranti eller ny ekonomisk regel tillkommer. 7B är godkänt inom lokal omfattning; dess resultatmodell är oförändrad. 7C är riktat lokalt verifierat och produktägaren har visuellt godkänt de provade dialogerna. Separat GO krävs för fortsatt arbete. [Rapport/bevis/gränser](docs/reviews/KAN-153-7C/README.md).

## KAN-153 – resultatbesked (7B, lokal kandidat)

ResultNotice delar beskedspresentation och en enda femsekunderstoast utan notifieringsramverk eller beroende. EconomicActionNotice behåller befintliga ekonomiska tillstånd; kvitton/VER/instruktioner är beständiga, osäkerhet och misslyckad omläsning/lagring förblir gula, bekräftade fel röda. Toast äger endast presentation, aldrig försök, lagring, spärrar eller återhämtning. Profil, fakturor, inventarier/årsavskrivning, SIE, moms, bokslutsskulder, kontoplan, bilagefel och abonnemang återanvänder mönstret. Serverkontrakt/ekonomiska lib-/hookprotokoll och fem native bekräftelser oförändrade. Riktad lokal verifiering klar; visuell acceptans återstår. [Rapport och verifieringsgränser](docs/reviews/KAN-153-7B/README.md).

## KAN-153 – lokal årsavskrivningsgranskning (5W.2)

Befintlig inventory_depreciation_state och K1-regler är oförändrade. Additiv annual-depreciation-review-v1 i års-preview innehåller hela inventarielistan, datum, serverbelopp/regler och namngiven journal. Gemensam privat journalhjälpare ger samma D7830/K1220 till granskning och befintlig skrivkärna. Nya checked-requests tar exklusiv befintlig årsgräns först, sedan inventarie-/regel-/inventarierad-/körningslås och jämför hela planen före nummer/skrivning. Gamla payloads, signatur-/beloppskontroll, native årsunikhet/confirmedRequest-replay och alla äldre ACL bevaras.

AnnualDepreciationReview/useAnnualDepreciationReview i FixedAssetsPanel återanvänder kompakt grön 5U.3/5V-dialog. annualDepreciationReview sparar exakt ägarbundet underlag före transport under avvisande Web Lock och verifierad profil/token. Ny authenticated-only get_fixed_asset_depreciation_receipt läser befintlig körnings confirmedRequest och faktisk journal; saknad/avvikande rad är okänd, aldrig avslutsbevis. Endast uttryckligt samma-request-replay får sända igen; ingen ny tabell, ny ekonomisk motor eller generell reset/avslutsmodell. Resultat bevaras vid läsfel; sena profiler/ägarsvar maskeras. Endast isolerad lokal kandidat; praktisk/visuell acceptans återstår. [Rapport/kontrakt/bevis](docs/reviews/KAN-153-5W/README.md), [aktuell status](PROJECT_STATE.md).

# SoloLedger - Arkitektur

## KAN-153 – filval och importkvitto (5V.3)

Hela filvalsrutan i SieImportModal är en native-knapp med separat dold filinput; klick, Enter/mellanslag och drop använder oförändrad filhantering/strikt parser. Ett auktoritativt importkvitto skiljer vanliga importerade verifikationer från extra teknisk IB via befintligt serverresultat. Verkliga gransknings-/läsvarningar bevaras och gamla framgångsbesked visas inte i nästa filval. Inga ekonomiska regler, serverkontrakt eller SQL-definitioner ändras. Det äldre profilprovet kontrollerar aktuell etapp 4-spärr plus framtvingad inskickning utan skrivning; produktens profilkod är oförändrad. [Rapport och riktade bevis](docs/reviews/KAN-153-5V/5V3-FINAL-COMPLETION.md).

## KAN-153 – lokal SIE-granskning (5V.2)

SIE-import förblir klass B: samma strikta parser, originalfil-only-servertransport, inputkvitto, dubblett-/företags-/års-/momsskydd och oförändrade ekonomiska regler. Ren NUMERIC-anpassad presentation visar IB, separat tekniskt VER, märkt 2019-brygga och alla vanliga datum/namngivna rader/totalsummor. Ägare/profilgeneration/pinnat verifierat token binds i klienten.

SIE-ångring är klass C (`sie-undo-review-v1`). Skrivfri STABLE serverplan och privat kärna delar fullbatch-/journal-/datum-/KAN-71-regler. Exklusiv befintlig årsgräns före nyckellås, sedan native moms-/batch-/radlås och exakt helplansjämförelse före nummer/skrivning. 5U:s befintliga faktavakter skyddar tillägg/frånvaro; batchmetadata skyddas av batchlås. Native API behåller signatur/ACL/ekonomi. Ny kvittotyp i befintlig tabell, endast två CHECK-utökningar, inga nya tabeller/källor/triggers. Helt paket och framgångskvitto atomiskt; avslag efter ekonomisk rollback, resolve utan omsändning. Äldre 3F.1/5U-kontrakt oförändrade.

Grön kompakt SIE-dialog med full IB-/originaljournal, årsvis påverkan, expanderbar fördjupning och fast åtgärdsfält. Ägarspecifik beständig plan/Web Lock, spärr vid okänt försök och exakt paketvalidering. Endast isolerad lokal kandidat; visuell acceptans återstår. [Rapport, praktiska prov och bevis](docs/reviews/KAN-153-5V/README.md).

## KAN-153 – kompakt rättelsepresentation (5U.3)

5U.2:s ekonomiska flöden är praktiskt godkända. Dialogens kropp rullar separat från ett fast synligt åtgärdsfält. Original/datum/namngivna konteringar/totalsummor och varningar är synliga, årspåverkan är en kort tabell; kontoförändringar, journaltexter och förklaringar finns i tillgänglig details/summary. Samma plan/beräkningar/callbacks och oförändrad SQL.

`correctionHistoryAvailability` kan endast begränsa en befintlig UI-åtgärd med ägar-/scopevaliderad rättelsehistorik. Den används för dator, mobil, bilagegrupper och provvy: rättat mål (även annat år), laddning och fel ger inaktiv knapp/förklaring. Belopp, rapportunderlag, skrivåtkomst och servervalidering ändras inte. Separata historikläsningen får aldrig slå samman rättelser med årets bokföringsdata. [Rapport/provvy/bevis](docs/reviews/KAN-153-5U/5U3-VISUAL-COMPLETION.md).

## KAN-153 – lokal rättelsegranskning (5U.2)

`correction-review-v1` omfattar befintliga generiska rättelser och periodiseringspaket. STABLE `preview_correction_review` delar privat fakta-/planfunktion med `correction_execute_v1`. Den publika äldre rättelsewrappern och alla ekonomiska grenar, datum, källspärrar, KAN-124, journal-/års-/momsregler bevaras. Granskad bekräftelse tar befintlig årsgräns exklusivt före nyckellås och nativa lås; hela planen jämförs efter omläsning före nummer/skrivning. Icke väntande delade årsvakter på transaktion/journal/NE-klassning/momsperiod/årslås omfattar även samtidiga tillägg, borttagning och frånvarofakta. Ingen ny generell bokningsmotor/tabell/källa; övriga ägares bokföring påverkas inte av låsdomänen.

`confirm_correction_review`/`resolve_correction_review` återanvänder correction_year-kvitton, 3F.1:s privata reservation/authorized_ver_nrs/legacyfence/terminaltrigger och gemensamma nyckelnamnrymd. Nya klienträttelser har version 3 och exakt plan före transport under avvisande Web Lock. Hela paketets UUID/VER/original/datum måste stämma i kvittot; partiellt/obundet svar förblir okänt. Återhämtning utför ingen ny bokföring. Version 1/2 och årslås är bakåtkompatibla, utan retroaktiv granskningsgaranti. RLS/grants/index/constraints och befintlig raderingsgräns är oförändrade.

`CorrectionReviewDialog`/`useCorrectionReview` återanvänder grön etapp 5-dialog och binder underlag/fel till ägare, profilgeneration, år och aktuellt journalunderlag. Alla original, datum, namngivna rader och egna totalsummor visas; befintlig ren resultatmotor ger årspresentation med explicit osäker deklarationsklassning. Originalhistoriken bevaras och inga pengar flyttas. **Endast lokal isolerad leverans; visuell acceptans återstår.** [Kontrakt, praktiskt prov och bevis](docs/reviews/KAN-153-5U/README.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal momsgranskning (5T.2)

`vat-action-review-v1` omfattar bara close/settle/move. Skrivfri STABLE `preview_vat_action_review` och atomisk `confirm_vat_action_review` delar privata fakta-/radbyggare med bevarade native kärnor. C-planerna binder hela relevanta avslutsunderlaget respektive period/roll/konto. B-vägen binder fastställd period och exakt händelsedatum/belopp; total/tidigare/kvar är information medan native restbeloppskontroll förblir auktoritativ. Årsgräns först, relevanta momsmånader före nyckel/periodlås, ingen ny månadsspärr på vanlig pengaflytt. Jämförelse före nummer/skrivning; full ekonomisk rollback före terminalt avslag. Befintlig privat standard_booking_idempotency återanvänds (två CHECK-utökningar), inga nya tabeller/källor.

Tre publika legacy-signaturer/ekonomiska regler bevaras. Nativa gamla kvitton får inte retroaktivt tillskrivas ny granskning. `resolve_legacy_vat_attempt` återfinner exakt kvitto eller avslutar nyckeln utan ekonomisk omsändning under nativa lås; berörda gamla ingångar stoppar sen sändning. Äldre obunden avsluts-RPC har kvar sitt ursprungliga kontrakt. `get_vat_action_review_receipt` binder ägare/exakt request; null är okänt. Nya API:er saknar PUBLIC/anon-EXECUTE och privata hjälpare saknar app-EXECUTE.

Momsrapporten använder `VatActionReviewDialog`, `useVatActionReview` och `vatActionReview`: grön befintlig dialog, synlig riktig knappspärr, bevarade formulär, ett centralt resultatbesked, ägar-/profil-/formulärbindning, pinnat token, exakt localStorage-request före sändning under avvisande Web Lock och uttrycklig återhämtning. Globala äldre sessionmarkörer bevaras tills ägd period och exakt avslut verifierats. Endast lokal isolerad leverans, visuell acceptans återstår. [Kontrakt, praktiskt prov och bevis](docs/reviews/KAN-153-5T/README.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal granskning av bokslutsskulder (5R)

`supplier-year-end-review-v1` använder privat skrivfri `supplier_year_end_facts_v1` för samma regler/belopp/journal i granskning och privat skrivkärna. `preview_supplier_year_end_review` är STABLE/skrivfri. Befintlig `manage_supplier_year_end_invoice(jsonb)` bevarar legacy och kvittoreplay och jämför hela serverplanen efter års-/nyckel-/identitets-/faktura-/profil-/bankroll-/journal-/momsskydd före nummer och skrivning. Exakt atomiskt framgångskvitto eller avslag efter ekonomisk rollback sparas i befintliga privata kvittotabellen med supplier_year_end-typ. Endast två CHECK-villkor utökas; inga nya tabeller/källor eller raderingsområden och inga ändringar i befintliga RLS/grants. Tidigare händelsers fulla request bevaras och binds med SHA256 av kanonisk JSONB, medan läsbara affärsfält ingår utan rekursiva tidigare granskningsplaner.

`SupplierYearEndReview`/`useSupplierYearEndReview` i skuldpanelen återanvänder grön 5F.1/5N-dialog. Registrering/betalning/ångring/makulering visar serverfakta, namngiven journal och ekonomisk påverkan; återföringar visar orsak/original och bevarar historiken. Profil-/formulär-/filbindning, direkt avvisande fliklås, exakt kommando före uppladdning/RPC och beständig återhämtning skyddar sändning. Nytt ogranskat försök nekas, äldre sparat försök förblir oförändrat. 5R:s fyra flöden/dialoger praktiskt/visuellt godkända enligt 5R.1-GO. 5R.1 återställer giltig HTML-mönstersyntax för etapp 4-spärren, visar framgång endast i det centrala beskedet och slutför äldre panelprovet. Ingen ändrad SQL/ekonomi eller generell dialogmodernisering. [Kontrakt och bevisgränser](docs/reviews/KAN-153-5R/README.md), [5R.1-komplettering](docs/reviews/KAN-153-5R/5R1.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal kundfordransgranskning (5P)

Befintligt customer-invoice-review-v1 omfattar enskild kundfordran. customer_invoice_receivable_facts_v1/rows_v1 återanvänder inspekterade regler och samma journalrader i läsplan och ekonomisk kärna. preview_customer_invoice_receivables ger exakt lista med individuella planer och serverns totalsummor utan skrivning. confirm_customer_invoice_review jämför varje plan under års-/nyckel-/faktura-/profil-/momsskydd före nummer/skrivning och använder befintliga atomiska kvitton. Ingen ny tabell/källa eller ändrad ekonomisk regel; gamla publika wrappers och återhämtning bevaras. get_customer_invoice_review_receipt läser enbart ägarens exakt bundna kvitto; null betyder inte avslut.

CustomerInvoiceBatchReview återanvänder CustomerInvoiceReviewBody och grön 5N/5F.1-stil. receivableBatchAttempt sparar användarbunden lokal resultatlista (exakta planer/nycklar/status/VER), ingen automatisk kö. Samlingsbokning är atomisk per faktura och stannar vid avvikelse/osäkerhet/lagringsfel/användarbyte; bekräftade, avvisade, osäkra och obehandlade visas var för sig. Återhämtning fortsätter aldrig automatiskt med nästa faktura. Försöksmotorn nekar nya ogranskade kundfordransförsök före lagring, men äldre sparade försök förblir läsbara/återhämtningsbara. Endast godkänd lokal syntetisk leverans, visuell acceptans återstår. [Kontrakt och bevis](docs/reviews/KAN-153-5P/README.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal kundfakturagranskning (5N)

customer-invoice-review-v1 binder exakt fakturaunderlag, ägare, profil, år-/momsstatus, bokningshistorik och originaljournal. preview_customer_invoice_review är skrivfri; confirm_customer_invoice_review jämför aktuell plan under befintliga års-/nyckelgränser och relevanta rad-/momslås före registerskrivning/nummer. Fyra interna fakturakärnor använder delade registreringsbelopp/betalningsrader/återföringsrader. Publika legacywrappers, ekonomiska regler, customer_invoice-källa och gamla ACL bevaras. Befintliga standard_booking_idempotency med booking_kind=customer_invoice binder hela requesten till atomisk framgång eller avslag efter ekonomisk rollback. Inga nya tabeller eller raderingsområden. Nya API-grants endast authenticated/service_role, sju privata hjälpare utan app-/PUBLIC-grants.

CustomerInvoiceReview/useCustomerInvoiceReview i CustomerInvoicesPanel använder grön 5F.1-stil och befintligt useInvoiceBookingAttempt med full request före sändning, fliklås, profilgeneration/token och beständig återhämtning. Ny granskad request routas till separat bekräftelse-RPC; äldre försök ändras inte. Filuppladdning till granskad egen sökväg först efter bekräftelse. Fakturaregistrering saknar bokföring, direktbetalning bokför försäljning/moms, reglering av bokslutsfordran endast 1930/1510 och ångring vänder originalet utan att radera det. Borttagning är uttryckligen NO-GO. Endast isolerad lokal syntetisk leverans; visuell acceptans och separat GO återstår. [Kontrakt och bevis](docs/reviews/KAN-153-5N/README.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal inventariegranskning (5L)

fixed-asset-review-v1 använder privat skrivfri fixed_asset_acquisition_plan_v1 bakom preview_fixed_asset_acquisition och befintlig atomisk köpväg. Låst exakt jämförelse före gruppskrivning/nummer; serverplanens inköps-/omklassningsjournaler och befintliga audit-/register-/eventskrivningar bildar en atomisk bokning med nativekvitto. asset_closed återanvänds efter ekonomisk rollback. Gamla regler, grupper, korttidsundantag, låsgränser, legacy/replay/close och ACL bevaras. Inga nya tabeller/källor. useFixedAssetBookingReview/FixedAssetBookingReview i FixedAssetsPanel återanvänder 5F.1–5J, visar gruppdelar och båda journalerna samt binder profilgeneration/formulär. Ingen bilagefunktion, ändrad avskrivning eller återaktivering. Endast godkänd lokal 5D-DB och syntetisk provvy verifierade. 5J är slutgodkänd enligt aktuellt GO; 5L inväntar visuell acceptans och separat GO. [Kontrakt och bevis](docs/reviews/KAN-153-5L/TECHNICAL-NOTES.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal utlandsköpsgranskning (5J)

foreign-review-v1 använder privat skrivfri foreign_booking_plan_v1/foreign_booking_context_v1 bakom preview_foreign_booking och den befintliga VAT V2-bokningsvägen. Exakt planjämförelse efter profil-/betalningsroll-/konto-/moms-/årsskydd före nummer; journal och audit från serverplanen. Framgångskvittots _review_request binder hela underlaget inklusive business_facts och granskningsobjekt. Befintligt foreign_closed används för terminalt avslag efter rollback. Legacy-kontrakt/replay och close-funktionen bevaras; ingen ny tabell/källa eller regelutökning. Klientens preflight/decideVatTreatment/buildVatJournalPlan är oförändrade. useForeignBookingReview/ForeignBookingReview återanvänder 5F.1–5H med blå identitet och visar fakturabelopp separat från svensk moms/avdrag/kostnad. Generisk VAT V2-rättelse är fortsatt spärrad. Endast lokal 5D-DB och syntetisk provvy verifierade. [Kontrakt, bevis och begränsningar](docs/reviews/KAN-153-5J/TECHNICAL-NOTES.md), [aktuell status](PROJECT_STATE.md). Visuell acceptans av 5J och separat GO återstår; 5H är godkänd enligt aktuellt GO.

## KAN-153 – lokal periodiseringsgranskning (5H)

periodized-review-v1 delar en privat skrivfri SQL-plan mellan preview_periodized_booking och book_periodized_transaction_atomic. Två journaler skrivs atomiskt efter låst exakt jämförelse. Samma privata kvittotabell får bundna periodiseringsavslag. Klienten använder usePeriodizedBookingReview/PeriodizedBookingReview och befintliga standardförsök, profil-/fliklås och återhämtning. KAN-162 rättar lokalt auditfynd 157-09: bank, moms och 1790 på betalningsdagen, därefter kostnad/1790 nästa år. K1-avgränsning och beloppsgräns verifieras på servern; gamla kvitton återspelas exakt och historik flyttas inte. Två befintliga funktioner ändras genom ny migration, inga nya källor/tabeller/grants. [KAN-162:s lokala bevis och releasegräns](docs/reviews/KAN-162/README.md), [historiskt 5H-kontrakt](docs/reviews/KAN-153-5H/TECHNICAL-NOTES.md), [aktuell status](PROJECT_STATE.md). Ändringen är ännu inte publicerad.

## KAN-153 – lokalt granskningsflöde (5F)

5F:s granskningsruta är godkänd visuell referens. 5F.1 samlar formulärets submit i en responsiv åtgärdsrad. Vid centralt vänteläge hänvisar formulärknapparna med aria-describedby till ett gemensamt statusbesked. Bekräftat resultat med kvarvarande busy beskriver uppdatering av visningen. Inga ändrade ekonomiska tillstånd, spärrberäkningar eller bokningshandlers. [Senaste verifierade läge och provvy](docs/reviews/KAN-153-5F/5F1.md).

Nya vanliga bokningar använder `useOrdinaryBookingReview` och `OrdinaryBookingReview` via `page.tsx`/`TransactionForm`. `previewOrdinaryBooking` hämtar en ägarbunden 5E-plan skrivfritt med verifierad profiltoken. UI visar serverbelopp och journal utan egen ekonomisk beräkning. Tillbaka bevarar formulär och fil; ändrad kontext/File-identitet spärrar gamla och sena granskningar. Först bekräftelse laddar upp bilagan till planerad sökväg och sparar ett v1-försök med `review_version`/`expected_review` under befintliga flik-/profil-/årsskydd. Nytt avslag måste vara exakt bundet för att avsluta försöket; osäkert utfall behåller det. Äldre försök återupptas i ursprungligt kontrakt. Ingen serverändring i 5F; endast isolerad lokal syntetisk verifiering. [Integration, prov och verklig/simulerad preview](docs/reviews/KAN-153-5F/TECHNICAL-NOTES.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal teknisk granskningsgrund (5E)

`preview_ordinary_booking(jsonb)` är en skrivfri ägarfiltrerad servergranskning för vanlig bokföring. Den delar fem privata rena beräknings-/regelfunktioner med `book_transaction_atomic` och befintliga moms-/inventarie-/NE-validerare. Granskad bekräftelse låser och jämför exakt kontext/plan före nummer och journal; journalraderna skrivs från serverplanen. Den befintliga privata kvittotabellen rymmer även exakt bundna terminala granskningsavslag. Inga nya tabeller, transaktionskällor eller klient-/UI-anrop. Gamla payloads och protokoll 1 stöds fortsatt. Endast installerat i godkänd 5D-databas; ingen hosted release. [Kontrakt och verifieringsgräns](docs/reviews/KAN-153-5E/TECHNICAL-CONTRACT.md), [aktuell status](PROJECT_STATE.md).

## KAN-153 – lokal knappåtkomlighet (4B–4D)

4D återanvänder samma tillgänglighetsmodell och native formulärobservatör för fakturor och inventarier samt kompletterar Admins läs-/förhandsvisningsspärrar, bilagor, favoriter och återhämtningsknappar. Fakturaredigeringens befintliga momsbedömning delas mellan visning och aktivering. Gemensamma fakturabesked visas en gång med tillgänglighetskoppling från knapparna. Befintliga ekonomiska underlag, försöksnycklar och servergränser bevaras; momsrapport och SIE-flöde är oförändrade i 4D. Prenumerationsknappen kompletteras endast med synkron dubbelaktiveringsspärr. Ingen ny rensningsfunktion eller beständig datadomän. [Etapp 4-status, riktade prov och syntetisk preview](docs/reviews/KAN-153-4D/README.md).

4C utökar samma modell till Kontoplan, Profil, inloggning/återställning, NE och uttagskontroller. useActionForm i useActionForms.ts förenar befintlig formulärobservatör med färsk submit-kontroll, synkron dubbelaktiveringsspärr och lokalt vänteläge. Profilens datumkontroll läses även av observatören. Befintliga rena uttagsvaliderare och NE-arkivparser återanvänds före aktivering; deras regler och sparunderlag ändras inte. Samma lösenordslängd/matchning återanvänds i Profil och återställningsvyn. Separata formulärnycklar för inloggning/återställning hindrar att ett navigationsklick blir submit när DOM återanvänds. Ingen ny rensning eller ekonomisk integrationsyta. [Rapport och syntetiska prov](docs/reviews/KAN-153-4C/README.md).

4B.1 kompletterar `TransactionForm` med lokal utkaståterställning. Utlandslägets befintliga reset delas mellan lägesbyte och rensning; rensning återgår sedan 4B.3 alltid till vanlig bokföring och anropar ingen tjänst. Även ett tomt utlandsläge kan rensas. Ett nytt formulärträd återställer native filval, ännu inte committad datumtext och kategoriguidens lokala steg. `PurchaseCategoryGuide` kan rapportera om den har ett påbörjat tillstånd. `page.tsx` behåller formuläret dolt vid vanliga flikbyten, med användarnycklad behållare. Lokala bilagereferenser kan släppas utan filradering. Befintliga pågående-/oklartförsöksspärrar och inaktiva knappstilen återanvänds. [Riktade prov och preview](docs/reviews/KAN-153-4B1/README.md).

`actionAvailability.ts` ger ett gemensamt resultat med spärr, vänteläge och orsak. `useActionForms.ts` återläser befintlig native/custom formulärvaliditet vid ändringar; submit gör samma kontroll färskt. `ActionReason` visar orsaken utan hovring och `HistoryActions` återanvänds i tabellens desktop-, mobil- och bilagegrupper. Vanlig bokföring, utlandsköp och bokslutsskulder använder samma modell tillsammans med befintliga domän- och profil-/försöksspärrar. Kända årslås för leverantörsåtgärder jämförs med respektive åtgärdsdatum så att betalning i ett senare öppet år förblir möjlig. Servern behåller slutlig ekonomisk validering. CSS är begränsad till `sl-action` och ändrar endast inaktiva färger. Inga ändrade ekonomiska tjänster, RPC-underlag eller försökslivscykler. [Verifiering och syntetisk produktpreview](docs/reviews/KAN-153-4B/README.md).

## KAN-153 – lokal återhämtning för rättelser och årslås (3F.1)

`correctionYearAttempt.ts` och `useCorrectionYearAttempt.ts` sparar användare, nyckel och ursprungligt transaktions-ID/VER eller år före sändning. Version 2 använder `perform_correction_year_attempt_kan153`; `resolve_correction_year_attempt_kan153` återger kvitto eller avslutar nyckeln utan ekonomisk omsändning. Befintlig privat kvittotabell, nyckellås och ekonomiska RPC-kroppar återanvänds. Privat reservation, rollback-deltransaktion och uppskjuten slutkontroll ger ekonomisk effekt och slutligt kvitto i samma commit. Web Locks och verifierad profil/bearer skyddar klienten mellan flikar och inloggningar.

Bevarade version 1-försök skickas aldrig om. Exklusiv bokföringsgräns och beständig målbunden spärr vid INSERT stoppar sena äldre generella rättelser/årslås; dedikerade faktura-/SIE-/inventarie-/leverantörsåterföringar behåller sina egna befintliga gränser. Version 1 avslutas med redovisad aktuell status utan tillskriven historisk framgång. Nya uttryckligen bekräftade version 2-försök kan därefter använda samma ekonomiska regler. Reservationer kan inte committas utan slutligt kvitto; befintlig radering/räkning omfattar även dessa kvitton/spärrar. Ingen ny tabell, bokföringskälla eller ekonomisk beräkning. [Lokal migration, verifiering och begränsningar](docs/reviews/KAN-153-3F1/README.md); inte publicerat eller kandidataktiverat. 3F:s ursprungliga klientleverans är bevarad som historiskt underlag.

## Aktuell lokal produktreferens – KAN-152 9C

Verifierad lokal produktcheckpoint/permanent integritetsreferens är `74af580db7f8367848c71a8c220d64c52e65fc0c`, 358 skyddade filer. Samma KAN-124-förfarande omfattar samtliga tidigare filer samt sex nya produktfiler, godkänd CSS och paketkonfiguration. Produktens ekonomiska motorer/RPC-/Auth-/Stripe-gränser är bevarade; moderniserade presentationer och uttryckligen godkända klientspärrar har verifierats lokalt med syntetiska data. [Aktuella fasta pinnar och regler](docs/PRODUCT-INTEGRITY.md), [9C och Staging-plan](docs/reviews/KAN-152-9C/README.md). Detta är inte en uppgift om publicerad Staging eller Production. Äldre ärendespecifika referenser nedan är historik; aktuell leveransstatus finns i PROJECT_STATE.md.

## KAN-141 – lokal årslåskontroll och integritetsreferens

`page.tsx` äger en enda kundfakturakontroll för årslås. Varje NE-besök,
ägar-/årbyte och retry får ett separat scope; tidigare svar kan inte frikänna
eller återinföra spärr i ett senare scope. Laddning och läsfel spärrar, med
uttryckligt återförsök. `CustomerInvoicesPanel` skriver inte längre till samma
överordnade status; fakturaåtgärd följs av en ny läsning vid återgång till NE.

`NEBilaga` använder redan öresavrundade saldon: negativt oklassificerat 19xx-
belopp över 0 kr spärrar; absolut balansdifferens över 0,01 kr spärrar.
`neReview` och `nePresentation` använder samma differensgräns. Inga journal-,
RPC-, NE-/resultat-/balansberäkningar eller serverregler har ändrats.

Godkänd lokal produktcheckpoint är `96c32748acf0136a47f7201566b87919c6812397`.
Den permanenta integritetskontrollen binder exakt dess träd/manifest, med alla
tidigare skyddade sökvägar och migrationslås bevarade. Kandidater kräver separat
exakt, tidsbegränsat godkännande. Referensen betyder inte publicering; se
[produktintegritet och arbetsordning](docs/PRODUCT-INTEGRITY.md) och aktuell
[projektstatus](PROJECT_STATE.md). RPC-gränsprovets lokala ytterfunktion är äldre;
full hosted Auth/HTTP-paritet har inte verifierats.

## KAN-117 – lokal kandidat för momsperiodskapande

`get_vat_period_creation_plan(year)` läser en ägarbunden plan för enbart valt år.
`VatPeriodCreationPanel` visar täckning/luckor och en separat native bekräftelsedialog.
`create_missing_vat_periods(year,basis)` tar den exklusiva befintliga ägarlåsgränsen,
låser profilen och jämför aktuell plan före atomisk infogning av nya öppna perioder.
Ingen gissad första delperiod, journal eller ändring av befintliga periodrader.
Privat planhjälpare, uttryckliga API-grants, ingen ny lagrad domän. `vatPeriodCreation.ts`
binder verifierad ägare/bearer; oförändrad `ensure_vat_periods` används inte i nya momsvyn.
Första interna delperioders start/slut/typ kontrolleras mot profilen även utanför
valt år och ingår i planavtrycket. Konflikter stoppar både preview och bekräftelse.
De två första migrationerna210000/220000 är installerade i Staging, vars acceptans
är BLOCKED efter fördröjt skapande från40001-omkörning i PostgREST14.
Lokal P1-rättning `20261026230000_kan117_final_rejection_and_plan_revision.sql`
ger slutligt23514-avslag för inaktuell plan. Profilens xmin läses atomiskt med
profilvärdena; även periodunderlagets xmin ingår i avtrycket. Återställda värden
efter en committad ändring återupplivar inte den gamla planens avtryck.
Ingen ny tabell/kolumn, bekräftelsekö eller beräknings-/raderingsdomän.
Klienten lagrar en ägarbunden lokal statusmarkör före bekräftelseanropet. Vid
osäkert svar, årbyte eller återbesök spärras nytt skapande tills faktisk läsning
visar exakt täckning eller en profilrevision som gör gammalt anrop ogiltigt.
Saknade rader bevisar inte avbrutet anrop: ingen automatisk omsändning/timeoutfrigivning.
Stäng visning/Escape avbryter bara visningen. Ett redan giltigt accepterat anrop
kan slutföras; det kommuniceras och resultatet återläses. Markören är UX-skydd,
databasens ägarlås/omkontroll/grants/dubblettskydd är säkerhetsgränsen.
Verifiering/begränsningar: `docs/reviews/KAN-117-DELAYED-CONFIRMATION-FIX-20261026.md`.

## KAN-110/111 – befintligt skydd för momsperioder

`assert_vat_year_coverage` kontrollerar hanterade momsperioder under den exklusiva
årslåsgränsen före befintliga inventarie-/kundfaktura-/balanskontroller. Saknad
eller osäker täckning stoppar nya lås; befintliga explicit fastställda första
delperioder bevaras. Hjälparen är privat och lagrar inga data. `Momsrapport`
läser utan periodgenerering; skapande är en separat åtgärd (KAN-117-kandidaten ovan
lägger till granskning/bekräftelse). Skapandefel döljer inte läsbar historik. Ursprungligt underlag:
`docs/reviews/KAN-110-KAN-111-LOCAL-IMPLEMENTATION-20261026.md` och `PROJECT_STATE.md`.

## KAN-104: ägarbunden profil och skrivkontext (lokal kandidat)

`useAuth` förnyar verifieringsgenerationen vid varje relevant auth-event/laddning och accepterar bara svar för aktuell ägare/generation. KAN-105 behåller samma ägares tidigare verifierade profil under en ny kontroll efter `SIGNED_IN`/`TOKEN_REFRESHED`, så att vanligt flikbyte inte monterar ned ekonomivyn eller öppen modal. Skrivningar är spärrade tills den nya kontrollen lyckas. Kontobyte, utloggning, andra auth-händelser och saknad/felaktig profilläsning döljer fortfarande tidigare profil/vy. `profileContext.ts` håller klientens aktuella generation; detta är ett klientskydd, inte en ersättning för RLS/RPC-validering.

`profileWriteGuard.ts` verifierar sessionens token med Auth och binder samma Authorization till profil-/bokningsbegäran. Formulär och asynkrona förberedelser kontrollerar sin fångade kontext; Home-utkast återanvänds inte vid användarbyte. Standardbokning, periodisering, VAT V2, fakturaunderlag och inventarieanskaffning behåller befintliga ekonomiska regler. Ingen migration. Bas, tester och publiceringsspärr: `docs/reviews/KAN-104-profile-context.md` och `PROJECT_STATE.md`.

Profilens osparade fält hålls i `HomeSession` som `ProfileSettingsDraft`, separat från verifierad `profile`. Utkastet överlever intern navigation och samma användares profiluppdatering, även när formuläret monteras om. Sessionens ägarnyckel rensar minnet vid kontobyte/utloggning; ingen localStorage/sessionStorage används. Profil, betalningskonton och lösenord har fortsatt separata aktiva sparåtgärder. En avslutad sparning rensar bara inskickade fält som inte hunnit ändras igen. Bokföringspolicy läser enbart sparad profil och konfigurerade betalningsroller. `vatNetPresentation.ts` formaterar dashboardens signerade nettomoms utan att ändra beräkningar/rapporter. Lokal UX-verifiering: `docs/reviews/INVENTORY-UX-LOCAL-PASS.md`.

KAN-164/165: Profilutkast bevarar även ursprungliga sparvärden i minnet.
`profileSettingsPatch.ts` väljer avsedda ändringar; samma UPDATE jämför tidigare
värden, med momsinställningarna som en sammanhållen konfliktgrupp. Ägarvillkor,
verifierad bearer och RLS kvarstår. Utloggning spärrar omedelbart profilkontexten;
en separat, icke-hemlig localStorage-markör hindrar återställning efter fel eller
omladdning tills signOut och frånvaro av session har bekräftats. Inloggningsformen
läser faktiska formulärvärden och kontrollerar även autofill utan input-händelser.
Lokal omfattning/begränsningar: `docs/reviews/KAN-164-165/README.md`.


## KAN-80: beständiga bokningsförsök (endast lokal kandidat)

`page.tsx` sparar ett ägarbundet, oförändrat vanligt/periodiserat bokningsförsök i localStorage före RPC. Bilagans privata Storage-referens följer med det sparade underlaget. Web Locks hindrar att två flikar samtidigt skapar försök från samma tomma lokala läge. Återupptagningsknappen skickar det sparade underlaget före föränderliga klientspärrar; osäkra försök får inte ersättas. `standardBookingAttempt.ts` hanterar lagring, kvitto och skillnaden mellan bekräftad avvisning och osäkert svar.

`accountingService.ts` verifierar först `get_standard_booking_protocol() = 1`, så en ny klient inte bokar mot en äldre databas som ignorerar nyckeln. De befintliga RPC-signaturerna kräver UUID-nyckel även för äldre öppna appflikar. `standard_booking_idempotency` har primärnyckel `(user_id, idempotency_key)`, privat RLS/ACL och sparar exakt JSONB-underlag, bokningstyp och resultat i samma transaktion som bokningen. Gemensamt transaktionslås per ägare/nyckel, följt av kvittoläsning, föregår befintliga bokningsspärrar. Ändrat underlag avvisas. Endast en uttrycklig DB-avvisning efter kvittokontrollen frigör ett misslyckat försök; andra fel behåller det. Befintlig bokföringskärna och transaktionskällor bevaras.

`delete_user_data_atomic` raderar kvitton före journal/transaktioner; Edge-funktionens dry-run och efterkontroll samt adminetiketter omfattar tabellen. Migration `20261017190000_kan80_standard_booking_idempotency.sql` och tillhörande kod är inte publicerade. Verifiering, releaseordning och begränsningar finns i `docs/reviews/KAN-80-local-verification.md` och aktuell `PROJECT_STATE.md`.

Det här dokumentet är en karta över SoloLedgers nuvarande kod och datamodell. Det beskriver vad som faktiskt finns i repot och hur huvudflödena hänger ihop.

SoloLedger är en svensk bokföringsapp för enskild firma utan anställda. Grundprincipen är att bokföring, moms, NE, SIE och historik ska vara kontrollerbara och isolerade per användare. När appen saknar tillräcklig information ska den stoppa eller be om mer fakta i stället för att gissa.

## Övergripande Modell

```text
Browser / React / Next.js App Router
  |
  |-- Supabase Auth
  |-- Supabase RLS-läsningar för användarens data
  |-- PostgreSQL RPC för känsliga bokföringsskrivningar
  |-- Supabase Storage för bilagor
  |
  |-- Next.js API routes
      |-- Stripe Checkout
      |-- Stripe Customer Portal
      |-- Stripe Webhooks
  |
Supabase
  |-- PostgreSQL-tabeller, RLS, constraints, triggers och RPC:er
  |-- Storage-bucket attachments
  |-- Edge Function delete-user
```

Frontend samlar användarfakta och visar rapporter. Domänlogik i `src/lib` avgör behandling, bygger planer och skyddar UI-flöden. Databasen är den auktoritativa gränsen för bokföringsskrivningar, verifikationsnummer, låsta år, momsperioder, idempotens och användarisolering.

KAN-75-kandidaten samordnar bokföringsskrivningar och årslås med den privata transaktionsbundna hjälparen `lock_accounting_year_boundary`: delat användarlås i skrivvägar, exklusivt vid årslås/radering, före befintliga advisory- och radlås. Låsstatus kontrolleras efter väntan under READ COMMITTED. Ingångar, verifiering och migrationsstatus finns i `docs/reviews/KAN-75-year-close-concurrency.md` och `PROJECT_STATE.md`; Staging PASS innebär inte att Production är migrerad.


## Huvudflöden

### Vanlig Bokföring

`src/app/page.tsx` håller huvudvyn. Den lokala 5F-klienten hämtar först `previewOrdinaryBooking()` och bekräftar sedan genom `bookStandardBookingAttempt()` i `src/lib/accountingService.ts`. Äldre tjänsten `bookTransaction()` finns kvar för sitt ursprungliga kontrakt.

Klienten skickar datum, beskrivning, belopp, kategori, momssats och eventuell bilagereferens till skrivfria `preview_ordinary_booking`. Efter användarens bekräftelse skickas samma underlag och exakta granskningsplan till `book_transaction_atomic`. Databasen låser och jämför aktuell plan, hämtar användarens `accounts`-rad och skapar `transactions`, verifikationsnummer och `journal_entries` atomiskt, inklusive momsrad enligt befintliga regler. Äldre sparade försök följer sitt ursprungliga kontrakt.

Vanliga bokningar bygger alltså inte direkt journalrader i klienten.

### Redigering Och Rättelser

`updateTransaction()` anropar `update_transaction_safe`. Bokförda transaktioners ekonomiska kärna skyddas server-side; tillåtna metadataändringar går via RPC.

`createCorrectionTransaction()` anropar `create_correction_transaction_atomic`. En felaktig bokning rättas med en separat KORRVER som spegelvänder journalraderna. Historiken hårdraderas inte i normalflödet.

`src/lib/transactionSourceUi.ts` styr vilka transaktionskällor som får generisk edit/correction i UI. Systemstyrda källor som momsavslut, VAT V2, momsavräkning och skattekontorörelser behandlas särskilt.

### Momsrapport Och Momsperiod

`src/components/Momsrapport.tsx` är huvudvyn för momsrapport, periodstatus, stängning, deklarationsmarkering och skattekontohändelser.

Aktuella momsperioder skapas/läses via `ensureVatPeriods()` och `getVatPeriods()` i `accountingService.ts`. Stängning går via `close_vat_period_atomic`, och deklarationsmarkering via `declare_vat_period_atomic`.

Momsrapportens fält beräknas genom:

- `src/lib/vatReportService.ts` - laddar relevanta transaktioner, journalrader och VAT V2-snapshots komplett.
- `src/lib/vatReportAggregation.ts` - summerar SKV-fält och stoppar vid osäkerhet.
- `src/lib/vatReportPresentation.ts` - gör resultatet begripligt för UI.
- `src/lib/legacyVatInference.ts` - begränsad, säker BAS-baserad inferens för äldre/manuella/SIE-rader.

Ambigua legacy/SIE-rader med reverse-charge-indikatorer ska blockera momsrapporten i stället för att gissas.

### VAT V2 Och Utländska Inköp

VAT V2 är behandling-först, inte konto-först.

Vägen är:

```text
profil + transaktionsfakta
  -> vatProfileAdapter
  -> vatTreatmentDecision
  -> vatTransactionPreflight
  -> vatJournalPlan
  -> vatAuditSnapshot
  -> book_vat_v2_eu_service_reverse_charge_atomic
```

Viktiga filer:

- `src/lib/vatDomain.ts` definierar profil, fakta och treatment-typer.
- `src/lib/vatTreatmentDecision.ts` avgör om fakta räcker och vilken behandling som gäller.
- `src/lib/vatTransactionPreflight.ts` kopplar formulärfakta till treatment och blockeringsmeddelanden.
- `src/lib/vatJournalPlan.ts` bygger journalplanen för verifierad VAT V2-slice.
- `src/lib/vatAuditSnapshot.ts` bygger audit snapshot som senare momsrapporten kan verifiera mot.
- `src/lib/vatRuntimeBooking.ts` hanterar runtime-idempotens, filsignatur och submit-skydd.
- `src/lib/accountingService.ts` anropar den kontrollerade VAT V2-RPC:n.

Nuvarande persistenta VAT V2-slice är EU-tjänst med omvänd moms inom det verifierade stödet. Bredare VAT V2-scope finns i backlog/epics men ska inte beskrivas som implementerat.

### Momsbetalning Och Skattekonto

SoloLedger skiljer på två närliggande saker:

- `Skatter & avgifter - eget uttag` / BAS 2012 som användarkategori för ägarens privata skatter/F-skatt betalda med firmans pengar.
- Kontrollerade moms-/skattekontoflöden i momsrapporten.

Kontrollerad momsavräkning använder:

- `tax_account_events` för händelsen på skattekontot kopplad till momsperiod.
- `record_vat_settlement_atomic` via `src/lib/vatSettlementRpc.ts`.
- `src/lib/vatSettlementUi.ts` för read model, validering och idempotens i UI.

Överföring till/från skattekonto använder:

- `tax_account_movements`.
- `record_tax_account_movement_atomic` via `src/lib/taxAccountMovementRpc.ts`.
- `src/lib/taxAccountMovementUi.ts` för val, riktning, labels och idempotens.

`company_payment_account_roles` används när ett flöde behöver veta vilket BAS-konto som är företagets betalningskonto eller ägarens privata betalningskonto.

### Periodisering

Periodisering över årsskifte finns implementerad för utgifter. UI:t i `page.tsx` kan skicka `periodisera` och framtida periodmånad till `bookPeriodizedTransaction()`, som anropar `book_periodized_transaction_atomic`.

Databasen skapar original- och vändningsverifikation atomiskt. Rättelser av periodisering hanteras av korrigeringsflödet så att vändningsverifikationen följer med.

### SIE Import Och Export

SIE-importflödet består av:

- `src/lib/sieParser.ts` - parser och validering av SIE-innehåll.
- `src/lib/cp437.ts` - teckenkodning för SIE.
- `src/lib/sieImport.ts` - importanrop mot `import_sie_batch`.
- `src/components/SieImportModal.tsx` - UI-steg för filval, preview och import.
- `src/components/ProfileSettings.tsx` - visar importhistorik och undo.

Importen är atomisk i databasen. Undo av orörd import går via `undo_sie_import_atomic` och skapar korrigeringsverifikationer i stället för att radera bokföringshistorik.

SIE-export finns i `src/lib/sieExport.ts`. Exporten laddar transaktioner, journalrader, konton och saldon med complete-safe läsningar och inkluderar använda konton även om de inte längre finns i användarens `accounts`.

### NE Och Förenklat Årsbokslut

KAN-101 Etapp2A (lokal): `NEDeclarationGuide.tsx` är en läsande femstegsguide i NE med korta instruktioner och öppningsbara skattefrågor/källänkar. Den får bara företag/år och en navigationscallback; inga belopp beräknas, inget hämtas eller sparas. `NEBilaga` nycklar guiden per ägare/år/företagsnamn. Årsavslutets sista kontroll länkar till NE. Återgången från NE återanvänder Home:s kontextbundna återgång när sådan finns, annars öppnas Årsavslut som vanlig navigation. Befintlig ekonomisk laddningsgräns gäller. KAN-96:s importbegränsning förklaras utan ny detektion eller ändrad spärr. KAN-100:s historik är fortsatt separat.

`src/components/NEBilaga.tsx` visar NE-underlag och balansrader i befintlig tvåkolumnslayout. R15/R16 märks som inte individuellt bedömda; R17 är inte ett slutligt deklarationsresultat.

`NEUnderlagReview.tsx` visar befintliga kontroller och rutunderlag. `NEAccountTable.tsx` är gemensam presentation för kontotäckning och rutdetaljer: kontonamn, saldo/period, NE-koppling och öppningsbar journal. Mobil använder märkta radkort. Komponenterna återanvänder oförändrad `neReviewService` och sparar inga bedömningar. Kända kopplingar intygar inte skattebehandling.

Beräkningen hämtas via `getNEData()` i `accountingService.ts`, som bygger på:

- `src/lib/resultEngine.ts` för resultatkonton och NE-rader R1-R10 samt olösta/scenario-beroende rader.
- server-side saldo-RPC:er för period- och balanssaldon.
- egen kapital-logik för insättningar, uttag och B-rutor.

Balanskonton beräknas kumulativt till årets slut. Resultatkonton beräknas per räkenskapsår.

### Årslås

`closed_years` lagrar låsta år per användare. `isYearClosed()` läser status, och `closeYear()` anropar `close_year_atomic`.

KAN-113-kandidaten kräver att hela kalenderåret har passerat enligt serverns tid i
`Europe/Stockholm`. Datumkontrollen körs efter den exklusiva användargränsen och
före befintliga moms-/inventarie-/bokslutskontroller. Klienten visar samma regel
via `yearCloseDateBlockReason`; direkt RPC skyddas alltid av databasen. Detta
ändrar inte modellen till brutna/förlängda räkenskapsår. Kräver migrationen
`20261026162305_kan113_calendar_year_close_guard.sql`; verifierad i Staging
2026-10-26 på kandidat e992e4f (Staging-ledger66). Samma kandidat är nu verifierad
i Production med migrationen registrerad i ledger64; se Production-releaserapporten.

Bokförings-RPC:er kontrollerar låsta år innan relevanta skrivningar. UI:t döljer eller blockerar också ändringar, men databasen är den viktiga gränsen.

### Användarradering

Adminflödet finns i:

- `src/components/AdminPanel.tsx`.
- `src/lib/adminDeleteDryRun.ts`.
- `supabase/functions/delete-user/index.ts`.
- RPC:n `delete_user_data_atomic`.

Edge Function verifierar admin, hanterar Stripe och Storage, anropar atomisk databasradering, gör extra Storage-sweep och raderar Supabase Auth-användaren sist. DB-delen är atomisk; hela kedjan är inte globalt atomisk eftersom Stripe, Storage, Postgres och Auth är separata system.

## Kontomodellen

SoloLedger använder flera olika "konton"-begrepp. De får inte blandas ihop.

### Bokföringskategori I `accounts`

`accounts` är användarens valbara bokföringskategorier. En rad har kategori-ID, namn, debitkonto, kreditkonto, standardmoms och kommentar. När användaren väljer en kategori i vanlig bokning använder RPC:n raden för att skapa BAS-journalrader.

Historiska transaktioner sparar `transactions.type` som kategori-ID, men rapporter bygger på faktiska `journal_entries`.

### BAS-Kontonummer I `journal_entries`

`journal_entries.account_number` är det faktiska BAS-liknande kontonumret som rapporter, NE, moms, SIE och saldon räknar på. Om en kategori senare byter namn eller konto påverkar det inte redan bokförda journalrader.

### Systemkonto I Kunskapsmodellen

`SYSTEM_ACCOUNTS` i `src/lib/accountingKnowledge.ts` är BAS-konton som SoloLedger behöver förstå men som normalt inte ska vara vanliga användarkategorier. Exempel: 1930, 2010, 2012, 2611, 2641, 2650 och 7830.

### Payment Account Role

Payment roles beskriver vilken användarkonfigurerad roll ett BAS-konto har i betalningsflöden:

- `business_payment_account`
- `owner_private_payment`

De sparas i `company_payment_account_roles` först när användaren/funktionen konfigurerar dem. De är inte samma sak som `accounts`.

### VAT/Tax-Account Lifecycle Data

Tabeller som `vat_periods`, `vat_audit_snapshots`, `tax_account_events`, `tax_account_movements` och `vat_v2_booking_idempotency` är lifecycle-/auditdata. De ska inte ersättas med vanliga bokföringskategorier.

### Dagens Canonical Defaults

Nya användare får 9 defaultkategorier från `getDefaultAccountPresetsV1()`:

| ID | Namn | Debet | Kredit | Moms |
|---|---|---:|---:|---:|
| `forsaljning` | Försäljning | 1930 | 3010 | 25 |
| `forbrukningsinventarier` | Förbrukningsinventarier | 5410 | 1930 | 25 |
| `programvaror` | Programvaror & prenumerationer | 5420 | 1930 | 25 |
| `resor` | Resor i verksamheten | 5800 | 1930 | 6 |
| `bankavgift` | Bankavgifter | 6570 | 1930 | 0 |
| `kurser` | Kurser & fortbildning | 6991 | 1930 | 0 |
| `skatter_avgifter` | Skatter & avgifter - eget uttag | 2012 | 1930 | 0 |
| `eget_uttag` | Eget uttag | 2013 | 1930 | 0 |
| `egen_insattning` | Egen insättning | 1930 | 2018 | 0 |

Kontoplanens snabbförslag kommer från `getQuickAccountPresetsV1()` och är 14 stycken: `varor_material`, `kopta_tjanster_kunduppdrag`, `lokalhyra`, `el_verksamhetslokal`, `frakt`, `egen_bil`, `reklam`, `kontorsmaterial`, `mobiltelefoni`, `internet`, `porto`, `foretagsforsakring`, `redovisningstjanster`, `it_tjanster`.

Kunskapslagret har 14 systemkonton i `SYSTEM_ACCOUNTS`.

Äldre användare kan ha legacy category IDs och äldre defaults. UI-kompatibilitet för kända canonical/legacy-ID:n finns i `src/lib/accountCategoryUi.ts`. Det finns ingen generell automatisk upgrade-motor som skriver om befintliga användares kontoplaner.

## Inventarier Och Avskrivningar

Lokal gemensam kandidat KAN-62/65/73/76 (2026-10-21), ännu inte publicerad:

- `BOOKING_CATEGORIES` har guided kategori `inventarier` med primary account 1220.
- `SYSTEM_ACCOUNTS` känner till 7830 som systemkonto för avskrivning på inventarier.
- `resultEngine.ts` kan klassificera 783x till R10 och 782x till R9.
- `getNEData()` placerar 1220-1249 i B4 Maskiner och inventarier.
- SIE-export tar med använda journal-/balanskonton även om de inte finns som `accounts`-rader.

`FixedAssetsPanel` och `accountingService` använder det ägarisolerade inventarieregistret, anskaffnings-/omklassningsevent och årsavskrivningskörningar. KAN-62:s köp-RPC bevarar fakturamoms, bokfört värde, beständiga sammaårsgrupper och strikt nettogräns för mindre värde. Omklassning bokförs separat D1220/K5410; historiska köp ändras inte. Transaktionshistoriken länkar båda riktningarna.

`get_fixed_asset_depreciation_preview(integer)` och `book_fixed_asset_depreciation_checked(jsonb)` delar privat, journalavstämt kollektivt K1-underlag. Bokning kräver bekräftat normalt kalenderår, avslutade årsinköp och oförändrad underlagssignatur/belopp. Högst halvt prisbasbelopp ger hel avskrivning; annars används 30 procent. Regelår 2025/2026 är verifierade. Årsjournalen är D7830/K1220 utan moms eller betalning. Historik läses fullständigt; nollsaldo ger inget nytt förslag. Den äldre integer-RPC:n tillåter bara replay av redan bokad körning.

KAN-158:s årsregel 2027 (prisbasbelopp 59 600 / halvt 29 800 kr) är installerad i Staging och Production med en additiv regelmigration. Befintliga RPC:er och beräkningar använder årsnyckeln oförändrat. Panelen visar en särskild begriplig orsak när valt års regel saknas och behåller stoppet. Lokala och riktade ekonomiska Staging-prov är godkända; Production har skrivfria röktester PASS och produktägarens praktiska visuella acceptans är godkänd. KAN-158 är slutgodkänt och avslutat inom verifierad omfattning. [Regelunderlag](docs/reviews/KAN-158/README.md), [aktuell leverans och verifieringsgräns](docs/reviews/KAN-158/PRODUCTION.md).

KAN-75:s årslåsgräns behålls, med gemensam inventarielåsning och en INSERT-vakt för relevanta journalrader. Aktivering/omklassning/bakdatering får inte ändra ett redan fastställt årsunderlag. Säkra direktavdrag och korttidsinventarier tillåts fortsatt. Momsrapport/dashboard inkluderar faktisk 2641 från komplett validerat fixed_asset-verifikat; momsfri årsavskrivning är tillåten även efter momsavslut/deklaration.

Avyttring/utrangering av aktiverade tillgångar, kreditering, automatisk årsavskrivningsrättelse, osäkra ingående värden och okänd/avvikande årslängd saknar stöd och stoppas. Ingen individuell linjär avskrivningsplan eller historisk datakonvertering ingår. Se `docs/reviews/INVENTORY-LOCAL-PASS.md` för testbevis och kvarvarande acceptans.

Legacy-kategorin `avskrivning_inventarier` i `ACCOUNT_PRESETS` ska inte framställas som en nödvändig vanlig defaultkategori. Den är legacy-kunskap, inte ett bevis på att ett komplett avskrivningsflöde finns.

## Viktiga Mappar Och Filer

### Root Och Konfiguration

- `package.json` - npm-skript, Next/React/Supabase/Stripe-beroenden och testkommandon.
- `next.config.ts` - Next-konfiguration.
- `eslint.config.mjs` - ESLint-konfiguration.
- `tsconfig.json` - TypeScript-konfiguration.
- `playwright.config.ts` - Playwright-konfiguration.
- `postcss.config.mjs` - PostCSS/Tailwind-relaterad konfiguration.
- `README.md` - kort produkt- och utvecklingsöversikt.
- `AGENTS.md` - arbetsregler för Codex/utvecklingssessioner.
- `PROJECT_STATE.md` - aktuell handoff/status.
- `PROJECT_ARCHIVE.md` - kompakt historik för avslutade arbetsströmmar.
- `Architecture.md` - detta dokument.

### `src/app`

- `page.tsx` - huvudapplikationen: tabbar, formulärsubmit, filuppladdning, SIE-export, periodisering, VAT V2-runtime och koppling mellan hooks och komponenter.
- `layout.tsx` - Next root layout och font/global layout wiring.
- `globals.css` - global styling.
- `icon.svg` - appikon.
- `api/checkout/route.ts` - server-side verifierad Stripe Checkout.
- `api/portal/route.ts` - server-side verifierad Stripe Customer Portal.
- `api/webhook/route.ts` - Stripe-webhook som synkar subscription-status till `profiles`.

### `src/components`

- `AdminPanel.tsx` - adminvy för användare, dry-run och permanent radering.
- `EmptyBookkeepingState.tsx` - tomt bokföringsläge i UI.
- `FAQ.tsx` - informations-/hjälptexter. Viss skattekonto/moms-copy kan behöva framtida översyn så den tydligt skiljer 2012 som eget uttag från kontrollerade momsflöden.
- `FavoriteChips.tsx` - sparade favoritbokningar.
- `Kontoplan.tsx` - UI för användarens `accounts`, snabbförslag, manuell kategori, edit/delete och BAS-varningar.
- `Layout.tsx` - navigation, aktiv tab, logout och adminflik.
- `Momsrapport.tsx` - momsrapport, momsperioder, stäng/deklarera, momsavräkning och skattekontorörelser.
- `NEBilaga.tsx` - NE-underlag och balansrader.
- `OverviewCards.tsx` - dashboardkort för bank, intäkter, kostnader, resultat, moms och säkert uttag.
- `Paywall.tsx` - meddelande för låsta funktioner.
- `ProfileSettings.tsx` - profil, momsprofil, lösenord, SIE-importhistorik och undo.
- `SieImportModal.tsx` - SIE-importens filval, parsing, preview och import.
- `SubscribeButton.tsx` - startar Stripe Checkout.
- `SubscriptionGuard.tsx` - UI-gate för prenumerationsfunktioner.
- `TransactionForm.tsx` - vanlig bokning och VAT V2-faktainsamling; hanterar kategori, moms, bilaga, periodisering och payment-role-konfiguration.
- `TransactionTable.tsx` - historik, journalrader, källbadges, KORRVER, SIE-undo-grupper och systemtransaktionsskydd. KAN-86 lägger till valbar gruppering efter exakt gemensam bilagereferens via `transactionAttachmentGroups.ts` och delad dator-/mobilvy i `AttachmentTransactionGroup.tsx`; endast presentation inom valt år, utan ekonomisk gruppsumma. Sökning/filter och belopps-/VER-sortering pausar den nya grupperingen.
- KAN-87: `transactionHistoryPresentation.ts` ger separat visningsmetadata för ett komplett verifierat KAN-84-paket. Ägare, exakt privat bilagereferens, generatorformat, kategorier/källor, datum, VER och journaler samt fyra original kontrolleras tillsammans; osäkerhet ger originalvisning. Ingen verklig användar-/batch-/filidentitet finns i koden. `TransactionPresentation.tsx` visar kortnamn, rättelsebadge/förklaring och utfällbar full originaltext i dator/mobil/bilagegrupp. Separata beloppsetiketter visar återbetalning positivt och omklassificering neutralt utan ändrad intäktsklassning eller KORRVER-status. `transactionHistoryFilters.ts` söker även i visningsnamn/sökord; original, VER och konton finns kvar. Hjälparen används inte i bokföring, rapporter eller export. Begränsning och verifiering: `docs/reviews/KAN-87-local-verification.md`.

### `src/hooks`

- `useAuth.ts` - Supabase Auth, profil, login/register/logout, password recovery och profiluppdatering.
- `useAccountingData.ts` - årsspecifik laddning av transaktioner, journalmap, saldon, balanssaldon, NE, momsöversikt, kontoplan och årslås. KAN-78 knyter den ekonomiska snapshoten till användare/år och publicerar den först när alla läsningar lyckats. Laddningssekvenser avvisar sena svar; `AccountingDataBoundary` döljer dashboardens ekonomiska vyer/nya bokningsformulär och NE vid laddning/fel och erbjuder återförsök. Återupptagning av sparat bokningsförsök ligger utanför gränsen, med matchande användar-ID och färdigläst ägarlagring; befintlig idempotent bokningsfunktion används. Självständiga ekonomivyer har egna laddningsskydd och kontextbundna komponentnycklar. Se `docs/reviews/KAN-78-accounting-load-safety.md`.

### `src/lib` - Bokföring Och Rapporter

- `accountingService.ts` - central klientnära service för bokförings-RPC:er, momsperioder, skattekontohändelser, saldon, rättelser, periodisering, årslås och NE-data.
- `resultEngine.ts` - ren motor för resultat- och NE-klassificering. Ska inte få I/O.
- `calculations.ts` - dashboardberäkningar ovanpå saldon och momsbreakdown.
- `supabaseClient.ts` - browser-Supabase-klient.
- `supabaseFetchAll.ts` - strikt fetch-all/chunk-helper för läsningar som inte får tyst trunkeras.
- `subscriptionLimits.ts` - free/trial/paid/admin-regler och räknad gratisanvändning.
- `adminDeleteDryRun.ts` - normalisering och labels för admin delete dry-run.

### `src/lib` - Konton Och Kunskap

- `accountingKnowledge.ts` - canonical kontoplan/kunskapsmodell, defaultkategorier, snabbförslag, systemkonton, BAS-hjälp, payment-role-validering och legacy presets.
- `setupDefaultAccounts.ts` - seedar dagens 9 canonical defaultkategorier för nya användare.
- `accountCategoryUi.ts` - UI-kompatibilitet för canonical/legacy category IDs i bokningsformulär och historik.
- `paymentAccountRoles.ts` - läser/skriver användarens payment account roles.

### `src/lib` - SIE

- `sieParser.ts` - SIE-parser, strukturering och validering.
- `sieImport.ts` - anropar `import_sie_batch`.
- `sieExport.ts` - skapar SIE 4-export med komplett verifierad dataladdning.
- `cp437.ts` - kodning till SIE/PC8.

### `src/lib` - VAT V2 Och Momsrapport

- `vatDomain.ts` - typad momsdomän: profil, fakta, treatment och rapportfält.
- `vatProfileAdapter.ts` - mappar `profiles` till VAT domain-profil.
- `vatTreatmentDecision.ts` - bestämmer treatment eller blockerar vid saknad/osäker fakta.
- `vatTransactionPreflight.ts` - UI-nära preflight för VAT V2-transaktioner.
- `vatJournalPlan.ts` - bygger kontrollerad journalplan för verifierad VAT V2-slice.
- `vatAuditSnapshot.ts` - bygger audit snapshot och reconciliation för VAT V2.
- `vatRuntimeBooking.ts` - runtime submit guard, idempotens, filsignatur och felklassning för VAT V2-bokning.
- `vatPaymentSource.ts` - val och readiness för vilket betalningskonto/roll som används i VAT V2.
- `vatReportService.ts` - dataladdning och servicegräns för momsrapporten.
- `vatReportAggregation.ts` - fältaggregering och blockeringslogik.
- `vatReportPresentation.ts` - presentation av momsrapportresultat och blockeringsmeddelanden.
- `legacyVatInference.ts` - begränsad BAS-baserad inferens för äldre/manuella/SIE-momsrader.
- `vatLifecycleUi.ts` - UI-regler/texter för momsperiodstatus och deklarationsdatum.
- `vatDeclarationRpc.ts` - bygger argument till deklarations-RPC.
- `vatSettlementRpc.ts` - RPC-kontrakt för momsavräkning på skattekontot.
- `vatSettlementUi.ts` - read model, labels, validering och idempotens för momsavräkning.
- `vatSettlementErrors.ts` - felklassning för momsavräkning.
- `taxAccountMovementRpc.ts` - RPC-kontrakt för pengar till/från skattekontot.
- `taxAccountMovementUi.ts` - read model, val, labels och idempotens för skattekontorörelser.
- `taxAccountMovementErrors.ts` - felklassning för skattekontorörelser.

### Scripts Och Tester

`package.json` har:

- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run test:domain`
- `npm run test:e2e`
- `npm run test:regression`

Viktiga scripts:

- `scripts/test-result-engine.ts` - resultat/NE-motor.
- `scripts/test-accounting-knowledge.ts` - canonical default/quick-kategorier.
- `scripts/test-account-category-ui.ts` - canonical/legacy category-ID UI-kompatibilitet.
- `scripts/test-vat-*.ts` - VAT domain, treatment, journal, audit snapshot, runtime, rapport, lifecycle och settlement.
- `scripts/test-tax-account-movement-ui.ts` - skattekontorörelse-UI/service.
- `scripts/test-sie-export-completeness.ts` - komplett SIE-export.
- `scripts/test-supabase-fetch-all.ts` - fetch-all/chunk-helper.
- `scripts/test-dashboard-calculations.ts` - dashboardberäkningar.
- `scripts/test-payment-account-roles.ts` och `.sql` - payment account roles.
- `scripts/test-admin-delete-dry-run.ts` - admin deletion dry-run count shape.
- `scripts/run-playwright-e2e.mjs` och `tests/e2e/public-auth.spec.ts` - publik/auth smoke-E2E.
- SQL-testfiler under `supabase/tests/` - migrations-/RPC-kandidat- och regressionstester för DB-flöden.

### Supabase

- `supabase/migrations/20260925000000_pre_kan17_cli_baseline.sql` - aktiv CLI-cutover/reconstruction-baseline för den manuellt applicerade legacy-SQL-eran.
- Senare migrationsfiler bygger vidare med VAT account classification, VAT V2, payment roles, declarations, settlements, tax-account movements, audit hardening, delete-user coverage, idempotency och complete-safe balance RPCs.
- `supabase/baseline/` - audit/recovery snapshot av produktionsschema. Ska inte köras mot liveprojektet.
- `supabase/migration_archive/pre_20260925000000_legacy_date_only/` - historiska manuella SQL-filer. Arkiv, inte aktiv migrationskedja.
- `supabase/functions/delete-user/` - Edge Function för adminstyrd permanent användarradering.
- `supabase/.temp/` - genererad Supabase CLI-state lokalt; ska normalt inte läsas för innehåll, ändras eller committas.

## Centrala Databaskontrakt

Viktiga tabeller:

- `profiles` - profil, företag, momsprofil, roll, Stripe/prenumeration.
- `accounts` - användarens bokföringskategorier.
- `transactions` - bokföringshändelser/verifikationer och source/correction/importmetadata.
- `journal_entries` - faktiska debet-/kreditrader.
- `favorites` - sparade favoritbokningar.
- `closed_years` - låsta räkenskapsår.
- `import_batches` - SIE-importhistorik och undo-status.
- `ver_nr_sequences` - användarens verifikationsnummersekvens.
- `vat_periods` - momsperioder och status.
- `vat_audit_snapshots` - VAT V2 audit/reconciliation.
- `company_payment_account_roles` - användarkonfigurerade payment roles.
- `tax_account_events` - momsavräkning på skattekontot.
- `tax_account_movements` - pengar till/från skattekonto.
- `vat_v2_booking_idempotency` - durable idempotens för VAT V2-bokning.

Viktiga RPC:er:

- `book_transaction_atomic`
- `update_transaction_safe`
- `create_correction_transaction_atomic`
- `book_periodized_transaction_atomic`
- `import_sie_batch`
- `undo_sie_import_atomic`
- `close_year_atomic`
- `ensure_vat_periods`
- `close_vat_period_atomic`
- `declare_vat_period_atomic`
- `book_vat_v2_eu_service_reverse_charge_atomic`
- `record_vat_settlement_atomic`
- `record_tax_account_movement_atomic`
- `get_period_account_balances`
- `get_cumulative_account_balances`
- `delete_user_data_atomic`

## Legacy Och Kompatibilitet

Följande delar kan se gamla ut men fyller fortfarande en roll:

- `ACCOUNT_PRESETS` i `accountingKnowledge.ts` innehåller legacy-kategorier och historisk kompatibilitet. Dagens nya användare seedas däremot från `BOOKING_CATEGORIES` via `getDefaultAccountPresetsV1()`.
- `accountCategoryUi.ts` stödjer både canonical och legacy category IDs, exempelvis `skatter_avgifter`/`skattekonto_default` och `egen_insattning`/`egen_insättning`.
- `legacyVatInference.ts` behövs för äldre, manuella och SIE-importerade momsverifikationer.
- `transactionSourceUi.ts` behövs för att gamla och nya `transactions.source`-värden ska presenteras och skyddas rätt.
- `supabase/migration_archive/` och den stora CLI-baselinen är historiska men viktiga för audit/reconstruction. De ska inte städas bort bara för att de inte är framtida migrationsmallar.

Misstänkta framtida cleanup-kandidater att utreda separat:

- Kommentarer i `accountingKnowledge.ts` runt legacy helpers säger fortfarande att de används av nuvarande setup/Kontoplan, trots att dagens kod använder V1-helpers. Ändra inte utan separat scope.
- `FAQ.tsx` har copy om "Skattekonto (2012)" som bör skilja tydligare mellan privat skatt/F-skatt och dagens kontrollerade moms-/skattekontoflöden.
- Full repo lint har äldre `any`-/React-lintskuld i flera filer; det är inte del av denna arkitekturdokumentation.

## Var Ändrar Jag Vad?

- Ny vanlig bokföringskategori eller defaultkonto: `src/lib/accountingKnowledge.ts`, `src/lib/setupDefaultAccounts.ts`, eventuellt `scripts/test-accounting-knowledge.ts`.
- UI-gruppering av category IDs: `src/lib/accountCategoryUi.ts`, `TransactionForm.tsx`, `TransactionTable.tsx`.
- Vanligt transaktionsformulär: `src/components/TransactionForm.tsx` och submit-hantering i `src/app/page.tsx`.
- Transaktionshistorik och systemkällor: `src/components/TransactionTable.tsx` och `src/lib/transactionSourceUi.ts`.
- Ny bokföringsskrivning/RPC: ny Supabase migration, wrapper i `src/lib/accountingService.ts`, relevanta DB-tester under `supabase/tests/`.
- Resultat/NE-mappning: `src/lib/resultEngine.ts`, `src/lib/accountingService.ts`, `src/components/NEBilaga.tsx`, `scripts/test-result-engine.ts`.
- Dashboard-siffror: `src/lib/calculations.ts`, `src/components/OverviewCards.tsx`, `scripts/test-dashboard-calculations.ts`.
- Momsrapport: `vatReportService.ts`, `vatReportAggregation.ts`, `vatReportPresentation.ts`, `Momsrapport.tsx`.
- VAT V2 treatment: `vatDomain.ts`, `vatTreatmentDecision.ts`, `vatTransactionPreflight.ts`, `vatJournalPlan.ts`, `vatAuditSnapshot.ts`, `vatRuntimeBooking.ts`.
- Momsperiod close/declare: `accountingService.ts`, `vatLifecycleUi.ts`, `Momsrapport.tsx`, migrations/RPC.
- Momsavräkning på skattekonto: `vatSettlement*.ts`, `Momsrapport.tsx`, `tax_account_events`.
- Pengar till/från skattekonto: `taxAccountMovement*.ts`, `Momsrapport.tsx`, `tax_account_movements`.
- Payment account roles: `accountingKnowledge.ts`, `paymentAccountRoles.ts`, `vatPaymentSource.ts`, `TransactionForm.tsx`.
- SIE-import: `sieParser.ts`, `sieImport.ts`, `SieImportModal.tsx`, `ProfileSettings.tsx`, `import_sie_batch`.
- SIE-export: `sieExport.ts`, `cp437.ts`, exportknapp i `page.tsx`.
- Användarradering: `AdminPanel.tsx`, `adminDeleteDryRun.ts`, `supabase/functions/delete-user/index.ts`, `delete_user_data_atomic`.
- Prenumeration/Stripe: `src/app/api/checkout`, `src/app/api/portal`, `src/app/api/webhook`, `subscriptionLimits.ts`.
- Fetch completeness: `supabaseFetchAll.ts`, KAN-33 RPCs, berörda servicefiler.

## Saker Som Inte Ska Antas Finnas

- Ingen generell automatisk upgrade-motor för gamla användares `accounts`.
- Inget komplett inventarie-/avskrivningsflöde.
- Ingen self-service permanent kontoradering.
- Ingen elektronisk inlämning av NE eller momsdeklaration till Skatteverket.
- Ingen generell internationell försäljningsmotor i VAT V2.

## Integritetsregler Att Bevara

- Bokföringshistorik rättas med kontrollerade flöden, inte tyst mutation.
- Journalrader är ekonomisk sanning för rapporter och export.
- Centrala bokföringsskrivningar går via server-side/databas-side validering.
- RLS, grants, constraints och triggers är säkerhetsgränser.
- Låsta år och stängda/deklarerade momsperioder ska stoppa relevanta ändringar.
- Complete-safe rapportläsning ska bevaras där ekonomiska belopp summeras.
- Om fakta saknas och kan ändra moms-/bokföringsbehandling ska SoloLedger stoppa eller be om mer fakta.

### NE R1/R2: separat klassificering (KAN-88, lokalt förberedd)

`resultEngine.ts` behåller sin kontomappning. `getNEData` läser den nya RPC:n `get_ne_sales_summary` (årssaldon och NE-beslut i samma SQL-snapshot) och använder `neSalesClassification.ts` för att minska R1 och öka R2 lika mycket för uttryckligt klassificerade 3010-rader. Övriga NE-rutor, totalresultat, kumulativ balans och andra rapportkonsumenter förändras inte.

`ne_sales_classifications` länkar journalrad, transaktion och användare till R1/R2, grund och sparat underlag. Vanliga bokningar fångar server-side bekräftat småföretagarundantag; kundfakturalänkar använder sparat momsunderlag. Rättelser/ångring ärver originalets beslut. Aktuell profil vid rapportläsning används aldrig för att flytta historik. Osäkra 3010-rader utan moms visas som preliminära; saknad migrations-RPC ger tydlig varning.

`review_ne_legacy_sale` förbereder en ägarsäker granskad klassificering av en äldre rad, inklusive KAN-51:s historiska fakturalänk, utan ändring av journaler, transaktioner eller verifikationsnummer. Tabellens RLS ger endast egen läsning för klienten; skrivningar går via kontrollerade funktioner. Atomär användarradering och Edge-räknare omfattar den nya tabellen. NE-metadata tillförs inte SIE-formatet.

Migration `20261017122027_kan88_ne_sales_classification.sql` är endast lokalt verifierad och **inte applicerad på Staging/Production**. Aktuell leveransstatus och releasegräns finns i PROJECT_STATE.md; detaljer/tester i docs/reviews/KAN-88-local-ne-classification.md.

## KAN-98 local supplier year-end liabilities

`SupplierYearEndPanel` uses `supplierYearEnd.ts` and the atomic
`manage_supplier_year_end_invoice` RPC. Invoice facts and append-only events link to ordinary
transactions/journal rows through the controlled `supplier_invoice` source. Report VAT uses
stored signed 2641 rows; settlement has no new VAT or expense. Existing result/NE/IB formulas
remain authoritative. New tables have explicit read-only owner API grants/RLS; commands enforce
identity, replay/locking, supported facts and period locks server-side. Deletion cascades and
admin/Edge counters include both tables. Migration 20261022120000 is local-only pending separate
Staging approval. See docs/reviews/KAN-98-LOCAL-PASS.md and current PROJECT_STATE.md.

Withdrawal supplier support is an evidence gate in `withdrawalSupplierValidation.ts`.
`withdrawalSupplierProof.ts` reads owner-scoped invoices/events/full vouchers with pinned
verified credentials and exact counts. `withdrawalService.ts` brackets these supplemental
reads with matching server snapshots/signatures/revisions. Only verified supplier events
are accepted; all economic amounts still come from the dated journal and existing 2440
reserve handling. No withdrawal RPC/protocol/schema/formula change is required. See
`docs/reviews/KAN-98-withdrawal-integration-fix.md` for concurrency/security evidence.

## KAN-112 – årsavslutets arbetschecklista

Befintlig YearEndGuide använder fyra utfällbara delar. YearEndChecklistControls
kopplar en ägar-/årsbunden extern React-store till YearEndChecklistClient och
RPC:erna get_year_end_checklist/save_year_end_checklist. Servern härleder ägaren,
jämför revision och underlagskontrollvärde samt serialiserar med befintlig
lock_accounting_year_boundary. Checklistan förändrar ingen ekonomidata.

year_end_checklist har egen RLS, explicit läsbehörighet och inga direkta
API-skrivgrants. Den privata kan112_checklist_basis begränsar källornas storlek
och jämför avgränsade källgrupper utan att lagra kopior av ekonomidata. Stora
underlag ger tydligt utebliven ändringsjämförelse men bevarat redigerbart svar.
Raderings-RPC och Edge-räkning/restkontroll inkluderar den nya tabellen.
Kandidat och testgränser: docs/reviews/KAN-112-LOCAL-IMPLEMENTATION-20261026.md.

KAN-112/KAN-113 publicerade i Production 2026-10-26: e992e4f, ledger64 och
delete-user v17/verify_jwt=true. Se docs/reviews/KAN-112-KAN-113-PRODUCTION-RELEASE-20261026.md.
## KAN-161 – kundfakturor vid årsskifte, publicerat och slutgodkänt

Automatisk betalningsångring över ett räkenskapsår stoppas i granskning och
skrivkärna. Befintliga sådana återföringar kräver separat avstämning före
ny kundfordran, momsavslut och årslås. Faktura-/tjänstedatum i olika år
stoppas konservativt eftersom start på arbetet inte kan styrkas av registret.
Ingen automatisk historikrättelse eller ny förskottsbokföring införs.

Sista momsperiodens läsplan kräver hanterade kända kundfordringar.
Registrering/redigering och båda publika avslutsvägarna samordnas genom
ägarbunden advisory lock `sololedger:invoice_vat_close`, efter befintlig
årslåsgräns och före relevanta rad-/momslås. Nyregistrering/redigering bakom
stängd sista momsperiod stoppas. Journalformat, customer_invoice-källa,
atomiska kvitton/replay, ACL/RLS och KAN-159/160:s beloppsregler bevaras.
Publika KAN-122-årslåset är orört; dess privata befintliga kärna får avgränsade
fakturakontroller. Production och fynd 157-01–03 är slutgodkända inom levererad
omfattning. Fullständig hantering av legitima årsskiftesflöden är framtida separat
produktarbete; ingen automatisk historikrättelse ingår.
[Slutacceptans, bevis och gränser](docs/reviews/KAN-161/PRODUCTION.md).
