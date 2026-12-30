# KAN-153 2D – lokal admin-delete-v1

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitlig bokföring för Jessika år efter år; korrekthet, spårbarhet och användarisolering först. **Osäker → SoloLedger gissar inte.**

## Faktisk leveransstatus

**PARTIAL.** Den avgränsade lokala implementationen och riktade prov nedan är klara. Fullständig konkurrens mellan två committade transaktioner, verklig commit/crash-beständighet och hosted Auth/Storage/PostgREST-paritet är inte verifierade. Inget publiceringsgodkännande följer. KAN-127 är fortsatt pausat.

- 2A:s klientdel och visuella acceptans samt 2B/2C:s analys/kontrakt är godkända enligt projektledarens GO i sessionen. Det nya statusområdet i 2D har inte separat visuellt accepterats av Pontus.
- Branch `codex/KAN-153-admin-delete-safety`; HEAD fortsatt `e714b5bab647080ae79597deb29ac45347efef02`. Alla ändringar är okommitterade.
- Endast ny migration `20261222144535_kan153_admin_delete_protocol.sql`. Inga tidigare migrationsfiler ändrade. Filen skapades med officiell CLI `migration new`.
- Ny migration är **inte beständigt installerad**, lokalt eller hosted. Schema, fixtures och provaktivering kördes enbart i en återställd rollback-transaktion.
- Inga verkliga raderingar eller Stripe/Storage/Auth-skrivningar. Staging, Production och Kontrollcenter oförändrade. Production-definitionernas preimages kontrollerades läsande; inga live-rader användes som fixtures.

## Implementation och kontrakt

`admin-delete-v1` accepterar uttryckligen `preview`, `confirm` och `status`. Äldre destruktiva anrop, saknad version och den gamla RPC-ingången nekas. Edge verifierar användaren med Auth och adminroll server-side; DB-funktionerna kontrollerar adminrollen igen. Eget konto och adminmål nekas. Klientens angivna actor ignoreras; Edge skickar den verifierade identiteten.

Migrationen skapar `admin_deletion_operations` och `admin_deletion_settings` (verkställighet **false** som standard), ett unikt index för ett reserverat/pågående/oklart försök per mål samt smala protokollfunktioner. Ingen klient kan aktivera verkställighet.

- Granskning: admin-/mål-ID, e-post, revision, alla 33 räknare, innehållsavtryck, intern Stripe-referens och två minuters serverstyrd giltighet. En enda SQL-fråga läser innehållet i de 31 berörda användartabellerna, profil och Storage-metadata. Deterministiskt ordnad JSONB binds med PostgreSQL:s SHA-256. Ändrat innehåll upptäcks även vid samma antal rader. Filbytes eller externt Stripe-tillstånd ingår inte i denna DB-ögonblicksbild.
- Saknade, extra, negativa, fraktionella, icke-numeriska eller osäkert stora räknarvärden nekas. DB CHECK säkerställer fullständiga lagrade räknare; klienten visar okända inkompletta svar som Okänt och spärrar.
- Reservation: befintligt exklusivt mållås, låst operationsrad, aktuell admin/målroll, revision/giltighet/innehåll och konkurrerande blockerande operation kontrolleras. Endast en ny reservation lämnar verkställighetsrätt. Ett förlorat reservationssvar får aldrig återförsökas till en ny verkställighet.
- Tillstånd: `previewed`, `rejected`, `expired`, `reserved`, `executing`, `needs_review`, `succeeded`. Ingen generell statussetter, återstart, övertagning, upplåsning eller gallring finns. Timeout ändrar inte spärren till något upplåst tillstånd.
- Ordning: Stripe → Storage före DB → DB → DB-restkontroll → Storage efter DB → Auth. Beständig avsiktsmarkör sparas före varje externt steg och bekräftelse efter steget. DB-steget och dess raderingskvitto är samma transaktion.
- Den tidigare, verifierade `delete_user_data_atomic(uuid)` bevaras som owner-only `admin_delete_core_v1`. Inre ekonomiska/livscykelkontroller och årslåsskydd ändras inte. Den gamla publika signaturen nekas. Den nya skyddade DB-ingången kräver rätt operation, intern körningsidentitet och stegordning.
- `succeeded` kräver fas 6, samtliga kvitton, ingen väntande stegmarkör samt noll DB-/Storage-metadatarester och ingen kvarvarande Auth-rad. Ett externt svar ensamt räcker inte. Kontrollerna är tidsbundna; de är inte ett skrivstopp mot senare ändringar.

RLS är aktivt på båda nya tabellerna utan klientpolicy. Direkt tabellåtkomst återkallas från PUBLIC/anon/authenticated/service_role; service_role får bara EXECUTE på de smala yttre funktionerna. Hjälpare/core saknar dessa grants. Effektiva standardrollsrättigheter provas inklusive PUBLIC-arv. Inga Kontrollcenter-funktioner eller grants ändras.

Operationsposten har avsiktligt ingen FK/kaskad till profil/Auth och ingår inte bland de 33 användardatakategorierna. Ett minimalt administrativt kvitto överlever målraderingen. Ingen rå bokföring, fil, token eller autentiseringshemlighet sparas där; endast identitet, räknare/avtryck, intern abonnemangsreferens, tider och steg-/resultatmetadata. Dialogen upplyser om kvittot. Ingen automatisk retention/gallring införs; framtida retention kräver beslut.

## Klientintegration och bevarande av 2A

Admin-vyn använder serverns operations-ID/revision, visar utgången/ändrad granskning, blockerande operationer och bekräftad framgång och läser status utan att återstarta. Statuslistan innehåller pågående/oklara och slutförda operationer även när målprofilen saknas. Läsfel spärrar åtgärder. Vid förlorat svar läses operationens serverstatus.

2A:s sekvens-/identitetskontroll, 33 etiketter, Okänt, giltighet, Avbryt-fokus, väntespärr, dubbelbekräftelse och skydd efter unmount bevaras eller ersätts av starkare serverbindning. CSS/dialogkomponenten är oförändrad. Ett nytt statusområde använder befintliga klasser.

Exakta 2A-källkopior finns i `coverage/kan153-2D/preserved-2A/`. Tidigare underlag under `coverage/kan153-admin/` och samtliga 232 avsiktligt ospårade KAN-152-artefakter är bevarade. Inga brancher/worktrees har tagits bort eller skapats i 2D.

De befintliga Admin-provingångarna pekar nu på motsvarande aktuella protokollprov; de ska inte längre prova ett pensionerat HTTP-kontrakt. De gamla provkällorna är bevarade i ovanstående kopior/Git där tillämpligt. Ingen ekonomisk testförväntan eller säkerhetskontroll har ändrats för att få PASS.

## Verifiering och bevisgränser

Verifierad lokal databas: `sololedger_kan117_recovery_20261027`, **127.0.0.1:5432**, PostgreSQL 17, **OID 69031**, markör `KAN117 recovery synthetic only 168702b9-8608-4e93-b30d-4fbc93490ff2`. Identitets-/isoleringsguard används på samma fasta anslutning före SQL. Passfil används av psql utan att dess innehåll läses, skrivs ut, kopieras eller hashas.

**Ett manuellt sakgodkännande** begärdes och erhölls: befintlig KAN-128-förutsättning med syntetisk Storage-metadata fick sättas upp före nya migrationen, endast inom en transaktion som alltid rullas tillbaka. Exekveringsgränser hanterades därutöver av verktygen. Ingen ny databas skapades, ingen gammal fixture rensades och inga globala roller/lösenord/serverinställningar ändrades.

| Prov | Resultat och omfattning |
| --- | --- |
| `test-kan153-local.mjs` | **17 grupper PASS**. Verklig PostgreSQL och verkligt protokollflöde med ersatta externa tjänster: fullständiga räknare, samma antal/ändrat innehåll, giltighet, roll-/ACL-/legacyavslag, konkurrerande admins, dubbla anrop, förlorade svar kring varje steg, processbortfall före felmarkering, atomiskt DB-kvitto, rollback vid kvittofel, Auth-rest, otillåtna statusövergångar och status efter borttagen profil/Auth. |
| Konkurrens | Två samtidiga API-anrop adjudiceras i en gemensam rollback-session. En separat backend provas mot det verkliga mållåset och nekas av lock timeout. **Detta är inte ett fullständigt kapplöpningsprov mellan två committade reservationstransaktioner.** |
| Bokföring/isolation | Befintlig spärr mot byte från bokföringslås till radering inom samma transaktion är verifierat kvar. Annan syntetisk användares två journalrader/transaktion bevaras vid målraderingen. Ett nytt komplett prov av radering av redan committad journalhistorik ingår inte i rollback-miljön; oförändrat core-underlag återanvänds. |
| Beständighet | Kvitton/status läses över separata simulerade HTTP-anrop; DB-radering/kvitto bekräftas eller rullas tillbaka tillsammans. Ingen riktig Postgres-/Edge-crash över en committad operation eller full browser→PostgREST→DB-kedja påstås verifierad. |
| `test-kan153-edge.mjs` | **10 scenarier PASS** med verklig Edge-ingång/handler och mockade SDK:er: normalt flöde, saknad Auth, vanlig användare, legacy, fel Stripe-status, saknad Storage-lista, Storage-/Auth-fel, kvarvarande Auth och saknad Stripe-konfiguration. Ingen nätverksåtkomst. |
| `test-kan153-browser.mjs` | **8 grupper PASS**: faktisk Admin-komponent, 320/768/1024/1440, alla 33 etiketter, säkert fokus/Enter/Escape/Tab, dubbelbekräftelse, nya granskningsbesked, status efter reload och saknad profil, förlorat framgångssvar, sena svar, gamla callbacks/utgången tid och unmount under sessionsväntan. Noll externa anrop och browserfel. |
| Statiskt | App-TypeScript, separat TypeScript för handlern, riktad ESLint, räknar-/kontraktsprov och `git diff --check` PASS. Deno/CDN-distributionen är inte hosted-provade. |
| Integritet/full regression | Ordinarie integritetskontroll **nekar kandidaten som väntat** (nya/ändrade skyddade filer). Inga pinnar, migrationslås eller godkännanderegister ändrade. Ingen kandidataktivering, full regression, build eller In Review-flytt. SQL-kandidaten kräver separat granskning enligt befintliga migrations-/integritetsregler; ingen genväg införs. |

Slutligt DB-underlag: `coverage/kan153-2D/2026-12-22T15-11-42-181Z/result.json`. Browserunderlag: `coverage/kan153-2D/browser-2026-12-22T15-09-05-209Z/result.json` och skärmbilder. Alla tidigare körningskataloger bevaras. Första fixtureförsöket behövde anpassas till befintlig Auth-trigger; browserprovens testklocka/unmount-väntan korrigerades. KAN-75:s spärr kring journalfixture kringgicks inte. Slutresultaten ovan är de giltiga.

Efter proven: `storage` och nya operationstabellen saknas åter lokalt; originalfunktionens definition och Auth-antal matchar före. Ingen ny beständig lokal migration registrerades.

## Berörda filer

- Ny migration: `supabase/migrations/20261222144535_kan153_admin_delete_protocol.sql`.
- Server: ändrad `supabase/functions/delete-user/index.ts`; ny `supabase/functions/delete-user/protocol.ts`.
- Klient: ändrad `src/components/AdminPanel.tsx`; ny `src/lib/adminDeleteProtocol.ts`. 2A:s räknarbibliotek är oförändrat under 2D.
- Prov/preview: nya `scripts/test-kan153-local.mjs`, `scripts/test-kan153-edge.mjs`, `scripts/test-kan153-browser.mjs`, `scripts/preview-kan153-protocol.mjs`, `tests/fixtures/adminDeleteProtocol.mjs`; aktuella Admin-provingångar/kontraktsprov uppdaterade.
- Dokumentation: denna rapport och `PROJECT_STATE.md`. Tidigare 2A-filer och övrigt arbete kvarstår som okommitterat underlag.

## KAN-127, publicering och nästa beslut

Ingen skrivfrysning för alla DB-/Storage-/webhookvägar, kompensation, automatisk återupptagning eller upplåsning är implementerad. Storage kan fortfarande påverkas före ett senare DB-avslag; samtidiga ändringar efter reservation kan inte uteslutas. Lika DB-avtryck garanterar inte oförändrade externa filbytes/Stripe-tillstånd. Befintliga årslås, historik och journalregler ändras inte. KAN-127 förblir pausat; olösta operationer ska stå spärrade tills separat granskning/beslut.

Framtida publicering måste ske server-side fail-closed: verifierat ingressstopp/dränering av äldre Edge-körningar → transaktionell granskad migration med verkställighet avstängd → nytt Edge-protokoll → ny klient → verifiering → separat aktiverings-GO. En gammal pågående Edge-körning kan annars fortfarande hinna påverka Stripe/Storage före nekad gammal RPC. Enbart frontendunderhåll är otillräckligt. Återställning ska stänga radering och bevara kvitton, aldrig återinföra den gamla oskyddade vägen.

[Lokal syntetisk 2D-förhandsgranskning](http://127.0.0.1:3164/). Körs med `node scripts/preview-kan153-protocol.mjs`. Bara 127.0.0.1; CSP blockerar externa anslutningar. Syntetiska tillstånd sparas i provsidans lokala browserlagring för reload-demonstration; det är **inte** en ersättning för DB-beständighetsprovet. Tidigare 2A-preview på 3163 bevaras.

Nästa steg: projektledargranskning av SQL/serverkontrakt/klientdiff och Pontus visuella granskning av statusområdet. Därefter separat beslut om återstående committade isolerade konkurrens-/crashprov och exakt integritetsförfarande. Ingen ytterligare implementering, kandidataktivering, commit eller publicering följer automatiskt.
