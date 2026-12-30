# KAN-153 5H – periodiseringens granskningsflöde

**PASS inom riktad lokal syntetisk omfattning. Visuellt godkännande och separat GO återstår.** 5G är godkänt tekniskt kontrakt och 5A–5F.1 godkända inom tidigare verifierad omfattning enligt 5H-GO. Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

Formulär → **Granska bokföring** → två separata konteringar → **Tillbaka / Bekräfta och bokför**. Datum, beskrivning, kategori, brutto/moms/avdrag, betalningskonto och bilaga visas. Båda journalerna har kontonamn, debet, kredit och egna totalsummor. Första bokföringsdatumet är 31 december i angivet år; andra är vald framtidsmånad. En kort text förklarar förutbetald tillgång respektive senare kostnad. Tillbaka bevarar fil och hela formuläret. Uppladdning och försök skapas först efter bekräftelse.

## Prova visuellt

[Lokal provvy](http://127.0.0.1:3173/) – separat port; den äldre 5F-vyn och dess underlag har bevarats.

1. Välj **Programvaror & prenumerationer**, ange beskrivning och **1250** kr. Välj gärna en syntetisk PDF/bild. Slå på **Periodisera till nästa räkenskapsår**, välj **2027-01**.
2. Granska: 31 december 2026 visar kredit 1930: 1250, debet 1790: 1000 och debet 2641: 250. 1 januari 2027 visar kredit 1790 och debet 5420: 1000. Kontrollera båda totalsummorna och årsförklaringen, även på mobil.
3. Välj Tillbaka, kontrollera fil/periodisering, ändra belopp eller månad och granska igen. Bekräfta och kontrollera två verifikationer. Prova även Bankavgifter utan moms i ett nytt syntetiskt företag.

Verkligt: produktkomponenter, faktiska sidhandlers och isolerad SQL för granskning, ekonomi, journal, kvitton och bilagehistorik. Simulerat: Auth, prenumeration, favoriter och omgivande sidram. Bilagebytes ersätts av syntetisk Storage-metadata. Inga verkliga kunduppgifter eller externa tjänster.

[Tekniskt kontrakt, exakta bevis och återupptagning](TECHNICAL-NOTES.md). Ingen full projektregression, Staging/Production, commit/push/deployment eller Jira-ändring. Admin-provflaggan inte aktiverad; KAN-127 fortsatt pausat.
