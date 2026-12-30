# KAN-153 5U.3 – visuell slutkomplettering

**PASS inom riktad lokal presentationsomfattning. Invänta separat GO.** Pontus har godkänt 5U.2:s ekonomiska flöden, konteringar, datum, historik och resultatbesked inom praktiskt verifierad omfattning. De har inte omprövats. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

## Uppdaterad provvy

**[Öppna provvyn på port 3185](http://127.0.0.1:3185/)**. Artefakt `coverage/kan153-5U/preview-39b1a347-792c-435a-b6ab-88110dfd65f7/`. Verklig isolerad SQL och befintliga produkthandlers/dialog/hooks/försök; syntetisk Auth, adapter och sidram. Tidigare vyer, provföretag och bevis bevaras.

1. Välj ett nytt vanligt eller periodiserat provföretag och **Granska rättelse**. Original-VER, beskrivning, original-/rättelsedatum, kontonamn, debet/kredit och varje journals egna totalsummor är synliga direkt.
2. Kontrollera den korta årstabellen. Öppna **Kontoförändringar och detaljer** för kontoändringar per år, fullständiga journaltexter och datum-/rapportförklaringar. Kontrollera att **Tillbaka** och **Bekräfta och bokför rättelse** finns kvar vid scrollning, även på smal mobil.
3. Efter en rättelse ska provvyns knapp vara grå/inaktiv med **Redan rättad genom VER-…**. Statusen ska finnas kvar efter omladdning. Original och resultatbesked är bevarade. Tidigare års datum ändras inte; serverns befintliga datumregler gäller fortfarande.

## Presentation

`CorrectionReviewDialog.tsx` återanvänder samma granskade serverobjekt och samma callbacks. Upprepade förklaringar ersätts med en kort introduktion. Original, datum, namngivna konteringar och separata totalsummor visas alltid. Resultatpåverkan per år är en kompakt tabell med samma befintliga beräkningsfunktion. Fullständiga kontoförändringar och journaltexter finns i en native details/summary-sektion. Berörda momsperioder och deklarationsvarning ligger utanför den stängda fördjupningen.

Dialogen har separat rullande innehåll och fast synligt åtgärdsfält på både dator och mobil. Fokusloopen omfattar även den tangentbordstillgängliga summary-kontrollen. Tillbaka/Escape och befintlig vänteläges-/dubbelklicksspärr bevaras. Inga ändrade ekonomiska beräkningar eller serverpayloads.

Jämförelse med sparad 5U.2-komponent, identiska tidigare SQL-planer och samma viewport: stängd periodiseringsdialog har **40 % mindre innehållshöjd på 1440 px, 51 % på 390 px och 55 % på 320 px**. Vanlig dialog minskar 37–51 %. Det är innehållshöjd inklusive huvud/åtgärdsfält, inte ett påstående om ändrade belopp eller att ett periodiseringspaket alltid ryms utan scrollning.

## Varför knappen låg kvar

Det var **inte enbart ett provvyproblem**:

- Provvyn visade knappen för originalets ID så länge originalet inte självt hade `is_correction`. En rättelse skapar en ny transaktion; originalet ändras inte. Därför låg knappen kvar även efter lyckad uppdatering.
- Produktionens `TransactionTable` gömde redan åtgärder när original och rättelse fanns i samma årslista. Vid rättelse ett annat år saknades rättelsen i den listan. Den ägarbundna separata historikläsningen visade rättelselänken, men användes uttryckligen inte för knappstatus. Knappen kunde därför fortfarande se aktiv ut. Serverns befintliga dubblettskydd stoppade ny rättelse; ingen ny konstaterad dubbelbokning.

Ny liten `correctionHistoryAvailability` kan endast **begränsa** befintlig UI-tillgänglighet. Redan inaktiv profil-/års-/väntelägesstatus behålls. Verifierad rättelselänk ger inaktiv knapp och begriplig VER-förklaring; laddning eller läsfel ger inaktiv knapp med respektive förklaring. Befintliga belopp, rapportunderlag, skrivåtkomst och servervalidering påverkas inte. Samma hjälpare används i vanliga dator-/mobilrader, bilagegrupper och provvyn. Historikläsningens ägar-/scopevalidering ändras inte. `TransactionCorrectionHistory.tsx` har endast en uppdaterad ansvarskommentar: metadata får begränsa UI men aldrig bestämma belopp eller ge skrivåtkomst.

## Riktade prov och bevarande

| Kontroll | Resultat och bevis |
|---|---|
| Nio presentationsgrupper | `coverage/kan153-5U3/visual-c6dfe788-d5c3-413e-a3d3-a7938723331c/`: vanlig/periodiserad på 1440/390/320 px, alla journaler/original/datum/totalsummor, kompakt höjd, oförändrat planobjekt, expanderbara fullständiga texter/kontofakta, synlig varning, tangentbord/fokus, vänteläge och Tillbaka. Footer synlig vid scrollning och expansion, minst 44 px knappar, ingen horisontell overflow. Skrivfritt/offline; tidigare SQL-planer återanvänds. Varningsfallet är en uttryckligen syntetisk presentationsfixtur, aldrig skickad till SQL. Bilder visuellt granskade. |
| 28 historikgrupper | `test-results/kan129-corrections-1798445011891/`: faktisk TransactionTable och bilagegrupper på dator/mobil, samma-/annat-år, obokad rättelselänk/ingen rättelse, låst/öppet år, laddning/läsfel/främmande metadata och sena ägarbyten. Rättat original får inaktiv knapp; annat orättat original förblir tillgängligt. Indata/belopp oförändrade och inga rättelsecallbacks skickade. Utökningen finns i befintliga `test:history-ui` och därmed i framtida regression. |
| Tre provvygupper | `coverage/kan153-5U3/preview-check-bc2abaa3-caa0-441c-aa37-f9dd3d185f48/`: exakt serverad artefakt/källor, skrivfri SQL-preview/Tillbaka för båda flödena och en avgränsad syntetisk vanlig rättelse enbart för knappstatus. Inaktiv grå knapp + VER-orsak efter commit och omladdning; framtvingat klick ger ingen andra sändning. Inga browserfel. Detta är inte en ny ekonomisk provmatris. |
| TypeScript/lint | `npm run typecheck` PASS. `coverage/kan153-5U3/lint-new.json`: dialog/hjälpare rena. `lint-comparison.json`: två berörda historikmoduler rena; TransactionTable har exakt samma 13 äldre fel/en varning som den sparade föreversionen. Inga nya lintanmärkningar. Ingen full projektlint påstås. |
| Skyddad ekonomi/server | `coverage/kan153-5U3/preservation-ce224e78-d893-4f83-bf53-13d332288e37/`: identitetskontrollerad READ ONLY-katalogläsning visar **samtliga 183 funktioner/definitioner/ACL exakt lika** med slutlig 5U.2. Skyddade försök-/gransknings-/servertransport-/sidhandlerkällor och båda migrationerna identiska. Ingen DDL, migration, serverkontrakts- eller ekonomisk ändring. |

Tidigare godkända ekonomiska referenser, lås-/rollback-/kvittoprov, rapportintegration och återhämtning från [5U.2](README.md) återanvänds inom sina dokumenterade gränser. Ingen full regression eller ny ekonomisk genomgång. Några nya provförväntningar/selektorer rättades: expansion kan ändra dialogens totala höjd utan att gömma footer, vänteläget byter knapptext och den separata historikstatusen måste skiljas från etapp 4:s statusförklaringar. Alla tidigare bevis, även ofullständiga nya körningar, är bevarade.

SQL-målet är samma tidigare godkända isolerade 5D-DB: `sololedger_kan153_5d_20261223_9eb8acbc`, **127.0.0.1:5432/OID 111848**, unik markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Befintlig adapter kontrollerar identiteten per anslutning. Endast nya syntetiska previewkohorter och ett riktat statusprov; inget reset/raderat och ingen verklig kunddata.

## Leveransgräns

Samma branch/HEAD `codex/KAN-153-admin-delete-safety` / `e714b5bab647080ae79597deb29ac45347efef02`. Tidigare okommitterat arbete bevaras. Ingen full regression, commit, push, publicering, Staging/Production, Jira eller worktreehantering. Adminflaggan orörd/inte aktiverad; **KAN-127 pausat**. Endast presentation/tillgänglighet och nödvändiga riktade prov-/provvy-/dokumentationsfiler ändrade. Invänta separat GO. Slutlig käll-/Git-/HTTP-bindning finns i [verifieringskvittot](verification-5U3.json).
