# KAN-152 – 9D Staging-integration; publicering stoppad före push

**PARTIAL. Lokal integration klar; ingen ny deployment.** Det uttryckliga releasekravet på korrekt Stripe Sandbox-konfiguration är inte uppfyllt. Preview/staging saknar **STRIPE_SECRET_KEY, STRIPE_PRICE_ID och STRIPE_WEBHOOK_SECRET**. Inga nyckelvärden har hämtats eller kopierats och inga miljöinställningar har ändrats. Fortsatt publicering inväntar beslut om dessa inställningar; Production-värden används inte som ersättning.

Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller. Projektledaren har godkänt 9C med PASS och gett 9D-GO för Staging-integration/publicering, med bevarade miljöskydd och utan Production-/DB-/Jira-ändringar.

## Exakt lokal integrationskandidat

- Branch: `codex/KAN-152-staging-candidate`.
- Lokal commit: **`e63097fb2d6ba40d85eeb97555bf9b2fd97d47b6`**.
- Träd: `5cdc8afa1ba141b7ae5bc61a6710e7402147086d`.
- Föräldrar: befintlig Staging `9b297ebbb7089396745d2f58b35de7f4ea137501` och godkänd arbetscheckpoint `ef393dee8b0898d6ef15f48d830e6532b2fc2d8e`.
- Permanent produktreferens **`74af580db7f8367848c71a8c220d64c52e65fc0c`** är nåbar i historiken. Skyddat manifest är fortsatt `c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3`, **358 filer**.

Aktuella fjärrrefs lästes och hämtades: Staging/main var oförändrade mot 9C. Staging är anfader till arbetsbasen; inga oväntade Git-konflikter hittades. Ett separat temporärt Git-index användes för att lägga enbart de 83 godkända ändrade sökvägarna över Staging-trädet. Två dokumenterade ärvda main-workflowfiler förs inte över. Hela Stagings .github-träd bevaras. Alla skyddade produktfiler, 217 kanoniska kontroll-/test-/fixturkällor och två kompletterande testindata motsvarar den godkända checkpointens Git-bytes.

Samma ordinarie permanenta verifierare har provat det exakta integrationsträdet: **PASS**, inklusive migrationspinnar. Den aktiva arbetsbranchen/checkpointen, verkliga Git-indexet, main och alla tidigare lokala brancher/checkpoints bevarades; ingen arbetskopia skapades eller togs bort. Registret är tomt. Ingen kandidataktivering, ny full regression eller produktimplementation.

## Verifierad befintlig miljö

Vercel-anslutningarna kunde inte nå teamet (404/403). Befintlig autentiserad CLI användes som etablerad fallback med explicit scope. Live metadata bekräftar projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / sololedger1, GitHub-repo 1244768485 och main som Production-branch.

Global Preview har fyra variabler: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY och NEXT_PUBLIC_SITE_URL. En separat branchfiltrerad metadataförfrågan visar inga staging-specifika tillägg. Därmed saknas de tre angivna Stripe-variablerna även för staging. Ingen dekryptering begärdes vid metadatajämförelsen. Endast de två publika URL-värdena lästes separat:

- Supabase: `https://fzxqiqenqjzhlyxxpvhg.supabase.co/` – korrekt Staging-mål.
- Site URL: `https://sololedger-git-staging-sololedger1.vercel.app/` – korrekt fast Staging-adress.

Server-/anon-/Stripe-nyckelvärden har inte hämtats eller inspekterats. Närvaro av servervariabel är verifierad; dess innehåll eller live RPC/Auth-paritet påstås inte verifierat. Ingen offlinefontmock är konfigurerad för Preview.

## Deployment och alias – fortfarande föregående version

**Ingen ny commit pushad, ingen ny deployment startad och inget alias ändrat.** Nuvarande befintliga Staging-deployment är `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e`, READY från commit `9b297ebbb7089396745d2f58b35de7f4ea137501`, korrekt repo/branch/projekt/team. [Staging-länken](https://sololedger-git-staging-sololedger1.vercel.app/) visar alltså fortfarande föregående designversion.

Production-deploymenten är vid läsande kontroll fortsatt `dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF` på `6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e`. Aliasmetadata är sparad lokalt; inga aliases eller Production-inställningar har ändrats.

Verifiering av **ny** deployment READY/commit/alias, faktisk Supabase-klient, verklig fontleverans och riktad publik smoke är **inte utförd**, eftersom publiceringen stoppats före push. 9C:s riktade verkliga fontbuild/-leverans och de 113 godkända lokala planstegen återanvänds inom oförändrad giltighet, men ersätter inte dessa framtida deploymentkontroller.

## Nästa beslut och praktisk acceptans

För fortsatt publicering behövs verifierad Stripe Sandbox-konfiguration för Preview/staging, därefter fortsatt GO för exakt integrationskandidat och deploymentkontroller. Ange hemligheter direkt i behörig Vercel-konfiguration; de ska inte klistras in i chatten eller hämtas från Production. Ingen sådan konfigurationsändring är gjord här. Om annan verifieringsomfattning önskas, exempelvis avstängda betalflöden, behöver projektledaren uttryckligen besluta det innan releasekravet ändras.

[Kort planerat acceptanstest](ACCEPTANCE.md) är förberett och ska användas först efter en ny verifierad deployment, med syntetiskt Staging-konto och utan ekonomiska/admin-/betalningsskrivningar.

Lokala metadata-/integritets-/integrationskvitton finns under git-ignorerad `coverage/kan152-final/9D/`. Alla 232 tidigare lokala provartefakter och checkpoints är bevarade. Integrationsdiffen innehåller endast den granskade omfattningen, inga provutdata eller env-/authfiler. **Extra projektledarfrågor: 0; tekniska exekveringsförfrågningar: 6.** Ingen Production-publicering, DB-ändring, migration, verklig betalning eller Jira-ändring. Kontrollcenter orört. **Inväntar separat GO.**
