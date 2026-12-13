# KAN-141 B.8 – lokal regression slutförd

**PASS inom verifierad lokal omfattning. Ingen publicering.**

Produktmålet och prioriteringarna i AGENTS.md gäller: korrekt, spårbar bokföring,
moms, bokslut och begripligt deklarationsunderlag för Jessika år efter år.
Osäker → SoloLedger gissar inte.

Arbetsbranch `codex/KAN-141-year-close-client`, HEAD/bas
`a3f335318d930abad6913ae119b4874339701d5d`. Arbetet är fortfarande lokalt och
ocommittat. Dokumentationsbranchen är bevarad på
`181cd4e3c2f170add8c48dfd83e88895a494a909`. Ingen commit/push/deployment,
Jira-/Kontrollcenterändring eller Staging-/Productionändring har gjorts.

## Ändring och exakt kandidat

Endast den godkända exakta textförväntningen i `scripts/test-ne-equity.mjs`
ändrades i B.8. Befintliga radslut bevarades; övriga testkrav är oförändrade.
Fem produktfiler och sex tidigare stödfiler är byteidentiska med B.7:s
verifierade underlag. Inga ytterligare föråldrade förväntningar påvisades.

Det godkända manifestet finns i
`../KAN-141-B7/proposed-candidate-manifest.json`, SHA-256:
`ceb86585c15daa38eeac48b757c67026d07cdba707e2331b6be0ce9a6a6c814b`.
Filnamnet behålls för att inte ändra granskningsunderlaget; det godkändes genom
projektledarens GO för B.8.

## Samlat resultat

- 106/106 regressionskommandon PASS, 0 FAIL, 0 överhoppade.
- 72 kommandon kördes i B.8. 33 tidigare godkända kommandon och det riktade
  bank-/NE-browserprovet från B.7 återanvändes efter exakt hashjämförelse.
- Tre publika röktester PASS mot `127.0.0.1:31947` med syntetiska tjänstevärden.
- Kandidatmekanismens 33 positiva/negativa kontroller PASS i B.8, inklusive
  strikta ändrings-/raderingsprov för 351 basfiler. Det avsiktliga negativa
  provet med en obefintlig Git-revision ger diagnostisk stderr i loggen; det
  ingår i det godkända negativa testet och är inte ett misslyckat test.
- B.7:s godkända funktionella KAN-141-browserprov, 17 rollback-RPC-gränsprov,
  TypeScript och produktionsbuild återanvändes med oförändrat underlag.

NE-UX-kontrollen kördes i det uttryckligen godkända kandidatläget. Ordinarie
kontroll är fortsatt strikt; den vanliga regressionens integritetssteg ska
fortfarande avvisa ändrad produktkod utan kandidatgodkännande. Ingen kontroll
har hoppats över eller gjorts generellt tillåtande.

`next dev` uppdaterade automatiskt sitt markerade block i AGENTS.md under det
publika röktestet. Endast detta genererade block återställdes efter kontroll
att alla projektregler utanför blocket var oförändrade. Diffen är sparad som
`generated-agents.diff`; AGENTS.md är åter oförändrad mot HEAD.

## Integritet och nästa steg

Alla godkända produkt- och stödfilshashar verifierades efter testkörningarna.
Kandidaten passerade slutkontrollen före återkallelse. Godkännandet har därefter
återkallats, registret är tomt och kandidatval avvisas igen. Ordinarie
integritetsreferens, migrationslås, SQL/migrationer och .gitattributes är
oförändrade. Inga Git-inställningar har ändrats. Extra manuella godkännanden: 0.

RPC-provets begränsning finns i `RPC-LIMITATION.md`: exakt samma berörda
kärnfunktion som serverdefinitionen från steg A, men äldre lokal ytterfunktion
och ingen full hosted Auth/HTTP-paritet. Denna begränsning kvarstår.

Maskinläsbart slutkvitto: `result.json`. Alla 106 kommandon och loggar finns i
`regression/results.json`, med hänvisningar till återanvända B.7-resultat.
Godkännandets registrering och återkallelse finns i `approval-receipt.json`.

Nästa steg inväntar projektledarens GO. Denna lokala verifiering innebär inget
godkännande för commit, ny integritetsreferens, Staging eller Production.
