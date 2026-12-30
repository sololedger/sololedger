# KAN-153 4B.1

**PASS inom lokal implementation och riktade syntetiska prov. Visuell acceptans återstår.**

”Rensa formulär” finns nära bokföringsknappen i vanlig bokföring och utlandsköp. Kategori, beskrivning, belopp, datum, moms-/köpval, vald bilaga, periodisering och kategoriguide återställs. Datum sätts till idag och valt bokföringsläge behålls. Tomt grundläge, pågående bokföring och oklart försök spärrar rensning.

Formuläret ligger kvar dolt under vanliga huvudflikbyten, så även utlandsval och vald fil bevaras. Rensning ändrar bara lokala utkast och lokala bilagereferenser; inga transaktioner, sparade filer, försök eller profilinställningar raderas eller frigörs.

Verifierat:

- Fyra nya browserkedjor på 1440 och 390 pixlar: återställning av uppgifter/fil/periodisering/momsval, ogiltig datumtext, kategoriguide, Enter, flikbyten, bevarat läge, pågående och oklara försök samt inga extra skrivningar.
- Tolv berörda knappkedjor på 1440/390/320 pixlar och tre modell-/bevarandegrupper passerar. Ekonomiska skriv-/återhämtningsfunktioner är oförändrade.
- TypeScript, berörda formulär-/guidefilers lint och page-lintjämförelse passerar; äldre page-lintfel kvarstår. Ingen full regression/build eller databasverifiering.

[Uppdaterad lokal förhandsvisning](http://127.0.0.1:3168/): fyll i uppgifter, välj fil och periodisering; byt huvudflik och tillbaka. Tryck ”Rensa formulär”. Prova sedan utlandsköp och kontrollera att läget behålls. Växla till ”Pågår” och ”Oklart försök” och kontrollera spärren. Upprepa i mobilbredd. Endast syntetiska komponentprov; externa anslutningar är spärrade.

Bevis:

- `coverage/kan153-4B1/browser-2026-12-23T08-40-15.716Z/result.json` och skärmbilder.
- `coverage/kan153-4B/browser-2026-12-23T08-39-28.007Z/result.json`.
- `coverage/kan153-4B/model-2026-12-23T08-38-43.073Z/result.json`.
- `coverage/kan153-4B1/{lint-comparison,preview-verification,preservation}.json` och `before/`.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Tidigare arbete/artefakter bevarade. Ingen server-/DB-/publiceringsändring, verklig bokföring, commit, push eller Jira-ändring. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
