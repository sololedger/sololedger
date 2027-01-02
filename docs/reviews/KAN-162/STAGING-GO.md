# KAN-162 – exakt Staging-GO att godkänna

**Förberett, inte verkställt.** Permanent referens, visuell acceptans och
scrollning till båda konteringarna före bokföring PASS. Ingen hosted migration,
push eller deployment har gjorts.

## Exakt kandidat

- Klient/releasecommit: `f89a6abb2b3b4e94410efc5aa9244f8b502987b7`.
- Lokal releasegren: `codex/KAN-162-staging-release`.
- Produktreferens: `4fd6b1b4ebf7be7200c2ad376e1815678d00a8c0`.
- Migration: `20270102075647_kan162_prepaid_payment_date.sql`.
- Migrationens SHA-256:
  `c7b57c1ff7d5e5f8e107d0336cbb21184499b608a0ec38e3753b7b0d8bb24f5c`.
- Supabase Staging: `fzxqiqenqjzhlyxxpvhg`; Git-mål endast `staging`.
- Vercel Preview: projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`,
  team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / `sololedger1`.
- Fast alias: `sololedger-git-staging-sololedger1.vercel.app`.

[Kandidatbevis](staging-candidate.json): Staging kan snabbspolas till kandidaten.
Exakt sex produktfiler och en ny migration skiljer från befintlig Staging.
Alla skyddade produktbytes matchar accepterad referens. Stagings GitHub-träd
bevaras; två Production-workflows är uteslutna. Main, staging och aktiv checkout
är orörda. Ingen ny worktree skapades. Git-refarna lästes från verifierat origin:
Staging `34137b4ec5d07d2471d263435679ef588774cd3b`, main
`8e121957da248bf3e74a5ddc91cdef865db5d4e8`; de ska kontrolleras igen före publicering.

## Samlat GO – kan lämnas i samma chatt

> GO för Staging KAN-162: installera endast migration 20270102075647 med ovanstående
> exakta SHA-256 och publicera klientcommit f89a6abb2b3b4e94410efc5aa9244f8b502987b7
> enbart till staging via ordinarie Git/Vercel-väg. Genomför den avgränsade planen
> nedan, inklusive tre nya syntetiska Staging-kohorter i ROLLBACK och verifiering av
> det fasta Staging-aliaset. Jag håller SoloLedger stängt på alla enheter och inga
> ekonomiska försök pågår. Sparade försök ska bevaras. Inget GO för Production eller
> ändring av verkliga kunduppgifter/Kontrollcenter.

## Kort verifieringsplan

1. Verifiera stängd app, oförändrade Git-refar, exakt Staging-identitet samt läsande
   kontroll av live-ledger, två funktionsförbilder, ACL och relevanta tabellskydd.
   Befintlig officiell CLI **2.120.0** ska i dry-run visa **endast den nya migrationen**,
   inga seeds/roller. Bevara accepterad Staging-markör `20261205074651` utan repair
   eller omspelning. Använd etablerad TLS-session-pooler/PGPASSFILE utan credentialläsning.
2. Installera endast godkänd SQL atomiskt med bevarad versionsidentitet. Verifiera
   exakt version/lagrad SQL, båda funktionerna, ACL och oförändrad äldre historik.
3. Publicera exakt klientkandidat genom Git-push endast till staging. Verifiera READY,
   SHA, Preview, team/projekt och levererad Staging-klient. Verifiera/korrigera endast
   det fasta Staging-aliaset enligt befintlig hjälpare; Production-alias orörda.
4. Tre syntetiska kohorter i ROLLBACK: årsmoms/fullt avdrag, kvartalsmoms/fullt avdrag
   med september/Q3 och separata periodlås, månadsmoms/inget avdrag. Facit för 7 500 kr:
   bank −7 500 på 15 september; 1790 = 6 000 och moms = 1 500 vid fullt avdrag,
   annars 1790 = 7 500 och ingen 2641. Nästa år kostnadsförs bara förskottet, utan ny
   bank/moms. Kontrollera journal/moms/resultat/NE/dashboard, replay, ägargräns,
   K1-spärr och noll testrester. Lokalt årslås/IB och övriga accepterade PASS återanvänds.
5. Skrivfri publik smoke och produktägarens acceptans i ny privat session efter
   klartecken. Granska ett syntetiskt förskottsutkast utan faktisk bokföring och
   kontrollera betalningsdatum och båda konteringarna. Ingen full regression.

Avbryt vid ändrade refar/förbilder, annan dry-run-plan, oklar miljö eller aktiv app.
SQL installeras före klienten och ingen blandversion används. Vid klient-/aliasfel
efter SQL hålls appen stängd; återställning kräver separat beslut och ingår inte
automatiskt. Historiska journaler rättas inte. Production kräver senare separat GO.

[Kompatibilitet och riskgränser](REFERENCE-AND-STAGING.md),
[migrations-/CLI-underlag](staging-preparation.json),
[permanent referenskvitto](permanent-reference-result.json).
