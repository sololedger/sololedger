# KAN-153 9F.6 – sammanhängande Staging-publicering

Projektledaren har uttryckligen godkänt 9F.5 och exakt övergångsförslag `3adc659ace6107ad166361979067193bb6d45f79f77387ed7a0dbafa6887aaaf`. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller. Adminaktivering NO-GO; KAN-127 pausat; Production/main får inte ändras.

## Verifierad lokal referensövergång

Produktcheckpoint `66e0434b2dd85959aafdb8e81ef739f6161da630`, träd `5c4fb5cbfc8ef3f0bb4b41a0a195388b202470dc`. Permanent manifest `eaa3aead53733e9ecb31142b1a4276ea8dfb63f6b17c90fd25df1bc8d4ba068f`: **446 skyddade filer och 99 aktiva migrationer**, varav 22 KAN-153. Alla tidigare 445 produktfiler och 21 KAN-153-filer/migrationslås bevarade. Endast den godkända nya kompletteringsmigrationen tillför skyddat innehåll. De elva leveransfilerna och samtliga bundna källor/bevis matchade exakt godkänt förslag före commit; Git-normalisering och exakt ny SQL-fil verifierade.

Efter produktcheckpointen ändrades endast fyra fasta kontrollpinnar och motsvarande syntetiska testpinnar. V3:s append-regel och övrig godkännande-/valideringslogik är byteidentiska. [Exakta pinnar och föregående referens](permanent-reference.json).

**PASS:** ordinarie integritet, självtest för 446 ändrade/saknade filer, V1/V2 119/119 och V3 118/118, avslag för tre äldre manifest både med tomt register och isolerat återinförda godkännanden. Registret byteexakt tomt; riktig kandidatgrind nekar saknat ägargodkännande. Ingen kandidat aktiverad. Tidigare accepterade fysiska länkfixturer återanvändes läsande med alla assertioner bevarade, samma verifierade MXC-profil. Ingen ny full regression/build/lint. Tidigare lokala funktionsprov återanvänds.

## Staging-förutsättningar före fortsatt installation

Staging `fzxqiqenqjzhlyxxpvhg`: alla **83 ledgerposter** inklusive de fem installerade KAN-153-migrationerna jämförda exakt mot 9F.3:s sparade namn/statement-hashar. Admin false verifierat. Samma delete-user-underhållsversion **29**, samma publiceringstidpunkt `1798642981271`, verify_jwt=true och ofarligt OPTIONS ger fortfarande 503. Ingen ny säkerhetsväntan enligt GO; 9F.3:s åttaminutersväntan/loggkontroll och accepterade osäkerhet återanvänds.

Officiell CLI **2.120.0**, etablerad Session Pooler/PGPASSFILE utan credentialinnehållsläsning, faktisk klient-TLSv1.3. Ren CLI-export av godkända Git-bytes och befintlig accepterad KAN-146-historikmarkör; ingen reparation, gamla migrationer, seed, roller eller Vault körs. **Dry-run planerar exakt 17 återstående migrationer**.

Fortsatt faktisk installation, Edge-/Git-/Vercel-publicering och slutlig verifiering redovisas nedan när stegen är slutförda. Stopp vid konkret avvikelse; ingen blind rollback eller hashändring.

Råbevis/före-kopior: `coverage/kan153-9F6/bf27a864-2ebc-4726-a1c0-c93f4270cd87/`. Äldre arbetsmaterial och referenser bevaras. Förberedda/lokala runtime-artefakter och credentials ingår inte i commits.

## Slutligt faktiskt resultat – PASS inför produktägarens acceptans

- Produktcheckpoint/permanent referens: `66e0434b2dd85959aafdb8e81ef739f6161da630`; referens-/kontrollcommit `f4eecf2a415cd9ca519d54c74bde05d7b3f510f2`.
- Publicerad Staging-integrationscommit: `168f0f52da0a0c3a8e9c42fa04db8011fe76e9fb`, med tidigare Staging som första och referenscommiten som andra förälder. Endast de två redan frånvarande Staging-workflows undantas från kontrollcheckpointens träd; produkt/SQL/Edge/paket/attribut är identiska med godkänd produktcheckpoint. Ingen main-push eller force-push.
- Officiell CLI installerade exakt **17 återstående migrationer**, inklusive kompletteringen. **22/22 KAN-153 registrerade**, totalt **100 ledgerposter = 99 repoversioner + accepterad befintlig KAN-146-version**. Samtliga tidigare 83 poster/statement-kontrollsummor exakt bevarade. Inga reparationer, omspelningar av historiska filer, seed/Vault/roller eller rollback.
- **130 berörda funktionsdefinitioner, ägare, SECURITY/search_path, PUBLIC och effektiva rättigheter matchar godkänt lokalt 9C.2-underlag exakt.** Admins två tabeller har RLS och enbart postgres-grants. KAN-145:s tre metadatafunktioner saknar fortsatt PUBLIC EXECUTE, godkända direkta rättigheter bevarade. **Admin enabled=false** efter installation och i slutkontrollen.
- Godkända Edge-filer publicerade endast för delete-user som **version 30, verify_jwt=true**. Hämtad deployed kod jämförd byteexakt mot båda godkända Git-filerna. OPTIONS svarar 200/admin-delete-v1 och GET utan auth nekas 401. Det nya protokollet ersätter underhållsversion 29; äldre raderingsformat nekas enligt exakt verifierad kod, verkställighet hålls av via DB-flaggan. Inget autentiserat raderingsförsök eller verklig radering har körts.
- Vercel **`dpl_9cqbkXuTkct9EzdoTygZ22pqHro5` READY**, vanlig Git Preview på rätt projekt/team/branch/commit. Unik URL https://sololedger-g4t91rcyq-sololedger1.vercel.app/. Befintlig strikt aliasverifierare användes med oförändrade assertions och officiell CLI-lästransport, eftersom process-OIDC saknades. Fast alias flyttat från `dpl_D96DBE3YDcX5GSPf1kWqw55kBhcd`; levererad HTML/JS visar endast Staging-Supabase och är byteidentisk med byggets klient. Alla övriga alias, särskilt Production `dpl_GTnZB3XCvXfbtun1ZENeCjji13iS`, är oförändrade.
- **3/3 utloggade Playwright-röktester PASS** med originalspecens samtliga assertions bevarade. Verkliga Staging-bytes läses via officiell CLI-skyddsbypass och renderas i browser; endast GET/HEAD till exakt Staging-origin, skrivmetoder/andra mål/WebSockets nekas. Ingen inloggning, konto-/återställningsbegäran, ekonomisk skrivning eller radering. Första lokala teststarten fick ESM-modulfel före testkörning; enbart lokal coverage-modulkonfiguration rättades och separat slutkörning passerade. Båda resultaten bevarade.
- Main kvar på `68989a7b24f1281918f6da3e6101b1f6824292c4`; Production DB/Edge/klient oförändrade. Registret exakt tomt, ingen kandidataktivering. Egna MXC-/Playwright-jobb avslutade och processkontroll tom. Alla tidigare arbetsmaterial är kvar.

[Samlat maskinkvitto](verification.json) och [kort praktiskt acceptanstest](ACCEPTANCE.md). Tidigare 140/140, hela KAN-141, TypeScript, full lokal build och skrivskyddsprov återanvänds. Ingen ny full regression/lokal build/lint. Hosted automatiskt Vercel-bygge är den godkända publiceringsbuilden. Lint fortsatt accepterad FAIL 43/118.

GitHub-pushen visade även ett meddelande om en moderate-advisory på defaultbranchen. Ingen ny säkerhetsinventering eller åtgärd gjordes inom denna avgränsning; meddelandet är inte en bedömd ny produktdefekt eller en dispens. Hosted autentiserade ekonomiska skrivflöden är inte täckta av utloggad smoke. Tidigare accepterade dränerings-/UDPv6-/lokala bevisbegränsningar består.

**Inväntar Pontus praktiska acceptans på Staging.** Ingen Production-publicering eller Adminaktivering följer automatiskt. KAN-127 fortsatt pausat. Slutlig dokumentationscheckpoint skapas lokalt efter verifieringen och ingår inte i ovanstående redan publicerade Staging-SHA; ingen extra deployment startas för dokumentationsuppdateringen.
