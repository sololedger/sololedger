# KAN-141 D – Staging publicerad och tekniskt verifierad

**PASS för teknisk Staging-verifiering. Produktägarens praktiska acceptans
och separat GO för Production återstår.**

Produktmålet och prioriteringarna i AGENTS.md gäller: korrekt och begriplig
bokföring för Jessika år efter år. Ingen faktisk årslåsning eller åtkomst till
verklig kunddata ingick i verifieringen.

## Exakt release och miljö

- Godkänd lokal källa: `2294a4cc29df9ef642266e43cde1c33bb6b5a476`.
- Tidigare Staging: `987f630168aef85adfacd38cb7da6eae20fb881d`.
- Publicerad Staging: `da15db26d7df2c0d4ea8ba8b0d9a730241b211b5`.
- Bevarad separat branch: `codex/KAN-141-staging`.
- Deployment: `dpl_9y5Tz6ncJa463sntbLWPCxuT4kBe`, READY, Git `staging`,
  vanlig Preview, projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`,
  team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / `sololedger1`.
- Unik Preview: `sololedger-bp46z0dq3-sololedger1.vercel.app`.
- Fast acceptansadress:
  <https://sololedger-git-staging-sololedger1.vercel.app/>.
- Levererad klient verifierad mot Supabase Staging `fzxqiqenqjzhlyxxpvhg`;
  inga Production-Supabase-adresser i de kontrollerade klientfilerna.

GitHub main/staging och Vercels befintliga deployment-/aliasstatus kontrollerades
före överföringen. En ny branch skapades i befintlig arbetskopia, utan worktree-
skapande eller borttagning av brancher. Endast 171 sökvägar i den godkända
KAN-141-diffen fördes över. Staging-trädet matchar den godkända källan exakt
utom de två tidigare frånvarande Production-only workflowfilerna; de förblir
frånvarande i Staging. Ingen miljökonfiguration eller SQL/migration ändrades.

En kontrollerad merge bevarar tidigare Staging som första förälder och exakt
godkänd källa som andra. Det gör också originalcheckpointen
`96c32748acf0136a47f7201566b87919c6812397` nåbar i den publicerade Git-historiken.
Dess GitHub-objekt och träd `e9bd99ece096b4fb338a4595d2e9d2f1909ca78d`
verifierades efter push. Referensen kan därmed hämtas med den normala fulla
Staging-historiken, utan att publicera en extra arbetsbranch eller byta pin.
Ingen automatisk bred filmerge användes: indexet fylldes endast med godkända
sökvägar och jämfördes före commit/push. Pushen var en vanlig fast-forward
enbart till `refs/heads/staging`, utan force.

## Verifiering

- Samma skyddade Git-objekt som godkänd källa; ordinarie integritetskontroll
  PASS utan kandidatgodkännande. Registret är tomt och permanent pin/migrations-
  lås är oförändrade. B/C:s godkända regressioner återanvändes.
- Vercel READY och exakt SHA/branch/projekt/team/Preview verifierade.
- Etablerad aliashelper kördes först efter godkänd publicering och READY-
  kontroll. Det fasta aliaset behövde korrigeras från
  `dpl_9XG5xrNNymyvVCmKzAQ51WCjAPG8` till den nya deploymenten. Före-/efter-
  kontroll verifierade övriga alias oförändrade samt byteidentiska levererade
  JavaScript-filer på unika Previewn och fasta aliaset.
- **3/3 publika röktester PASS** på fasta aliaset. De befintliga testen i
  `tests/e2e/public-auth.spec.ts` kördes oförändrade i nya utloggade kontexter.
  En ignorerad testwrapper tillät endast GET/HEAD på rätt Staging-origin och
  blockerade externa/Supabase-anrop och WebSockets. Inga inloggningsuppgifter,
  bokningar, återställningsutskick eller årslåsningar skickades.
- Kortlivad OIDC tillfördes av befintlig CLI till processmiljön. Headern
  skickades endast till Staging-origin. Ingen token, authlagring, trace, video
  eller annan inspelning sparades i granskningsunderlaget.

Den här kontrollen verifierar Preview-klassificering, angivna variabelnamn,
publik Supabase-URL och levererad klient. Den läser inte serverhemligheternas
värden och påstår inte att dessa individuellt verifierats. RPC-provets tidigare
begränsning kvarstår enligt B.8:s `RPC-LIMITATION.md`; inga nya hosted
bokförings-/RPC-skrivprov kördes i D.

## Production oförändrad

GitHub main är fortsatt `a3f335318d930abad6913ae119b4874339701d5d`.
Production-deployment `dpl_j6TZEvvxMM6FbWFXieubaUXWb363` är READY med target
Production och Git main på samma SHA. Följande tre alias pekar fortsatt på den:

- `sololedger.vercel.app`
- `sololedger-sololedger1.vercel.app`
- `sololedger-git-main-sololedger1.vercel.app`

Ingen Production-publicering, DB-/SQL-/migrationsändring, faktisk årslåsning,
Jira- eller Kontrollcenterändring gjordes.

## Verktygsavvikelse och godkännanden

Vercel-pluginen returnerade 404 för kända resurser. Befintlig autentiserad
Vercel CLI gav verifierbara svar mot exakt samma team/projekt och användes
som etablerad fallback. Detta var ett verktygs-/åtkomstproblem, inte en
konstaterad avvikelse i deploymenterna.

Automatisk godkännandegranskning nekade aliashelpern **före push**, eftersom
`--approved` kan ändra aliaset vid avvikelse. En ren läsande HTTP GET användes
i stället. Efter godkänd push, exakt READY-kontroll och inom den stående
Staging-aliasauktoriseringen kördes helpern och korrigerade endast rätt alias.
Avslaget kringgicks inte genom en indirekt muterande kontroll före push.
Extra manuella godkännanden: **0**.

## Förslag till kort praktisk acceptans – ingen årslåsning

Använd ett dedikerat **Staging-testkonto och syntetiskt underlag**:

1. Öppna NE för ett avslutat testår med en känd fakturaspärr. Gå till Fakturor,
   hantera testfakturan och återvänd till NE utan omladdning. Just fakturans
   besked ska uppdateras efter ny kontroll; andra giltiga spärrar ska kvarstå.
2. Växla år och tillbaka. Ny fakturakontroll ska göras; gamla besked ska inte
   återkomma och årslåsknappen ska vara spärrad under laddning.
3. Om befintliga syntetiska gränsunderlag finns: negativt 19xx-belopp −0,01 kr
   samt NE-differens ±0,02 kr ska ge avvikelse. Kontrollera begripliga belopp
   och hänvisningar. Skapa/importera inga nya testunderlag utan separat beslut.

**Klicka inte på Lås räkenskapsår.** Full lokal gränsregression är redan
godkänd; detta är produktägarens praktiska Staging-acceptans. Separat GO krävs
för varje Production-release.

`result.json` sammanfattar utfallet. Övriga JSON-kvitton och röktestloggen i
denna katalog innehåller endast sanerat granskningsunderlag. Den lokala
dokumentationscheckpointen efter publiceringen pushas inte och ändrar inte
Staging-committen som ska accepteras. Den aktiva statusen finns i PROJECT_STATE.md.
