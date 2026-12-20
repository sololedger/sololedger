# KAN-114 / KAN-106 – 1E.4, beslut krävs

**FAIL: samlad slutverifiering är fortfarande inte klar.** Av tre fulla omkörningar passerade en och två avbröts längre fram än tidigare. Inga produkt- eller teständringar har gjorts. Produktmålet, prioriteringarna och säkerhetsgränserna i AGENTS.md gäller; tillförlitlig bokföring, spårbarhet och användarisolering kommer först.

## Godkännande och bevarat underlag

UTC kontrollerades till 2026-12-20 19:23:09 före aktivering. Manifestets exakta hash `90a2cb9bcaf5f3f5d860ccca1cb5ffb4c415bd633b6f7880c5bce87aa73f1288` verifierades med uttryckligen godkänd sluttid 2026-12-21 17:00 UTC, inom 24 timmar. Ett manuellt GO i denna etapp, inga extra beslut.

De nio produktfilernas bytes matchar både aktuell kandidat och 1E.2-kandidaten. Alla 212 verifieringsindata och 125 supportposter matchar aktuell hashbindning. Jämförelse med 1E.2:s bevarade index visar endast de tre uttryckligen godkända testskriptsändringarna. Övriga provytor är oförändrade. För det tidigare godkända `--category-check` återskapades exakta föregående skriptbytes genom att reversera endast de två `--check`-urvalsändringarna; den godkända grenen är oförändrad.

Tidigare 109 PASS återanvänds med denna kontroll och förnyad kandidat-/indatahashkontroll. De räknas inte som 109 nya funktionella körningar. TypeScript, build, publika röktester och tidigare lintjämförelse återanvänds; ingen full regression eller bred omkörning har gjorts.

## Tre fulla omkörningar

1. **FAIL – `scripts/test-transaction-attachment-ui.mjs`.** Den korrigerade knappkontrollen passerar i fyra scenarier: desktop/mobil och låst/öppet år, med originalhistorik, behörighetsavslag och oförändrat bokföringsunderlag. Därefter avbryts provet vid den äldre kontrollen `expect(group).toContainText('Debet: 228,00 kr · Kredit: 0,00 kr')`. Den godkända presentationen visar dessa belopp i kontokortets portal-tooltip, inte direkt i gruppens text. Ingen tooltip öppnas före assertionen. Senare scenarier i skriptet nåddes inte. [Logg](test-transaction-attachment-ui.mjs.log).
2. **FAIL – `scripts/test-standard-booking-browser.mjs`.** Det korrigerade urvalet hittar hjälplänken; guiden och sökning i separat hjälpflik fungerar fram till assertionen på rad 338. Hjälpfunktionen `readFormFields()` samlar samtliga input/select/textarea i bokföringsformuläret. Efter flytten omfattar det även guidens sökfält. Loggens enda skillnad är söktexten `Minneskort till kameran` i detta fält; datum, kategori, bokföringsbeskrivning, moms, belopp, avdrag, bilaga och periodisering matchar förväntan. Nästa teststeg kräver uttryckligen att samma söktext ska finnas kvar i guiden. Den gamla jämförelsen skiljer alltså inte guidens sökfråga från bokföringsutkastet. Senare scenarier nåddes inte. [Logg](test-standard-booking-browser.mjs.log).
3. **PASS – `scripts/kan114-local-preview.mjs --check`.** Samlad faktisk komponentförhandsvisning passerar vid 390/768/1280 px: Bokföring/Profil, skatteårsval och sparande, formulär och utlandsköpens spärrar, tangentbord/touch, konto-tooltipar, gruppering, låsstatus, nollpresentation och inga externa anrop. [Logg](kan114-local-preview.mjs.log), bilder i `coverage/kan114-local-1797794698722`.

De ursprungliga kontrollerna har inte tagits bort eller ändrats under körningen. Misslyckade prov har inte körts om eller omklassificerats. Ingen ekonomisk produktavvikelse är bekräftad av de två återstående presentations-/testavgränsningsproblemen. Deras senare funktionella scenarier är fortfarande inte slutverifierade.

## Samlat resultat och integritet

**110/112 förberedda körsteg PASS, 2 FAIL**, med 109 återanvända och en ny PASS. Regressionens två återstående avbrutna skript innebär fortsatt 104/106 steg PASS. TypeScript/build och tre publika röktester är tidigare PASS. Lintbaslinjen kvarstår: 31 gamla fel och två varningar, inga nya fynd i de nio produktfilerna; full lint-PASS påstås inte.

Kandidatkontroll PASS före, mellan och efter de tre proven: 352 skyddade filer och exakt nio godkända produktändringar. Samtliga migrationslås bevarade, kompletterande indatahashkontroll PASS efteråt. Godkännandet återkallades automatiskt i finally. Initiala tomma registerbytes återställdes, tomt register verifierades och kandidatläget nekade därefter utan godkännande. Manifestet är oförändrat efter körningen. Ingen ny permanent referens eller försvagning av KAN-124.

Branch `codex/KAN-114-1b-bookkeeping-presentation` och HEAD `56396362634522359fc10c76c3f856d48578ef0c` är oförändrade. Inga commits, Jira-ändringar, pushar, deployment eller externa databasändringar. [Maskinläsbart kvitto och Git-status](summary.json), [körningskvitto](results.json).

## Rekommendation

Avvakta Staging och begär separat beslut om två begränsade testanpassningar: kontrollera konteringsbelopp via den öppnade tooltipen, och låt utkastjämförelsen omfatta bokföringsfälten samtidigt som guidens sökfält fortsatt kontrolleras separat. Granska även de återstående assertionerna i samma två prov mot den godkända presentationen före ett nytt manifest, så att ytterligare synliga testantaganden kan hanteras samlat. Bevara samtliga funktions- och säkerhetskrav. Ingen produktändring eller ytterligare teständring har genomförts under detta GO. Efter nytt manifest/godkännande behövs endast de två avbrutna proven; oförändrade PASS kan återanvändas med hashkontroll.
