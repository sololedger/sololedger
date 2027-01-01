# KAN-156 – förenklad lokal utvecklingsprocess

Projektledaren har godkänt inventeringens fem förbättringar och lokal implementation inklusive normala rättningar. Ingen push, deployment, databasändring eller ändring av Kontrollcenter ingår. Produktmålet i [AGENTS.md](../../../AGENTS.md) gäller: en enkel och tillförlitlig bokföringsprodukt för Jessika, med korrekt ekonomi, spårbarhet och användarisolering först. KAN-155 är avslutat och dess Production-leverans kvarstår.

## Slutgodkännande

Projektledaren har slutgodkänt KAN-156 med **PASS inom lokalt verifierad omfattning** och accepterat de dokumenterade begränsningarna. De nya arbetsreglerna gäller framöver. [Jira KAN-156](https://sololedger.atlassian.net/browse/KAN-156) har genom verifierad övergång fått **Done** (transition 41). Inget återstår inom ärendet.

Godkänd implementationscheckpoint: `9cea57ad2ae6ee84a30bcef61492e409b4c52987`. Detta avslut ändrar endast projektdokumentation och Jira-status samt skapar en opublicerad lokal dokumentationscheckpoint. Tidigare verifiering återanvänds; inga nya tester, kodändringar, publiceringar eller drift-/databasåtgärder har utförts. Kontrollcenter är orört. Exakt avslutscommit framgår av Git och slutrapporten.

## Infört

- Tre riskvägar i befintliga projektregler: kosmetik, funktion och kritisk påverkan. Beroendena avgör; små klientändringar i auth/ekonomi förblir kritiska. Giltiga resultat återanvänds och full regression motiveras av faktisk påverkan.
- Ett samlat exakt lokalt integritets-/referensbeslut för färdigverifierad, visuellt accepterad kosmetik. Produktcheckpoint och komplett övergångsförslag färdigställs före beslutet. Nödvändiga kandidatgrindade prov, referens-/migrationslåsprov och separata Staging-/Production-/DB-beslut kvarstår. Ingen referens ändras genom detta uppdrag.
- Nya V2/V3-manifest har direkt `reviewFiles` i samma manifest, i stället för ett extra stödindex enbart för dokument. Kontrollskriptet kräver bindning av reglerna och kontrollerar alla listade beslutsunderlags råbytes via befintlig kanonisk filläsning. Hela tidigare produkt-/supportinventeringen kvarstår. Endast exakt `PROJECT_STATE.md` filtreras bort av förberedelsehjälparen, med strikt administrativ roll; beslut och bevis måste sparas och bindas på annan befintlig review-plats. Historiska underlag skrivs inte om och får inga nya godkännanden.
- De två befintliga kandidatmekanismproven har självständiga `logical`/`physical`-grupper med egen processuppsättning och gruppmärkt resultat. Utan argument körs båda. Ingen produktregressionssvit har skrivits om. Privata syntetiska klockor gör godkännandefallen oberoende av förfluten körtid; verklig tidskontroll och avslag vid exakt sluttid kvarstår.
- Etablerad officiell Vercel CLI först, connector som reservväg, samma release-/miljögränser. Projektledaren skapar normalt Jira-ärenden; Codex genomför och verifierar. En samlad rapport per faktisk beslutspunkt ersätter rutinmässiga extra GO-/dokumentationsetapper.

Exempel: en avgränsad pekarändring får riktad statisk/visuell verifiering och praktisk acceptans, ett exakt lokalt integritets-/referensbeslut när underlaget är komplett, sedan separat Staging- och Productionbeslut. Ett ändrat ägar-/sessionsflöde får i stället relevanta isolerings-/livscykelprov. Låg risk ger ingen rätt att förbigå säkerhetsgrindar.

## Verifiering

[Verifieringskvitto](verification.json) med resultat och exakta käll-/logghashar. Råloggar och bevarandemetadata finns under `coverage/kan156/` och är lokalt ignorerade.

| Kontroll | Resultat |
| --- | --- |
| Klientmekanism `logical` / `physical` | 132 / 13 PASS |
| SQL-/Edge-mekanism `logical` / `physical` | 116 / 5 PASS |
| Ordinarie strikt kontroll och självtest | PASS; alla 448 ändrade och alla 448 saknade filer avvisas, radslut/okända sökvägar/förfalskade referenser/migrationslås provade |
| Syntax för tre ändrade MJS-filer, riktad ESLint, diffkontroll | PASS |
| Bevarande av äldre ospårat material | 252 filers storlek och exakt UTC-ändringstid oförändrade; inga innehåll lästa |

266 redovisade mekanismprov sammanlagt. Nya positiva/negativa prov visar att samma godkända syntetiska manifest fungerar efter administrativ handoffuppdatering, men avvisar ändrade/saknade regler, acceptans och testbevis, borttaget bindningsfält, felaktiga sökvägar och försök att undanta regler. Fysiska prov bekräftar kanoniska filnamn och avslag för junctions även i review-bindningen. Tid, utgång, exakt 24 timmar, exakt sluttid, återkallelse, full supportinventering och SQL-/migrationsgränser kvarstår.

Första nya fysiska klientprovet fick FAIL i testförväntningen: ett skiftlägesalias avvisades korrekt redan som dublett. Fixturen separerades så att provet når den avsedda fysiska namnkontrollen; därefter 13/13 PASS. Endast fysisk grupp kördes om. Den logiska gruppens exakta källprefix samt kontrollskriptet är oförändrade enligt verifieringskvittot. Alla tidigare försök bevaras; inget första-körnings-PASS påstås. Samlat standardläge har inte körts en extra gång eftersom samma grupper verifierats separat.

Ingen full produktregression, Next-build, browser- eller DB-körning behövs för denna ändring av regler och testinfrastruktur. Produktkod, ekonomiska kontrakt, SQL/Edge och klientbeteende ändras inte; bokföringsintegrationens transaktionschecklista är därför inte tillämplig. Själva integritetsmekanismen kräver däremot riktade positiva/negativa prov, hela filskyddet och fysiska sökvägsprov.

## Gränser

Kontrollen kan kontrollera exakta bytes och obligatoriska regelvägar, men inte förstå dokumentens betydelse eller automatiskt upptäcka alla beslutskällor. Fullständig review-inventering och bedömningen att PROJECT_STATE bara innehåller administration är fortsatt granskarens ansvar. Ett nytt beslut i statusfilen är ett regelbrott, inte ett giltigt undantag.

Äldre V2/V3-manifest utan `reviewFiles` avvisas vid eventuell ny användning; gamla filer/registerposter förnyas inte. Den fasta produktreferensen är fortsatt `2ef5b15bc9aeb0915a23eae248c1f89d73dc72ef`, 448 skyddade filer och 99 migrationer. KAN-122/124/145, 24-timmarsgräns, återkallelse, tomt verkligt register och krav på exakt godkännande bevaras. Lokal syntetisk verifiering ger ingen hosted-paritet eller publiceringsrätt.

Tidigare accepterad lintskuld och projektets övriga begränsningar i [PROJECT_STATE.md](../../../PROJECT_STATE.md) kvarstår. Ingen ny global lint-PASS eller produkt-/driftverifiering påstås. Tids-/kvotvinsten är inte mätt; verifieringen visar färre nödvändiga steg och separat körbara testgrupper.

KAN-156 är avslutat. Nästa avgränsade uppdrag och val av samma eller ny chatt inväntar projektledarens besked; inget nytt arbete startas genom avslutet.

Lokal checkpoint omfattar endast AGENTS.md, PROJECT_STATE.md, PRODUCT-INTEGRITY.md, de tre berörda integritetsskripten och detta review-underlag med verifieringskvitto. Den är opublicerad på `codex/KAN-156-simpler-development`; exakt commit framgår av Git och slutrapporten. Main/staging, produkt-/databasfiler, gamla kandidater, godkännanderegistret och allt tidigare lokalt material bevaras.
