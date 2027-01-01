# KAN-159/160 – exakt Staging-GO att godkänna

Status: förberett, inte verkställt. Permanent referensövergång är separat
godkänd och PASS. Giltiga lokala ekonomiska prov återanvänds.

## Exakt kandidat och mål

- Klient-/releasecheckpoint: **ffa1a90d3aab006161c3c4ea459e38b18a4ccb6a**.
- Lokal förberedelsebranch: `codex/KAN-159-160-staging-release`.
- Befintlig Staging-bas: `7c1314b48891df124d501731fb4914682ea30522`.
- Produktreferens: `faddc5b23997cec968a7fbb4192442934cbc5939`, manifest
  `9bcd66128ab3d992c66295c9336597d73224fcda995f93aae28e09451e5428a8`.
- En ny migration: **20270101130000_kan159_vat_closing_rounding.sql**.
  SHA-256: `99f359c299d1c9dc488d9670c44af1c55c43dbf9f77ff704d8703d5408eba1c6`.
- Supabase Staging: **fzxqiqenqjzhlyxxpvhg**.
- Vercel: projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team
  `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / `sololedger1`, Git `staging`, Preview.
- Enda alias: https://sololedger-git-staging-sololedger1.vercel.app/.

Kandidaten är förberedd med etablerad virtuell indexmetod: produkt, tester,
kontrollkod och dokument är identiska med referenscheckpointen 85e5b0a;
befintligt Staging-.github-träd behålls exakt. De två Production-only-
workflows som redan är uteslutna i Staging läggs inte tillbaka. Kandidaten
har Staging-basen som förälder och kan senare fast-forwardas utan force.
Aktiv checkout, staging och main har inte flyttats. [Maskinellt underlag](staging-candidate.json).

## Föreslagen exakt befogenhet efter uttryckligt GO

1. Verifiera ref-/miljöidentiteter och godkända filbytes. Om remote staging
   inte längre motsvarar förväntad bas, stoppa för nytt kandidatbeslut.
2. Bekräfta att produktägaren är ensam användare, att inga ekonomiska åtgärder
   pågår och att alla SoloLedger-flikar hålls stängda. Ingen ny stoppmekanism.
   Kvarstående risk för äldre token/sessioner följer accepterad bedömning.
3. Genom etablerad officiell Supabase CLI-väg: läs förbilder/historik och
   verifiera att endast exakt migration 20270101130000 ska köras. Bekräfta
   transaktionsgränsen för den exakta CLI-körningen före första DB-skrivning;
   annars stoppa. Ingen historisk replay, baseline, include-all, history-repair,
   roll-/lösenords-/miljöändring eller Production-fallback ingår.
4. Applicera endast den angivna nya migrationen på verifierad Staging.
   Kontrollera exakt registrerad version/SQL och relevanta funktioner/grants.
5. Fast-forwarda lokal staging till exakt klientcheckpoint ovan och pusha
   **endast staging**. Använd ordinarie Git-utlöst Vercelbygge; ingen extra
   direktdeployment. När exakt kandidat är READY: etablerad aliasverifiering
   enligt docs/STAGING-ALIAS.md. Övriga alias, särskilt Production, bevaras.

SQL kommer först. Appen öppnas inte mellan SQL och verifierad klient.
Vid misslyckande hålls appen stängd; ingen ensidig klientåterställning eller
SQL-återställning görs utan separat beslut.

## Kort verifieringsplan som ingår i förslaget

- Läsande kontroll av exakt migration, funktionsförbilder/-resultat och
  relevanta effektiva EXECUTE-rättigheter. Tidigare accepterad KAN-146-
  migrationshistorik bevaras; inget generellt krav på identiska historikantal.
- Tre små nya syntetiska ROLLBACK-fall i Staging, med isolerad testidentitet:
  25 − 4,90 ger avslut/avräkning 21 och dokumenterad 0,90-differens;
  parvis avstämd nollaktivitet stängs utan fiktiv verifikation;
  kontantbetalt EU-inköp 128,14, årsmoms och inget avdrag ger moms 32,04 och
  avslut 32. Kontrollera journal, moms, NE/resultat, dashboard/uttagsunderlag
  samt relevant replay/ägarkontroll. Befintliga lokala facit återanvänds.
  Inga verkliga kunduppgifter, raderingar eller reset används.
- Kontroll av exakt READY-SHA, levererad klient, Preview-/Supabase-mål och
  aliasmappning. Kort skrivfri browserkontroll; ingen full systemregression.
- Efter tekniskt PASS: produktägaren öppnar en ny privat session vid rätt
  Staging-adress och granskar momsrapport/granskningsdialog på dator/mobil.
  Ingen verklig bokning behövs för den visuella acceptansen.

Godkännandet av detta förslag ska uttryckligen omfatta den exakta migrationen,
klientcheckpointen, staging-push/aliassteg och de tre syntetiska verifieringsfallen.
Ingen åtgärd i Production ingår. **Fortsätt i samma chatt.**
