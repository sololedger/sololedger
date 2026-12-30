# KAN-153 4B.3

**PASS inom riktad lokal omfattning. Visuell acceptans återstår.**

”Rensa formulär” återgår nu till vanlig bokföring, stänger utlandssektionen och återställer hela registreringsformuläret. Även ett tomt utlandsläge kan rensas. Befintlig återställning av värden, datum, moms-/köpval, filval, periodisering och kategoriguide återanvänds. Vanliga huvudflikbyten bevarar fortfarande påbörjade uppgifter.

Den godkända textlänkens design och samtliga befintliga säkerhetsspärrar behålls. Pågående och oklara bokningsförsök spärrar rensning. Ingen sparad bokföring, bilaga, profilinställning eller försöksnyckel ändras. Ingen ekonomisk integrationsyta påverkas.

Verifiering: fyra fokuserade återställningskedjor och fyra presentationskedjor på desktop 1440 och mobil 390 px passerar. Tomt/ifyllt utlandsläge återgår till grundläge; gamla utlandsval är återställda när sektionen öppnas igen. Fil, momsval, periodisering, ogiltig datumtext, kategoriguide, flikbyten, Enter och spärrar ingår. Noll browserfel/externa anrop. Jämförelse mot sparad 4B.2 bekräftar oförändrad knappmarkup och säkerhetsvillkor; endast lägesåterställningen ändras i återställningsfunktionen. TypeScript och produktfilens lint passerar. Ingen full regression/build/DB-/hosted kontroll.

[Uppdaterad förhandsvisning](http://127.0.0.1:3168/): välj Utlandsköp och tryck Rensa formulär, först tomt och sedan med uppgifter. Kontrollera återgången till vanlig bokföring. Prova även huvudflikbyte samt provlägena Pågår/Oklart försök.

Bevis under `coverage/kan153-4B3/`:

- `browser-2026-12-23T08-55-27.249Z/result.json` och skärmbilder.
- `presentation-2026-12-23T08-56-07.640Z/result.json` och skärmbilder.
- `before/`, `preview-verification.json`, `preservation.json` (338 tidigare arbetsstatussökvägar kvar).

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt okommitterat. Tidigare arbete/artefakter bevarade. Inga server-/DB-/publiceringsändringar eller verklig bokföring. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
