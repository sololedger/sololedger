# KAN-158 – Staging tekniskt PASS

Produktmålet och arbetsprinciperna i [AGENTS.md](../../../AGENTS.md) gäller:
enkelt och tillförlitligt för Jessika, korrekt ekonomi och spårbarhet först.
**Inväntar produktägarens visuella acceptans i samma chatt.**

- Staging: `7c1314b48891df124d501731fb4914682ea30522`, READY `dpl_E8qrEas58awwopgiSTmEX1RDRTou`, [fast Staging-adress](https://sololedger-git-staging-sololedger1.vercel.app/).
- Permanent referensövergång, exakt migration `20270101103000_kan158_fixed_asset_rules_2027.sql`, alias, projekt/team, Preview och Supabase `fzxqiqenqjzhlyxxpvhg` är redan godkända inom verifierad omfattning. Dessa kontroller och lokala ekonomiska PASS återanvänds; ingen ny installation, deployment eller produktändring.
- Klientdiagnos PASS: den nya feltexten finns i en av tio initiala Next.js-kodfiler. JavaScript kodar exempelvis `ö` som `\xf6`; den tidigare kontrollen sökte efter oförändrad UTF-8-text. En JavaScript-parser verifierar de avkodade textvärdena, och resursen är byteidentisk mellan Staging-aliaset och exakt godkänd unik deployment. Koduppdelning beaktades; ingen saknad dynamisk resurs behövde hämtas i detta fall. Inget produkt- eller miljöfel bekräftades.
- Sex riktade ekonomiska Staging-fall PASS: ett öre under, exakt och ett öre över köpgränsen, med full respektive ingen momsavdragsrätt. Faktiska köp och fyra granskade årsavskrivningar i separata transaktioner, journal, moms, NE, dashboard/bank, återspelning utan dubbelbokning och ägarisolering verifierade mot uttryckliga ekonomiska beloppsförväntningar.
- Ingen verklig kunddata lästes eller ändrades. Sex nya syntetiska identiteter och deras bokföring bevaras som bevis i kohort `kan158-20270101-32f3b3f2`. Ingen radering/reset, Production-åtgärd eller Kontrollcenterändring.

[Slutkvitto](staging-final.json), [klientdiagnos](client-diagnosis.json),
[ekonomiska resultat](economic-staging.json), [kohort](staging-cohort.json).
Tidigare [stoppkvitto](staging-result.json) bevaras som historik. Arkivkopior
av de använda diagnos-/testverktygen finns i `staging-evidence/`; de hör till
ursprungliga körplatser under `coverage/kan158-staging`, inte nya körningar.
Återkör inte kohortskapandet eller migrationen.

Provverktygets första parserimport krävde en isolerad SDK-transport; detta
rättades innan några databasanslutningar eller testidentiteter skapades.
Produktkoden ändrades inte. Proven körde verkliga RPC:er med autentiserad
syntetisk ägarkontext via verifierad psql-anslutning. Full hosted Auth-/browser-
sessionslivscykel är inte nytestad, och ingen full systemregression har körts.

## Visuell acceptans

1. Öppna Staging, logga in och välj **2027 → Inventarier**. Vyn ska laddas utan besked om saknad årsregel.
2. Granska inköpsformuläret och dess besked. Om du vill prova ett utkast vid 25 procent moms: 37 249,99 kr är under gränsen; 37 250 kr ska kräva livslängdsbedömning. **Bekräfta ingen bokning för detta visuella prov.**
3. Kontrollera läsbarhet på dator/mobil och att inget oväntat felmeddelande visas. Återkom med godkänd eller konkret avvikelse i samma chatt.

Production kräver separat exakt release-GO. Inga ytterligare publiceringar
eller ändringar följer automatiskt av tekniskt PASS eller visuell acceptans.
