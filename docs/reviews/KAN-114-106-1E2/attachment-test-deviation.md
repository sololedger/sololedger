# Avvikelse – bilagegruppens knappkontroll

`scripts/test-transaction-attachment-ui.mjs:127` avbröt med väntat antal 0, faktiskt antal 2 på samtliga knappar inom den rättade verifikationen VER-203 i ett gemensamt underlag. Se `101-test-transaction-attachment-ui.mjs.log`.

Kontrollen är bredare än sitt syfte: kommentaren ovan anger att originalhistoriken ska vara läsbar utan skrivåtgärder. Den visuellt godkända ändringen 1B.4 gör kontokorten till läsbara tooltip-knappar. I den aktuella komponenten ger varje journalrad en `AccountPostingCard`, medan Hantera bilaga/Redigera/Korrigera fortfarande ligger bakom det oförändrade villkoret `!isYearLocked && !member.isCorrection && !member.isNeutralized`. Det förklarar varför ”inga knappar” inte längre är ett giltigt presentationskrav. Ingen ändrad ekonomisk regel eller försvagad spärr har identifierats i denna läsande diagnos.

Detta är ett bekräftat misslyckat regressionsprov. Senare scenarier i samma provfil nåddes inte och får inte räknas som godkända. Övriga oberoende prov fortsätter enligt den redan godkända planen. Inget test eller produktinnehåll har ändrats, ingen misslyckad assertion har filtrerats bort och provet har inte körts om.

Rekommenderat separat beslut: anpassa endast testets urval till skriv-/ändringsåtgärderna och behåll uttrycklig kontroll att de är frånvarande för rättad/låst historik. Tillåt läsning av kontodetaljer. Bind den granskade teständringen i nytt kandidatmanifest och godkännande innan omkörning av det avbrutna provet. Oförändrade godkända prov kan då återanvändas med verifierade hashvärden. Ingen produktändring föreslås för denna avvikelse.
