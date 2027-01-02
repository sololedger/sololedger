# KAN-161 – exakt Staging-GO att godkänna

**Förberett, inte verkställt.** Permanent referens och visuell acceptans PASS.
Ingen hosted migration, push eller deployment har gjorts.

## Exakt kandidat

- Klient/releasecommit: `34137b4ec5d07d2471d263435679ef588774cd3b`.
- Lokal releasegren: `codex/KAN-161-staging-release`.
- Produktreferens: `b389bdd03d48516ac117f5b64995ca0fa8adb564`.
- Migration: `20270101180000_kan161_invoice_year_end_guards.sql`.
- Migrationens SHA-256:
  `bc101c8f61dc7d6321899d0b9d579a9fc421cc98c6b6f39ba3e01d2a7812d24f`.
- Supabase Staging: `fzxqiqenqjzhlyxxpvhg`; Git-mål endast `staging`.
- Vercel Preview: projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`,
  team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / `sololedger1`.
- Fast alias: `sololedger-git-staging-sololedger1.vercel.app`.

[Kandidatbevis](staging-candidate.json): Staging kan snabbspolas till kandidaten.
Endast två produktfiler och en ny migration skiljer från befintlig Staging.
Stagings GitHub-träd bevaras; de två Production-workflows som finns i arbetsgrenen
är uteslutna. Ingen worktree har skapats eller ändrats. Main och staging är orörda.

## Samlat GO – kan lämnas i samma chatt

> GO för Staging KAN-161: installera endast migration 20270101180000 med ovanstående
> exakta SHA-256 och publicera klientcommit 34137b4ec5d07d2471d263435679ef588774cd3b
> enbart till staging via ordinarie Git/Vercel-väg. Genomför den avgränsade planen
> nedan, inklusive tre nya syntetiska Staging-kohorter i ROLLBACK och verifiering av
> det fasta Staging-aliaset. Jag håller SoloLedger stängt på alla enheter och inga
> ekonomiska försök pågår. Inget GO för Production eller ändring av verkliga kunduppgifter.

## Kort verifieringsplan

1. Verifiera stängd app, oförändrade Git-refar, rätt Staging-identitet samt läsande
   kontroll av live-ledger, 13 exakta funktionsförbilder och ACL. Officiell befintlig
   CLI 2.120.0 ska i dry-run visa **endast den nya migrationen**, inga seeds/roller.
   Bevara accepterad Staging-markör 20261205074651 utan history repair eller omspel.
2. SQL först: installera atomiskt via den etablerade CLI/poolervägen. Kontrollera
   version, registrerad SQL, alla 13 funktioner, ACL och oförändrad äldre historik.
3. Klient därefter: push endast till staging, READY på exakt godkänt SHA, rätt team,
   projekt och Preview. Verifiera/korrigera enbart fasta Staging-aliaset med befintlig
   hjälpare; verifiera levererad klient och Staging-Supabase. Production lämnas orörd.
4. Tre små syntetiska ROLLBACK-prov: ångring över nyår stoppas utan journaländring;
   obetald faktura måste bli fordran före momsavslut och januaribetalning ger ingen ny
   intäkt/moms; förskottsfaktura med datum i olika år stoppas utan journal. Kontrollera
   relevanta journal-/moms-/NE-/dashboardbelopp, replay, isolering och noll testrester.
   Befintliga lokala årslås-/IB-prov och övriga accepterade ekonomiska PASS återanvänds.
5. Skrivfri publik smoke och produktägarens acceptans i ny privat session efter
   klartecken. Ingen verklig bokning som test. Ingen full regression.

Avbryt vid drift i refar/förbilder, annan dry-run-plan, oklar miljö eller aktiv app.
Vid klient-/aliasfel efter SQL hålls appen stängd; automatisk återställning av enbart
klienten ingår inte. Separat beslut behövs för återställning eller Production.

[Kompatibilitet och riskgränser](REFERENCE-AND-STAGING.md),
[migrations-/CLI-underlag](staging-preparation.json),
[permanent referenskvitto](permanent-reference-result.json).
