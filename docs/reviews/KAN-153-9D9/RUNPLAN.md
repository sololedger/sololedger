# KAN-153 9D.9 – återstående körplan (kräver separat exakt GO)

**34 återstående test-/bygg-/lintkommandon: 28 ordinarie och 6 extra.** Av de 30 platser som inte kördes i 9D.7 återanvänds 112 och 120. Tabellen redovisar alla 30. Inga prov körs här.

## Ordinarie ordning 111–140

| Nr | Kommando | Beslut |
|---:|---|---|
| 111 | `node scripts/test-category-visibility-ui.mjs` | Kör |
| 112 | `node scripts/test-standard-booking-browser.mjs` | Återanvänd verifierat helt PASS |
| 113 | `node scripts/test-kontoplan-ux.mjs` | Kör |
| 114 | `node scripts/test-economic-action.mjs` | Kör |
| 115 | `node scripts/test-economic-action-browser.mjs` | Kör |
| 116 | `node scripts/test-economic-action-invoice-browser.mjs` | Kör |
| 117 | `node scripts/test-purchase-booking-attempt.mjs` | Kör |
| 118 | `node scripts/test-purchase-booking-browser.mjs` | Kör |
| 119 | `node scripts/test-invoice-booking-attempt.mjs` | Kör |
| 120 | `node scripts/test-invoice-booking-browser.mjs` | Återanvänd verifierat helt PASS |
| 121 | `node scripts/test-correction-review.mjs` | Kör |
| 122 | `node scripts/test-correction-year-attempt.mjs` | Kör |
| 123 | `node scripts/test-correction-year-browser.mjs` | Kör |
| 124 | `node scripts/test-action-availability-model.mjs` | Kör |
| 125 | `node scripts/test-action-availability.mjs` | Kör |
| 126 | `node scripts/test-clear-booking-form.mjs` | Kör |
| 127 | `node scripts/test-action-settings.mjs` | Kör |
| 128 | `node scripts/test-action-settings-guards.mjs` | Kör |
| 129 | `node scripts/test-action-settings-acceptance.mjs` | Kör |
| 130 | `node scripts/test-action-remaining.mjs` | Kör |
| 131 | `node scripts/test-action-remaining-guards.mjs` | Kör |
| 132 | `node scripts/test-clear-drafts.mjs` | Kör |
| 133 | `node scripts/test-invoice-result-copy.mjs` | Kör |
| 134 | `node scripts/test-annual-depreciation-review.mjs` | Kör |
| 135 | `node scripts/test-kan153-8c-model.mjs` | Kör |
| 136 | `node scripts/test-result-notice-handlers.mjs` | Kör |
| 137 | `node scripts/test-result-notices.mjs` | Kör |
| 138 | `node scripts/test-confirmations.mjs` | Kör |
| 139 | `node scripts/check-native-dialogs.mjs` | Kör |
| 140 | `node scripts/test-overview-details.mjs` | Kör |

## Därefter, i denna ordning

1. `node scripts/test-kan141-client.mjs --candidate docs/reviews/KAN-153-9D9/candidate-manifest.json`
2. `npm run test:e2e:safety`
3. `npm run typecheck -- --incremental false`
4. `npm run build`
5. `npm run lint -- src scripts tests supabase next.config.ts eslint.config.mjs playwright.config.ts --format json --output-file <new-artifact-root>/lint-source.json`
6. `node <reviewed-lint-comparator>`

Lintkomparatorn är den redan förberedda coverage/kan153-9D7/8398bba1-cc74-4b39-b88b-0b3f4fe1d340/compare-lint.mjs, kopierad byteidentiskt till den nya unika körkatalogen så att dess relativa lint-source.json avser den nya körningen. Jämför samma fasta HEAD och gamla rapporter, samma installerade ESLint/config, utan --fix. Nya fynd får ingen generell dispens. Lints exit 1 får följas av jämförelsen om felet inte utgör säkerhetsproblem.

## Återanvändning och gränser

Samtliga 110 tidiga platser täcks av tidigare godkända resultat: de 18 FAIL från 9D.7 ersätts av godkänt 9D.8, övriga gamla PASS är opåverkade. Läsande beroendegranskning och exakta kvitton i reuse-results.json. Inga ytterligare tidiga omprov identifierade. 112: 9D.6:s hela standardbokningsbrowser; 120: 9D.5:s hela fakturabrowser och återbekräftade beroendehashar.

Offline-smoke 110 återanvänds: 3/3 browserfall, samma produkt-, paket-, konfigurations-, spec-, fixture- och runtimebytes. Gamla AGENTS-efterkontrollen var FAIL och hävdas aldrig som PASS; 9D.8 har verifierat nu stabil Next-generering. Ny full bindningskontroll och riktig kandidatkontroll krävs ändå före/efter nästa körning. Ingen offline-smoke-omkörning planerad på oförändrade förutsättningar.

Samma verifierade MXC-profil enligt ../KAN-153-9D2B/RUNPLAN-ISOLATED.md, profilhash 60973ccff41c5ef07c52cda8c6a2f01411203130370367419544a95822d7e925. CLI 0.180.0-alpha.5.1, Node 24.15.0, Next 16.4.6, Playwright 1.63.0; inga paketändringar. Alla browser-/server-/bygg-/underprocesser inne i MXC, endast loopback och fonts.googleapis.com/fonts.gstatic.com externt. Samma syntetiska icke-hemliga processöverlagringar, browserpath och avstängd telemetri som tidigare. Accepterad UDPv6-paketspårsbegränsning består. Ingen DB eller hostedprojekttjänst. Normala lokala syntetiska browser-/lagrings-/kvitto-/buildutdata tillåts endast under framtida GO, aldrig verkliga data. Unik artefaktrot, bevara fasta äldre utdata enligt tidigare plan; ingen .auth/env/credentialkopiering.

Före framtida aktivering: kontrollera register, giltighet, processer, exakta råhashar/radslut/fullständighet inklusive hela indexkedjan, baser och migrationslås med prepare-candidate.mjs --verify. Ett nytt exakt manifest-/UTC-GO krävs, högst 24 timmar, registrera start/slut före aktivering utan automatisk förlängning. Anpassa verifierarens framtida aktiva körning till riktig kontroll; inga syntetiska godkännanden eller gatebypasser.

Fortsätt oberoende prov vid enskilt testfel; dokumentera utan ändring av frysta filer. Stanna hela körningen vid säkerhetsproblem, integritetsavvikelse, förlorad isolering eller gemensam teknisk blockerare. Spara resultat efter varje kommando; återuppta bara efter register-/tid-/process-/integritetskontroll. Efter slut/stopp: full integritet, återkalla, exakt tomt register och verkligt avslag, avsluta endast egna processträd. Statusdokumentation först därefter. KAN-141 och övriga sex extra är inte körda här. Ingen automatisk 9E.
