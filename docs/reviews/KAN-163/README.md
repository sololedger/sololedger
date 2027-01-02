# KAN-163 – SIE-import och export, slutgodkänt

Projektledaren har slutgodkänt KAN-163 med **PASS inom verifierad omfattning**.
Production och produktägarens praktiska slutacceptans är godkända, liksom
157-04/05/07/08 inom levererad omfattning. Dokumenterade SIE-begränsningar
accepteras. Jira **Done / resolution Done**, slutkommentar [11817](https://sololedger.atlassian.net/browse/KAN-163?focusedCommentId=11817).
[Slutacceptans och Jira-kvitto](final-acceptance.json). Befintliga bevis bevaras;
ingen ny implementation, testkörning, push eller deployment vid avslutet.
Kunduppgifter och Kontrollcenter orörda. **Verkligt momsavslut och årslåsning
fortsatt NO-GO.** Uppdraget avslutat; nästa avgränsade uppdrag i ny chatt.

## Bevarat lokalt leveransunderlag

Utgångspunkt `65e49d98031e562246f06c65b1e7acc4117ed308`, branch
`codex/KAN-163-sie-integrity`. Jira verifierat In Progress, övergång 21.
Endast 157-04/05/07/08. [Produktmål/prioriteringar](../../../AGENTS.md),
KAN-156 och [produktintegritet](../../PRODUCT-INTEGRITY.md) gäller:
Jessikas enkla, korrekta och spårbara bokföring först. Osäker → ingen gissning.

## Ändring och avgränsning

- Belopp valideras som decimaltext före Number-konvertering: högst två
  decimaler, decimalpunkt, inget plustecken/exponentformat och högst
  9 999 999 999 999,99 kr per lagrat belopp/verifikationssumma. Ingen avrundning.
  Parsern summerar i hela ören. RPC:n validerar själv beloppen, summerar den
  faktiska lagringstypen, kräver exakt balans och kontrollerar lagrad journal
  och transaktionsbelopp före kvittokonsumtion. IB och 2019-brygga omfattas.
- Överlapp: ägare + verifierat företag + år + ursprunglig serie/nummer.
  Ledande nollor i verifikationsnummer kan inte kringgå kontrollen. Datum,
  beskrivning och hela journalens multiset av konto/belopp/raddatum/radtext
  jämförs; radordning saknar betydelse. Kontrollen ligger under befintligt
  ägarbundet importlås. Konflikt prioriteras framför identiskt överlapp.
  **Hela filen avvisas**; inga automatiska sammanslagningar eller bortval.
  Identiska belopp på andra identiteter importeras som separata verifikationer.
  Befintligt filhash-/IB-/år-/moms-/företags-/replay-skydd bevaras.
- Endast SEK. Saknad #VALUTA betyder SEK enligt specifikationen. Uttrycklig
  annan, tom eller felaktig valuta stoppas i parsern med begripligt besked.
  Serverpayloaden binds till `sie-sek-ore-v2` och SEK; gamla obundna kvitton
  avvisas. Ingen valutaomräkning eller gissad kurs.
- Export använder `sie_opening_balance`; den historiska legacy-markören
  kräver källa `sie_import`, text `Öppningsbalans` **och null i båda ursprungliga
  identitetsfälten**. En vanlig #VER med samma text förblir #VER. Samma extra
  identitetsvillkor gäller importens legacy-IB-dubblettkontroll.

Numrerad alfanumerisk serie och numeriskt verifikationsnummer krävs nu för
säker import. Onumrerade 4I-underlag, okänd företagsidentitet och angivna
underverksamheter under samma organisationsnummer stoppas. SIE-formatet
tillåter fler varianter än SoloLedgers avgränsade import. KAN-83 och övriga
auditfynd ingår inte; ingen generell SIE-certifiering påstås.

## Regelkälla och integrationsyta

[SIE-Gruppens formatöversikt](https://sie.se/format/) hänvisar till 4C.
Svenska 4C-PDF:en kunde inte öppnas av webbverktyget; officiell
[4C på engelska, 2025-08-06](https://sie.se/wp-content/uploads/2026/09/SIE_filformat_ver_4C_250806_ENGLISH.pdf)
läst 2027-01-02: 5.9 (högst två decimaler och programmets beloppsgräns),
#IB, #VALUTA och #VER (s. 26, 38–39). Samma tillämpliga krav bekräftades i
[svenska 4B](https://sie.se/wp-content/uploads/2020/05/SIE_filformat_ver_4B_080930.pdf),
5.9 samt #IB/#VALUTA/#VER. SEK-antagandet gäller bara när valutaposten saknas.
Specifikationen ger inte en global identitet för onumrerade försystemsposter;
SoloLedger avvisar dessa i stället för att jämföra enbart belopp.

Kritisk verifieringsväg. Ändringen påverkar SIE:s atomiska journalinmatning,
ursprungsmetadata, teknisk IB och exporturval. Befintliga källor
`sie_import`/`sie_opening_balance` bevaras; ingen ny tabell, källa,
raderingsdomän, RLS/grant eller rapportmotor. Moms/NE/resultat/dashboard och
årslås läser samma journalformat. Kundfakturor, betalningar/fordringar,
periodisering och rättelsekärnor ändras inte. Ångrade original reserverar
fortfarande sin identitet. Inga historiska journaler eller kundimporter rättas.

Live `pg_get_functiondef`/ACL lästa från Production, identiska MD5/ACL i
Staging och lokal audit-DB. [Förbilder](live-production.json),
[Stagings katalog](live-catalog.json), [Productions lagring/triggers](live-storage.json).
Ny liten ändring levereras som fullständig, granskningsbar migration
`20270102125412_kan163_sie_integrity.sql` med exakt förbildskontroll.
CREATE OR REPLACE bevarar tidigare ACL; effektiva rättigheter provas för alla
befintliga roller, inklusive Kontrollcenters oförändrade gränser.

## Verifiering

- [30 ekonomiska grupper](economic.json): auditens A1→A1+A2 och
  10,005+10,005−20,01 reproduceras före ändringen. Fasta facit efteråt:
  överlapp avvisas helt; A1 följt av enbart A2 ger korrekt journal;
  andra identiteter med samma belopp behålls. Öres-/maxgränser, IB/2019,
  dubbletter, konflikter och verklig SQL-import efter export/återimport provas.
  Försäljning 125 = bank 125, intäkt 100, moms 25; separat insättning 50.
  Moms 05/10/49 = 100/25/25 och resultat/NE R11 = 100, även med tidigare
  momsskuld i IB. Vanlig januari-VER `Öppningsbalans` bevaras. Genuin och
  äldre markerad IB exporteras exakt en gång.
- [13 säkerhetsgrupper](safety.json): kvittoägare, fria klientpayloads,
  servicegräns, gamla kontrakt/valuta, fel i andra verifikationen utan halv
  import/nummer/konsumtion, syntetisk lagringsändring som fångas efter INSERT,
  år-/momslås, read-committed-krav och oförändrade effektiva grants.
- [Fyra låsprov](locks.json): faktisk kandidat-RPC väntar på ägarens import-,
  års- och momslås och lyckas efter frigöring; annan ägares importlås blockerar
  inte. Båda sessionerna ROLLBACK. Ingen full hosted eller två-committad-import-
  samtidighetsparitet påstås.
- [Tio browsergrupper](browser.json), verklig modal/parser på 1280/390 px:
  precision/valuta stoppar före sändning; överlapp/konflikt ger begripligt avslag,
  inget falskt framgångskvitto och fungerande filbyte/återförsök. Transport/Auth
  är syntetiska. Aktuell server/route/klient provas separat i
  `test-sie-import.mjs`, inklusive nya säkra felkoder och bevarad historisk hash.
- Befintliga exportprov: 8 fullständighetsprov och 22 balans-/återimportprov.
  SIE-modell/ägare/återhämtning 38 kontroller. Befintligt presentationsprov
  17 browsergrupper PASS. [Körda prov och bevisreferenser](verification.json).
  Typecheck, riktad ESLint på alla fem berörda TS-filer och diffkontroll PASS.

Ett äldre SIE-momsprov kombinerade försäljning/köp i en verifikation som
KAN-159 uttryckligen kräver granskning av. Fixturen är uppdelad i två
oberoende balanserade verifikationer och deras speglar, med **samma ekonomiska
facit**. Proven är gröna; produktens rapportregler har inte ändrats.
Äldre 5V-prov som väntade sig avrundade bråkdelar av ören har uppdaterats till
parseravslag; historiska bevis skrivs inte om. Den äldre DB-sviten körs inte
mot en annan lokal databas; de nya proven täcker ändringen i auditmiljön.

Audit-DB: `sololedger_kan153_9c_20261229_0c4b6c76`, 127.0.0.1:5432,
PostgreSQL 17/postgres, OID 116922 och unik markör enligt economic.json.
Identiteten kontrolleras per anslutning. All ny DDL/data återställs med
ROLLBACK; före-/efterantal och funktionsdefinitioner/ägare/ACL är identiska.
Inget reset, bestående lokal installation eller hosted-skrivning.

## Bevarat underlag, begränsningar och nästa beslut

[Återanvändning](reused-evidence.json) binder oförändrade relevanta
produkt-/testberoenden och bevis för KAN-159/160:s servermoms samt 5V:s
native ångring/replay. Aktuellt import-/exportbeteende har provats på nytt.
Native ångring kräver en egen transaktion efter bokning; den gränsen har
inte kringgåtts för testning. Nytt prov av batchstatus `undone` använder
syntetisk status och påstås inte vara ett nytt fullständigt native ångringsprov.
Tidigare onumrerade/tvetydiga importer kan kräva manuell avstämning före
ytterligare import. Ingen automatisk utredning/rensning av äldre kunddata.

Klient och SQL utgör **en separat KAN-163-release**. Framtida godkänd
publicering måste installera SQL före den nya serveradaptern; gamla kvitton
avvisas och import kan behöva göras om med originalfilen under övergången.
Ny server mot gammal SQL ger inte det nya överlappsskyddet och är ingen
godkänd releasekombination. Ingen hosted Auth/HTTP/full app-/systemregression,
build, migration, push eller deployment har genomförts här.

Nästa obligatoriska beslut: granska exakt förberett **V3-manifest** och dess
SHA-256 i [preparation.json](preparation.json), samt ge separat lokal
kandidatbehörighet med uttryckligt UTC-fönster om högst 24 timmar om grindade
prov ska köras. Registret är tomt och båda grindarna nekar som avsett.
Ingen kandidat har aktiverats eller permanent referens flyttats. Därefter
krävs separat exakt referensbeslut samt framtida Staging-/Productionbeslut.
**Fortsätt i samma chatt** vid nästa kontrollpunkt; återanvänd giltiga resultat.
Kontrollcenter, verkliga kunduppgifter och äldre lokalt material är orörda.
