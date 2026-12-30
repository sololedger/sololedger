# KAN-153 – 9D.2, kontrollerat stopp före kandidataktivering

**PARTIAL. Slutregressionen startade inte.** Projektledaren godkände 9D.1, manifest V3 med SHA256 `41303ac8f8f56bef03b7d1074c7177ec2c54255c952f097f06e6b2f04ac24cf2` och körplanen, med tillägget att både browser och server måste vara förhindrade att kontakta hosted tjänster före aktivering. Godkännandefönstret var `2026-12-29T13:35:00Z`–`2026-12-30T13:35:00Z`. Det var giltigt vid kontrollen. Ingen automatisk förlängning eller aktivering har gjorts.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte. Ingen produktavvikelse har konstaterats här. Stoppet gäller ett uttryckligt miljövillkor före teststart.

## Verifierat före stoppet

- Exakt manifesthash, arbetsbas/träd, integritetsbas/träd/358-filsmanifest, fullständiga filinventeringar, råhashar och migrationslås PASS. 445 skyddade filer, 509 stöd-/kontroll-/fixturfiler, 98 aktiva migrationer inklusive 21 KAN-153-migrationer. **707 direkt och 1 386 kedjat bundna unika filer**. De 20 tidigare KAN-153-migrationerna och LF-rättningen matchar sparade bevis. Före-/efterkontrollen omfattade också bundna dokument och historiska verifieringsunderlag.
- Samma branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, inget staged. Registret var och förblev exakt tomt. Ingen registerskrivning behövdes.
- Ingen egen regressions-/Next-/browserprocess startades. Ingen lyssnare på 127.0.0.1:3169 eller port 3000 vid läsande kontroll. Befintliga Node-/Chromeprocesser och PostgreSQL-lyssnaren lämnades orörda; inga processkommandorader eller credentials lästes. Att läsa lokal lyssnarmetadata innebär ingen DB-anslutning.

## Varför nätverkskravet inte var uppfyllt

Den förberedda [smoke-fixturen](../KAN-153-9D1/offline-smoke-fixture.ts) hanterar enbart public-smoke-browserns HTTP/WebSocket-anrop. Den skyddar inte Next-/Node-servern, eventuella inbyggda byggarbetare eller alla andra browserstarter i regressionen. Den får därför inte ensam räknas som den begärda gemensamma isoleringen.

Windows brandvägg lästes utan ändring. Alla tre effektiva profiler har **Allow** som standard för utgående trafik. De tre befintliga `codex_sandbox_offline_block_*`-reglerna är begränsade till ett annat kontos SID, med ändelse **1003**. Både ordinarie och utökad faktisk verktygskörning rapporterade samma konto med ändelse **1001**, vilket inte omfattas av dessa regler. Miljömarkören `CODEX_SANDBOX_NETWORK_DISABLED` saknades. Reglerna för det andra kontot blockerar även loopback, så deras närvaro är inte bevis för en fungerande lokal regressionsmiljö.

Första CIM-läsningen nekades i ordinarie verktygsläge. Avgränsade utökade **läsningar** av profiler, reglernas adress-/port-/användaromfattning och processmetadata lyckades. En diagnostisk assertion antog först olika konton för verktygslägena; den motsades av de sparade identiteterna och rättades i analysen, utan produkt-/teständring. Det slutliga beviset jämför faktiska SID mot reglernas användarfilter och visar att ingen av körkontexterna omfattas. Varken äldre miljöbeskrivning eller verktygslägets namn används som säkerhetsbevis.

Ingen anslutning till hosted tjänst gjordes för att prova spärren. Inga brandväggs-/serverinställningar, konton, rättigheter eller sandboxinställningar ändrades. Enbart transportmock eller processmiljövariabel skulle inte styrka den begärda spärren för samtliga processer. En ny verifierad körmiljö eller avgränsad isoleringsåtgärd behöver beslutas före fortsatt körning.

## Resultat, register och bevarande

| Moment | Utfall |
|---|---|
| Manifest/baser/fullständighet/råbytes före och efter preflight | PASS |
| Gemensam nätverksisolering | Otillräckligt verifierad; kontrollerat stopp enligt GO punkt 2 |
| Ordinarie regressionskommandon | **0/140 startade**, inga produktassertions körda |
| KAN-141, syntetiska skrivskyddsprov, lokal smoke | Inte startade |
| TypeScript, produktionsbuild, lintjämförelse | Inte startade |
| Kandidataktivering | Aldrig utförd |
| Återkallande | Ingen aktiv registerpost att ta bort; registret verifierat tomt före/efter |
| Verklig kandidatkontroll | Nekar med `Candidate has no project-owner approval` |
| DB-/Staging-/Production-/övriga hostedanslutningar | **0** |

Unik artefaktrot: `coverage/kan153-9D2/60262c36-cad1-4df2-a6a5-958d2ae2811f/`. Där finns session, föreintegritet, rå läsande miljö-/brandväggs-/användaromfattning, processinventering, efterintegritet/stopp och `progress.json`. [verification.json](verification.json) binder slutrapportens källor och delbevis. Inga gamla artefakter eller testunderlag skrevs över. Frysta filer var oförändrade vid efterkontrollen.

9B:s **118 + 119** mekanismprov och 9C.2:s **21** installerade migrationer, **åtta** samverkansgrupper och **194** definitionsjämförelser återanvänds inom godkänd lokal omfattning. De har inte körts om och räknas inte som ny slutregression. Admin förblir avstängd enligt senast verifierad 9C.2; ingen ny DB-avläsning. KAN-127 pausat. Hosted/filbytes/crash/full ekonomisk årshelkedja och tidigare kända lint-/driftbegränsningar består.

Först efter verifierat tomt register/verkligt avslag och den fullständiga efterkontrollen uppdateras PROJECT_STATE. Dess tidigare frysta bytes sparas separat. Den avsedda statusändringen **avslutar dokumentfrysningen**, enligt körplanen. Den gamla manifesthashen är bevarat historiskt bevis och får inte automatiskt återaktiveras med ändrat bundet statusunderlag. Alla produkt-/SQL-/Edge-/test-/kontrollfiler är fortsatt oförändrade.

**Nästa: beslut om verifierad gemensam isolering och separat GO för fortsatt 9D.2, med korrekt bindning av då gällande underlag. Vid återupptagande kontrolleras först register, UTC-fönster, processer och integritet. Ingen automatisk aktivering, referensövergång eller övergång till 9E. Ingen commit/push/publicering/Jira-ändring.**
