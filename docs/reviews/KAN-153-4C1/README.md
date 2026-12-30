# KAN-153 4C.1

**PASS inom riktad lokal omfattning. Produktägarens visuella acceptans återstår.**

Betalningskortens förklaringar ligger nu under knapparna inom samma layoutrad. Korten är symmetriska på desktop och staplas utan överlappning på mobil. Identiska spärrförklaringar visas en gång per kort och är kopplade till båda knapparna.

”Invänta rätt användarprofil” har ersatts med: **”Dina profiluppgifter kunde inte bekräftas för den här inloggningen. Läs in sidan igen innan du sparar.”** Befintliga identitetskontroller och sparspärrar är oförändrade.

Årslåsproblemet reproducerades i förhandsvisningen: det simulerade svaret uppdaterade varken låsläge eller ett särskilt resultatbesked. Nu visas väntan, därefter ett tydligt syntetiskt framgångsbesked och låst år i både NE och arkivet. Produktens befintliga kvitto-/omläsningsflöde har lästs och lämnats oförändrat; ingen ny hosted verifiering påstås.

Verifierat: fem riktade browserkedjor på **1440/1024/768/390/320 px**, geometrisk kontroll av kort/knappar/förklaringar, Tab/Enter, väntan, fel profil, läsfel, dubbelaktivering och slutfört årslås. Det nya layoutprovet fångar felet i sparad 4C-kod. TypeScript, lintjämförelse, syntax-/bevarandekontroller och diffkontroll PASS. Serverad preview verifierad på desktop/mobil med exakt senaste HTML, noll browserfel/externa anrop. [Bevis](verification.json).

Fem acceptansprov i [uppdaterad förhandsvisning](http://127.0.0.1:3169/) – ladda om sidan och kontrollera rubriken **4C.1**:

1. **Profil → Betalningskonton:** på desktop ska båda kortens knappar ligga i linje, med förklaringar under.
2. Visa mobilbredd: korten ska ligga under varandra och all text ska rymmas utan överlappning.
3. Välj **Underlag saknas / läsfel**, ändra företagsnamnet: den nya förklaringen ska visas och sparandet vara spärrat.
4. Välj **NE → Grundläge → Lås räkenskapsår 2026**: knappen ska bli inaktiv och vänteläge visas.
5. Klicka **Slutför syntetiskt svar**: resultatbesked och ”Räkenskapsår 2026 är låst” ska synas. Låsknappen ska försvinna.

Ingen server-/DB-ändring, full regression, verklig åtgärd, commit eller publicering. Tidigare arbete bevarat. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
