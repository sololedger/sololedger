# KAN-152 – 9D.2 Staging-publicering PASS inom godkänd omfattning

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitlig bokföring, spårbarhet och användarisolering för Jessika. Projektledaren godkände 9D.1 och fortsatt publicering av exakt integrationscommit med oförändrad miljö. Stripe-begränsningen är accepterad; ingen fungerande Sandbox-integration påstås.

## Publicerad kandidat

- Commit **e63097fb2d6ba40d85eeb97555bf9b2fd97d47b6**, pushad endast till `staging`, utan force eller ytterligare implementation.
- Vercel **dpl_D96DBE3YDcX5GSPf1kWqw55kBhcd**, **READY**, Git Preview från rätt repo 1244768485, branch staging, team `team_0Mrj7LMvSEfpbV8y5juQ5IiL`/sololedger1 och projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`.
- [Fast Staging-länk](https://sololedger-git-staging-sololedger1.vercel.app/), [unik Preview](https://sololedger-6jahc8d7n-sololedger1.vercel.app/).
- Ordinarie `verify-staging-alias.mjs` flyttade fasta aliaset från `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e` till den godkända deploymenten. Före/efter verifierades alla alias; endast fasta Staging-aliaset ändrades. Efterföljande omkontroller gav `changed: false`. Levererad JavaScript på alias och unik Preview identisk och innehåller enbart rätt Supabase-mål `fzxqiqenqjzhlyxxpvhg.supabase.co`.

## Verifiering

| Kontroll | Resultat |
| --- | --- |
| Exakt integrationscommit och permanent referens före/efter | PASS, samtliga 358 skyddade filer via samma ordinarie verifierare över Git-trädet |
| Migrationsspärrar och tomt godkännanderegister | PASS, KAN-122/124/145 bevarade, `{}`, ingen aktivering |
| Vercel READY/commit/Preview/projekt/team/alias | PASS |
| Oförändrad miljökonfiguration | PASS, namn/ID/typ/mål/ändringstid identiska med 9D, inga staging-specifika tillägg |
| Verklig fontleverans | PASS, Geist och Geist Mono laddade från egna WOFF2-resurser, HTTP 200/font/woff2, utan fontmock |
| Utloggad responsivitet | PASS 390/768/1440 px, ingen horisontell överrinning eller JavaScriptfel |
| Befintlig publik Playwright-spec | PASS 3/3, ursprungliga assertions oförändrade |
| Tidigare slutregression | 113/113 återanvända inom oförändrad giltighet, ingen ny full regression |

Permanent referens **74af580db7f8367848c71a8c220d64c52e65fc0c**, manifest **c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3**. Aktiv checkout passerar också samma integritetskontroll. Vercels exakta Git-commit knyter den publicerade kandidaten till de 358 kontrollerade källfilerna; detta är ingen separat nedladdning av serverkällor från drift.

Playwright tillät endast GET/HEAD på fasta Staging-origin; externa nätanrop, Supabase och WebSockets blockerades. Kortlivad OIDC användes endast i originbunden header och lagrades/visades inte. Inga inloggningsförsök, mejl, kunddata, databasändringar, betalningar, spårinspelningar eller skärmbilder. Första lokala harnesskontrollen stannade vid Vercels injicerade `vercel.live` GET för Preview-toolbar. En begränsad diagnos fastställde detta; toolbar förblev blockerad. Inget produktfel eller behov av produktändring påvisades. Originalspecens assertions ändrades inte.

## Kvarstående begränsningar och bevarat läge

`STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` och `STRIPE_WEBHOOK_SECRET` saknas fortsatt i Preview/staging. **Checkout, kundportal och webhookkedja är ej verifierade.** Sparad tidigare Staging-deploymentmetadata från KAN-114/106 visar samma avsaknad; KAN-144 dokumenterar accepterad Stripe-testbegränsning och KAN-48 kontrollerade fel i okonfigurerad miljö. Stripe-server/API/Auth/abonnemangsgränser oförändrade jämfört med tidigare Staging. Ingen Stripe-konfiguration har ändrats och ingen Production-nyckel använts som ersättning.

Ingen ny live Auth/RPC/RLS-verifiering ingick. Tidigare full TypeScript/build och verklig lokal fontbuild återanvänds; aktuell Vercel-produktbuild nådde READY. Känd lintbaslinje 24 fel/två varningar samt accepterad historisk förlust av genererade testartefakter kvarstår. Praktisk inloggad visuell Staging-acceptans återstår.

Production/main förblir **6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e**, deployment **dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF** och alla övriga alias oförändrade. Aktiv branch `codex/KAN-152-invoices`/HEAD `ef393dee8b0898d6ef15f48d830e6532b2fc2d8e`, kandidatbranch och tidigare checkpoints/provartefakter bevarade. Ingen produkt-, miljö-, databas-, Jira- eller Kontrollcenterändring. Rapport/status är lokala okommitterade dokument; ingen extra publiceringscommit.

Kvitton lokalt i `coverage/kan152-final/9D2/`: deployment, oförändrad miljömetadata, aliasverifiering, font/layout, 3/3 smoke-logg och samlat verifieringskvitto. Slutlig integritet i `coverage/kan152-final/9D/integration-integrity.json`. Unikt smoke-output i `coverage/kan152-final/9D2-smoke-1797945579958/`; äldre resultat rensades inte. **0 extra manuella godkännandeförfrågningar; 10 tekniska exekveringsförfrågningar.**

## Praktisk acceptans för produktägaren

Använd [fasta Staging-adressen](https://sololedger-git-staging-sololedger1.vercel.app/) med ett dedikerat syntetiskt testkonto. Ange inloggningen direkt i webbläsaren.

1. **Dator och mobil:** granska logotyp, rubriker, årval och navigation; kontrollera att inget klipps.
2. **Fakturor och Moms:** öppna/stäng formulär och detaljer; kontrollera bevarade utkast, grå spärrade knappar och förklaringar. Ingen bokföring, periodstängning eller deklarationsmarkering.
3. **Inventarier:** granska kortens symmetri, register och historik. Öppna avslutsdialog endast för syntetisk inventarie och välj **Avbryt**.
4. **Profil och SIE:** granska betalningskort/separata sparåtgärder. Öppna SIE-dialog och avbryt; ingen import, ångring eller sparad inställningsändring.
5. **Admin och Premium:** granska presentation med rätt syntetiska behörigheter. Ingen radering, checkout, kundportal, betalning eller kontoändring. Avsluta eventuell adminsession med utloggning.

Rapportera vy, skärmstorlek och konkret avvikelse. Tidigare accepterade designer och tester återöppnas inte utan konkret anledning. **Inväntar produktägaracceptans och separat GO; ingen Production-publicering är godkänd.**
