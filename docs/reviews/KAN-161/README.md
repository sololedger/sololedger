# KAN-161 – kundfakturor och årsskifte

## Slutgodkänt och avslutat

Projektledaren och produktägaren har slutgodkänt Production och fynd 157-01–03
med **PASS inom verifierad och levererad omfattning**. Jira verifierat Done /
resolution Done; [slutkommentar 11815](https://sololedger.atlassian.net/browse/KAN-161?focusedCommentId=11815).
[Slutacceptans](final-acceptance.json), [Production-bevis](PRODUCTION.md).
Konservativ spärr över räkenskapsår accepteras tills vidare. Fullständig hantering
blir ett separat framtida Jira-ärende som projektledaren skapar; inget sådant ärende
har skapats här. **Inget GO för verkligt momsavslut eller årslåsning.**
Ingen ny implementation, testkörning eller publicering vid avslutet.

## Bevarad lokal verifieringshistorik före publicering


**Lokal implementation klar; riktade prov PASS. Exakt integritetsgodkännande återstår.**
Utgångspunkt f7c10c5, branch codex/KAN-161-invoice-year-end. Jira In Progress
(verifierad övergång 21); inga andra Jira-ändringar. Ingen hosted migration/push/deployment.
Produktmål och prioriteringar enligt [AGENTS.md](../../../AGENTS.md): Jessikas korrekta
bokföring, enkelhet och spårbarhet först. Endast 157-01–03 ingår. Kontrollcenter,
kunduppgifter och äldre lokalt material är orörda. KAN-158/159/160 omprovas inte generellt.

## Levererat beteende

- **157-01:** automatisk ångring över räkenskapsår stoppas i granskning och skrivkärna.
  Befintliga äldre sådana återföringar kräver separat avstämning före ny fordran,
  berört momsavslut och årslås. Inga historiska journaler rättas automatiskt.
- **157-02:** kända obetalda kundfakturor måste hanteras före årets sista momsavslut,
  även vid nollmoms. Års-, kvartals- och månadsmoms omfattas. Registrering/redigering
  samordnas med avslut per ägare. Nya fakturafakta bakom redan stängd sista momsperiod
  stoppas med krav på separat avstämning och eventuell historisk rättelse.
- **157-03:** faktura- och tjänstedatum i olika år stoppas före registrering, redigering,
  betalning och automatisk kundfordran. Äldre sådana fakturor stoppar berört sista
  momsavslut/årslås även efter betalning. Konservativ produktgräns: dagens register kan
  inte styrka när arbetet påbörjats. Alla sådana fakturor är inte nödvändigtvis förskott.
  Meddelandet säger att datumen inte ska ändras för att kringgå spärren.

## Regler och integrationsyta

[Skatteverket](https://www.skatteverket.se/foretag/moms/deklareramoms/narskajagdeklareramoms.4.6d02084411db6e252fe80008988.html):
obetalda fakturor i sista momsperioden, ingen dubbel moms nästa år; förskottsmoms vid betalning.
[BFN K1 6.72/7.1 och exempel 7-1a/b](https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf#page=49)
skiljer förskott för ej påbörjad prestation från intäkt. PDF kunde inte öppnas av webbverktyget,
men aktuella indexerade avsnitt verifierades mot BFN:s egen källa. Förskottsexemplet
7 500 inklusive moms kräver annars 6 000 i skuld och ingen intäkt före prestation;
här stoppas flödet helt.

Kritisk testväg: faktura/betalning/ångring, bokslutsfordran, momsavslut och årslås.
Journal, moms, NE/resultat, dashboard och IB provas. Oförändrat journalformat och
customer_invoice-källa ger samma rapport-/SIE-/uttagskontrakt. Inga nya källor,
tabeller, raderingsområden eller grants. KAN-122:s publika årslåsgräns och KAN-159/160:s
beloppsregler är bevarade. Den privata befintliga årslåskärnan får fakturakontroller.

Live Staging läst via etablerad TLS/psql-väg, bara definitioner/katalog.
[Live](live-originals.json) och [lokal motsvarighet](local-originals.json): 40 funktioner.
Enda relevanta definitionsskillnaden är redan levererad KAN-159:s vat_closing_facts_v1;
dess migration återläggs endast inne i kandidatprovens ROLLBACK. Ny migration har
exakta föredefinitionskontroller och 13 avgränsat ändrade befintliga funktioner.

## Verifiering och begränsningar

- [Tio ekonomiska scenarier](economic.json): oförändrad journal vid avslag; R1/R11
  1 000, fordran 1 250 och moms 250 efter bokslutsbokning; avslut 250; januaribetalning
  utan ny intäkt/moms. Även historikspärr, redigering, års-/kvartals-/månadsmoms,
  stale plan, terminalt avslag/replay, ägarisolering och privata ACL provas.
- [Verkligt årslås/IB](yearlock.json): fordran 1 250, momsskuld 250 och eget kapital
  i NE 1 000 följer till 2027. Reglering och ångring inom 2027 ändrar bank/fordran;
  R1/R11 0 och oförändrad IB. Äldre förskott stoppar lås även efter tidigare momsavslut.
- [Fyra låsprov](mutex.json): verkliga kandidatfunktioner väntar på samma ägares
  konkurrerande lås; annan ägare påverkas inte. Kombineras med stale-plan-provet.
  Konkurrerande session håller själva låset utan ekonomisk commit. Ingen full hosted
  Auth/HTTP- eller samtidighetsparitet hävdas.
- [Playwright](browser.json): faktisk registreringspanel på 1280/390 px; begripligt
  stopp före uppladdning/RPC/försökslagring och återgång till giltigt utkast. Auth/transport
  är syntetiska i befintlig provvy. [Mobil](advance-mobile.png), [dator](advance-desktop.png).
- Typecheck och riktad ESLint PASS. Befintliga filter-/momspolicyprov PASS, sju nya
  UI-domänassertions ingår i ordinarie fakturafilterprov. Äldre 5N/5P-förväntningar
  uppdaterade och syntaxkontrollerade; deras separata äldre DB-harness har inte körts.
  De nya DB-proven provar berörda fall. Ingen full regression eller build.

## Återupptagning och nästa steg

`node scripts/test-kan161-db.mjs` använder bara auditens identifierade lokala PostgreSQL 17,
med DDL/nya fixturer i ROLLBACK och exakt återställningskontroll av funktioner/ACL/radantal.
Två nya identifierade syntetiska kohorter sparades med oförändrad installerad kod för
årslås i separat transaktion; inga gamla fixturer rensades och ingen kandidat-DDL har
installerats bestående. Återanvänd coverage/kan161/yearlock-fixtures.json med
`node scripts/test-kan161-db.mjs --yearlock` och `--mutex`; skapa inte nya kohorter.

Bevis finns även i coverage/kan161. Äldre ospårat/ignorerat material och alla worktrees
bevaras; ingen cleanup-kontroll har verifierats. Nästa kontrollpunkt är exakt
kandidatbeslut enligt candidate-manifest.json och preparation.json, enligt
[PRODUCT-INTEGRITY.md](../../PRODUCT-INTEGRITY.md). **Fortsätt i samma chatt.**
Därefter endast berörda grindade prov och produktägarens acceptans. Ingen kandidataktivering
eller permanent referensövergång har gjorts; ordinarie grindar ska fortfarande neka.
Separata beslut krävs före permanent referens, Staging och Production. KAN-161 är separat release.
