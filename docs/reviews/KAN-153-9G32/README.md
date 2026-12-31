# KAN-153 9G.3.2 – PASS, publicerad till Staging inför produktägaracceptans

Projektledaren har uttryckligen godkänt den minimala fixturrättningen och exakt V3-manifest **8f36913e9f3cfd2d734f52697f9a677e84979da81c4391f4efff462928353c2e**. Produktmål/prioriteringar i AGENTS.md gäller. Adminaktivering NO-GO, KAN-127 pausat. Production får inte publiceras eller ändras.

## Lokalt PASS och återkallelse

Den godkända enradiga ändringen i scripts/confirmation-harness.mjs är applicerad byteexakt: befintliga verifyInvoiceOwner extraheras från samma godkända produktfil. Assertions och verklig profil-/ägarkontroll bevaras. Samtliga 31 produktbindningar, 517 supportbindningar och 99 migrationsbindningar matchade slutliga filer före aktivering.

UTC-fönster registrerat före aktivering: **2026-12-30T23:58:43.891Z–2026-12-31T23:58:43.891Z**, max 24 timmar, ingen automatisk förlängning. Verklig kandidatvalidator PASS före/efter. **test-confirmations PASS, 87 kontrollgrupper**, noll browserfel/oväntade externa anrop, enbart syntetiska åtgärder. Ursprungliga browserassertions är bevarade; sex ekonomiska skrivkontrakts- och exakta råhashkontroller också körda. Lintdelen uteslöts enligt uttryckligt GO; tidigare underlag återanvändes. Ingen ny lint/build/full regression.

Körning under oförändrad tidigare verifierad MXC-profil, SHA256 `60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925`, endast loopback/byggfonter. Det befintliga testet är en sammanhängande stateful sekvens utan återupptagningsprotokoll för enskilda grupper; därför kördes detta riktade kommando sammanhängande. Tidigare fristående godkända 9G.2-prov upprepades inte.

Godkännandet återkallades **2026-12-30T23:59:37.257Z**. Registret byteexakt tomt och verkligt kandidatavslag verifierat. Inga bundna filer ändrade under körningen. Förra 9G.3.1-felet är löst av godkänd fixturkomplettering; tidigare delresultat/originalunderlag kvarstår.

## Godkänd permanent integritetsövergång

Ny permanent produktreferens **53e2f9afddc348dc1ea12208f42d40629529e17c**, träd **a4db5c7767a40e423eed6f192357953a09d0ef80**, manifest **67b63d697c4e3ecb434d81918e3abe02a904e1f1b86c6fbfcadb17e7fe04014d**, **448 skyddade filer**. Den redan godkända lokala checkpointen innehåller exakt kandidatens skyddade produktbytes; inga nya produktändringar gjordes.

Endast fyra fasta pinnar i kontrollen samt motsvarande syntetiska testpinnar uppdaterade. V3:s append-regel, validerings-/godkännandelogik och migrationslås är oförändrade. Ordinarie integritet PASS; riktat själtest avvisar alla **448 ändrade/saknade filer**, okända källor, blandade radslut och förfalskade baser. Tidigare logik-/mekanismbevis återanvänds där inga kontrollalgoritmer ändrats. [Referens-/pinnkvitto](permanent-reference.json) bevarar tidigare referens 66e0434b… och alla äldre underlag.

Git-jämförelsen mot tidigare Production 0f49cc78… visar oförändrat hela supabase-trädet (SQL/Edge/baser), accountingService/resultEngine/calculations. Samtliga **99 migrationer/22 KAN-153** är byteoförändrade och ordnade; låsen KAN-122/124/145 kvarstår. 9G.2:s typ/build-/ekonomiska-/sessionsbevis återanvänds. Adminflaggan ändras inte; tidigare verifierat false återanvänds utan DB-anslutning.

## Verifierad Staging-publicering

Origin/main och origin/staging verifierade läsande före push: main **0f49cc78dc0c038ced81572e62dc4278967c3b76**, staging **168f0f52da0a0c3a8e9c42fa04db8011fe76e9fb**. Rätt Vercel-projekt/team/repo/Preview och befintligt Staging **dpl_9cqbkXuTkct9EzdoTygZ22pqHro5** verifierade. Production-aliaset ligger på **dpl_BK9Wn9ZLwRNqr78PsMT4NRjJAZzY**. Alla åtta alias sparade före publicering. Checkouten saknar lokal Vercel-länk; explicit projekt-ID/scope verifierades via CLI utan automatisk länkning eller miljöändring.

Lokal referens-/fixturcheckpoint **467cef5fba3aa13a2eed702b0412f50f550eef73**. Staging-integrationscommit **dc8c767197bab42fc27c1884570620eb9400b66e**, med tidigare Staging som första och lokal checkpoint som andra förälder. Endast de två redan frånvarande Production-workflows undantas; Stagings hela .github-träd bevarat. Skyddad produkt är identisk med nya permanenta referensen. Vanlig fast-forward-push **enbart till staging**, ingen force-push eller extra branch/tag/publicering. Main kvar **0f49cc78dc0c038ced81572e62dc4278967c3b76**.

Vercel **dpl_2APX7KYe3MBcHwwZ8Wdf5E4GGD61 READY**, vanlig Git Preview på verifierat projekt/team/repo/staging och exakt SHA. Unik URL https://sololedger-8ty9spvyl-sololedger1.vercel.app/. Projektets Supabase-miljö och faktiskt levererad HTML/JavaScript verifierade med etablerad strikt aliasverifierare och officiell CLI-lästransport. Fast alias **sololedger-git-staging-sololedger1.vercel.app** behövde korrigeras från **dpl_9cqbkXuTkct9EzdoTygZ22pqHro5** till nya bygget enligt stående explicit Staging-aliasmandat. Före/efter visar att samtliga andra alias, särskilt Production **dpl_BK9Wn9ZLwRNqr78PsMT4NRjJAZzY**, är oförändrade. Klientens JS är byteidentisk med unikt godkänt bygge och visar endast Staging-Supabase; ingen Production-adress i levererad klient.

**3/3 utloggade Playwright-röktester PASS**, samma public-auth-assertions. Endast GET/HEAD på exakt verifierad Staging-origin; skrivmetoder, andra hostar och WebSockets nekas. Faktiska klientbytes via CLI, inga inloggningar, mejl, kunduppgifter, bokförings-/DB-skrivningar eller raderingar. Trace/video/skärmbilder avstängda. Ordinarie permanent integritet PASS även efter publiceringen. Registret fortsatt exakt tomt; riktig kandidat nekas. Egna test-/browserjobb avslutade, noll egna kvarvarande jobb verifierade.

Två lokala publiceringsverktygsdetaljer fångades av förkontroller utan produkt-/dataförändring: status kontrollerades först mot ett ännu tomt alternativt index (korrigerat till ordinarie index före integration), och lokal staging-ref saknades efter lyckad push (remote verifierades och endast lokal ref skapades, ingen upprepad push). Alla kontroller och bevis bevarade. GitHub visade samma tidigare bedömda moderate-advisory på defaultbranchen; oförändrade beroenden, ingen ny audit/lint eller beroendeåtgärd.

Ingen manuell deploy/promote, DB-anslutning/migration, Edge-uppdatering, miljöändring, Production-push eller Jira-ändring. Hosted automatiskt Preview-bygge är den godkända klientdeploymenten; ingen lokal build/lint/full regression gjordes i detta steg. Tidigare accepterad lintskuld och bevisbegränsningar består. Nytt självtest var avgränsat till den godkända integritetsövergången, ingen ny full projektregression.

[Praktiskt acceptanstest](ACCEPTANCE.md) gäller nu den verifierade Staging-releasen ovan. [Samlat kvitto](verification.json). Råbevis `coverage/kan153-9G32/e24adff9-f9a1-4a8b-b14d-f7ed039ef1d2/`, bekräftelseprovet `coverage/kan153-7C/check-da953ba9-2512-4799-8261-a6fe6352de3c/`. Äldre arbetsmaterial och samtliga bevis bevaras. Slutlig dokumentationscheckpoint skapas lokalt efter releasen och pushas inte; ingen extra deployment startas för dokumentationen.

**Inväntar produktägarens praktiska Staging-acceptans.** Ingen Production-publicering eller Adminaktivering följer automatiskt. KAN-127 fortsatt pausat.
