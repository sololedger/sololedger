# KAN-153 9G.3.1 – PARTIAL, bekräftelseprov stoppat på fixturfel

Projektledaren har uttryckligen godkänt kandidatmanifest **6113da7d92cde8047b3ed1b6111356c5a61279e74702eccca164cc1fb81ae9ec**. Tidigare GO för 9G.3 gäller, men integritetsövergång och publicering förutsätter PASS. Produktmål/prioriteringar i AGENTS.md gäller; Adminaktivering NO-GO, KAN-127 pausat.

## Faktiskt genomförande

- Checkpoint **53e2f9afddc348dc1ea12208f42d40629529e17c** och tidigare tillämpade åtta referensändringar återanvändes. Inga godkända prov eller referensbyten upprepades.
- UTC-fönster registrerat före aktivering: **2026-12-30T23:52:18.187Z–2026-12-31T23:52:18.187Z**, exakt 24 timmar, ingen automatisk förlängning.
- Exakt godkänd kandidat aktiverad. **Ordinarie kandidatvalidator PASS före och efter körningen:** 448 skyddade filer, 31 exakta produktändringar, 517 supportbindningar, 99 migrationer/22 KAN-153 samt fasta baser och migrationslås bevarade.
- Återstående kontrakts-/råhash-/browserdel av test-confirmations kördes inom bevarad MXC-profil, SHA256 `60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925`. Endast loopback/byggfonter tillåtna, inga hosted-/DB-anrop. Ingen ny lint, build eller full regression. Oförändrade tidigare bevis återanvända.
- Den bundna testfilen ändrades inte. Exekveringsadaptern uteslöt endast lintdelen enligt GO, behöll skrivkontrakts-/hashassertions samt byteidentisk browserdel och alla dess assertions. Adapterkvitto i råbevisen; rapportetiketten anger uttryckligen återanvänt lintunderlag.

## Testavvikelse och orsak

**test-confirmations FAIL:** vid **320 px, bekräftad fakturaredigering** förväntades syntetisk åtgärdsräknare öka **4→5**, men den stannade på **4**.

**17 browserkontrollgrupper PASS** före stoppet: säker Enter/Tab/Avbryt/Escape/fokus och noll skrivningar vid avbrytande; lyckad enkel dispatch och bevarat underlag för småföretagarbekräftelse, årslås, kontoradering, betalningskonto och moms; fakturans avbryt/Escape. Därutöver en statisk kontrakts-/hashgrupp PASS. **Noll browserfel och oväntade externa anrop** registrerade. Det är ett syntetiskt förlopp, ingen verklig radering eller ekonomisk bokföring.

Identifierad fixturorsak: `scripts/confirmation-harness.mjs` extraherar produktens `handleEditInvoice`, som efter godkänd 9G.2-rättning anropar `verifyInvoiceOwner`. Extraktionslistan tar inte med denna hjälpfunktion och `tests/fixtures/confirmations.mjs` deklarerar/importerar den inte heller. Anropet saknas alltså i det syntetiska utsnittet, medan det finns i den riktiga produktkomponenten. Handlerns catch hindrar testets simulerade dispatch. Inget produktfel är konstaterat av denna avvikelse; ingen ny produkt- eller fixturrättning applicerades under den frysta kandidaten.

Fakturans lyckade dispatch vid 320 px samt efterföljande 390/1440 px, negativa och särskilda fall är inte godkända av denna körning. Redan giltiga grupper finns sparade och ska återanvändas där fixturberoendena är oförändrade.

## Återkallelse och säkert stoppläge

Godkännandet återkallades **2026-12-30T23:52:52.212Z** i körarens finally. Registret verifierat **byteexakt tomt `{}` + LF**, och riktig kandidatkontroll nekar åter `Candidate has no project-owner approval`. Integritetsresultat före/efter är identiska. Browser stängdes i testets finally, MXC-jobbet avslutades och efterföljande behörig processmetadatakontroll hittade noll egna kvarvarande jobb. Första sandboxade CIM-läsningen nekades; den användes inte som bevis för processantal.

**Ingen permanent integritetsövergång, commit, Staging-push, klientdeployment, databasanslutning/migration, Edge-uppdatering, Production- eller Jira-ändring.** Tidigare 9G.2-checkpoint, ursprungsreferenser, alla tidigare arbetsmaterial och delresultat bevarade. Main/Production förblir på tidigare godkänd leverans; Admin har inte aktiverats eller ändrats.

## Konkreta förslag inför separat GO

Minsta fixturrättning: lägg till **befintliga** `verifyInvoiceOwner` från samma godkända produktfil i den befintliga extraktionslistan. Inga assertions, payloads, säkerhetsspärrar eller produktfiler behöver ändras.

- [Exakt föreslagen fixturfil](confirmation-harness.proposed.mjs) – endast granskningskopia för framtida `scripts/confirmation-harness.mjs`, inte applicerad eller körd från denna plats.
- Föreslagen fixtur-SHA256 **448d28138e16b0655d0b26d491091f6ca5c210045839d01ee99a3666028bf507**; nuvarande fil **68acc9b90a4f56acedfb6f9dcbc33e135f0fcc7956222b76cd09192c39df6eb9** är orörd.
- [Föreslaget V3-manifest](candidate-manifest.fixture-fix.proposed.json), SHA256 **8f36913e9f3cfd2d734f52697f9a677e84979da81c4391f4efff462928353c2e**. Enda ändring mot godkänd 6113… är denna fixturs supporthash. Manifestet är avsett för bytesen **efter separat godkänd applicering**; det är inte en aktiv eller redan validerad kandidat.
- [Förslagskvitto](fixture-fix-proposal.json), [körnings-/återkallelsekvitto](verification.json).

**Nästa: separat GO för exakt fixturrättning och nya manifesthashen**, därefter återstående/berörda bekräftelseprov, återkallelse och endast vid PASS integritetsövergång/Staging enligt tidigare GO. Inget Staging-acceptanstest lämnas som publicerat innan faktisk READY/alias/smoke har verifierats.

Råbevis `coverage/kan153-9G31/bc5068c9-c58a-439c-92e3-533382aa6b02/`; browserdelresultat `coverage/kan153-7C/check-0dbb7d93-0ff8-457e-b00e-9d57b4672479/`. PROJECT_STATE och nya rapport-/förslagsfiler är okommitterade. Den tidigare godkända referensfiländringen kvarstår lokalt.
