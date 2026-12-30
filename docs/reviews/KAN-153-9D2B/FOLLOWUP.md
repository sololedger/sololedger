# 9D.2B – slutförd verifiering efter manuell WFP-rapport

**PASS inom verifierad lokal isoleringsomfattning.** Projektledaren genomförde den begärda läsande administratörskontrollen och gav GO för bedömning samt återstående underprocess-/browserprov om UDP-blockeringen styrktes. Den styrktes. De sju tidigare godkända delkontrollerna återanvändes utan omkörning. [Det tidigare kontrollerade stoppet](README.md) och dess råa resultat är historiska och bevarade. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller.

## UDP-beviset

`wfp-synthetic-events-admin.xml` innehåller en utgående **FWPM_NET_EVENT_TYPE_PUBLIC_CLASSIFY_DROP**, UDP/17 till **198.51.100.1:443**, med terminerande **FWP_ACTION_BLOCK**, filter **262728**. WFP-tiden **2026-12-29T14:00:41.512Z** är exakt samma UTC-tid som den sparade UDP-provposten. App-ID avkodas till `node.exe`; användar- och paket-SID finns. Det är ett konkret paketavslag, inte en slutsats av timeout eller från UDP-API:ts accepterade send-callback.

XML innehåller **inget PID**. Sambandet med den sparade provprocessen bygger på exakt tid, körningens tidsintervall, Node-programmet, protokollet och den unika syntetiska destinationen. Någon separat PID-uppgift uppfinns inte. Råa UTC-strängar användes i slutjämförelsen; PowerShells automatiska datumomvandling gav först en missvisande lokal tidsjämförelse. Bedömningen och rårapportens SHA256 sparas separat.

## Resultat och räkneenheter

| Omfattning | Utfall |
|---|---|
| Sju tidigare delkontroller | PASS, återanvända med oförändrade käll-/bevisbindningar |
| Manuellt UDP IPv4-paketbevis | PASS enligt WFP ovan |
| Node-underprocess med borttagna proxyvariabler och NO_PROXY=* | PASS: direkttrafik EACCES, egen lokal HTTP samtidigt 200 |
| Native PowerShell-underprocess | PASS: SocketErrorCode AccessDenied vid direkttrafik |
| Node worker-tråd | PASS: direkttrafik EACCES |
| Installerad Chromium och systemets Chrome, vardera en grupp | PASS: lokal HTTP/WebSocket och explicit proxy-policyavslag 403 |
| Chromium/Chrome med --no-proxy-server, vardera IPv4 och IPv6 | Fyra grupper PASS: ERR_NETWORK_ACCESS_DENIED, inga timeoutbevis |
| Fontdomänernas positiva undantag | Två kontroller PASS: riktig CSS från fonts.googleapis.com och HEAD på dess fonts.gstatic.com-font, båda 200, normal TLS-kontroll |

Detta motsvarar **19 redovisade kontroll-/bedömningsenheter**: 7 återanvända + 1 WFP-bedömning + 3 underprocess-/workergrupper + 6 browsergrupper + 2 fontkontroller. Det är inte 19 produktregressioner. Ingen full regression, TypeScript-, lint- eller produktionsbuild kördes.

Fontfilens kropp laddades inte ned; den publika CSS:ens råhash och längd samt fontens HEAD-svar sparades. Endast de uttryckligen tillåtna fontvärdarna kontaktades, inga verkliga projekttjänster. Inga fontmockar, omdirigeringar eller avstängda TLS-kontroller användes.

Första browserförsöket hittade inte installationen eftersom MXC omdirigerar LOCALAPPDATA till sin tillfälliga miljö. Vi angav endast befintlig **PLAYWRIGHT_BROWSERS_PATH=C:/Users/Familjedator/AppData/Local/ms-playwright**, utan installation/nedladdning eller ändrad säkerhetspolicy. Browserproven kördes i en ny kopia av syntetikverktyget, medan de tre redan godkända underprocess-/workergrupperna hoppades över med uttryckligt återupptagningsläge. Alla assertions finns kvar och originalförsök/progress är bevarade. Inga befintliga produkt- eller testscripts ändrades.

Alla prov använde exakt samma tillfälliga profilargument i **temporary-profile-v2.json**, explicit MXC och Codex inbyggda proxy, med dynamisk loopbackport och hanterade krav. Den yttre launchern startar den **inre begränsade gränsen**; själva proven körs inte oskyddat utanför sandboxen. Ingen global profil, Windows-regel, auditpolicy eller permanent inställning ändrades. Bekräftat avslutade egna huvud-/launcher-/underprocess-PID: **59524, 57804, 56608, 34548, 61888, 46812**. Browserinstanser, worker, egen server och kommandots inbyggda proxy avslutades. Äldre processer lämnades orörda.

## Förnyat manifest utan aktivering

Efter verifieringen förnyas endast de nödvändiga **status-/isolerings-/bevisbindningarna**, kontextindexets hash i V3-supportlistan och härledda kvitton. Det gamla manifestet och indexets förekopia bevaras. **121 produkt-/SQL-/Edge-/konfigurationsposter, 509 stödposter och 98 migrationsposter** kvarstår: 707 unika direkt bundna filer. De **21 KAN-153-migrationsfilerna**, samtliga fasta baser/träd/basmanifest och migrationslås behåller exakt samma bytes/ordning. Alla befintliga kontroll-/test-/fixturbytes utom det uttryckligen förnyade kontextindexets dokumentbindningar är oförändrade.

Ny kandidat: [candidate-manifest.json](candidate-manifest.json). Exakt rå SHA256: [manifest-sha256.txt](manifest-sha256.txt). Samlade efterkontroller, källbindningar och räckvidd: [isolation-verification.json](isolation-verification.json). Gamla manifestets SHA256 **41303ac8f8f56bef03b7d1074c7177ec2c54255c952f097f06e6b2f04ac24cf2** behålls som historiskt bevis och överför inget godkännande.

Det nya indexet binder även denna rapport, nödvändiga tidigare 9D.2/9D.2A/9D.2B-underlag, den exakta tillfälliga profilen, syntetikverktygen och sparade delbevis. En ny lokal **läsande** förberedelseverifierare binds via indexet; den gamla 9D.1-verifieraren bevaras men pekar avsiktligt på den gamla kandidaten. Standardläget kräver tomt register och verkligt avslag. Ett framtida --approval-active-läge anropar samma riktiga V3-kontroll och kan inte godkänna sig självt. Slutligt verifieringskvitto/manifest/hashkvitto binds inte rekursivt i sig själva.

## Återanvändning och begränsningar

[RUNPLAN-ISOLATED.md](RUNPLAN-ISOLATED.md) kompletterar den tidigare beslutade körplanen. [regression-commands.json](regression-commands.json) behåller alla 140 kommandon/assertions i ordning; endast NE-UX:s manifestargument pekar på den nya kandidaten. KAN-141 och övriga aktuella kandidatkontroller ska också använda det nya manifestet. Ingen kommandoexekvering av regressionen gjordes här.

Omfattningen visar faktisk proxynekning, direkt TCP IPv4/IPv6 och UDP IPv4, förälder/underprocess/worker samt båda browserkanalerna. UDP IPv6 har inte ett separat inspelat paketavslag och redovisas inte som ett sådant prov. Det görs inget generellt påstående om varje tänkbart protokoll eller angriparmodell. Ingen full projektregression, Next/Turbopack-produktionsbuild, hosted Auth/Storage/Edge, verkliga bokföringsdata eller crashhelkedja läggs till dessa bevis. Den riktiga buildens fonttrafik och verktygskompatibilitet bedöms vid separat slutregression; gränsen får då inte öppnas för att få ett grönt resultat.

Registret förblir **tomt** och den verkliga kontrollen nekar kandidaten. Ingen DB-anslutning, Staging-/Productionkontakt, kandidataktivering, referensövergång, commit/push/publicering eller Jira-mutation. Admin fortsatt av enligt senaste 9C.2-bevis utan ny DB-läsning; KAN-127 pausat. **Inväntar separat GO för exakt ny manifesthash, UTC-fönster och slutregression.**

Fortsättningsbevis: `coverage/kan153-9D2B/86d05973-c7c7-4e24-9349-178b2904b82d/resume-4bdb4c0c-8fd0-4fa9-aa4a-e655667b479c/`. Inga tidigare filer eller provdatabaser raderades/resetades. Framgångsrika delresultat återanvänds med bevarade bindningar.
