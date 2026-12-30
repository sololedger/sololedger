# KAN-153 – 9D.7 slutregression

**PARTIAL – kontrollerat integritetsstopp efter kommando 110. Slutregressionen är inte godkänd.** Inga rättningar eller nya manifestbindningar genomförs. Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Exakt kandidat och fönster

- V3: `ded1d964a2c802ca55546f49094aa3aee85a987c0eec380208e0d657b2bf50f6`, [oförändrat manifest](../KAN-153-9D6/candidate-manifest.json).
- **711 direkta / 1 987 kedjade bindningar**, 121 produktposter, 513 stödposter, 445 skyddade filer och 98 aktiva migrationer inklusive 21 KAN-153: förkontroll och verklig aktiv kandidatkontroll PASS.
- Fasta basreferenser, basmanifest, migrationsordning och migrationslås kontrollerade enligt den godkända verifieraren. Ingen referensövergång.
- Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Befintlig smutsig arbetskopia bevarad; ingen commit.
- UTC-fönster registrerat **före aktivering**: `2026-12-29T19:48:27.316Z`–`2026-12-30T19:48:27.316Z`. Faktiskt aktiveringskvitto i bevisroten. Ingen förlängning.
- Samma godkända MXC-profil `kan153_9d2b_86d05973`, profilhash `60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925`. Node 24.15.0, Next 16.4.6, Playwright 1.63.0 och CLI 0.180.0-alpha.5.1. Inga paket installerade.
- Varje test inklusive dess browser/server/underprocesser kördes genom samma officiella MXC-gräns. Loopback och endast de två godkända fontdomänerna tillåtna externt. Tidigare accepterade isoleringsbevis återanvändes; ingen ny nätverksutredning. UDPv6-paketspårets accepterade begränsning består.

## Resultat och räkneenheter

| Ordinarie 140 kommandon | Antal |
|---|---:|
| Nykörda med exit 0 | 90 |
| Nykörda med FAIL | 18 |
| Återanvända hela PASS-kommandon | 2 |
| Ej körda efter stoppet | 30 |
| Summa | 140 |

**108 kommandon nykörda.** Två hela resultat återanvända vid sina platser: nr 3 hjälptext/navigering med verifierad importkedja samt nr 75 inventariepresentation från 9D.6 med aktuella UI-bytes. Kvitton och beroendehashar finns i `reuse.json`. Tidigare fakturabrowser- och standardbokningsbrowserbevis bevaras, men deras planerade återanvändning på nr 120/112 hann inte tillämpas före stoppet och räknas inte bland de två.

Nr 110 offline-smoke gav **exit 0 och 3/3 testfall PASS**. Det ingår bland de 90 exit-0-kommandona. Därefter föll integritetsefterkontrollen. Detta är ett faktiskt browserresultat, **inte** ett slutgodkänt kandidat-/integritetsresultat. Senare assertions i ett avbrutet FAIL-kommando räknas aldrig som PASS.

Nr 111–140 samt extra **KAN-141, syntetiska skrivskyddsprov, TypeScript, produktionsbuild, lint och lintjämförelse är ej körda** på grund av det obligatoriska integritetsstoppet. Ingen full grön regression eller lint-PASS påstås.

## Integritetsstoppets orsak

Smoke-loggen visar `✓ Generated AGENTS.md for AI agents` från `next dev`. Next skrev om sitt inledande markerade regelblock i den frysta `AGENTS.md`. Detta inträffade under den egna godkända serverstarten, inte genom en manuell källkodsrättning. Den installerade generatorn finns i `node_modules/next/dist/server/lib/generate-agent-files.js`; ingen inställning eller generator har ändrats.

| AGENTS.md | Före | Efter next dev |
|---|---|---|
| SHA256 | `dfd073cba1a9bf5ce3254647ad5c438f11e8ac12d1a5f8b306f6eee089aa6532` | `7cd4f58610cba239e3cbf51750222097ac1a4920283fcd887ab6d17e675df852` |
| Råbytes | 41 711 | 42 067 |
| Radslut | CRLF, 418 | CRLF, 422 |

Läsande efterinventering före statusuppdateringen visar **1 986/1 987 råhashar oförändrade; endast AGENTS.md avviker**. Den gamla filen kunde bevaras från exakt fast HEAD med CRLF och matchande fryst råhash. Den nya filen är också bevarad. All text efter `<!-- END:nextjs-agent-rules -->` är byteidentisk som UTF-8/CRLF. Ingen produkt-, test-, konfigurations-, SQL- eller Edge-fil har rättats. Inga ekonomiska regler, säkerhetsspärrar eller återhämtningsfunktioner ändras.

Runnern stoppade hela körningen direkt vid efterkontrollen, enligt GO. Filen har **inte återställts**, spärren har inte kringgåtts och manifestet har inte förnyats. Fortsatt körning kräver separat beslut om denna reproducerbara generering och en giltig exakt kandidat. Inga fortsatta tester startades efter stoppet.

## Samtliga 18 FAIL, utan rättning under frysningen

Detta är avgränsade loggbedömningar för att avgöra om oberoende prov kunde fortsätta, inte en fullständig ny produktfelsanalys. Ingen assertion försvagades och inget testfall togs bort.

| Nr | Kommando/område | Observerad första avvikelse |
|---:|---|---|
| 5 | Momsperiodskapande | Exakt väntetext: ”serveranropet” kontra ”anropet”; dialogen visar väntestatus. |
| 6 | Momspresentation | Lokator söker ”Stäng momsperiod”; aktuell knapp heter ”Granska momsavslut”. Säkerhetsassertionen nåddes inte med rätt element. |
| 9 | KAN-124 rättelsedialog | Äldre extraherad handlerfixtur saknar `setPageResult`/`showResult` som aktuell handler använder; förväntad dialog saknas. Inledande tjänsteavslag PASS. |
| 10 | KAN-122 årslåsmeddelande | Statisk kontroll kräver gamla `await closeYear(selectedYear)`; aktuell kod använder rättelse-/årslåskontrollern. |
| 16 | Uttagsmigration, statisk | Kräver tabellnamn direkt i gamla Edge-index; aktuell Edge delegerar protokoll/RPC. Detta är inte ett nytt DB-prov. |
| 24 | Profil/SIE-presentation | Knappen ”✓ Sparat!” hittas inte. Produkt- eller fixturorsak inte fastställd. |
| 25 | Adminpresentation | Senare syntetiskt scenario väntar på spärrad/busy förhandsgranskningsknapp, `test-kan153-browser.mjs:60`. Flera föregående skydds-/återhämtningsgrupper PASS. Helheten FAIL. |
| 26 | Bokföringsladdning | Statisk JSX-regex kräver `key` omedelbart efter komponentnamnet. Aktuell key finns kvar efter andra props. Föregående sex runtimegrupper PASS. |
| 27 | Panelladdning | Isolerad VM-fixtur saknar `vatReview`; ReferenceError efter sex laddnings-/invalideringsgrupper PASS. |
| 28 | Standardbokningsförsök | Native Node kan inte lösa importen `periodizedBookingReview` utan filändelse. Assertions startar inte. |
| 29 | Standardbokningssida | Samma importfel, därefter libuv-fel vid processavslut. |
| 30 | Standardbokningsbelopp | Samma importfel, därefter libuv-fel vid processavslut. |
| 42 | NE/B14 | Exakt spärrtext matchar två element; Playwright strict-mode-avslag. |
| 57 | Fakturamomspolicy | Statisk sammansatt regex för redigeringsfel matchar inte; tidigare policy-/osäkerhetskontroller PASS. |
| 77 | Transaktionsformulär | Statiskt krav på utlandsköpens ordval matchar inte. |
| 91 | SIE 5V.3-presentation | Kvittot använder ”verifikationer importerade” där provet kräver singular; antal 1/1 och IB-förklaring visas. |
| 106 | Bilage-UI | Väntan på native browserdialog vid nekat signerat filanrop går ut. Senare no-open-assertion ej verifierad. |
| 108 | Transaktionspresentation | Oavgränsad statuslokator matchar 15 element, inklusive avsedd grupperingsinformation och spärrorsaker. |

Varje FAIL har egna stdout/stderr/exitkod samt `decision-<nr>.json`. De visade enskilda problemen hanterades genom dokumentation och fortsatt oberoende körning, enligt senaste GO. De är inte arton fastställda produktdefekter. Oklar funktion och ej nådd säkerhetstäckning kräver bedömning; inga säkerhetstester kallas godkända utifrån uteblivet fynd.

## Återkallande, processer och dokumentfrysning

- Godkännandet återkallades **2026-12-29T20:22:37.816Z**. Registrets ursprungliga exakta `{}`-bytes återställda och verifierade.
- Den fullständiga förberedelseverifieraren gav fortsatt **FAIL för AGENTS.md**, inte PASS. Slutlig aktiv integritet är inte godkänd.
- Runnerns generella slutrad om avslag räckte därför inte som bevis. En separat **riktig** `check-kan124-product-integrity.mjs --candidate <exakt 9D6-manifest>` kördes genom samma MXC efter återkallandet: exit **1**, uttryckligt **`Candidate has no project-owner approval`**. Ingen aktivering eller syntetisk post användes för kontrollen.
- Alla synkrona MXC-jobb avslutade. Läsande processkontroll utanför sandboxen (första CIM-läsningen nekades i sandboxen) visar inga egna processmarkörer och ingen listener på 127.0.0.1:3169. Ingen äldre process avslutades. Profilen var tillfällig per kommando; inga permanenta Windows-/brandväggsinställningar ändrades.
- Först efter återkallande och verkligt avslag skrevs denna rapport och `PROJECT_STATE.md`. Exakta tidigare statusbytes är bevarade. Statusuppdateringen avslutar dokumentfrysningen och är en separat ny bindningsskillnad; den gamla kandidaten hävdas inte längre passa hela arbetskopian. Inget manifest-/kontextindex förnyas på eget initiativ.

## Bevis och begränsningar

[Samlat maskinkvitto](verification.json). Ny unik artefaktrot: `coverage/kan153-9D7/8398bba1-cc74-4b39-b88b-0b3f4fe1d340/`. `closure.json` är auktoritativt för det sista slutförda smoke-resultatet; integritetsfelet inträffade före dess vanliga resultatcheckpoint. `progress.json` vid avslut bevarar alla resultat. Resultat och fasta äldre utdata har bevarats separat med hashkontroll; gamla bevis har inte skrivits över. Browserprofilers credentialinnehåll har inte lästs/kopierats/hashats manuellt.

9B:s giltiga mekanismprov, 9C.2:s samtliga 21 migrationer och samverkans-/ACL/RLS/lås-/ekonomibevis samt tidigare godkänd nätverksisolering återanvänds inom oförändrade förutsättningar. Ingen DB kontaktades. Admin fortsatt av enligt tidigare godkänt 9C.2-bevis, utan ny DB-läsning; KAN-127 fortsatt pausat. Ingen produkt-/test-/SQL-/Edge-rättning, commit, push, deployment, Jira-ändring eller permanent referensövergång.

**Nästa steg:** projektledarbeslut om integritetsblockeraren och samlade testavvikelser. Ingen automatisk återaktivering/återupptagning, förlängning, rättning eller 9E.
