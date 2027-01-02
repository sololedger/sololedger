# KAN-163 – V3 verifierad, permanent referens föreslagen

**PASS inom dokumenterad lokal omfattning. Kandidaten är återkallad,
registret exakt tomt och ingen permanent referens har aktiverats.**
Produktcheckpoint `62e78482b6537348eaabca087a004662d31366d5` och samtliga
godkända produkt-/stöd-/granskningsbytes är oförändrade.
Produktmål/prioriteringar enligt [AGENTS.md](../../../AGENTS.md) och KAN-156:
Jessikas enkla, korrekta och spårbara bokföring först. Bara KAN-163 ingår.

## Godkännande och genomförande

Projektledaren har godkänt lokal implementation/verifiering med PASS inom
[tidigare dokumenterad omfattning](README.md), checkpoint `62e7848`, och
exakt V3-manifest `264c73b89486e767bfc7e9ba267522e2e2f443dc7f299ebeeb1eac2cff9cdc4c`.
Uttryckligt UTC-fönster: **2027-01-02T13:17:00Z till 2027-01-03T13:17:00Z**.
Registrets `.000Z` anger samma exakta tidpunkter; inget nytt eller förlängt
fönster har införts.

GO omfattade kandidataktivering, återstående integritetsprov, återanvändning,
återkallelse/avslag/tomt register, exakt referensförslag, befintliga visuella
underlag och lokal dokumentationscheckpoint. Permanent referensövergång,
hosted migration, push/deployment samt kund-/Kontrollcenterändringar ingick inte.

[V3-kvitto](v3-gate-result.json): verifiering 13:23:03–13:26:07 UTC den 2 januari.
Exakt kandidatgrind före/efter, KAN-141-klientprov,
[NE-navigering](ne-navigation-result.json) och [NE-UX](ne-ux-result.json) PASS.
Efteråt nekades kandidatläget utan godkännande och ordinarie läget på den
ännu ej permanent godkända produktändringen. Registret återställdes till exakt
tomma originalbytes. Alla **583 bundna filer**, inklusive manifestet, är
oförändrade före/efter. Original-README, preparation och kandidatmanifest
har inte skrivits om. Körloggar finns i `coverage/kan163-v3/`.

Tidigare ekonomiska, säkerhets-, lås-, import-/export-/browser- och statiska
prov har inte körts om. [Återanvändning](v3-reused-evidence.json) verifierar
exakta aktuella kontroll-/mekanismkällor och tidigare PASS-logghashar.
Paketlås, konfiguration, beroenden och verifierad lokal runtime är oförändrade;
package.json skiljer enbart i orelaterade testkommandon. Inga mekanismregler,
fasta pinnar, migrationslås eller gamla testbevis har ändrats.

## Exakt permanent referensförslag

[Förslag](permanent-reference-proposal.json), SHA-256:
`8f5f9f28ff40c0e62d32bbefb010027fc2e38b20a8116edb42f86053e5120be1`.
[Läsande verifiering](reference-proposal-verification.json) och
[förberedelseverktyg](prepare-reference.mjs).

- Produktcommit: `62e78482b6537348eaabca087a004662d31366d5`.
- Träd: `ad486fbb631af14f59d6a055ee2dc2a3e1dab415`.
- Referensmanifest: `8b62b9e298f20c3b6a6456631ef3b42a898aa14c12e857c5a02cdab7f913c545`.
- **455 skyddade filer och 104 migrationer**; samtliga 454 tidigare skyddade
  sökvägar, 103 tidigare migrationer och KAN-122/124/145 bevaras.

Förslaget anger exakta framtida ändringar av tre kontroll-/testfilers fasta
pinnar samt tillägget i PRODUCT-INTEGRITY.md. Det virtuella framtida läget
passerar och sex negativa fil-/migrationslåsprov nekar. Inga verkliga pinnar
eller skyddade referenser ändras här.

Fyra godkända TS-filer har rena CRLF i arbetskopian och LF i Git. Text och
kompilerat program är identiska; den redan befintliga permanenta regeln
accepterar detta. Exakta rå-/Git-hashar finns i förslaget. Inga arbetsbytes
behöver normaliseras och inga sådana ändringar har gjorts.

## Befintligt visuellt underlag och nästa steg

Öppna [datorbilden](receipt-desktop.png) och [mobilbilden](receipt-mobile.png).
Båda visar faktisk SIE-dialog med syntetiskt kvitto: en vanlig verifikation
och tydligt åtskild extra teknisk IB. Bilderna kopierades byteexakt från
tidigare verifierad KAN-163-körning; [källor/hashar](visual-evidence.json).
Ingen ny visuell provkörning eller verklig import gjordes i detta steg.
De tio tidigare browsergrupperna för precision/valuta/överlapp/konflikt
återanvänds enligt [browser.json](browser.json).

**Fortsätt i samma chatt** med visuell acceptans och separat exakt
referensbeslut. Någon sådan övergång har inte godkänts eller genomförts här.
Ingen ny produktimplementation, full systemregression, DB-skrivning,
hosted migration, push, deployment, kunddata- eller Kontrollcenterändring.
Jira lämnas In Progress. Äldre ospårat/ignorerat material och worktrees bevaras.
