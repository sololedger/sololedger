# KAN-162 – Staging publicerat, tekniskt PASS

**Redo för produktägarens Staging-acceptans.** Appstängning och avsaknad av
pågående ekonomiska försök bekräftades före SQL-steget. Produktmål och
prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller. Ingen Production-publicering.

- Klient på Git staging: `f89a6abb2b3b4e94410efc5aa9244f8b502987b7`.
- Migration `20270102075647_kan162_prepaid_payment_date.sql`, SHA-256
  `c7b57c1ff7d5e5f8e107d0336cbb21184499b608a0ec38e3753b7b0d8bb24f5c`.
- Supabase Staging `fzxqiqenqjzhlyxxpvhg`, historik **103 → 104**. Officiell
  CLI 2.120.0 installerade atomiskt före klienten, med exakt versionsidentitet.
  Två funktionskroppar och lagrad SQL verifierade; äldre ledger inklusive
  Staging-markör `20261205074651` samt ACL/ägare/effektiva rättigheter, RLS,
  tabeller, constraints, index, policies och triggers bevarade.
- Git-triggerad Vercel Preview **READY**, deployment
  `dpl_4cM72g35C58vGHM5FRb5Nh1c5M3H`, rätt SHA/projekt/team och faktisk
  levererad klient med rätt Staging-Supabase verifierade via officiell CLI.
- Fast alias korrigerat från `dpl_Boge38Tp1d9KJBLVSL4tqGNZ9adu` till den
  nya deploymenten. Alla andra alias oförändrade. Production ligger kvar på
  main `8e121957da248bf3e74a5ddc91cdef865db5d4e8`, deployment
  `dpl_9rhCGDPc1UpmVHYQkHKUHxcLJPVu`.

## Riktad verifiering

Tre nya syntetiska Staging-kohorter, samtliga i ROLLBACK, PASS:

1. Årsmoms/fullt avdrag: 7 500 kr betalt **2026-09-15**, bank −7 500,
   förskott 6 000 och ingående moms 1 500. R6/R11 = 0 år 2026.
   Januari 2027: kostnad 6 000 och förskottet upplöst, utan ny bank eller moms.
2. Kvartalsmoms/fullt avdrag: september/Q3 = 1 500 i ruta 48, Q4 = 0.
   Stängd Q4 hindrar inte september; stängd betalperiod stoppar en ny bokning
   utan fler journalrader. Samma års-/resultatfacit som ovan.
3. Månadsmoms/inget avdrag: september bank −7 500 och förskott 7 500, ingen
   2641. Januari kostnad 7 500, förskott 0 och ingen ny bank/moms.

Journal, bank, momsrapport, resultat, NE och dashboard är avstämda mot fasta
facit. Replay ger samma två verifikationer; främmande ägares kategori nekas.
K1-gränsen och saknad uttrycklig förskottsgrund nekas utan nya journaler.
Noll testrester verifierade i tio berörda domäner, inklusive Auth/profil,
konton, transaktioner/journal, kvitton och verifikationsräknare. Schema och
migrationshistorik är oförändrade efter provens ROLLBACK.

Lokala årslås-/IB-/samtidighets-/rättelseprov och övriga accepterade ekonomiska
PASS återanvänds. Detta är hosted SQL/RPC med syntetisk SQL-identitet, inte ny
full hosted Auth-/sessionslivscykelverifiering. Ingen historisk journalrättelse.

Tre befintliga skrivfria publika Playwright-röktester PASS: login, växling till
registrering/återställning och frågelänk genom omladdning. Faktisk levererad
HTML/JS/CSS lästes via officiell Vercel CLI för Preview-skyddet; externa och
icke-GET-anrop blockerades. Första provstarten saknade föregående releases
isolerade ESM-testinställning; denna återanvändes utan produkt-/beroendeändring
och ett avgränsat nytt försök passerade. Ingen full regression eller ny implementation.

[Samlat kvitto](staging-final.json), [maskinella bevis](staging-evidence/).
Körharness/loggar och exakta syntetiska prov är bevarade under
`coverage/kan162-staging`. Ingen CLI-uppgradering eller kataloglänkning gjordes.
Verkliga kunduppgifter och Kontrollcenter är orörda.

## Produktägarens acceptans

Du kan nu öppna [Staging](https://sololedger-git-staging-sololedger1.vercel.app/)
i en **ny privat webbläsarsession**. Granska ett utkast med syntetisk text,
betalningsdatum **15/09/2026**, belopp **7 500 kr**, vanlig tjänstekategori och
förskott för en ej påbörjad enskild leverans i **januari 2027**. Kontrollera
betalningsdatum, momsavdrag enligt sparad profil och att båda konteringarna går
att läsa genom scrollning. **Tryck inte Bekräfta och bokför**; ingen verklig
bokning behövs för acceptansen. Testposterna är återställda och finns inte kvar.

Rapportera **Staging PASS** eller konkret avvikelse i samma chatt.
Production kräver separat exakt GO efter Staging-acceptans. K1-avgränsningar,
historiska rättelsegränser och övriga befintliga begränsningar kvarstår.
