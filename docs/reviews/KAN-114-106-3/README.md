# KAN-114 / KAN-106 – etapp 3 Production

**PASS: Production publicerad och tekniskt verifierad. Sista praktiska produktägarkontrollen återstår.** Projektledaren har enligt detta GO godkänt 2A/2B och produktägarens praktiska/visuella Staging-acceptans. Produktmålet och prioriteringarna i AGENTS.md gäller: tillförlitlig bokföring, spårbarhet och användarisolering kommer först.

Godkänd Staging: `9b297ebbb7089396745d2f58b35de7f4ea137501`. Produktcheckpoint/permanent referens: `ba24113c5e5794f3b42de317cd828a0383221d50`, 352 skyddade filer och migrationslås KAN-122/124/145. Kandidatregister tomt. Tidigare 112/112 godkända lokala körsteg återanvänds med verifierad exakt Git-byteparitet för produkt-/test-/konfigurationsunderlaget.

Production före release: `2294a4cc29df9ef642266e43cde1c33bb6b5a476`, READY `dpl_CMQ8QP9FqHAWNWGeDSm3p838eXVN`, tre Production-alias på samma deployment, publik Supabase `wbaxmuvudpnkvuliicuy` verifierad genom GET av klienten. Staging-deployment och alias är verifierade på `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e`.

Production-kandidaten utgår från den godkända Staging-koden och dess lokala dokumentationsslutkvitto. Production-specifika workflows återförs byteidentiska från befintlig main. Inga databasjobb körs av dessa workflows på push. De två godkända KAN-70-testfilerna ingår. Ingen ny produkt-/test-/beräknings-/migrationsändring, ingen ny integritetsreferens och ingen Jira-ändring.

Enbart main får publiceras; Staging-ref och alias ska förbli oförändrade. Slutligt deployment-/alias-/miljö-/röktestkvitto tillkommer efter publiceringen. Kort praktisk Production-acceptans återstår därefter. Manuella uppdragsgodkännanden i denna etapp: ett GO, inga extra beslut.


## Publicerad release och slutkontroll

Production-commit **`6cfd34f9f6cfe3cfc2a40f1816181a4e1907558e`**, READY deployment **`dpl_Ao7t4xtP4Dfxzek9sUmSxjVAmUkF`**, Git main, rätt repo/projekt/team och environment production. [Production](https://sololedger.vercel.app/). Publiceringen skedde med verifierad fast-forward av main och push endast av main. De två Production-workflowfilerna är byteidentiska med föregående main. Produktkod, tester, migrationsfiler och konfiguration är exakt samma Git-bytes som i godkänd Staging. De två tidigare godkända KAN-70-testfilerna ingår. Ingen ny produkt-/teständring.

Alla tre Production-alias pekar på den nya deploymenten. Publik klient använder **wbaxmuvudpnkvuliicuy** och innehåller inte Staging-Supabase. Klientdigest ändrades från föregående version. Serverhemligheternas värden har inte lästs eller individuellt verifierats. [Deployment](deployment.json), [alias](aliases-after.json), [klientkontroll](client-after.json).

**3/3 publika röktester PASS** på ordinarie Production-adress. Befintliga public-auth.spec.ts och samtliga assertions bevarade; endast test-fixturimport ersatt för säkra nätverksgränser. Enbart GET/HEAD till Production-origin tilläts; externa/Supabase-anrop och WebSockets blockerades. Ny isolerad utloggad kontext per prov, inga inloggningsuppgifter, tokens, authlagring, screenshots, trace eller video. Ingen bokning, sparändring eller återställningsbegäran skickades. [Röktest](public-smoke.log), [wrapperkvitto](public-smoke-wrapper.json).

Permanent referens fortsatt **ba24113c5e5794f3b42de317cd828a0383221d50**, 352 filer och migrationslås KAN-122/124/145 PASS; tomt kandidatregister. [Slutintegritet](final-integrity.json). Tidigare godkända 112/112 körsteg inklusive 106/106 regression, TypeScript och build återanvändes efter exakt Git-bytejämförelse. Ingen onödig regression gjordes om. Kända lintanmärkningar accepterade av projektledaren och kvarstår.

**Staging oförändrad:** fjärr-ref `9b297ebbb7089396745d2f58b35de7f4ea137501`, deployment `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e`, alias och projektets Preview-target jämförda före/efter. Inga manuella alias-/skydds-/miljöinställningar ändrades. Inga DB-/migrations-/kunddata-/Jira-ändringar. Inga orelaterade publiceringar. En lokal wrapperförberedelse stannade före teststart på radslutsanpassning; normalisering rättades i den temporära wrappern, utan produkt-/testspecändring eller funktionell omkörning. Detta gav ingen releaseavvikelse.

Manuella uppdragsgodkännanden i etapp 3: **1**, inga extra beslut. Befintliga brancher och commits bevarade. Lokalt dokumentationsslutkvitto hålls separat från publicerad commit för att undvika ett onödigt nytt deploybygge. [Samlat resultat](result.json).

## Kort praktisk acceptans efter projektledarens beslut

Granska befintlig Bokföring på dator och mobil: rätt år/SIE, nyckeltal, konto-tooltipar och bilagegrupper. Prova kategorihjälp och lägesbyte utan att bokföra. Följ länken till Profil och kontrollera befintligt inkomstår, sparad procentsats samt Säkert uttag/historik utan att ändra uppgifter. Inloggad faktisk användning och server-RPC-paritet ersätts inte av publik smoke. Nästa steg: invänta projektledarens beslut; ingen Jira-ändring ännu.
