# KAN-163 – exakt Staging-GO att godkänna

**Förberett, inte verkställt.** Permanent referens, V3 och visuellt underlag
för dator/mobil PASS. Ingen hosted migration, push eller deployment gjord.

## Exakt kandidat

- Releasecommit: **`39a0807ad919ddf4442d06c0941de76fb3f8353b`**.
- Lokal releasegren: `codex/KAN-163-staging-release`.
- Godkänd produktreferens: `62e78482b6537348eaabca087a004662d31366d5`.
- Migration: **`20270102125412_kan163_sie_integrity.sql`**.
- Migrationens SHA-256:
  **`a4f6645c68ab2819848a723de71592736044fcf20481dd1db321afdadf2e4e74`**.
- Supabase Staging: `fzxqiqenqjzhlyxxpvhg`; Git-mål endast `staging`.
- Vercel Preview: projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`,
  team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / `sololedger1`.
- Fast alias: `sololedger-git-staging-sololedger1.vercel.app`.

[Kandidatbevis](staging-candidate.json): Staging kan snabbspolas till kandidaten.
Exakt de sju godkända produktfilerna skiljer från befintlig Staging och alla
skyddade produktbytes matchar den accepterade referensen. Stagings GitHub-träd
bevaras; två Production-workflows ingår inte. Ingen annan produktfunktion läggs
till. Main, staging och aktiv checkout är orörda; ingen ny worktree skapades.
Origin lästes skrivskyddat: Staging
`f89a6abb2b3b4e94410efc5aa9244f8b502987b7`, main
`d9f13eda76e73fab1a459a7d8f67474f36661e40`. Refarna kontrolleras igen före publicering.

## Samlat GO – kan lämnas i samma chatt

> GO för Staging KAN-163: installera endast migration 20270102125412 med ovanstående
> exakta SHA-256 och publicera releasecommit 39a0807ad919ddf4442d06c0941de76fb3f8353b
> enbart till staging via ordinarie Git/Vercel-väg. Genomför den avgränsade planen
> nedan, inklusive två nya syntetiska Staging-kohorter i ROLLBACK och verifiering av
> det fasta Staging-aliaset. Jag håller SoloLedger stängt på alla enheter och inga
> ekonomiska/importförsök pågår. Sparade försök ska bevaras. Inget GO för Production
> eller ändring av verkliga kunduppgifter/Kontrollcenter.

## Kort verifieringsplan efter separat GO

1. Verifiera stängd app, oförändrade Git-refar, exakt Staging-identitet samt
   läsande kontroll av live-ledger, två funktionsförbilder, ACL och relevanta
   constraints/index/RLS/triggers. Befintlig officiell CLI **2.120.0** ska i
   dry-run visa **endast 20270102125412**, inga seeds/roller. Använd etablerad
   TLS-session-pooler/PGPASSFILE utan credentialläsning. Bevara den accepterade
   Staging-markören `20261205074651` med befintlig projektion, ingen repair/omspelning.
2. Installera endast godkänd SQL atomiskt med samma versionsidentitet.
   Verifiera exakt lagrad SQL/version, båda funktionsdefinitionerna, ägare/ACL,
   tidigare migrationshistorik och oförändrade skydd. SQL installeras först.
3. Publicera exakt releasekandidat genom Git-push **endast till staging**.
   Ingen extra direktdeployment. Verifiera READY, SHA, Preview, team/projekt,
   levererad klient och Staging-Supabase via befintlig officiell Vercel CLI.
   Verifiera/korrigera endast fast Staging-alias med befintlig hjälpare;
   alla Production-alias lämnas orörda.
4. Två syntetiska ägare/kohorter, allt i ROLLBACK: A1 försäljning 125, överlapp
   A1+A2 avvisas helt, därefter enbart A2 insättning 50 ger bank 175,
   resultat/NE 100 och moms 05/10/49 = 100/25/25. Kontrollera identitetskonflikt,
   replay, ägargräns, precision, valuta och gamla kvitton utan delvisa skrivningar.
   Separat IB bank 1 250, kapital −1 000 och tidigare moms −250 plus insättning
   50 ger bank 1 300, ingen ny moms och bevarad historikgranskning. Kontrollera
   balanserad lagrad journal, export av vanlig januari-VER `Öppningsbalans` och
   noll testrester. Tidigare accepterade lokala ekonomiska prov körs inte om.
5. Skrivfri publik smoke och produktägarens acceptans i **ny privat session**.
   Granska syntetisk SIE-förhandsvisning, inklusive avslag för tre decimaler/EUR.
   Avbryt före importbekräftelsen; ingen verklig import behövs för acceptansen.

Avbryt vid ändrade refar/förbilder, annan dry-run-plan, oklar miljö eller aktiv app.
Ingen blandversion används: gammal server + ny SQL nekar obundna kvitton;
ny server + gammal SQL saknar det nya överlappsskyddet. Efter SQL-/klient-/aliasfel
hålls appen stängd; återställning kräver separat beslut och ingår inte automatiskt.
Historiska journaler rättas inte. Ingen full regression eller ny hosted Auth/
sessionsparitetskontroll. Production kräver senare separat exakt GO.

[Kompatibilitet och gränser](REFERENCE-AND-STAGING.md),
[migrations-/CLI-plan](staging-preparation.json),
[permanent referenskvitto](permanent-reference-result.json).
