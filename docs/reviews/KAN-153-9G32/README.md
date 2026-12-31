# KAN-153 9G.3.2 – verifiering klar, godkänd Staging-publicering pågår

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

## Pågående publiceringssteg

Origin/main och origin/staging verifierade läsande före push: main **0f49cc78dc0c038ced81572e62dc4278967c3b76**, staging **168f0f52da0a0c3a8e9c42fa04db8011fe76e9fb**. Rätt Vercel-projekt/team/repo/Preview och befintligt Staging **dpl_9cqbkXuTkct9EzdoTygZ22pqHro5** verifierade. Production-aliaset ligger på **dpl_BK9Wn9ZLwRNqr78PsMT4NRjJAZzY**. Alla åtta alias sparade före publicering. Checkouten saknar lokal Vercel-länk; explicit projekt-ID/scope verifierades via CLI utan automatisk länkning eller miljöändring.

Återstår i detta godkända genomförande: lokal referens-/fixturcheckpoint, Staging-integrationscommit med bevarade Staging-workflows, push enbart till staging, faktisk READY/alias/levererad Staging-klient och riktade läsande röktester. Slutresultat fylls på efter faktiska kontroller. Ingen manuell deploy/promote, DB-migration, Edge-uppdatering eller Production-push.

[Praktiskt acceptanstest](ACCEPTANCE.md) är förberett och gäller först efter rapporterad READY-verifiering. Råbevis `coverage/kan153-9G32/e24adff9-f9a1-4a8b-b14d-f7ed039ef1d2/`, browserprovet `coverage/kan153-7C/check-da953ba9-2512-4799-8261-a6fe6352de3c/`. Äldre arbetsmaterial och samtliga bevis bevaras. Ingen Jira-ändring.
