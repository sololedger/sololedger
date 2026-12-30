# KAN-114 / KAN-106 – 2A checkpoint och Staging

**PASS: Staging publicerad och tekniskt verifierad; praktisk produktägaracceptans återstår.** Produktmålet och prioriteringarna i AGENTS.md gäller: tillförlitlig bokföring, spårbarhet och användarisolering för Jessika går först. Lokal funktionell verifiering 112/112 inklusive 106/106 regression är godkänd; känd lintbaslinje accepterad. Praktisk Staging-acceptans återstår.

## Lokal checkpoint och permanent integritetsreferens

Produktcheckpoint: `ba24113c5e5794f3b42de317cd828a0383221d50`, från verifierad bas `56396362634522359fc10c76c3f856d48578ef0c`. Den innehåller enbart godkända produkt-/teständringar och lokala verifieringsunderlag. Slutmanifestet `e955afa8a60408c57f730f2dac9fb156216ebf937fcbd0343b8a1f04119dea6f` kontrollerades före staging av filerna. Tre produktfilers CRLF normaliserades av befintliga Git-regler; inga andra bytes ändrades. [Normaliseringskvitto](checkpoint-normalization.json), [kandidatkontroll](candidate-audit.json).

Ny separat godkänd permanent referens är samma produktcheckpoint. Git-träd `fb4561636fa5d8d8b2b097bb0d0dc8555726f30c`, skyddat manifest-SHA-256 `8da59e72941c7954d901faa3e494dbe4d1ce51bfea704d3acb716873d89df31e`. 352 skyddade filer; exakt samma sökvägsmängd och migrationslås KAN-122/124/145. Endast tre fasta pinvärden i kontrollskriptet ändrades. Ingen validator-, rättighets- eller ekonomisk logik ändrades. [Referenskvitto](integrity-reference.json).

Ordinarie integritet/självtest, kandidatmekanismens positiva/negativa prov och riktad `--baseline`-browserkontroll PASS. Registret tomt. Tidigare regression, TypeScript och produktbuild återanvänds med verifierad kanonisk likvärdighet; ingen onödig full regression. Historiska kandidatmanifest och råa indataindex från 1E är bevis för den då godkända arbetskopian; de ska inte användas som aktuell kandidat efter den nya permanenta referensen eller Git-normaliseringen.

Historiska test-/buildloggars whitespace är bevarad som evidens. Källkodens diffkontroll PASS. Ingen Git-konfiguration eller .gitattributes ändrad. [Råloggskvitto](raw-log-whitespace.json).

## Staging-avgränsning

Verifierad fjärr-Staging före release: `da15db26d7df2c0d4ea8ba8b0d9a730241b211b5`. Production/main: `2294a4cc29df9ef642266e43cde1c33bb6b5a476`. Båda befintliga Vercel-deploymenterna READY, korrekt projekt/team, Production från main och Preview från staging. [Filtrerad metadata](project-before.json). Inga hemlighetsvärden sparas i rapporten.

Projektledaren gav ett kompletterande uttryckligt GO att även föra över de två redan godkända KAN-70-testfiler som ingår i arbetsbasens verifieringsunderlag: `scripts/test-dashboard-vat.ts` och `scripts/test-vat-report-service.ts`. Detta ingår i avgränsningen; inga andra KAN-70-ändringar behövs.

Stagings workflow-filer och övrigt orelaterat innehåll ska bevaras från dess befintliga träd. En separat integrationsbranch bevarar tidigare brancher, produktcheckpointen och commits via föräldrahistoriken. Endast godkända filer och nödvändig dokumentation ska ändras i releasekandidatens träd. Inga nya worktrees skapas.

Vercel-pluginen saknade tillgängligt anslutnings-ID. Befintlig autentiserad CLI 64.5.0 används som etablerad fallback. API-svar filtreras till release-metadata; miljövariabelvärden och bypassuppgifter sparas/skrivs inte ut av releasehjälparen. Aliashelpern får köras först efter exakt godkänd Staging-commit och READY-verifiering.

## Publicerat resultat

Staging-commit: `9b297ebbb7089396745d2f58b35de7f4ea137501`. Deployment `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e`, **READY**, vanlig Preview från Git-grenen staging på rätt repo/projekt/team. [Staging](https://sololedger-git-staging-sololedger1.vercel.app/). [Deployment-metadata](deployment.json).

Aliashelpern flyttade fasta Staging-aliaset från `dpl_9y5Tz6ncJa463sntbLWPCxuT4kBe` till den nya deploymenten och verifierade efteråt samma levererade JavaScript på unik Preview och alias, korrekt publik Supabase `fzxqiqenqjzhlyxxpvhg` samt övriga alias/Production oförändrade. [Alias-kvitto](alias-verification.json). Serverhemligheternas värden har inte lästs eller individuellt verifierats.

**3/3 publika röktester PASS** på fasta aliaset med oförändrade assertions i befintliga public-auth.spec.ts. Endast GET/HEAD på Staging-origin tilläts; externa/Supabase-anrop och WebSockets blockerades. Kortlivad OIDC användes endast i requestheadern till rätt origin, utan lagring eller utskrift. Ingen authlagring, trace, video eller screenshot. [Röktest](public-smoke.log), [wrapperns säkerhetsgränser](public-smoke-wrapper.json).

Permanent integritet PASS även efter publicering; kandidatregister tomt. [Slutkontroll](final-integrity.json). Fjärr-main är fortsatt `2294a4cc29df9ef642266e43cde1c33bb6b5a476`; Production-deployment fortsatt `dpl_CMQ8QP9FqHAWNWGeDSm3p838eXVN` READY. Projekt-/deploymentmetadata jämförda före/efter. Inga Production-, databas-, migrations-, kunddata- eller Jira-ändringar.

## Praktisk acceptans efter projektledarens nästa beslut

Använd endast ett syntetiskt Staging-testkonto. Granska Bokföring på desktop/mobil: år/SIE, nyckeltal, konto-tooltipar och utlandsköpsdetaljer. Kontrollera sökning, sortering, bilagor och gemensamma underlag. Granska vanlig bokföring/utlandsköp, kategorihjälp, lägesbyte, tangentbord och inaktiva bokföringsknappar. Följ direktlänken till Profil och kontrollera inkomstår, sparad/osparad procent samt återgång till skattekort, Säkert uttag och historik. Eventuella spar-/bokningsprov ska avgränsas till godkänt syntetiskt underlag i nästa acceptanssteg.

Tidigare 112/112 lokala körsteg inklusive 106/106 regression, TypeScript och build återanvänds. Kända lintanmärkningar accepterade av projektledaren. Ingen onödig full regression. Praktisk inloggad acceptans och full hosted Auth/RPC-paritet ersätts inte av publik smoke.

Manuella uppdragsgodkännanden: **2** (2A-GO och avgränsat tillägg av två KAN-70-testfiler). Inga extra manuella godkännanden för rutinmässiga steg. Den ursprungliga implementationsbranchen och samtliga tidigare commits är bevarade. Lokalt dokumentationsslutkvitto hålls separat från publicerad commit för att undvika ett onödigt nytt deploybygge. [Samlat kvitto](result.json). Nästa steg: invänta projektledarens beslut om praktisk Staging-acceptans.
