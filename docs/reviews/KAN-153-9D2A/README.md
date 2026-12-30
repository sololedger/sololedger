# KAN-153 – 9D.2A, läsande isoleringsanalys

**PASS för den avgränsade läsande analysen; själva isoleringen är inte implementerad eller verifierad. Slutregressionen är fortsatt PARTIAL.** Projektledaren accepterade 9D.2:s stopp och gav GO för analys/förslag. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller. Ingen ekonomisk funktion eller produktavvikelse omprövas här. Registret förblir tomt.

## Belagd orsak och vad som inte är belagt

De sparade aktiva Windows-reglerna `codex_sandbox_offline_block_*` har ett uttryckligt användarfilter för SID med slut **1003**. Den faktiska PowerShell-/verktygskörningen har SID med slut **1001**, både ordinarie och utökad läsning. Därför träffar dessa gamla regler inte den faktiska körningen. De reglerna blockerar dessutom loopback för sitt eget konto. De är inte en färdig isolering för den nu begärda lokala regressionen.

Detta förklarar **regelns uteblivna tillämpning**, men fastställer inte när eller varför själva körmodellen ändrades. KAN-143 dokumenterar ett tidigare nätavstängt läge; det är historiskt bevis, inte en aktuell kontroll. Nuvarande nätavstängningsmarkör saknas och inga vanliga HTTP-/HTTPS-/ALL_PROXY-miljövariabler finns. Konfigurations-/credentialinnehåll eller sandboxhemligheter har inte lästs för att gissa en vald backend.

Viktig precisering av 9D.2: **samma Windows-SID och avsaknad av gamla brandväggsregler bevisar inte i sig att all OS-isolering saknas.** OpenAI dokumenterar att nya MXC använder processisolering utan extra konton/brandväggsregler. Även legacy `unelevated` kan använda det aktuella kontot. Aktiv backend måste därför fastställas med effektiv runtimepolicy och funktionella säkerhetsprov. 9D.2:s försiktiga stopp är fortsatt korrekt: det krävda skyddet var inte styrkt. [`Windows sandbox`, OpenAI](https://learn.chatgpt.com/docs/windows/windows-sandbox).

Läsande inventering: Windows build **26300.10251 / 26H2**, appbuntad Codex CLI **0.180.0-alpha.5.1**. CLI:s hjälp visar namngiven permissionsprofil och `--include-managed-config`. Version/build gör en inbyggd lösning värd att pröva, men intygar inte MXC-tillgänglighet eller aktiv nätpolicy. Endast version/hjälp kördes, ingen sandboxstart/setup. Hjälpen rapporterade nekad försök till tempalias/städning; ingen konfiguration eller installation ändrades.

## Tidigare mekanismer

| Mekanism | Återanvändning och gräns |
|---|---|
| Befintlig Codex-runtime, permissionsprofiler och hanterad kommandoproxy | Rekommenderad förstahandsväg: redan installerad, kan avgränsa hela kommandots processträd. Måste funktionellt verifieras i aktuell exekveringsväg. |
| Gamla kontobundna Windows-regler | Bevaras. Att kopiera dem till Pontus konto skulle påverka annan trafik och loopback; rekommenderas inte. Ingen ändring eller borttagning föreslås som rutin. |
| 9D.1:s smoke-fixtur och befintliga tjänstemockar | Behålls som extra transport-/produktgräns, inte bevis för serverns eller alla underprocessers nätisolering. |
| KAN-143:s körning utanför sandboxen | Visar fungerande lokal browser/server, men uppfyller inte det nya kravet utan separat verifierad gemensam gräns. |
| KAN-152-9B:s lokala proxy/fonttesthook | Historiska rapporter anger syntetisk CSS, inte verkliga fontbytes. Den får inte återanvändas som bevis för riktig fonthämtning eller godkänd produktionsbuild enligt nuvarande plan. |
| Ny VM/Docker/Windows Sandbox eller egen proxyservice | Inte förstahandsförslag: ny miljö/infrastruktur och återbindning av runtime, verktyg och fonter skulle behövas. Ingen sådan miljö skapades eller startades. |

## Rekommenderad minsta lösning – för separat GO

Använd en **tillfällig kommandoprofil i den installerade Codex-runtime:n**, med OS-understödd sandbox och **aktiv inbyggd network_proxy**. All testkörning, Playwright/Chromium, Next, byggarbetare och deras underprocesser startas av samma väntande huvudprocess innanför denna gräns. Ingen frikopplad server eller full sandboxeskalering används för något regressionssteg. Filrättigheter och hanterade krav bevaras; ingen `full-access`-profil eller lättnad av `.git`-/hemlighetsskydd.

Avsedd nätpolicy:

- Olistade externa destinationer nekas som standard. Explicit aktiverad proxy krävs; en domänlista utan proxy är inte skydd.
- Tillåt nödvändig host-loopback: `127.0.0.1`, `localhost` och vid behov `::1`. Alla egna servrar binder till loopback, smokeport 3169. MXC kräver enligt dokumentationen effektiv `allow_local_binding=true`; det är en avsiktlig lokal behörighet som måste prövas, inte en rätt till LAN-/databasåtkomst. Inga DB-portar eller verkliga lokala tjänster används som provmål.
- Enda externa undantagen är exakta **`fonts.googleapis.com` och `fonts.gstatic.com`** för befintliga Geist-fonter. Ingen `*`-/Google-/Supabase-/Vercel-wildcard. Inga alternativa proxykedjor, UDP-tunnlar eller breda socketundantag. Verkliga fontbytes/TLS bevaras; ingen fontmock eller avstängd certifikatkontroll i produktionsbuilden.
- En process som ignorerar proxyvariabler måste få sin direkta trafik nekad av sandboxen. Om direkt TCP/UDP kan passera, någon underprocess körs utanför gränsen eller full eskalering krävs: **STOPP före kandidataktivering**. Separata browser-/CUA-/MCP-/appverktyg omfattas inte av kommandoproxyn och används inte som genväg till testkörningen.

OpenAI dokumenterar att policyn omfattar kommandons program/underprocesser, att proxyfunktionen måste vara aktiv och att full eskalering kan kringgå den. På denna dator är detta fortfarande ett **rekommenderat provbart förslag**, inte bevisad drift. [`Agent approvals & security`](https://learn.chatgpt.com/docs/agent-approvals-security), [`Configuration Reference`](https://learn.chatgpt.com/docs/config-file/config-reference), [`Windows/MXC-begränsningar`](https://learn.chatgpt.com/docs/windows/windows-sandbox).

## Ofarlig verifiering, först efter separat GO

1. Spara exakt effektiv permissions-/nätpolicy och vald backend utan credentials. Registrera huvudprocess och samtliga testunderprocesser. Verifiera att ingen del går utanför gränsen. Versionsnummer/SID är kompletterande metadata, inte acceptansprov.
2. Skapa enbart egna syntetiska HTTP-/WebSocket-/vid behov TLS-lyssnare på lediga lokala portar. Visa lyckad kommunikation från Node-förälder, Node-/native-underprocess och verklig headless-browser. Inga verkliga DB- eller andra lokala tjänster provas.
3. Visa policyavslag för påhittade `.invalid`-värdar via proxy, inklusive nekad redirect/WebSocket/CONNECT. Proxykvittot måste visa **policyavslag före DNS/anslutning**; en DNS-failure eller timeout räcker inte.
4. Prova direkttrafik med borttagna proxyvariabler/explicit browser-proxybypass mot reserverade dokumentationsadresser och egna kontrollerade syntetiska mål, aldrig riktiga hosted tjänster. Kräv sandboxens avslag/audit och ingen mottagen anslutning; uteblivet svar räcker inte. Prova relevanta IPv4/IPv6/TCP/UDP-vägar och processträdet. Fel innebär stopp, inte automatisk nätöppning.
5. Fontregelns positiva/negativa värd-/redirectbeslut prövas syntetiskt utan Googlekontakt. Först i en separat godkänd fortsatt 9D.2 får de nödvändiga verkliga fontfilerna hämtas från de två godkända värdarna. Installerad Nexts Node-fontkod stöder proxy, men detta bevisar inte dess inbyggda Turbopack-arbetares faktiska trafik: den riktiga buildens nätspår måste kontrolleras. Ingen kontakt gjordes här.
6. Vid slut/fel: stäng bara ägda processer och den tillfälliga profilen/proxyn. Återgå till föregående profilval, verifiera stoppade egna lyssnare och oförändrade Windows-regler/ursprungliga rättigheter. Bevara alla lokala kvitton och äldre processer. Kandidatregistret förblir tomt tills separat regression uttryckligen godkänns.

## Behörigheter och manuella moment

Ingen åtgärd krävs av Pontus i denna analys. Vid nästa GO behöver en exakt tillfällig profil och syntetisk provplan godkännas. I första hand används enbart ett avgränsat kommandoprofilval, inte ändrade globala defaults. Om desktop-/hanterad policy kräver det behöver Pontus/administratör välja eller godkänna profilen och starta om den berörda körsessionen; inga lösenord lämnas i chatten. Exakta UI-steg ska utgå från faktisk effektiv inställningsvy, inte gissade menyval.

MXC kräver enligt OpenAI ingen administratörsgodkänd installation på kompatibel dator. Om MXC/proxyn inte stöds i den faktiska exekveringsvägen stannar förslaget: eventuell legacy-setup/UAC/policyändring kräver ett **eget uttryckligt beslut**. Ingen automatisk fallback, Windows-omkonfiguration eller ny kontoinfrastruktur ingår.

## Manifestbindningar som behöver förnyas

Läsande jämförelse av **1 386** tidigare bundna filer visar endast den avsedda **PROJECT_STATE.md**-avvikelsen från 9D.2. Produkt-/SQL-/Edge-/test-/kontrollbytes och fullständighetsinventeringar är oförändrade. Manifestets gamla SHA256 är fortsatt exakt `41303ac8f8f56bef03b7d1074c7177ec2c54255c952f097f06e6b2f04ac24cf2`; inget nytt manifest skapas här.

Nästa separat godkända frysning behöver, i ordning:

1. Binda **slutlig aktuell PROJECT_STATE.md** på nytt i `scripts/kan153-candidate-context.json`. Denna analys tillför bara dokumentation/status och ändrar inte andra frysta källor.
2. Binda uttryckligen valda nya underlag: 9D.2:s rapport/kvitton, denna 9D.2A-analys, godkänt isolerings-/körplantillägg, den exakta icke-hemliga tillfälliga profilen och dess framtida syntetiska bevis. Inga credential-/miljöfiler binds. Eventuell ny runner/provfil binds på sin faktiska plats; om den läggs under `scripts`/`tests/fixtures` krävs också ny komplett supportinventering.
3. Beräkna indexets nya råhash och uppdatera motsvarande `supportFiles`-post i ett **nytt V3-manifest**. Förnya härledda hash-/verifieringskvitton utan självhashning.
4. Få separat exakt ägargodkännande för **den nya manifesthashen och uttryckliga UTC-tider**. Det gamla godkännandet överförs eller förlängs aldrig automatiskt.

Alla fasta basrevisioner/träd/basmanifest, migrationslås samt de 21 SQL-filernas bytes/ordning **bevaras**. Ingen permanent referensövergång. Registret verifieras tomt och verkliga kontrollen nekar kandidaten. **Admin fortsatt avstängd enligt senaste 9C.2-bevis; ingen ny DB-läsning. KAN-127 pausat. Inväntar separat GO.**

Underlag: [9D.2](../KAN-153-9D2/README.md), [9D.1-plan](../KAN-153-9D1/RUNPLAN-9D2.md), KAN-143 i PROJECT_ARCHIVE och KAN-152-9B:s historiska miljögränser. Nya läsande bevis: `coverage/kan153-9D2A/9d40e186-cf52-4f5d-9043-1892b7fa6043/`. Inga konfigurations-, brandväggs-, produkt-, test-, manifest-, DB- eller registerändringar; ingen regression, aktivering, commit/push/publicering eller Jira-mutation.
