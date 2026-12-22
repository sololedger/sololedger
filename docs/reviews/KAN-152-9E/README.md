# KAN-152 – 9E Production PASS inom godkänd omfattning

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller. Projektledaren godkände 9D och produktägarens praktiska Staging-acceptans **8/8 PASS** samt gav uttryckligt Production-GO. Ingen ytterligare produktimplementation ingick.

## Publicerad release

- **Commit:** `68989a7b24f1281918f6da3e6101b1f6824292c4`.
- **Deployment:** `dpl_GTnZB3XCvXfbtun1ZENeCjji13iS`, **READY**.
- **Production:** https://sololedger.vercel.app/.
- **Git-träd:** `00db5f4241c2203fbab8d83b456ed1a7c93e892d`.
- Föräldrar: tidigare main `6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e` och godkänd Staging `e63097fb2d6ba40d85eeb97555bf9b2fd97d47b6`.

Releasecommiten skiljer från Staging för att bevara Production-specifika workflows och målbranchens övriga innehåll. Endast de tidigare godkända 83 sökvägarna överlagrades med Staging-bytes. Hela .github-trädet är byteidentiskt med tidigare main. Npm-auditens schema/PR-trigger och den manuella isolerade KAN-126-triggern bevarades; pushen startade inget databasjobb. Git-integrationen startade det vanliga Production-bygget, ingen manuell deployment/promote eller miljöändring gjordes.

Vercel bekräftade rätt projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team `team_0Mrj7LMvSEfpbV8y5juQ5IiL`/sololedger1, repo 1244768485, Git-branch main, exakt commit och Production-miljö. De tre tidigare Production-aliasen flyttades automatiskt till nya deploymenten. Alla andra alias bevarades, särskilt fasta Staging-adressen på `dpl_D96DBE3YDcX5GSPf1kWqw55kBhcd`. Remote Staging ligger fortsatt på `e63097fb…`.

## Backup och återställningsberedskap

Senaste listade schemakörning i privata `sololedger/sololedger-backup` på verifierad main `4e0db835cbdda81c73e63212a5500203b361697f`:

- [Körning 51015132845](https://github.com/sololedger/sololedger-backup/actions/runs/51015132845), nummer 37, första försöket, **success**.
- **2026-12-22 08:51:09–08:52:53 UTC** enligt körningsmetadata; insamlingen ligger inom detta tidsfönster. Körningsstarten är inte en exakt snapshot-tid.
- Steget **Capture, encrypt and verify exact B2 version** och övervakningsstegen PASS.
- Runnerns sanerade kvitto **VERIFIED**, retention **DISABLED**, krypterat arkiv **5 393 486 byte**, SHA-256 `e499c4927c1dcae3d378f5218ae519c693459edeac289c61a530416c6b3b0ee5`.
- Exakt B2-objekt/version och kvitto bevarat i lokala `coverage/kan152-final/9E/backup.json`. Runnern returnerar först efter versionsbunden arkiv- och kvittoläsning. Ingen ny backup, dekryptering, återställning, B2-ändring eller monitorping startades i 9E.

Underlaget bedömdes tillräckligt för denna kodrelease utan databas-/migrationsändring. Tidigare godkända tekniska DB/Auth/Storage-återställningen från 15 november återanvänds enligt PROJECT_ARCHIVE.md. Full sammanhängande appåterställning, oberoende reservåtkomst och uppmätt full återställningstid är fortsatt pausade inom KAN-126; grön backup är inte slutacceptans av dessa delar. GitHub-schemaläggningsförseningar kvarstår som dokumenterad risk.

**Kod-/deploymentåterställningspunkt:** tidigare main `6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e`, Vercel `dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF`, READY och dåvarande Production-alias verifierade före publicering. Commits och tidigare deployment finns kvar; tidigare main är direkt förälder till releasen. Ingen schemaändring behöver återställas för denna release. Ingen rollback är utförd eller automatiskt förberedd att köras utan separat beslut.

## Verifieringsresultat

| Kontroll | Resultat |
| --- | --- |
| Alla 358 skyddade filer | PASS före release och slutkontroll efter push med samma ordinarie verifierare över exakta Git-trädet |
| Permanent referens och migrationsspärrar | PASS, KAN-122/124/145 bevarade |
| Godkännanderegister | Tomt `{}`, ingen kandidataktivering eller referensövergång |
| Bundna kontroll-/test-/fixturkällor | 217 källor och två kompletterande indata identiska med Staging |
| READY/commit/projekt/team/Production-alias | PASS |
| Publik klient/Supabase | PASS, enbart `wbaxmuvudpnkvuliicuy.supabase.co`, Staging-ref saknas |
| Verklig fontleverans | PASS, Geist/Geist Mono självhystade WOFF2, HTTP 200/font/woff2, utan mock |
| Utloggad responsivitet | PASS 390/768/1440 px, inga JavaScriptfel, externa browseranrop eller horisontell överrinning |
| Publika röktester | **3/3 PASS**, ursprungliga assertions i `tests/e2e/public-auth.spec.ts` oförändrade |
| Miljömetadata | Identiska ID/namn/typ/mål/ändringstider före/efter |
| Lokal slutverifiering och Staging-acceptans | 113/113 respektive 8/8 återanvända; ingen ny full regression |

Permanent referens **74af580db7f8367848c71a8c220d64c52e65fc0c**, manifest **c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3**. Aktiv checkout också PASS. Efter browserproven var enda spårade arbetsdiffen PROJECT_STATE.md och index tomt; inga skyddade arbetsfiler ändrades. Den publicerade commitidentiteten binder deploymenten till de 358 källfilerna; serverkällor laddades inte ned från drift.

Browserproven hade nya isolerade utloggade kontexter och tillät bara GET/HEAD på Production-origin. Externa/Supabase-anrop och WebSockets blockerades. Inga formulär skickades, inga mejl, betalningar, bokförings-/databasskrivningar eller kunddata användes. Trace/video/skärmbilder avstängda. Ny unik output bevarar äldre testartefakter.

## Begränsningar och bevarat läge

- Befintlig Stripe-begränsning i Preview/Staging är oförändrad: de tre Stripe-variablerna saknas där. Production har fortsatt sina befintliga Stripe-variabelnamn/mål; hemliga värden eller test/live-läge har inte inspekterats. **Checkout, kundportal och webhookkedja är ej verifierade.** Inga Stripe-anrop eller betalningar genomfördes.
- Produktions-Supabase-URL är känsligt markerad i Vercel. Första lokala preflighten kunde därför inte tolka något visat URL-värde; den etablerade läsande kontrollen av faktisk publik klient användes i stället. Inga skyddade nyckelvärden lästes eller inställningar ändrades.
- Full TypeScript och tidigare produktbuild återanvänds; aktuell Vercel-produktbuild nådde READY. Känd produktlintbaslinje **24 fel/två varningar** och accepterad historisk förlust av genererade testartefakter kvarstår. Ingen ny live Auth/RPC/RLS- eller full återställningsverifiering påstås.
- Staging, Kontrollcenter, kunddata och tidigare arbetsbrancher/checkpoints/provartefakter bevarade. Ingen databas-/migrations-/Jira-ändring. Lokal main uppdaterad till publicerad release. Aktiv branch `codex/KAN-152-invoices`/HEAD `ef393dee8b0898d6ef15f48d830e6532b2fc2d8e` bevarad. Ny lokal `codex/KAN-152-production-candidate` håller releasecommiten.
- Rapport och PROJECT_STATE.md är lokala okommitterade dokument; inga extra dokumentationspushar efter releasen. Samlade kvitton lokalt i `coverage/kan152-final/9E/`: backup, preflight, integration, deployment/alias, publik klient, font/layout, final integritet och 3/3 smoke. Unikt browseroutput `coverage/kan152-final/9E-smoke-1797947291021/`.
- **0 extra manuella godkännandeförfrågningar; 13 tekniska exekveringsförfrågningar.**

## Förberedd praktisk Production-kontroll

Produktägaren granskar [Production](https://sololedger.vercel.app/) på dator och mobil:

1. Kontrollera logotyp, fonter, inloggningsvy och återställningsvy utan att skicka återställningsmejl.
2. Vid vanlig manuell inloggning: granska navigation/årval samt Fakturor, Moms och Inventarier. Öppna/stäng sektioner och kontrollera läsbarhet, utkast och spärrförklaringar; ingen bokföring, betalning, stängning eller deklarationsmarkering.
3. Granska Profil, betalningskort, Bokslutsskulder och Premium-presentation utan att spara eller öppna betalflöden.
4. Öppna SIE-dialog och välj **Avbryt**; ingen import/ångring. Ingen adminradering eller annan kunddataändring.
5. Rapportera vy, skärmstorlek och konkret avvikelse; logga ut efter kontrollen.

**Inväntar praktisk Production-acceptans och separat GO. Ingen Jira-status eller ytterligare publicering görs automatiskt.**
