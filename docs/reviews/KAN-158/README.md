# KAN-158 – Inventarieregler 2027, lokal leverans

Produktmålet och arbetsprinciperna i [AGENTS.md](../../../AGENTS.md) gäller:
enkelt och tillförlitligt för Jessika, korrekt ekonomi och spårbarhet först.
**Lokal implementation och riktad verifiering klar. Ingen publicering eller
integritetsaktivering. KAN-158 är In Progress.**

## Grundorsak och minsta rättning

Auditfynd [157-15](../KAN-157/FINDINGS.md#157-15--high--bekräftat-driftshinder--inventarier-2027)
är reproducerat. Den årsnycklade `tax_rule_parameters` hade bara 2025 och
2026 i båda driftmiljöerna, på nytt läst skrivfritt 2027-01-01. Saknad regel
gav korrekt SQLSTATE 23514, blockerade inventarieköp/avskrivningspreview och
doldes bakom panelens generiska återförsök. Auditens fungerande insättning
2027 och gränsen att 2026-lås/IB inte i sig behöver 2027-regeln återanvänds.

Ny migration `20270101103000_kan158_fixed_asset_rules_2027.sql` lägger endast
till regelraden 2027: 59 600 / 29 800 kr, strikt `<` för mindre värde, `<=`
för kollektiv helavskrivning och befintlig huvudregel 30 procent. Vanlig
INSERT avvisar ett redan befintligt regelår; den skriver aldrig över en regel.
Ingen RPC, tabellstruktur, rättighet, historisk migration eller ekonomisk
beräkningsmotor ändras. Ingen automatisk övergång till ett annat års regel.

Panelen känner nu igen databasens exakta besked om saknad regel för valt år:
"SoloLedger saknar verifierade inventarieregler för 2027. Inga belopp visas.
Inköp och avskrivning är spärrade tills årsregeln har lagts till. Kontakta
support." Övriga hämtningsfel behåller generiskt återförsök. Belopp och
bokningskontroller visas inte vid felet. Befintlig laddningssekvens/spärr
mot sena svar är oförändrad.

## Officiellt verifierat facit, 2027-01-01

- [Regeringens beslut 24 september 2026](https://www.regeringen.se/pressmeddelanden/2026/09/prisbasbeloppfor-2027-faststallt/): prisbasbelopp **59 600 kr** för 2027. Ett halvt är **29 800 kr**.
- [Skatteverket – avdrag för värdeminskning](https://www.skatteverket.se/foretagochorganisationer/foretagare/enskildnaringsverksamhet/avdragforvardeminskning.4.361dc8c15312eff6fd32110.html): mindre värde jämförs strikt mot ett halvt prisbasbelopp, sammanhängande inköp bedöms tillsammans, högst tre års ekonomisk livslängd kan ge direktavdrag. Huvudregeln för normalt tolvmånadersår är högst 30 procent. K1:s hela underlag får dras av vid högst ett halvt prisbasbelopp. Sidans kronexempel gäller fortfarande 2025/2026; 2027 års kronor kommer från regeringens beslut.
- [BFN:s aktuella K1-vägledning, uppdaterad 2026-10-29](https://www.bfn.se/wp-content/uploads/vl06-1-k1enskilda-kons2026.pdf), 6.30–6.31, tryckt s. 33–34, och 6.38, s. 36–37: vid mindre värde läggs ej avdragsgill fakturamoms till beloppsgränsen. Anskaffningsvärdet omfattar då också denna moms. För årets kollektiva helavskrivning jämförs däremot hela bokförda underlaget med 29 800 kr; inget momspåslag på den gränsen.

Oberoende, uttryckliga öresförväntningar finns i `scripts/test-kan158-inventory.mjs`.
Vid 25 procent moms är 37 249,99 kr brutto = 29 799,99 kr netto + 7 450 kr
moms: direkt kostnad 29 799,99 kr med avdrag, 37 249,99 kr utan avdrag.
Vid 37 250 kr brutto nås gränsen exakt: inte mindre värde. Med längre/okänd
livslängd aktiveras 29 800 respektive 37 250 kr. Årsavskrivningen blir då
29 800 respektive 11 175 kr. Det sistnämnda underlaget överstiger 29 800 kr.

## Påverkansyta och vald testväg

**Kritisk**, eftersom en ny regelrad öppnar tidigare spärrad ekonomisk användning.

| Yta | Påverkan och verifiering |
| --- | --- |
| Köp, journal, källor, metadata/RPC | Befintlig gransknings-/atomisk köpväg använder nya året; samma `fixed_asset`/`fixed_asset_reclassification`. Verklig journal, regelår, sparade belopp, paketomklassning och replay provade. Inga nya källor eller klientskrivningar. |
| Moms och dashboard | Faktisk 2641 ingår redan i moms fält 48; inga momsbelopp från årsavskrivning. Verkliga rader genom befintlig momsservice och dashboard, med full/ingen avdragsrätt och 0/6/12/25 procent. Periodavslutsregler är oförändrade. |
| NE, balans, årsskifte | Verklig `get_ne_source_snapshot` genom ordinarie validerare: B4, R6, R10, R11 och bank kontrollerade. 2026-inventarium 42 500 − 12 750 = 29 750 skrivs helt av 2027; inventarierad och 2026-körning är exakt bevarade. |
| Betalning, kundfordringar | Samma svenska direktbetalda köp, samma 1930; inga nya fakturor, fordringar, regleringar eller källklassningar. |
| Rättelse, SIE, lås, samtidighet | Inga ändrade kontrakt. Inga nya rättelse-/SIE-/låsrutiner. Befintliga säkerhetsgränser och relevant tidigare 5W/9C-bevis återanvänds; ingen ny full samtidighets- eller årslåsregression påstås. |
| RLS/grants/Kontrollcenter | Inga ändringar. Ägarisolering provad på inventarier, körningar och journal. Kontrollcenter och adminflagga lämnas orörda. |

Inför Staging respektive Production: verifiera godkänd exakt klient/migration,
årsregel och avsedd miljö; granska ett representativt köp med/utan momsavdrag,
journal, moms fält 48, NE B4/R6 och dashboard/bank samt avskrivningsplanens
B4/R10 och oförändrad betalning/moms. Eventuella hosted skrivprov kräver
separat godkänd syntetisk testomfattning. Kör aldrig kunddata som prov.

## Genomförda riktade prov

- `node scripts/test-kan158-inventory.mjs`: **PASS**, 24 köpgränser (ett öre under, exakt, ett öre över; fyra momssatser; full/ingen avdragsrätt), fyra årsplaner + belopps-/signaturkontrollerade årsavskrivningar, verklig journal/moms/NE/dashboard, replay, gruppgräns/omklassning och kort livslängd för båda avdragsfallen. Äldre regler/2026-inventarium, nekad dubblerad regel, 2028 utan fallback och annan ägares nollåtkomst verifierade. Saknad 2027-regel stoppar faktiskt köp utan journal/inventarierad och blockerar årsplanen.
- `npx tsx scripts/test-fixed-assets.ts`, `npx tsx scripts/test-fixed-asset-rule-contract.ts`, `node scripts/test-fixed-asset-service.mjs`: **PASS**, befintliga ekonomiska gränser och tjänstekontrakt.
- `node scripts/test-fixed-asset-panel.mjs`: **PASS** i befintlig lokal Chromium utanför sandbox; syntetisk transport, alla browseranrop lokalt fångade. Befintliga inköpsprov plus tydlig 2027-orsak, dolt köp, separat nätfel och fungerande återförsök utan bokning. Mobilbild granskad för läsbarhet; produktägarens visuella acceptans återstår.
- `npm run typecheck`, riktad ESLint för de två ändrade produktfilerna samt `git diff --check`: **PASS**. Ingen dependency-/Next-API-ändring; ingen build eller full regression behövdes för avgränsningen.

Slutliga ekonomiska resultat: [economic.json](economic.json). Kopia av råa
lokala resultat finns i `coverage/kan158/economic.json`. Skrivfria driftbevis:
[Staging](live-fzxqiqenqjzhlyxxpvhg.json), [Production](live-wbaxmuvudpnkvuliicuy.json).
Sju berörda funktionsdefinitioner matchar rått mellan lokal testdatabas och
båda driftmiljöerna. Regelhämtarens live-definition, RLS/grants och relevanta
villkor/index/policyer lästes före rättningen; ingen funktion ändras.

## Miljö och tydliga begränsningar

Enda DB-skrivmål var befintlig disponibel `sololedger_kan153_9c_20261229_0c4b6c76`,
127.0.0.1:5432, PG17, OID 116922, postgres och exakt tidigare markör.
Auditens `local.mjs` kontrollerar identiteten varje anslutning. Alla nya
regel-/användar-/bokföringsrader låg i **ROLLBACK-transaktioner**. 2025/2026
fixturer hämtades enbart ur ursprunglig INSERT; ingen gammal migration
omspelades. Nya migrationens INSERT provades inom dessa transaktioner;
ingen bestående installation eller migrationshistorik skrevs. Före/efter:
0 regler, 0 inventarier, 26 journalrader och identiska berörda funktioner.

De första provförsöken hade fel i testupplägget (preview med försöksnyckel,
oförenlig momsfri profil och därefter arrayutläsning); de rättades inom GO.
Årsavskrivningens granskade bekräftelse har en avsiktlig exklusiv transaktionsgräns
och kan inte köras efter köp i samma rollback-transaktion. Slutprovet använder
därför den befintliga stödda signatur-/beloppskontrollerade årsbekräftelsen,
plus verklig ny årsgranskningsplan. Den granskade bekräftelsens oförändrade
livscykel/samtidighet återanvänds från [5W](../KAN-153-5W/README.md) och
[9C.2](../KAN-153-9C2/README.md); ny separat-transaktionsprovning eller
hosted Auth/HTTP-paritet påstås inte. Ingen produktspärr ändrades för proven.

## Integritet och nästa steg

Två ändrade produktfiler: `src/lib/fixedAssets.ts` (ren feltextshjälpare) och
`src/components/FixedAssetsPanel.tsx` (använder hjälparen). En ny migration
enligt ovan. Teständringar i `scripts/test-fixed-asset-panel.mjs`, nytt
`scripts/test-kan158-inventory.mjs`; övrigt är detta granskningsunderlag,
förberedelseverktyg samt Architecture/administrativ PROJECT_STATE.

Permanent referens 2ef5b15 och KAN-122/124/145 är oförändrade; alla 99 gamla
migrationer är bevarade. Registret är tomt. Ordinarie kontroll **ska neka** de
nya produktbytesen. `prepare-candidate.mjs` förbereder/verifierar bara V3,
inklusive hela stöd-/migrationsinventeringen och detta beslutsunderlag; det
skriver inget godkännande. Manifestförberedelse är inte kandidat-PASS.

Nästa kontrollpunkt är projektledarens granskning av lokalt resultat och exakt
V3-förslag enligt [PRODUCT-INTEGRITY.md](../../PRODUCT-INTEGRITY.md), punkt
4: "Projektledaren godkänner exakt manifesthash, lokal omfattning och
giltighetstid". Därefter kan verklig kandidatgrind verifieras inom godkänt
tidsfönster. Ny permanent referens kräver sitt exakta referensbeslut. Fortsätt
i **samma chatt**. Staging-publicering och hosted migration kräver sedan
uttryckligt godkännande för exakt kandidat och operation; Production separat.
Ingen Jira-slutövergång, push, deployment, Kontrollcenterändring eller ändring
av verkliga kunduppgifter är utförd eller föreslagen som del av detta lokala GO.
