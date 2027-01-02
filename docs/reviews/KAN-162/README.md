# KAN-162 – förskottsbetalda kostnader

Lokal implementation och riktad verifiering klara från c119d236cf74c2c6e4b57d6312a7c02108dd3486.
Branch `codex/KAN-162-prepaid-costs`. Jira In Progress (övergång 21).
Produktmål/prioriteringar: [AGENTS.md](../../../AGENTS.md), KAN-156 och
[produktintegritet](../../PRODUCT-INTEGRITY.md). Jessikas korrekta bokföring först.
Endast 157-09 ingår. Ingen hosted migration, push, deployment, kunddataändring
eller ändring av Kontrollcenter. KAN-168 och övriga auditfynd ingår inte.

## Regel och avgränsning

[BFN K1 6.59, 6.63, 7.7](https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf#page=45),
aktuellt dokument daterat 2026-10-29, läst 2027-01-02: ännu inte påbörjad
leverans/delprestation, gräns **över** 5 000 kr exklusive avdragsgill moms.
Delbetalningar för samma affär bedöms tillsammans. Första förhöjd leasinghyra
fördelas över avtalet. Försäkringspremie som berör två år kostnadsförs helt.
Ränta har separata regler (kommentaren vid 6.58 samt 7.11), inte vanlig leverantörsperiodisering.
[Skatteverket](https://www.skatteverket.se/foretag/moms/deklararamoms/narskajagdeklararamoms.4.6d02084411db6e252fe80008988.html):
förskottsmoms följer betalningen även vid faktureringsmetod.

Minsta säkra flöde: hela betalningen för **en** ej påbörjad vara/tjänst som
börjar i vald månad nästa år; uttrycklig bekräftelse i formuläret och bundet
`prepayment_basis` på servern. Högst 5 000 stoppas med vanlig kostnadsbokning
som vägledning. Delbetalningar, leasing, ränta, försäkringspremie över två år
och påbörjade prestationer kräver separat bedömning; ingen gissad fördelning.

## Integrationsyta och provplan

Kritisk väg. Befintliga två atomiska verifikationer, gruppmarkörer, manual-källa,
1790 och kostnadskonto behålls. Bank/2641/1790 flyttas till **betalningsdagen**;
återföringen har bara kostnad/1790 nästa år. Ingen separat årsslutsjournal behövs
när fordran redan finns från betalningen. Momslås och granskningskontext följer
betalningsdagen. Resultat/NE/dashboard/SIE läser samma befintliga journalformat.
Ingen ny källa, tabell, raderingsdomän, grant eller ändrad beräkningsmotor.
Rättelsepaket, årslås, IB, betalperiodens lås, replay och ägarisolering provas.
Kundfaktura/fordran/betalning och KAN-159/160 ändras inte.

Oberoende facit: 7 500 betalt 2026-09-15, full avdragsrätt, leverans januari:
bank −7 500, 1790 +6 000 och 2641 +1 500 i september; R6/R11 0 år 2026.
År 2027: 1790 −6 000, kostnad +6 000, ingen ny bank eller moms.
Utan avdrag: fordran/kostnad 7 500 och ingen 2641. Års-, kvartals- och
månadsmoms, beloppsgräns och undantag provas. Ingen full systemregression.

Live `pg_get_functiondef`/ACL lästa skrivskyddat i båda projekten; de fyra
lästa funktionerna är identiska mellan miljöerna och lokal audit-DB.
Föredefinitioner bevaras i `live-*.json` och `local-originals.json`.
Berörda constraints/index/RLS lästa i Staging. Ny migration har exakta
föredefinitionskontroller. Gammal historik och sparade kvitton ändras inte.

Integritetsgrinden ska fortsatt neka ändrade produktbytes tills exakt V3-manifest
godkänts separat. Inget sådant godkännande har skapats.

## Resultat och giltighetsgräns

- [23 ekonomiska scenarier](economic.json): auditens fel reproducerat före rättning,
  journal/bank/1790/moms/NE/resultat/dashboard mot fasta facit efteråt. Års-,
  kvartals- och månadsmoms med full/ingen avdragsrätt; dessutom nollmoms,
  ej momsregistrerad, 6/12 procent och gränsen 5 000 kr/ett öre över.
- [Tio säkerhetsgrupper](safety.json): stale plan/terminalt avslag/replay,
  andrajournalfel utan halv bokning/nummer, ägargräns, gamla kvitton och gamla
  ännu obokförda granskningsförsök, låsta år och oförändrade effektiva ACL.
- [Årslås/IB och återföring](yearlock.json): bank 2 500 efter syntetisk insättning
  10 000 och betalning 7 500. IB 1790 = 6 000 och momsfordran 1 500. R6 = 6 000,
  R11 = −6 000 och 1790 = 0 år 2027, ingen ny moms/bank vid återföringen.
  Befintlig paket­rättelse följer båda verifikationerna. Dess bevarade datumpolicy
  använder dagens datum för originalets spegling och återföringens datum för dess
  spegling; den neutraliserar kostnaden och slutligt förskott/moms, inte varje
  tidigare års bank/moms. Historiska rättelsebeslut ingår inte.
- [Fem låsgrupper](locks.json): verklig kandidatbokning väntar på samma ägares
  septembermoms-, nyckel-, års- och profillås; annan ägare hindras inte.
  Blockeraren håller låset utan ekonomisk commit. Kombineras med replay/stale-prov;
  detta är inte full hosted samtidighets-/Auth/HTTP-paritet.
- [Browser 1280/390 px](browser.json), [dator](review-1280.png), [mobil](review-390.png):
  verkligt formulär, Home-handlers, hook/service/parser och kandidat-SQL i ROLLBACK.
  Datumändring styr nästa års förslag; rätta datum i båda journalerna, tillbaka
  bevarar utkast och en bekräftelse ger två journaler. Auth/transport/sidram är
  syntetiska; inga hosted anrop eller bestående browserbokningar.
- [Klientkontrakt](client-contract.json): sex grupper med aktuell oberoende plan,
  felaktig 31-decemberplan nekas, gammalt sparat försök förblir läsbart för replay.
  Befintliga `test-standard-booking-attempt.ts` och `test-standard-booking-page.mjs`
  PASS: återupptagning, oförändrat underlag, bilaga, fliklås och osäkert svar.
  Sidtestets syntetiska plan är rättad till betalningsdatum och över 5 000 kr.
- Typecheck PASS; [lintjämförelse](lint.json) visar **inga nya** fynd. Endast
  page.tsx har sex befintliga fel och en varning, exakt samma regler/kodrader som
  c119d23. Övriga fem berörda produktfiler har noll lintfynd. Diffkontroll PASS.

Äldre 5H-reference/review och `kan153-5h-db.mjs` är frysta historiska underlag:
de accepterade 31 december och 1 250 kr. De har märkts som historiska och deras
PASS återanvänds **inte** som ekonomiskt facit. De nya fokuserade proven ovan
ersätter dem för detta beslut. Historiska resultatfiler har inte skrivits om.
Ingen full regression/build eller generell omprovning av KAN-158–161.

Kandidat-DDL och nya ekonomiska prov kördes mot exakt auditens befintliga
PostgreSQL 17 på 127.0.0.1:5432, databas
`sololedger_kan153_9c_20261229_0c4b6c76`, OID 116922 och dess unika markör.
Nya syntetiska kohorter för lås/årslås bevaras i `cohort-*.json`; inga äldre
fixturer återställdes/rensades. Vid kohortbokning återställdes kandidatens två
funktionsdefinitioner före commit. Övriga kandidat-DDL/prov är ROLLBACK med
exakt kontroll av funktioner/ACL/ägare och radantal före/efter. De redan
levererade KAN-159/161-definitionerna återläggs enbart inom provtransaktionerna
för relevant aktuellt årslås-/momsbeteende; inga migrationer installeras bestående.

Ny migration `20270102075647_kan162_prepaid_payment_date.sql` ändrar bara
`periodized_booking_plan_v1` och `book_periodized_transaction_atomic`.
`preview_periodized_booking` hämtar redan datum från den gemensamma planen och
behöver ingen egen ändring. SQL bör publiceras före klienten i separat framtida
release: gammal klient kan inte skapa nya fall med saknad K1-bekräftelse men kan
återspela redan sparade kvitton; ny klient mot gammal SQL nekar den gamla
dateringen vid granskning. Inga historiska journaler flyttas.

Nästa kontrollpunkt i **samma chatt**: separat exakt lokalt V3-manifestbeslut
enligt PRODUCT-INTEGRITY.md, sedan endast de återstående grindade kontrollerna.
Ordinarie/kandidatgrindens avslag före GO ska inte räknas som godkänd produktgrind.
Permanent referensbyte och all extern release kräver senare separata beslut.

## Senare leveransstatus

Ovanstående lokala beslutspunkt är passerad genom separata godkännanden.
Permanent referens, Staging och praktisk visuell acceptans är godkända.
Production och produktägarens visuella slutacceptans är slutgodkända med PASS
inom verifierad omfattning. Jira är Done / resolution Done. [Aktuellt leveranskvitto och nästa steg](PRODUCTION.md).
[Slutacceptans och Jira-kvitto](final-acceptance.json). Alla giltiga ekonomiska
underlag ovan bevaras och återanvänds. Uppdraget avslutat; nästa uppdrag i ny chatt.
Verkligt momsavslut och årslåsning fortsatt NO-GO.
