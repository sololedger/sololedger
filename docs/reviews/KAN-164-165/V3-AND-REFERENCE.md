# KAN-164/165 – V3 verifierad, referens föreslagen

**PASS inom godkänd lokal omfattning. Kandidaten är återkallad och registret
exakt tomt. Ingen permanent referensövergång har genomförts.**
Produktmål/prioriteringar enligt [AGENTS.md](../../../AGENTS.md) och KAN-156:
Jessikas enkla, korrekta och spårbara bokföring först.

Projektledaren accepterade lokal implementation med PASS vid checkpoint
`82fee4fa4e786ed3445f13282ccd7e07f8d017ae` och godkände exakt V3-manifest
`36eef9e73d952db41828883baecb60b837ecd67e5ef5bd1e8a5103d44ad58b7d`.
Godkänt UTC-fönster: **2027-01-02T21:00:00Z–2027-01-03T01:00:00Z**.
Registrets `.000Z` anger identiska tidpunkter, utan förlängning.

## Genomförande

[V3-kvitto](v3-gate-result.json), med logghashar i `coverage/kan164-165-v3/`:

- Exakt V3-grind före och efter körningen: PASS.
- KAN-141-klientprov: PASS.
- Föreskriven NE-svit, [navigering](ne-navigation-result.json) och
  [NE-UX](ne-ux-result.json): PASS. De två Node-anropen motsvarar exakt
  `npm run test:ne-ux -- --integrity-candidate <manifest>`.
- Samtliga **590 bundna filer**, inklusive manifestet, oförändrade före/efter.
- Registret återställt till **exakt tomma originalbytes**. Kandidatläget nekar
  utan godkännande; ordinarie läge nekar den ännu ej permanent godkända ändringen.

De tolv tidigare riktade browser-/domänproven och typ-/lintresultaten återanvänds.
Oförändrade kontroll-/mekanismkällor och tre tidigare PASS-loggar från KAN-163
är hashkontrollerade: [återanvändning](v3-reused-evidence.json).
Ingen ny full systemregression eller upprepning av dessa prov har gjorts.
Ursprungliga README, preparation, verifiering och kandidatmanifest är bevarade.

Verklig Chrome-autofill och riktad Auth-/profilverifiering mot faktisk servermiljö
hanteras senare i Staging enligt projektledarens uttryckliga beslut. Lokala
syntetiska resultat bevisar inte hosted-paritet eller PostgreSQL-samtidighet.

## Exakt permanent referensförslag – inte aktiverat

[Förslag](permanent-reference-proposal.json), SHA-256:
`821d20f0300ae6b41a9a67052b0e9e87013fd0cf3875ac21551e7cd30c211964`.
[Läsande verifiering](reference-proposal-verification.json) och
[förberedelseverktyg](prepare-reference.mjs).

- Produktcommit: `82fee4fa4e786ed3445f13282ccd7e07f8d017ae`.
- Träd: `516eee86750cfe35653ac232c9b7f227858f9a40`.
- Referensmanifest: `9f67454f23abfc602c302beaf7578720a28ffded2ad5ce380dea6cd9fad831e1`.
- **456 skyddade filer och 104 migrationer**; samtliga 455 tidigare skyddade
  sökvägar, alla 104 migrationer och KAN-122/124/145 bevaras.

Förslaget binder endast framtida fasta pinnar i tre kontroll-/testfiler samt
exakt tillägg i PRODUCT-INTEGRITY.md. Det virtuella framtida läget passerar;
sex negativa fil-/migrationslåsprov nekar. Inga verkliga pinnar har ändrats.
`profileSettingsDraft.ts` har rena CRLF i arbetskopian och LF i Git: samma text
och kompilerat program, accepterat av befintlig regel. Ingen normalisering görs.

**Nästa beslut i samma chatt:** separat exakt GO för förslagets hash och de
angivna referensvärdena. Därefter verifieras den faktiska referensövergången.
Ingen migration, push, deployment, kunddata- eller Kontrollcenterändring ingår.
