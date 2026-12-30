# KAN-153 5F – granska vanlig bokföring

**Senaste läge:** 5F:s design och praktiska flöde är godkända. Rutan är visuell referens för kommande ekonomiska granskningar. [5F.1:s två slutjusteringar, verifiering och aktuell provvy](5F1.md).

**PASS inom riktad lokal omfattning. Visuell acceptans återstår.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga arbetsflöden för Jessika.

Det faktiska bokföringsformuläret öppnar nu en serverberäknad granskningsöversikt med datum, beskrivning, kategori, betalningskonto, relevanta momsbelopp, vald bilaga, kontonamn, journalrader och totalsummor. Tillbaka bevarar alla formuläruppgifter och filval. Ändringar kräver ny granskning.

Nya vanliga försök måste bära 5E:s exakta granskningskontrakt. Ingen automatisk återgång vid fel. Äldre sparade försök återupptas oförändrade. Försökslagring och bilageuppladdning sker först efter bekräftelse; osäkra svar behåller samma försök.

**Verifierat:** elva webbläsargrupper på desktop/mobil med verklig lokal SQL, tangentbord/fokus, dubbelklick, fliklås, ändrade serverförutsättningar, förlorat svar, omladdning, äldre försök och användarbyte. Fem kontrakts-/presentationsgrupper, TypeScript och lintjämförelse passerar. Granskning lämnar bokföring, nummer, kvitton och Storage oförändrade. Ursprungliga 5D-rader i 34 publika tabeller är oförändrade. 5E:s godkända 47 ekonomiska referensfall och server-/låsprov återanvänds; servermigrationen är byteidentisk.

Öppna [lokal SoloLedger-vy](http://127.0.0.1:3172/):

1. Välj **Programvaror & prenumerationer**, ange beskrivning och **1250** kr. Välj gärna en syntetisk bilaga.
2. Välj **Granska bokföring**, kontrollera uppgifterna och journalen.
3. Välj **Tillbaka**, ändra beloppet och granska igen.
4. Välj **Bekräfta och bokför**. Kontrollera resultatbeskedet och verifikationen.

Verkligt: produktens formulär, granskning och bokningshantering samt lokal SQL för ekonomi/kvitton. Simulerat: inloggning, prenumeration, favoriter och omgivande sidram. Bilagefilens bytes överförs inte; endast syntetisk Storage-metadata används. Mobilens journal nås genom att rulla översikten.

Endast godkänd isolerad 5D-databas. Ingen ny migration, hosted ändring, historikändring, commit, publicering eller Jira. Admin-provflaggan förblir avstängd; KAN-127 pausat. Ett uppdragsgodkännande (5F-GO), **extra manuella godkännanden 0**.

[Tekniska detaljer och bevis](TECHNICAL-NOTES.md). Invänta produktägarens visuella acceptans och separat GO.
