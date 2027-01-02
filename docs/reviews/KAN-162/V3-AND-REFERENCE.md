# KAN-162 – V3 klar, permanent referens föreslagen

**PASS inom verifierad lokal omfattning. Kandidaten är återkallad och registret
exakt tomt. Ingen permanent referens är aktiverad.** Produktcheckpoint
`4fd6b1b4ebf7be7200c2ad376e1815678d00a8c0` och godkända produktbytes är oförändrade.
Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) och KAN-156 gäller:
enkelt, korrekt och spårbart för Jessika. Inget annat auditfynd ingår.

Projektledaren har godkänt lokal implementation och rapporterad ekonomisk
verifiering med PASS inom verifierad omfattning, inklusive dokumenterade
K1-avgränsningar och begränsningar för historisk rättelsehantering.

## Exakt lokal kandidatverifiering

Godkänt V3-manifest:
`eade6fc0beeb9f002c89b19b32682275df2ddd438d7ad7d07953d4485dacc0da`.
Första verifierade mottagningstid 2027-01-02 08:25:02 UTC. Registrerat fönster
till 2027-01-03 08:20:02 UTC (23 timmar 55 minuter), konservativt inom högst
24 timmar från GO. Ingen förlängning. Återkallat efter proven 08:32:17 UTC.

[Kvitto](v3-gate-result.json): exakt V3-grind före/efter, KAN-141-klientprov,
[NE-navigering](ne-navigation-result.json) och [NE-UX](ne-ux-result.json) PASS.
Efter återkallelse nekades både kandidatläget och ordinarie läget. Registerfilen
återställd till exakt tomma Git-bytes. Alla godkända produkt-, stöd- och
granskningsbytes verifierades oförändrade. Godkännanderegistret förblir tomt.

Första sandboxförsöket stoppades före browserprov av saknad Playwright-sökväg.
Kandidaten återkallades före fortsatt körning. Den etablerade PowerShell-vägen
utanför sandboxen använde befintlig installation och passerade. Ingen installation
eller konfigurationsändring. Ursprungliga felloggar och giltig fortsättning är
bevarade under `coverage/kan162-v3/`; detta var ett infrastrukturfel.

[Återanvända bevis](reused-evidence.json): ekonomiska prov och kohorter kördes
inte om. Mekanismens tidigare PASS återanvänds efter exakta kontroll-/test- och
logghashkontroller; paket/låsfil/konfiguration är oförändrade. Ingen full
systemregression, ny implementation eller DB-skrivning i detta steg.

## Permanent referens – endast förslag

[Exakt förslag](permanent-reference-proposal.json), SHA-256
`a2d3e3ff98c54ff88af58925c264efde338717f2a34041b2b252f2ae0b3afc6f`.
[Läsande verifiering](reference-proposal-verification.json) och
[förberedelseverktyg](prepare-reference.mjs).

Produktcommit `4fd6b1b4ebf7be7200c2ad376e1815678d00a8c0`, träd
`15c1c365156ef051f33d6a36fb86446fd0ea9583`, referensmanifest
`bc1379db3c070fc5f56771ff98b6abdc1a3f206b19b72c8e3619b13357003654`.
454 skyddade filer och 103 migrationer. Alla 453 tidigare skyddade sökvägar,
102 gamla migrationer och KAN-122/124/145 bevaras. Förslaget anger exakta framtida
fasta kontroll-/testpinnar och dokumentationsbytes. Framtida kontroll provades
i privat modulkopia med sex negativa filprov; inga verkliga pinnar ändrades.

## Enkel visuell acceptans

Öppna befintliga [datorbilden](review-1280.png) och [mobilbilden](review-390.png).
Kontrollera läsbarhet, betalningsdatum **15/09/2026**, kostnadsdatum **01/01/2027**
och förklaringen att kostnaden påverkar nästa år medan moms följer betalningen.
Svara **Visuellt PASS** eller beskriv önskad ändring. Ingen ny bildkörning krävs.

Fortsätt i samma chatt med visuell acceptans och separat exakt referensbeslut.
Ingen permanent referensaktivering, hosted migration, push, deployment, ändring
av verkliga kunduppgifter eller ändring av Kontrollcenter har gjorts. Äldre
ospårat/ignorerat material och worktrees är bevarade. Jira lämnas In Progress.
Ursprungligt README/manifest och tidigare bevis har inte skrivits om.
