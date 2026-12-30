# KAN-153 7B – enhetliga resultatbesked

**Lokalt implementerat och riktat verifierat. Visuellt godkännande och separat GO återstår.** 7A godkänt enligt aktuellt mandat. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsflöden för Jessika; Osäker → SoloLedger gissar inte.

Gemensamma besked visar grön toast med ikon i fem sekunder. På dator ligger den uppe till höger, på mobil längst ned. En toast visas samtidigt; den tar varken fokus eller klick från kontrollerna. Timern börjar efter avslutad uppdatering.

Kvitton, VER, bokföringsförklaringar och återhämtningsknappar ligger kvar. Bekräftade fel är röda; osäkra resultat, delresultat och misslyckad omläsning/lagring gula och beständiga. Bekräftad bokföring blir aldrig ett bokföringsfel för att visningen misslyckas. Samtliga 33 browser-alert är ersatta; fem bekräftelser kvarstår till nästa etapp.

**[Öppna provvyn](http://127.0.0.1:3196/).** Välj beskedstyp och Panelstil. Prova:

1. Profil sparad: toasten försvinner.
2. Bokföring klar: slutför uppdateringen; VER-42 finns kvar efter toasten.
3. Fel, varning, okänt resultat, omläsnings-/lagringsfel och delresultat: beskeden ligger kvar.
4. Årsavskrivning/SIE: återhämtningsknappar finns kvar. Dialogexemplet fungerar även ovanför modalens bakgrund.

Provvyn använder produktkomponenter med syntetiska svar; ingen bokföring/databasanslutning. Start vid behov: `node scripts/preview-result-notices.mjs`; starta inte dubbla servrar.

PASS: 45 nya browsergrupper, elva handlerscenarier med simulerade beroenden, 24 befintliga browsergrupper, 27 årsavskrivningskontroller, TypeScript och riktad lint utan nya anmärkningar. Källkontroll bevarar 145 känsliga anrop och 430 villkor. Äldre bredare testverktyg stoppades före produktassertioner av befintliga import-/testfixturproblem; ingen full regression påstås.

[Tekniska detaljer och bevis](TECHNICAL-NOTES.md). Tidigare arbete/data/bevis bevarade; samma branch/HEAD, inget staged. Ingen DB-/Jira-ändring, commit, push eller publicering. Adminflaggan orörd/fortsatt avstängd enligt tidigare underlag; KAN-127 pausat. **Invänta visuellt godkännande och separat GO.**
