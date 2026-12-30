# KAN-153 9D.13 – riktad lintåtgärd och ursprungsbedömning

**PASS inom avgränsad omfattning. Alla 13 tidigare oklassificerade fel samt exhaustive-deps-varningen är historiskt belagda i den fasta basen. Inga verkligt nytillkomna fynd identifierades och ingen kodändring behövdes enligt GO. Lint är fortfarande FAIL med 43 fel och 118 varningar. Detta godkänner varken Staging, slutregressionen eller 9E.**

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika och ”Osäker → SoloLedger gissar inte”. Projektledaren har godkänt 9D.11:s rättningar/verifieringar och beslutat att ingen generell lintstädning ska göras inom KAN-153. [Tidigare lintunderlag](../KAN-153-9D11/LINT.md) och dess rårapporter är bevarade oförändrade; denna rapport kompletterar deras konservativa ursprungsklassificering.

## Metod och gräns

Den redan sparade ESLint-körningen i 9D.10 innehåller diagnoser för exakt fast Git-bas **e714b5bab647080ae79597deb29ac45347efef02**, träd **63fd07a8d6c111eaa2edcf0968b6bee83ef136a5**. För de fem berörda filerna jämfördes den sparade fullständiga källtexten med Git-blobben: exakt lika. Varje aktuellt fynd kopplades individuellt till en tidigare diagnos med samma regel/allvar och samma felande kodkonstruktion. Hela effects jämfördes token för token; funktionsparametrar/catch-typer kopplades till samma namngivna funktion. Stripe-fynden verifierades som bibehållen API-versionstypkonvertering respektive flyttad catch-typ med samma SDK, cancellation-operation och resource_missing-kontroll.

Den äldre klassificeraren krävde exakt diagnosmeddelande och omgivande källkontext. Ny resultatpresentation, tillagda spärrar, flyttad kod samt inbakade radnummer i React-diagnoser hindrade exakt matchning. ”Oklassificerad” betydde därför inte ”nytillkommen”. Den nya bedömningen bygger på den redan befintliga diagnosen och den identifierade felande konstruktionen, inte enbart liknande namn eller flyttade radnummer. **Detta är ingen lintdispens eller bekräftelse på att de historiska konstruktionerna är riskfria.**

## Alla 14 granskade fynd

| Fil och aktuell rad | Regel | Rad i fast bas | Slutsats och belägg |
|---|---|---:|---|
| src/app/page.tsx:328 | react-hooks/set-state-in-effect | 310 | Historisk. Samma fullständiga hydration-effect med datum-/årsinitialisering. |
| src/app/page.tsx:350 | react-hooks/exhaustive-deps | 331 | Historisk. Samma callbacknamn, anrop till refreshFreeUsageCount och utelämnade dependens; hjälpfunktionen är tokenidentisk. Övrig uppdateringskod ändrar inte ursprunget till denna varning. |
| src/app/page.tsx:407 | react-hooks/set-state-in-effect | 367 | Historisk. Samma fullständiga effect för användarbyte/gratisanvändning. |
| src/app/page.tsx:450 | @typescript-eslint/no-explicit-any | 410 | Historisk. Samma err:any i SIE-exportens catch; närliggande alert byttes senare till ResultNotice. |
| src/app/page.tsx:473 | react-hooks/set-state-in-effect | 433 | Historisk. Samma fullständiga effect för momsval och samma beroenden; ingen ny ekonomisk regel här. |
| src/app/page.tsx:828 | @typescript-eslint/no-explicit-any | 760 | Historisk. Samma tx:any i handleDelete; senare rättelse-/säkerhetsspärrar ändrar omgivande text, inte typens ursprung. |
| src/app/page.tsx:876 | @typescript-eslint/no-explicit-any | 789 | Historisk. Samma tx:any i handleEdit; samma parametertyp före KAN-153. |
| src/components/FavoriteChips.tsx:29 | react-hooks/immutability | 24 | Historisk. Samma effect/anropsordning och samma loadFavorites-funktion före KAN-153. |
| src/components/ProfileSettings.tsx:174 | react-hooks/set-state-in-effect | 163 | Historisk. Samma fullständiga SIE-importladdningseffect; tidigare diagnos i samma gren. |
| src/components/ProfileSettings.tsx:306 | @typescript-eslint/no-explicit-any | 317 | Historisk. Samma err:any i profilsparandets catch; resultatpresentationen har ändrats runt typen. |
| src/components/ProfileSettings.tsx:438 | @typescript-eslint/no-explicit-any | 437 | Historisk. Samma err:any i portalens catch; resultatpresentationen har ändrats. |
| src/components/TransactionTable.tsx:110 | react-hooks/set-state-in-effect | 101 | Historisk. Samma fullständiga effect som återställer synligt radantal vid filter-/längdbyte. |
| supabase/functions/delete-user/index.ts:47 | @typescript-eslint/no-explicit-any | 168 | Historisk. Samma Stripe-import och exakt samma API-versionsuttryck med as any; flyttat till protokolladapter. |
| supabase/functions/delete-user/index.ts:51 | @typescript-eslint/no-explicit-any | 173 | Historisk. Historisk any-typ i catch runt subscriptions.cancel och samma resource_missing-kontroll. Catch-variabeln har bytt namn; protokollets funktionella ändringar ingår inte i denna ursprungsbedömning. |

[Maskinläsbar koppling, diagnoser, råhashar och kontrollerade kodkonstruktioner](classification.json). De två Edge-konstruktionernas historiska ursprung innebär inte att hela nya Adminprotokollet är identiskt med den gamla handlern; endast de två lintfyndens ursprung är bedömt här.

## Beslut och riskprioritering

- **43 fel är nu historiskt belagda:** 30 tidigare exakt kända plus de 13 granskade. Alla lämnas oförändrade enligt beslutet om ingen generell lintstädning och GO:s begränsning till entydigt nytillkomna fel. Ingen ekonomisk logik, SQL, typkontroll eller säkerhetsspärr har ändrats.
- Rättelse-/redigeringsflödenas tx:any och Admin/Stripes två any-typer har prioriterats i ursprungsbedömningen. De försämrar den statiska typkontrollen, men denna granskning har inte belagt ny felaktig bokföring, behörighetsbrist eller datakorruption. Tidigare relevanta säkerhets-/funktionsbevis kvarstår med oförändrade kodbytes.
- React-fynden och callbackens utelämnade dependens är kvarstående teknisk skuld. De får inte beskrivas som rättade eller generellt godkända. Att ändra effect-tidpunkt eller stabilisera callbackkedjan kan påverka beteende och ingår inte när fynden är historiska.
- **117 no-unused-vars-varningar lämnas helt orörda och behandlas separat:** 115 i stöd-/testverktyg, två i produktkod. De tre tidigare exakt kända respektive 114 tidigare oklassificerade varningarnas ursprung har inte omprövats i denna etapp. Exhaustive-deps-varningen är den 118:e och är nu historiskt belagd.

**Oförändrad lintstatus: 43 fel/118 varningar. Inga nya fynd identifierade bland de 14 granskade.** Totalt är nu 43 fel och fyra varningar historiskt belagda; 114 oanvändningsvarningar förblir tidigare oklassificerade och utanför denna granskning. Inga lintregler, assertions eller verifikationskrav har sänkts.

## Verifiering, bevarande och nästa steg

**Ingen produkt-/Edge-/test-/konfigurationskod har ändrats.** 2 493 redan kända filbindningar jämfördes med 9D.11:s avslutande råhashar; allt matchade före denna dokumentation. Befintligt lintresultat, TypeScript PASS, full build PASS och relevanta tidigare funktionella verifieringar återanvänds därför. Inga tester, lintkörningar, nätverksprov eller DB-anslutningar har upprepats. Ingen ny generell inventering eller ny infrastruktur. Fullt kandidatspärrat KAN-141-produktprov återstår enligt 9D.11; ingen ny PASS för detta påstås.

Endast denna rapports README/classification/verification, PROJECT_STATE.md och lokala analysbevis har tillkommit/uppdaterats. Tidigare rapporter, arbetsändringar och råbevis är bevarade. Bevisrot: **coverage/kan153-9D13/22030e8f-ce76-4403-9f34-18410ec4c51b/**. PROJECT_STATE.md:s tidigare bytes bevaras exakt efter det nya checkpointet. Manifest, kontextindex, fasta baser, migrationslås, godkännanderegister och tidigare MXC-underlag är oförändrade. Registret är exakt tomt; ingen kandidat är aktiv. Ingen browser-/serverprocess eller tillfällig profil startades i denna etapp.

Ingen manifestförnyelse, kandidataktivering, full regression, DB-anslutning, commit, push, deployment, Jira-ändring eller permanent referensövergång. Admin fortsatt av enligt oförändrat tidigare underlag; KAN-127 pausat. **Inväntar separat GO. 9E är fortsatt NO-GO.**
