# KAN-163 – Staging publicerat, tekniskt PASS

Senare status: Staging och produktägarens visuella acceptans av alla tre
SIE-filer är godkända. [Production-leverans och nästa slutacceptans](PRODUCTION.md).
Nedan bevaras det ursprungliga Staging-underlaget.

**Redo för produktägarens skrivfria Staging-acceptans.** Godkänt Staging-GO
följdes, inklusive stängd app och inga pågående ekonomiska/importförsök.
Produktmål/prioriteringar enligt [AGENTS.md](../../../AGENTS.md) gäller:
Jessikas enkla, korrekta och spårbara bokföring först. Ingen Production-publicering.

- Klient/Git staging: **`39a0807ad919ddf4442d06c0941de76fb3f8353b`**.
- Migration **`20270102125412_kan163_sie_integrity.sql`**, SHA-256
  `a4f6645c68ab2819848a723de71592736044fcf20481dd1db321afdadf2e4e74`.
- Supabase Staging **`fzxqiqenqjzhlyxxpvhg`**. Officiell CLI **2.120.0**
  installerade SQL atomiskt före klienten, ledger **104 → 105**. Exakt version,
  lagrad SQL och båda funktionskropparna verifierade. Tidigare migrationshistorik,
  accepterad Staging-markör `20261205074651`, ACL/ägare/effektiva rättigheter,
  RLS, tabeller, constraints, index, policies och triggers är bevarade.
- Git-triggerad Vercel Preview **READY**, deployment
  **`dpl_7E7y8XfNUhYjUbWdBicLzQvDyPAW`**. Exakt SHA, staging-gren,
  projekt/team, Preview-miljö, faktisk levererad klient och Staging-Supabase
  verifierade via befintlig officiell Vercel CLI. Ingen extra direktdeployment.
- Fast alias korrigerat från **`dpl_4cM72g35C58vGHM5FRb5Nh1c5M3H`** / `f89a6abb…`
  till nya deploymenten / `39a0807…`. Alla andra alias är oförändrade.
  Production är fortsatt `d9f13eda76e73fab1a459a7d8f67474f36661e40`,
  deployment `dpl_53hefiRNsfxvPXj2oZtbGH7D8Cwf`.

## Riktad verifiering

Två nya syntetiska Staging-ägare, allt i **ROLLBACK**, PASS:

1. A1 försäljning 125: bank 125, intäkt 100, moms 25. Överlapp A1+A2 nekas
   utan delvis import; därefter enbart A2 insättning 50 ger bank **175**,
   resultat/NE **100** och moms 05/10/49 = **100/25/25**. Identitetskonflikt,
   kvittoreplay, samma fil, främmande ägare, bråkdel av öre, EUR och gammalt
   kvittokontrakt nekas utan fler journaler/batcher/nummer eller kvittokonsumtion.
2. IB bank 1 250, kapital −1 000 och tidigare moms −250 plus egen insättning
   50 ger bank **1 300**, resultat **0**, moms 05/10/49 = **0/0/0** och fortsatt
   historikgranskning. KAN-159/160:s IB-hantering är bevarad. Lagrad journal
   balanserar exakt. Exporten behåller vanlig januari-VER `Öppningsbalans`
   som VER; genuin IB exporteras endast som IB.

Journal, moms, resultat/NE, dashboard och export kontrollerade mot fasta facit.
**Noll syntetiska rester** verifierade i tolv berörda domäner, inklusive Auth,
profil, konton, journal, importbatch/kvitto och verifikationsräknare. Metadata
och migrationshistorik är oförändrade efter provens ROLLBACK. Inga verkliga
kunduppgifter eller historiska journaler har rättats.

Tre slutliga skrivfria publika Playwright-röktester PASS efter godkänd
alias-/klientverifiering: inloggningsvy, växling registrering/återställning och
frågelänk genom omladdning. Faktisk HTML/JS lästes via Vercel CLI för Preview-
skyddet; alla icke-GET- och Production-anrop nekades.

Första aliasefterkontrollen stoppade verifieringen vid en JavaScript-skillnad.
Den faktiska kopplingen och oförändrade övriga alias lästes därefter av;
båda adresserna levererade då identisk HTML. Ett avgränsat **skrivskyddat**
omprov passerade hela JS-/databas-/klientkontrollen utan ny omkoppling.
Orsaken till den första leveransskillnaden är inte fastställd. Preliminära
röktester som startade före slutförd klientkontroll bevaras men används inte
som exakt releasebevis; de tre slutliga proven kördes efter rätt förutsättning.

Tidigare lokala ekonomiska, årslås-/IB-/ångring-/samtidighets- och övriga
accepterade prov återanvänds. Detta är hosted SQL/RPC med syntetisk SQL-identitet,
inte ny full hosted Auth/HTTP-/sessions- eller två-committad-import-paritet.
Ingen full regression, ny implementation, CLI-uppgradering eller projektlänkning.

[Samlat kvitto](staging-final.json), [maskinella bevis](staging-evidence/).
Körharness/loggar och exakta syntetiska prov bevaras i `coverage/kan163-staging`.
GitHub rapporterade defaultgrenens beroendevarningar vid push; KAN-163 ändrar
inga beroenden och varningarna har inte utretts inom detta SIE-uppdrag.
Kontrollcenter, Production och äldre lokalt material är orörda.

## Enkel produktägaracceptans – ingen import ska bekräftas

Öppna [Staging](https://sololedger-git-staging-sololedger1.vercel.app/)
i en **ny privat webbläsarsession** och logga in själv. Öppna **Importera SIE**.
Använd dessa syntetiska filer från `docs/reviews/KAN-163/`:

1. [acceptance-valid.se](acceptance-valid.se): kontrollera att förhandsvisningen
   visar år 2026, en vanlig verifikation med text `Öppningsbalans`, bank 50 och
   egen insättning −50. Ingen IB-post finns i filen. **Bekräfta inte importen**;
   välj en annan fil eller avbryt.
2. [acceptance-fractional.se](acceptance-fractional.se): kontrollera begripligt
   avslag för för många decimaler och att importknappen är spärrad.
   [acceptance-eur.se](acceptance-eur.se): kontrollera avslag för valuta som
   inte stöds och spärrad importknapp.
3. Stäng dialogen. Ingen bokföring ska ha skapats.

Rapportera **Staging PASS** eller konkret avvikelse i **samma chatt**.
Production kräver därefter separat exakt GO.
