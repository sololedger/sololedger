# KAN-114 / KAN-106 – etapp 3 Production

Godkänd release förbereds. Projektledaren har enligt detta GO godkänt 2A/2B och produktägarens praktiska/visuella Staging-acceptans. Produktmålet och prioriteringarna i AGENTS.md gäller: tillförlitlig bokföring, spårbarhet och användarisolering kommer först.

Godkänd Staging: `9b297ebbb7089396745d2f58b35de7f4ea137501`. Produktcheckpoint/permanent referens: `ba24113c5e5794f3b42de317cd828a0383221d50`, 352 skyddade filer och migrationslås KAN-122/124/145. Kandidatregister tomt. Tidigare 112/112 godkända lokala körsteg återanvänds med verifierad exakt Git-byteparitet för produkt-/test-/konfigurationsunderlaget.

Production före release: `2294a4cc29df9ef642266e43cde1c33bb6b5a476`, READY `dpl_CMQ8QP9FqHAWNWGeDSm3p838eXVN`, tre Production-alias på samma deployment, publik Supabase `wbaxmuvudpnkvuliicuy` verifierad genom GET av klienten. Staging-deployment och alias är verifierade på `dpl_3kUYgEuQEBY9fCeVA5Ly6Td2N58e`.

Production-kandidaten utgår från den godkända Staging-koden och dess lokala dokumentationsslutkvitto. Production-specifika workflows återförs byteidentiska från befintlig main. Inga databasjobb körs av dessa workflows på push. De två godkända KAN-70-testfilerna ingår. Ingen ny produkt-/test-/beräknings-/migrationsändring, ingen ny integritetsreferens och ingen Jira-ändring.

Enbart main får publiceras; Staging-ref och alias ska förbli oförändrade. Slutligt deployment-/alias-/miljö-/röktestkvitto tillkommer efter publiceringen. Kort praktisk Production-acceptans återstår därefter. Manuella uppdragsgodkännanden i denna etapp: ett GO, inga extra beslut.
