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
