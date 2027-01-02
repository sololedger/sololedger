# KAN-161 – Staging publicerat, tekniskt PASS

**Redo för produktägarens Staging-acceptans.** Appstängning och avsaknad av
pågående ekonomiska försök bekräftades före SQL-steget. Produktmål och
prioriteringar enligt [AGENTS.md](../../../AGENTS.md) gäller: enkelt,
korrekt och spårbart för Jessika. Ingen Production-publicering.

- Klient på Git staging: `34137b4ec5d07d2471d263435679ef588774cd3b`.
- Migration: `20270101180000_kan161_invoice_year_end_guards.sql`, SHA-256
  `bc101c8f61dc7d6321899d0b9d579a9fc421cc98c6b6f39ba3e01d2a7812d24f`.
- Supabase Staging `fzxqiqenqjzhlyxxpvhg`, historik 102 → 103. Alla 13
  funktioner och registrerad SQL verifierade. Äldre historik, ACL/effektiva
  rättigheter, ägare, RLS, tabeller, constraints, index, policies och triggers
  bevarade. Kontrollcenters tre metadataberoenden är oförändrade.
- Befintlig officiell Supabase CLI 2.120.0: dry-run exakt en migration,
  inga seeds/roller; därefter atomisk installation med versionsidentitet.
  Accepterad Staging-markör 20261205074651 bevarad utan history repair.
- Git-triggerad Vercel Preview READY: `dpl_Boge38Tp1d9KJBLVSL4tqGNZ9adu`,
  projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team `sololedger1`.
  Exakt Git-SHA, Preview, levererad klient och Staging-Supabase verifierade.
- Fast alias korrigerat från `dpl_2z2KebUWLTh7jinBUqeGS8gtsMEK` till nya
  deploymenten. Alla andra alias oförändrade. Production ligger kvar på
  main `3e009223bc3584b3aa20da4cd089fe7aaf0b08fc` och
  `dpl_Dnn6A9Uq1FNihmgddZ4m8TzFCrfx`.

## Riktad verifiering

Tre nya syntetiska Staging-fall, samtliga i ROLLBACK, PASS:

1. Betalning 2026 kan inte ångras automatiskt till 2027. Journal/fakturastatus
   oförändrade, R1/R11 1 000, bank 1 250 och moms 250. Avslag kan återläsas.
2. Känd obetald faktura stoppar sista momsavslut. Efter bokslutsfordran:
   fordran 1 250, R1/R11 1 000 och moms 250. Avslut 250 och januarireglering
   ger bank 1 250, fordran 0, R1/R11 0 och moms 0 i 2027. Replay och
   SQL-ägarisolering verifierade. Journal, moms, NE och dashboard avstämda.
3. Kundförskott/faktura 7 500 med datum i olika år stoppas i granskning och
   skrivväg, utan faktura eller journal. Terminalt avslag/replay fungerar.

Noll kvarvarande auth-, profil-, faktura-, boknings-, transaktions-, journal-,
momsperiod-, kvitto- och Storage-rader för testidentiteterna. Efter proven
är schema, behörigheter och ledger exakt desamma som efter installationen.
Accepterade lokala ekonomiska prov inklusive årslås/IB återanvänds.
Detta är verkliga hosted SQL/RPC-prov med syntetisk SQL-identitet, inte ett
nytt fullständigt hosted Auth-/sessionslivscykelprov.

Tre befintliga skrivfria publika Playwright-röktester PASS: inloggningsvy,
växling registrering/återställning och frågelänk genom omladdning. Faktisk
levererad HTML/JS/CSS hämtades via officiell Vercel CLI:s GET-proxy för
Preview-skyddet; externa och skrivande anrop blockerades. Ingen ny
implementation, full regression eller ändring av verkliga kunduppgifter.

[Samlat kvitto](staging-final.json) och [maskinella bevis](staging-evidence/).
Körharness, loggar och exakta syntetiska prov finns i coverage/kan161-staging.
Ingen CLI-uppgradering eller kataloglänkning gjordes; explicit projekt-ID
användes för Vercel-kontrollen. Staging-publiceringen ändrade inga projektinställningar.

## Produktägarens acceptans

Öppna [Staging](https://sololedger-git-staging-sololedger1.vercel.app/) i en
**ny privat webbläsarsession**. Du kan nu öppna Staging efter publiceringspausen.
Kontrollera Kundfakturor och att årsskiftesmeddelandet är tydligt och läsbart
på dator/mobil. Vid prov av registreringsformuläret: använd endast syntetiska
uppgifter och en ofarlig provbilaga; fyll alla obligatoriska fält, fakturadatum
10/12/2026 och tjänstedatum 15/01/2027. **Granska faktura** ska vara spärrad.
Ingen faktisk registrering, betalning, momsavslut eller årslåsning behövs.
De ekonomiska testposterna är återställda och finns därför inte kvar i appen.

Rapportera **Staging PASS** eller konkret avvikelse i samma chatt.
Production kräver separat exakt GO efter Staging-acceptans. Befintliga
begränsningar om historisk rättelse, konservativa kundförskott och äldre
moms-/bokslutsunderlag kvarstår. Kontrollcenter och verkliga kunduppgifter
är orörda. Äldre ospårat/ignorerat material och worktrees bevaras.
