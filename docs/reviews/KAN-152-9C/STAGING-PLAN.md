# KAN-152 – förberedd Staging-publicering, inte genomförd

Produktcheckpoint/permanent referens: `74af580db7f8367848c71a8c220d64c52e65fc0c`. Den efterföljande lokala kontroll-/dokumentationscommiten innehåller nya fasta pinnar; aktuell slutlig HEAD anges i 9C-slutrapporten. Publicering kräver separat GO för exakt integrationscommit/commitmängd. Ingen push, deployment, databas- eller miljökonfigurationsändring har gjorts.

## Git- och miljögräns före publicering

- Verifierat remote-namn/URL: origin, `https://github.com/sololedger/sololedger.git`. Aktuell arbetsbranch är `codex/KAN-152-invoices`. Ingen ny arbetskopia har skapats.
- Lokalt lagrad origin/staging: `9b297ebbb7089396745d2f58b35de7f4ea137501`; lokalt lagrad origin/main och lokal main: `6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e`. Dessa är **cacheuppgifter**, inte ny fjärrverifiering. Ingen lokal staging-branch finns vid inventeringen. Före framtida integration/push ska exakta aktuella fjärrrefs läsas och godkänd scope jämföras igen.
- Två ärvda filer finns i arbetsbasens main-historik men inte i det lokalt kända Staging-trädet: `.github/workflows/kan126-isolated-schema-replay.yml` och `.github/workflows/npm-security-audit.yml`. De har inte ändrats i KAN-152-commits. Stagings workflow-träd ska bevaras vid integration; direkt push av arbets-HEAD till staging är därför inte den förberedda rekommendationen.
- Integrationen behöver behålla den godkända produktcheckpointen som nåbart Git-objekt, eftersom kontrollkoden använder dess exakta revision/träd. Enbart cherry-pick utan checkpointens historik räcker inte. Följ det etablerade integrationsmerge-förfarandet: godkända arbetscommits ska vara föräldrahistorik, medan Staging-specifika workflows och orelaterat målträdsinnehåll bevaras. Verifiera därefter att skyddade produktbytes fortfarande motsvarar referensen och att endast godkänd scope ändras. Ingen integrationsbranch/-commit eller staging-ref har skapats i 9C.
- Push endast av explicit godkänd staging-ref; ingen main-push. Publicering/CI-effekter ska granskas före push. Git-metadataoperationer i denna miljö kräver separat exekveringsbehörighet enligt AGENTS.md.

## Befintlig konfiguration – verifieras utan hemlighetsutskrift

Återanvänd dokumenterat Vercel-projekt `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / sololedger1, vanlig Preview från staging, Supabase Staging `fzxqiqenqjzhlyxxpvhg`. Verifiera identiteterna mot aktuell miljö efter separat GO; de har inte återinventerats live i 9C.

Kontrollera befintliga variabelnamn, mål och tillgänglighet för rätt Preview-branch. Klienten använder NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY; serverflöden behöver befintlig service-roll- och Stripe-konfiguration. Värden för servernycklar, webhookhemligheter och lokala env-/authfiler får inte läsas ut, kopieras eller sparas. Production-ref `wbaxmuvudpnkvuliicuy` får inte bli testmål. Behåll nuvarande Auth-redirects och Stripeflöden; inga nya configvärden eller verkliga inloggningar, mejl, köp eller betalningar ingår i förberedelsen. Vercels exakta commitidentifierare ska tillhöra det godkända bygget; ingen testidentitet får publiceras.

Efter READY för exakt godkänd Git-Preview ska den etablerade [aliashelpern](../../STAGING-ALIAS.md) användas inom separat Staging-GO. Kontrollera branch, commit, team/projekt, Preview-miljö, faktisk levererad klient och Staging-Supabase före fast aliasacceptans. Production och alla andra alias ska vara oförändrade.

## Verkliga fontfiler

RootLayout använder redan next/font/google för Geist/Geist Mono; ingen fontkod ändrades. Installerade Next-dokumentationen beskriver fontnedladdning vid build och därefter self-hosting. Tidigare offlinefixture var ett lokalt testhjälpmedel. **NEXT_FONT_GOOGLE_MOCKED_RESPONSES får inte följa med Staging-/Productionbygget.**

9C byggde den godkända produktpresentationen i separat kopia med syntetisk konfiguration, utan env-filer eller mockade fontresponser. Nätet begränsades till loopback samt fonts.googleapis.com/fonts.gstatic.com. Verklig build PASS; elva WOFF2-filer producerades. Lokal leverans från Nexts egna statiska sökvägar PASS: HTTP 200/font/woff2, Geist och Geist Mono kan laddas, inga externa browseranrop eller JS-fel. Det är ingen verifiering av Vercels framtida nät-/cache-/miljötillstånd.

Vid framtida Staging-publicering: kontrollera att faktisk build hämtar fonterna utan mock och att klienten får rätt WOFF2 från egen origin. Gör en kort riktad desktop-/mobilkontroll av typografi och eventuell klippning med de verkliga fonterna; återöppna inte tidigare godkända designetapper utan konkret fel. Vid font-/nätfel ska publiceringsverifieringen stoppas och miljöfelet redovisas; ändra inte fontimplementation eller införa produktfallback utan separat GO.

## Underlag och tillåtna efterkontroller

113/113 lokala plansteg och visuella acceptanser är godkända. Riktade permanenta integritets-/migrations-/gamla-godkännandeprov och KAN-141 --baseline är gröna. Återanvänd dessa när beroendeytan är oförändrad. Kända produktlintfynd och accepterad historisk artefaktförlust kvarstår. Publik, icke skrivande smoke får genomföras för exakt framtida godkänd deployment enligt dess GO; autentiserade eller ekonomiska Staging-prov kräver befintlig separat avgränsning till syntetiska konton/data. Ingen ny full regression följer automatiskt av denna plan.
