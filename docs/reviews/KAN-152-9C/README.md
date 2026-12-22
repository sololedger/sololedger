# KAN-152 – 9C permanent referens och lokal checkpoint

**PASS inom lokal checkpoint-/integritetsomfattning. Staging förberedd, inte publicerad.** Projektledaren har godkänt samtliga 113 lokala plansteg, tidigare visuella acceptanser och redovisade begränsningar. Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller.

## Produktcheckpoint och permanent skydd

- Branch: `codex/KAN-152-invoices`.
- Produktcheckpoint/permanent referens: `74af580db7f8367848c71a8c220d64c52e65fc0c`.
- Git-träd: `cf36e813d4daf649884e421e1551a21d632f18cb`.
- Permanent skyddat manifest-SHA-256: `c192babd42a35797a7b71821e2589502d408e113906349340a1ff41de094f3d3`.
- **358 skyddade filer**: alla tidigare 352 sökvägar plus exakt sex godkända nya produktfiler. Ändrad CSS och paketkonfiguration ingår. KAN-122/124/145:s migrationspinnar och filgränser oförändrade.

Produktcheckpointen skapades först. Därefter ändrades endast fyra fasta referensvärden i KAN-124-kontrollen och motsvarande referensdata i mekanismprovet; validerings-/godkännandelogiken är oförändrad. Den efterföljande lokala kontroll-/dokumentationscommiten är slutlig checkout-checkpoint och redovisas med exakt SHA i slutrapporten. Ingen referens här betyder Staging-/Production-publicering.

## Granskad commitomfattning

Exakt godkänt råmanifest `9e43cf7018b5e661a2c95a1ff5bb394eccb280263b5372e2d800456f8b459fa2` och dess 21 + 217 + två indata kontrollerades före staging av filerna. Inga orelaterade ändringar eller misstänkta hemlighetslitteraler påträffades i valda filer. Produktcommiten omfattar **80 granskade käll-, test-, konfigurations- och dokumentationsfiler**. Kandidatmanifest är granskade kontrollunderlag; de är inte aktiva godkännanden.

232 lokala genererade provartefakter (loggar, JSON-körresultat, bilder, CSS-/förhandsvisningsutdata och före-kopior) undantogs och bevarades lokalt. Inga env-/auth-/credentialfiler eller verkliga kunduppgifter togs med. Historiska rapporters artefaktlänkar fungerar där det lokala materialet finns; de är inte en utfästelse om medföljande råloggar i en ny klon. Coverage, .next, node_modules och övrigt ignorerat lokalt material är utanför commits och har inte raderats.

Befintlig Git-policy normaliserar CRLF till LF i index. Blandade radslut i globals.css och SupplierYearEndPanel.tsx normaliserades i arbetskopian till exakt redan granskade indexbytes för att uppfylla det oförändrade permanenta skyddet. Godkända råkopior bevarades. Två testskripts extra EOF-blankrad och två narrativa Markdown-fynd rättades kosmetiskt; testprogrammen transpilerar identiskt och inga assertions ändrades. Ingen ekonomisk eller visuell produktimplementation ändrades. Normaliserings-/inventeringskvitton bevaras i git-ignorerad `coverage/kan152-final/9C/`.

## Riktad verifiering

- Ordinarie permanent kontroll PASS. Självtest av samtliga **358 ändrade och 358 saknade filer**, rena radslutsvarianter, blandade radslut, okända filer, förfalskade referenser och migrationsspärrar PASS. Alla sex nya produktfiler och paket/CSS ingår i denna matris.
- **119 positiva/negativa kandidatmekanismprov PASS**, inklusive v1/v2, utgång/återkallande, egna kontroll-/test-/fixturhashar, kanoniska sökvägar/junctions, dold källkod och isolerad permanent övergång. Endast referensdata anpassades till 358-filsreferensen.
- Tre tidigare verkliga kandidatmanifest nekas med tomt register. Samma gamla manifest/godkännandepar nekas även vid syntetisk återinföring i isolerad kontrollmodul på grund av ändrad integritetsreferens. Inget riktigt godkännande sparades; registret förblev `{}`.
- Riktad **KAN-141 --baseline PASS**, vilket verifierar vanlig kontrollingång mot den nya permanenta referensen. Ingen full regression eller visuell acceptansomgång upprepades.
- Kontroll-/mekanismfilernas lint 0 fel/0 varningar. Tidigare 113/113 plansteg, full TypeScript och övrig giltig evidens återanvänds med verifierad innehållslikhet; produktens accepterade lintfynd (24 fel/två varningar) kvarstår.
- Verklig fontbuild och lokal WOFF2-leverans PASS utan offlinefontmock. [Detaljer och Staging-gräns](STAGING-PLAN.md).

Råa körresultat och verifieringskvitton finns endast lokalt under `coverage/kan152-final/9C/`: produktcheckpoint/indexnormalisering, permanent självtest, kandidatmekanism, baseline, gamla godkännandens avslag, faktisk fontbuild/-leverans och slutlig verifiering. De hålls utanför commit enligt avgränsningen för genererade testartefakter.

## Staging-beredskap och begränsningar

[Konkret Staging-plan](STAGING-PLAN.md) redovisar dokumenterade miljömål, verkliga fonter, befintliga branch-/workflow-skillnader och krav på nåbar permanent referens. Inga nya Staging-/Productionrefs eller fjärrförhållanden har påståtts verifierade live i 9C. Nästa GO behöver avse aktuell målinventering, exakt integrationscommit och eventuell Staging-publicering. Arbets-HEAD ska inte pushas direkt till staging utan den beskrivna integrationskontrollen.

Kvarstår: accepterad historisk genererad artefaktförlust, kända produktlintfynd, lokala provutdata som inte ingår i Git och ingen ny live Auth-/Stripe-/RPC-/RLS-/DB-paritet. Separata användarsäkerhetsfrågor är bevarade i tidigare underlag. Fonts är nu lokalt verifierade men framtida Vercel-build/leverans återstår att kontrollera.

Ingen push, deployment, databas-/Jira-ändring eller ändring av Production/Kontrollcenter. **Inväntar separat GO.**
