# KAN-153 – 9D.2B, tillfällig profil etablerad men UDP-skyddet ostyrkt

**PARTIAL. Kontrollerat stopp vid krav på faktisk administratörshöjning.** Projektledaren godkände etablering och syntetisk verifiering av befintlig Codex-mekanism, med stopp om manuellt profilval/omstart/adminåtgärd krävs. Sju delkontroller är godkända, men fullständig isolering av samtliga relevanta processer är inte styrkt. **Ingen kandidataktivering, regression eller manifestförnyelse.** Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller; Admin av, KAN-127 pausat.

## Etablerad mekanism

Installerade Codex CLI **0.180.0-alpha.5.1** startade en explicit **MXC**-sandbox med tillfällig namngiven permissionsprofil och Codex **inbyggda network_proxy**. All konfiguration gavs som engångsargument; ingen användar-/projektkonfiguration, defaultprofil, Windows-regel eller brandväggspolicy skrevs om. Hanterade krav lästes med `--include-managed-config`.

Profilen har `:workspace` som bas och uttryckligt skrivskydd för `.git`, `.agents`, `.codex` och `.aws`. Den tillåter nödvändig host-loopback och endast exakta externa domäner **fonts.googleapis.com** och **fonts.gstatic.com**. Inga externa wildcardundantag. Upstreamproxy och SOCKS/UDP-tunnel i proxyn är avstängda. Det är **avsedd konfiguration**, inte ett godkännande av all faktisk trafik; särskilt direkt UDP återstår att bevisa.

Direkt nästlad MXC-start i föräldrasandboxen gav `CreateProcessSecurityEnvironment 0x800706D9`. Samma nätverksfria echo-prov från utanför föräldrasandboxen startade en **ny inre MXC-gräns**, exit 0. Den yttre verktygsexekveringen användes bara för att starta den begränsade inre processen och dess inbyggda proxy, inte för att köra provet oskyddat. Ingen UAC eller legacy-setup kördes. Ett första CLI-format för citerade sökvägsnycklar nekades före processstart; formatet rättades till en TOML-tabell i värdet, med samma skrivskydd. Båda förversionernas kvitton är kvar.

Den faktiska provprocessen rapporterade `HTTP_PROXY`, `HTTPS_PROXY` och `ALL_PROXY` på samma dynamiska **127.0.0.1**-port. Inga hemliga miljövärden skrevs ut. Det bekräftar proxystart; de funktionella proven nedan avgör skyddet.

## Sju verifierade delkontroller och stoppet

| Delkontroll | Faktiskt utfall |
|---|---|
| Proxy i den inre provprocessen | PASS, inbyggd loopbackproxy finns |
| HTTP till `kan153-denied.invalid` | PASS, 403, `x-proxy-error: blocked-by-allowlist`, beslut `deny/not_allowed` från `baseline_policy`; alltså policyavslag, inte DNS-fel |
| HTTPS CONNECT till samma syntetiska värd | PASS, 403 med samma blockeringsheader |
| Egen lokal HTTP-server genom proxyn | PASS, 200 och exakt `KAN153 LOCAL OK` |
| Egen lokal redirect till nekad syntetisk värd | PASS, följt anrop får explicit 403-policyavslag |
| Direkt TCP IPv4, förbigår proxy | PASS, OS-felet **EACCES** till reserverade `198.51.100.1:443` |
| Direkt TCP IPv6, förbigår proxy | PASS, OS-felet **EACCES** till reserverade `[2001:db8::1]:443` |
| Direkt UDP IPv4 | **Ostyrkt**: socketens send-callback accepterade sändningen. Det är varken bevis för faktiskt skickat paket eller blockeringsbevis. Provet avbröt med avsedd strikt assertion. |

Ingen timeout har räknats som säkerhetsbevis. Inga verkliga projekttjänster eller DB-mål användes. UDP-provet innehöll bara en identifierad syntetisk text till en reserverad dokumentationsadress. Ingen faktisk trafikläcka har bevisats; UDP-skyddet får heller inte kallas godkänt.

En avgränsad läsning av befintliga Security-händelser 5152/5157 gav inga matchande bevis. Därefter försökte vi läsa befintlig WFP-neteventhistorik filtrerad till exakt det syntetiska UDP-målet. Windows svarade **error 5, ERROR_ACCESS_DENIED; Run as administrator**. Därmed träffades projektledarens uttryckliga stoppvillkor. Ingen loggning/audit/spårning slogs på och ingen Windows-/brandväggsinställning ändrades.

Efter stoppet startades **inte** UDP IPv6, Node-/native-underprocessernas bypassprov, worker-thread-provet, browserproven för bundled Chromium/system Chrome eller fontundantagets positiva prov. De får inte räknas som godkända. Den kompletta proben är sparad men delarna är inte körda. Produktens Next-/Turbopackbuild ingår inte här och är inte verifierad.

## Manuellt nästa steg och återanvändning

[MANUELLT.md](MANUELLT.md) ger ett enda exakt **läsande** administratörskommando till befintlig filtrerad WFP-historik. Pontus öppnar själv PowerShell som administratör och godkänner eventuell UAC. Inga lösenord i chatten. Tom/utgången historik är inte PASS; eventuell ny insamling eller ändrad policy måste först avgränsas och få separat GO. Vi startar inte om appen, byter global profil eller ändrar regler på spekulation.

Den fungerande tillfälliga profilens exakta engångsargument finns i `temporary-profile-v2.json` och startkvittona under artefaktroten. Efter verifierat UDP-skydd och återstående syntetiska prov kan **samma inre profil** återanvändas för hela slutregressionens väntande huvudprocess, inklusive server, browser och underprocesser. Proxyporten skapas dynamiskt. Ingen testprocess får flyttas utanför gränsen som lösning på ett testfel. Ingen full regression är godkänd nu.

Ägda prov-/MXC-launcherprocesser **61524 och 18848** är verifierat avslutade. Provens finally stängde egen HTTP-server; browser-/worker-/native-childdelarna hann inte startas. Den inbyggda proxyn och profilen upphör med det enskilda kommandot; tidigare profilval och övriga processer lämnades orörda. Inga permanenta inställningar behöver återställas och inga äldre bevis togs bort.

## Integritet och manifest

Föreprovet jämförde **1 386** tidigare bindningar: endast den tidigare tillåtna PROJECT_STATE-avvikelsen. Alla **445 skyddade och 509 stöd-/test-/fixturfiler**, fasta baser och migrationslås bevarades; samtliga 21 KAN-153-migrationsbytes/ordning oförändrade. Nya syntetiska verktyg/kvitton ligger bara i en ny coverage-katalog. Inga befintliga produkt-, SQL-, Edge-, test- eller kontrollbytes har rättats.

**Villkoret för manifestförnyelse är inte uppfyllt.** Kontextindex och gammalt manifest är därför orörda; ingen ny manifesthash utfärdas. Gammal exakt SHA256 är fortsatt:

`41303ac8f8f56bef03b7d1074c7177ec2c54255c952f097f06e6b2f04ac24cf2`

Registret är tomt och verkliga kontrollen nekar kandidaten. PROJECT_STATE uppdateras efter efterkontroll; gamla statusbytes sparas. Vid framtida förnyelse krävs fortsatt kedjan slutlig status/isoleringsunderlag → kontextindex → V3-supporthash/nytt manifest → nytt exakt ägargodkännande. Ingen automatisk överföring av det gamla UTC-fönstret.

Unik artefaktrot: **coverage/kan153-9D2B/86d05973-c7c7-4e24-9349-178b2904b82d/**. Försök, profilförversioner, framsteg/checkpoint och råa delresultat bevaras, så de sju giltiga delkontrollerna kan återanvändas. Vid återupptagande kontrolleras först register, processer, policy/probbytes och integritet. Ingen kandidataktivering/full regression, DB-anslutning, Staging-/Productionkontakt, commit/push/publicering eller Jira-mutation. Admin fortsatt av enligt senast verifierad 9C.2, utan ny DB-läsning; KAN-127 pausat.

**Inväntar manuellt läsresultat och separat GO för fortsatt verifiering.** [OpenAI:s MXC-mekanism](https://learn.chatgpt.com/docs/windows/windows-sandbox) och [kommandonätverkets skydd](https://learn.chatgpt.com/docs/agent-approvals-security) utgör bakgrund; de faktiska resultaten ovan är de sparade lokala proven.
