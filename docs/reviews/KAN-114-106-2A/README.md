# KAN-114 / KAN-106 – 2A checkpoint och Staging

Pågående godkänd release. Produktmålet och prioriteringarna i AGENTS.md gäller: tillförlitlig bokföring, spårbarhet och användarisolering för Jessika går först. Lokal funktionell verifiering 112/112 inklusive 106/106 regression är godkänd; känd lintbaslinje accepterad. Praktisk Staging-acceptans återstår.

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

## Nästa steg och gränser

Staging-publicering och kontroll återstår i denna pågående etapp. Ingen Production-publicering, databasändring, migration, kunddataändring eller Jira-ändring ingår. Slutrapport kompletteras med exakt Staging-commit, deployment, alias, publik Supabase-identitet och publika röktester. Manuella uppdragsgodkännanden hittills: två (2A-GO samt de två KAN-70-testfilerna). Inga extra produktägargodkännanden för rutinmässiga lokala steg.
