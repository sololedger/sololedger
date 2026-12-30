# Tillägg till 9D.2 – verifierad inre kommandoprofil och förnyat manifest

**Inte GO för regression.** Detta tillägg hör till den nya kandidaten i denna katalog och kompletterar [ursprunglig RUNPLAN-9D2](../KAN-153-9D1/RUNPLAN-9D2.md). Samma testkrav, ordning, stopp vid första fel, bevarande av historiska utdata och inga DB-/hostedprojekttjänster gäller. Ett separat exakt manifest-/UTC-godkännande krävs. Ingen aktivering eller automatisk förlängning görs i 9D.2B.

## Exakta artefakter

- Kandidat: `docs/reviews/KAN-153-9D2B/candidate-manifest.json`; hashkvitto i samma katalog.
- Profil: `coverage/kan153-9D2B/86d05973-c7c7-4e24-9349-178b2904b82d/temporary-profile-v2.json`.
- Ny läsande förberedelseverifierare: `coverage/kan153-9D2B/86d05973-c7c7-4e24-9349-178b2904b82d/resume-4bdb4c0c-8fd0-4fa9-aa4a-e655667b479c/verify-refreshed-manifest.mjs`.
- Alla 140 ordinarie blad: `docs/reviews/KAN-153-9D2B/regression-commands.json`. Assertionerna är oförändrade. Bara NE-UX:s kandidatfilargument har förnyats; smoke-transportanpassningen är samma redan beslutade lokala fixture/config-lösning.

## Förberedelse och profilstart

1. Kontrollera tomt register, samma checkout/branch/HEAD/baser, installerad CLI **0.180.0-alpha.5.1** och samma faktiska CLI-sökväg som de bundna startkvittona. Kontrollera att inga egna tidigare testprocesser lever. Vid runtime-/policy-/versionsändring: rapportera och bedöm relevant återverifiering, ingen automatisk omkörning av alla gröna prov.
2. Kör den nya verifieraren i standardläge före aktivering. Den jämför mot bevarat gammalt manifest, fasta baser, samtliga produkt-/SQL-/Edge-/testbytes, hela support-/migrationsinventeringen och indexets kedjade bevis. Verkliga kontrollen ska neka utan godkännande.
3. Ny unik outputrot `coverage/kan153-9D2/<UUID>/`. Kontrollera fasta äldre utdata enligt ursprungsplanen och isolera dem utan att skriva över bundna bevis. Syntetikverktygen från 9D.2B körs inte om rutinmässigt och skriver inte i sina frysta resultatkataloger.
4. Använd **exakt overrides-array** och profilnamn i `temporary-profile-v2.json`: explicit `windows.sandbox="mxc"`, hanterade krav, inbyggd proxy, nödvändig host-loopback och endast externa `fonts.googleapis.com`/`fonts.gstatic.com`, inga upstream-/SOCKS-undantag samt bevarad filesystemgräns. Ingen global konfigurationsfil skrivs. Ingen riskfylld automatisk fallback till annat backend-/nätläge.
5. Starta CLI-launchern utanför föräldrasandboxen när verktygsmiljön kräver det, men varje verkligt kommando ska starta **innanför den nya inre MXC-gränsen**. Det är inte tillåtet att köra test/browser/server direkt med oskyddad full eskalering. Yttre launcher har enbart uppgiften att starta och invänta denna CLI/sandbox.

Den faktiska startformen som verifierats är argumentvektorn:

```text
<appbuntad codex.exe>
  [för varje s i den bundna overrides-arrayen: -c s]
  sandbox --include-managed-config
  --permission-profile kan153_9d2b_86d05973
  -- <kommandots körbara fil> <dess exakta argument>
```

Argument ges strukturerat till processstart, inte som en ihopbyggd sträng med miljö-/credentialinnehåll. En sammanhållande runner kan invänta hela kedjan innanför samma gräns; alternativt startas varje exakt blad med samma profil. Server och Playwright hör alltid till samma inre kommandos processträd. MXC stänger återstående underprocesser när huvudkommandot avslutas; frikopplade dev-servrar utanför gränsen tillåts inte.

Processmiljön överlagras med de icke-hemliga syntetiska Next-/Supabasevärdena, loopbackadressen **127.0.0.1:3169**, isolerade utdata och avstängd Next-telemetri från ursprungsplanen. Lägg till **PLAYWRIGHT_BROWSERS_PATH=C:/Users/Familjedator/AppData/Local/ms-playwright** så att MXC använder den redan verifierade installationen. Ingen browserinstallation eller nya paket. Runtime:n sätter sina dynamiska HTTP_PROXY/HTTPS_PROXY/ALL_PROXY; skriv aldrig över dessa med en oskyddad upstreamproxy. Anpassningar som NO_PROXY/proxybypass får inte försvaga OS-gränsen; bypassprov är redan verifierade som nekade.

## Aktivering och körning först efter separat GO

- Endast den nya exakt godkända manifesthashen och uttryckliga UTC-tider, högst 24 timmar, får föras in i befintliga registret. Alla övriga nycklar förblir frånvarande. Ingen syntetisk post eller förnyelse på eget initiativ.
- Använd den riktiga kontrollen med `--candidate docs/reviews/KAN-153-9D2B/candidate-manifest.json`. Den nya förberedelseverifierarens `--approval-active`-läge går också genom samma riktiga kontroll; det är ingen alternativ godkännandeväg.
- Kör samtliga **140** blad i beslutad ordning innanför gränsen, stoppa vid första fel, spara exitkod/loggar/checkpoint efter varje blad. KAN-141 använder `--candidate` med nya manifestet. Kör syntetiska E2E-säkerhetstester, TypeScript, riktig produktionsbuild och käll-lint/jämförelse enligt ursprungsplanen. Inga DB-/skriv-E2E eller riktiga Auth-/Storage-/Edge-/Stripeflöden.
- Den lokala smoke-fixturen är extra transportgräns. OS-sandbox/proxy ska skydda även server, byggarbetare och browserstarter utan explicit browserproxy. Alla faktiska test-/serverprocesser måste ärva gränsen; om detta inte går stannas körningen, inte skyddet.
- Google-font CSS/HEAD är verifierade genom samma proxy med normal TLS. Den riktiga Next/Turbopackbuilden är inte körd här. Vid font-/miljöfel gäller tidigare felklassificering: ingen mock, certifikatlättnad eller allmän nätöppning för att hävda build-PASS.

## Efterkontroll och avslut

Kör den nya verifieraren med aktivt godkännande före återkallande. Avsluta endast ägda processer och deras proxy/profil; bevara äldre servrar och databaser. Återkalla exakt kandidatpost vid slut/fel, verifiera `{}` och kör standardverifieraren samt verkliga kontrollen för avslag. Först därefter uppdateras status/rapport, vilket avslutar dokumentfrysningen. Inga Windows-regler eller globala profilval har ändrats av denna startform och ska inte ändras för städning. Inget commit/push/deploy/Jira eller automatisk 9E.

Giltiga mekanism-, migrations-, samverkans- och nuvarande isoleringsbevis återanvänds inom exakt oförändrad omfattning. UDP-beviset gäller det faktiskt inspelade IPv4-provet; ett separat UDPv6-paketavslag eller en redan grön full regression påstås inte. Admin fortsatt avstängd, KAN-127 pausat.
