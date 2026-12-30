# KAN-153 9D.15 – slutlig kandidatverifiering

**PARTIAL. Ordinarie underlag 140/140 PASS är giltigt och återanvänt, men hela kandidatspärrade KAN-141-kommandot är FAIL. 9D kan inte slutgodkännas och 9E är fortsatt NO-GO.** Kandidaten har återkallats, exakt tomt register och verkligt avslag är verifierade. Inga frysta filer har ändrats.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika och ”Osäker → SoloLedger gissar inte”. Detta är aktuell slutstatus efter [9D.14:s körplan](../KAN-153-9D14/RUNPLAN.md). PROJECT_STATE.md är själv kandidatbundet och har därför lämnats exakt oförändrat enligt 9D.15:s uttryckliga förbud mot ändrade bundna filer. Den nya obundna rapporten och [maskinkvittot](verification.json) dokumenterar utfallet.

## Exakt kandidat och tidsfönster

Manifest V3 SHA256: **a807df38a4e99dec32247e72b454d475555357125c64b4f7b4a7597b37ce7ab5**.

- Aktiveringsoperationens exakta UTC-start: **2026-12-30T14:02:54.852Z**.
- Registrerat UTC-slut: **2026-12-31T14:02:54.852Z** (24 timmar, aldrig förlängt).
- Tiderna dokumenterades före registerskrivningen; skrivningen slutfördes **2026-12-30T14:02:54.853Z**.
- Godkännandet återkallades **2026-12-30T14:04:21.071Z**, långt före sluttiden. Ursprungliga registerbytes är exakt återställda.

## Samlat resultat för 9D

| Del | Status och bevisgräns |
|---|---|
| Ordinarie regression | **140/140 PASS**, samtliga återanvända enligt godkänt oförändrat underlag; inga omkörningar. |
| Hela kandidatspärrade KAN-141 | **FAIL**, ett försök med riktig godkänd kandidat. Testkommandot startades i fullt produktläge men flödet slutfördes inte. |
| TypeScript | **PASS återanvänt**, ingen omkörning. |
| Full produktionsbuild | **PASS återanvänt**, ingen omkörning; tidigare säker syntetisk buildmiljö och dess begränsningar består. |
| Syntetiska skrivskyddsprov | **PASS återanvänt**, inga nya skriv-/DB-prov. |
| Offline-smoke | **3/3 PASS återanvänt**, inga nya browser-smokes. |
| Lint | **FAIL: 43 historiska fel/118 varningar**, accepterat inom KAN-153; inga nya lintåtgärder/körningar. |
| Mekanism, 21 migrationer, samverkan och tidigare nätverksbevis | Giltiga tidigare godkända bevis återanvända inom oförändrad omfattning. |
| Integritet och avslut | **PASS**, hela kedjan före/med/efter aktivt godkännande, återkallande, exakt tomt register och verkligt avslag. |

## KAN-141: konkret stopporsak

Kommandot var `node scripts/test-kan141-client.mjs --candidate docs/reviews/KAN-153-9D14/candidate-manifest.json`, kört 2026-12-30T14:03:28.037Z–2026-12-30T14:03:41.061Z. Browser startades under samma verifierade officiella MXC-gräns; den riktiga kandidatgrinden hade godkänt manifestet. Ingen teknisk harness-only-/baseline-ersättning användes.

Provet stoppade vid **scripts/test-kan141-client.mjs:106**: textväljaren `getByText(/SYN-141 är obetald/)` träffar **två element**: ett förklarande div och `p#ne-lock-reason` med role=status. Playwright kräver en entydig träff och avvisar därför kontrollen innan den bedömer synlighet. Detta är ett konkret lokatorfel; loggen visar inte ett fastställt bokförings-/behörighetsfel.

Senare boknings-, återspelnings-, sena svar-, retry-, ägar-/årsskiftes- och öresassertions nåddes inte och redovisas **inte som PASS för hela KAN-141**. Ingen rättning eller omkörning gjordes i frysta filer. En riktad lokatorrättning och nytt exakt kandidatunderlag/omprov kräver separat GO. Övriga 140 giltiga PASS ska bevaras.

## Integritet, isolering och återkallande

**713 direkta och 2 905 kedjade bindningar verifierades** före aktivering, genom verklig aktiv grind och efter teststoppet medan godkännandet var aktivt. Samtliga 2 908 sparade orörliga filpinnar (kedjan plus manifest/slutkvitton) är exakt oförändrade även efter återkallande. Produkt-/test-/SQL-/Edge-/configbytes, fasta baser och alla migrationslås bevarade.

Samma profil **kan153_9d2b_86d05973**, hash **60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925**, och samma CLI/Node/Next/Playwright-versioner etablerades. Inre runtimekontrollen verifierade hanterade proxyvariabler utan att skriva ut adresser eller hemligheter. Tidigare verifierad OS-/proxyisolering återanvändes: loopback och endast de två godkända fontdomänerna externt. Ingen ny nätverksutredning, fallback eller permanenta Windows-/brandväggsändringar. Accepterad separat UDPv6-paketspårsbegränsning består.

Slutlig aktiv kontroll är PASS. Därefter återställdes registret till exakt ursprungliga tomma bytes; full tomregisterkontroll är PASS och riktig checker gav exit 1 med **Candidate has no project-owner approval**. Alla egna per-kommando-MXC-jobb är avslutade; processkontrollen visar inga egna processmarkörer eller listener på 127.0.0.1:3169. Ingen annan process avslutades; gamla profilartefakter/bevis bevaras.

Körhjälpens allra sista konsolutskrift hade ett lokalt variabelnamnsfel (`finalActive` i stället för `activeFinal`). Det inträffade **efter** de lyckade säkerhetsstegen och efter skrivning av closure/progress/session. Alla sparade kvitton, registerbytes och frysta filhashar kontrollerades direkt utan att köra om något test eller aktivera igen. Det körda hjälpskriptet är bevarat som det exekverades; inga bevis ändrades för att dölja felet.

Bevisrot: **coverage/kan153-9D14-final/e563c5d3-9215-4e70-b3ea-1291897d1439/**. Fulla stdout/stderr/exitkoder, aktiverings-/återkallandekvitton, förebytes och processkvitton är bevarade och hashbundna i den nya rapporten. Endast nya obundna rapport-/körartefakter tillkommer. Ingen kandidatbunden fil eller tidigare rapport ändras, ingen manifestförnyelse, DB-anslutning, commit, push, deployment, Jira-ändring eller permanent referensövergång. Admin fortsatt av enligt oförändrat tidigare underlag; KAN-127 pausat. **Inväntar separat projektledar-GO; 9E fortsatt NO-GO.**
