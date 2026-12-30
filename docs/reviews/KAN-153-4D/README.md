# KAN-153 4D

**PASS inom riktad lokal omfattning. Visuell acceptans av 4D återstår.**

Fakturor och inventarier använder gemensamma knappvillkor för formulär, Enter, förklaring och väntan. Fakturaredigering återanvänder befintlig momsbedömning före aktivering. Gemensamma fakturabesked visas en gång.

Admin har väntespärrar för statusläsning/förhandsgranskning. Bilagor, favoriter och återhämtning har tydligare villkor och väntelägen. Misslyckad favoritborttagning behåller favoriten. Prenumerationsknappen spärrar dubbelaktivering. Fungerande momsrapport, SIE och bekräftelsedialoger är bevarade.

**Verifierat:** 24 nya syntetiska browsergrupper på desktop/mobil, inklusive 1440/390/320 px, Tab/Enter, ofullständigt/ogiltigt/giltigt, årslås, momsprofil, väntan, upprepning och förklaringsplacering. TypeScript, lintjämförelse utan nya anmärkningar, anrops-/protokolljämförelser och diffkontroll PASS. Tidigare godkända prov återanvänds. Ingen full regression/build/hosted verifiering. [Detaljer](verification.json).

**Hela etapp 4:** 4A–4C.1 är godkända inom tidigare verifierad omfattning; 4D är lokalt implementerad och riktat verifierad. Slutlig visuell acceptans och separat GO för full regression/build återstår.

**Rensa formulär:** kan vara användbart för nya fakturautkast och inventarieinköp. Befintligt filbyte/Avbryt räcker i övriga större flöden; små formulär behöver ingen extra länk. Återhämtning ska bevara försöken. Ingen ny rensning implementerad.

[Lokal förhandsvisning](http://127.0.0.1:3170/) – ordinarie komponenter, spärrade externa anslutningar och syntetiska PDF-/SIE-provfiler.

1. **Fakturor:** prova tomt formulär, sedan ifyllt med prov-PDF. Knappen ska följa uppgifterna; Enter startar endast ett syntetiskt försök.
2. **Inventarier/Moms:** välj Låst år; bokföringsknappar spärras. I Moms aktiverar Beräkna tillåten momsstängning.
3. **SIE:** välj ogiltig respektive giltig provfil. Endast den giltiga ska kunna importeras. Slutför väntan inne i dialogen.
4. **Admin:** administratören är spärrad. Förhandsgranska vanligt konto och avbryt med Escape. Ingen radering.
5. **Bilagor/Favoriter/Återhämtning:** prova tomma uppgifter och väntan. Pågår spärrar återhämtning; Grundläge och Slutför syntetiskt svar avslutar provkontrollen.

Tidigare arbete bevarat. Ingen server-/DB-ändring, verklig bokföring, commit, push, deployment eller Jira-ändring. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
