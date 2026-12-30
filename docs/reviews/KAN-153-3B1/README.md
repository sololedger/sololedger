# KAN-153 3B.1 – kortare användarmeddelanden

**PASS inom lokal språkomfattning.** Projektledaren har godkänt 3B:s tekniska resultat och produktägarens genomförda praktiska prov. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller fortsatt: Jessikas tillförlitliga bokföring, moms, bokslut och begripliga deklarationsunderlag år efter år. **Osäker → SoloLedger gissar inte.**

## Ändring

- Kortare, naturligare besked för 25 faktiska åtgärder. Fakturaregistrering, fakturaändring, betalning och betalningsångring har egna texter. Samma sak gäller momsens olika steg, inventarieköp/avskrivning/registerstatus och skuldens bokning/betalning/återföringar.
- Exempel: **Bokföringen är klar.** Vid okänt resultat: **Vi kunde inte bekräfta om bokföringen genomfördes.** Vid läsfel behålls framgång/kvitto och följs av **Sidan kunde inte uppdateras. Ladda om uppgifterna. Du behöver inte bokföra igen.**
- Kvitton, VER-nummer, antal, delresultat, relevanta felorsaker och ekonomiska varningar är kvar. SIE-avslagens befintliga orsaker visas uttryckligen. Okända resultat förblir okända. Vanlig bokföring och bokslutsskulder behåller instruktionen att återuppta samma sparade försök.
- Stängningsinformationen förklarar fortsatt att en redan skickad åtgärd inte avbryts av att vyn stängs. Registerstatus innebär fortfarande ingen bokföringsändring; deklarationsmarkering skickar fortfarande ingen deklaration från SoloLedger.
- Previewn har nu val för konkreta åtgärder. Dess SIE-/inventariedialoger visar respektive åtgärds texter. Påhittat VER-kvitto används inte för exempel som enbart ändrar register-/deklarationsstatus eller registrerar en obokförd faktura.

## Filer och verifiering

Textsamling och val av text: `src/lib/economicAction.ts`, `src/components/EconomicActionNotice.tsx`; befintliga anrop i `page.tsx`, `CustomerInvoicesPanel`, `FixedAssetsPanel`, `Momsrapport`, `ProfileSettings`, `SieImportModal`, `SupplierYearEndPanel`, `VatPeriodCreationPanel`. Även väntetext i `SieImportUndoAction`/`FixedAssetRetirementAction` och feltext i `src/lib/standardBookingAttempt.ts`. Previewfixturen och berörda textassertioner är uppdaterade. Nytt riktat prov `scripts/test-economic-action-wording.mjs` ingår via den befintliga riktade provkedjan. Ingen ytterligare paket-/beroendeändring i 3B.1.

- **25 textgrupper PASS:** väntan, okänt kontra avslag, bevarat kvitto vid läsfel, åtgärdsspecifika råd och säker återupptagning. `coverage/kan153-3B1/wording-2026-12-22T18-56-05.811Z/result.json`.
- **75 riktade kontroller av modell/faktiska handlers PASS**, inklusive att SIE-avslagets orsak behålls. `coverage/kan153-3B/handlers-2026-12-22T18-56-08.238Z/result.json`.
- **24 browsergrupper/fyra bredder och fyra fakturagrupper PASS** med nya texter. Noll browserfel/externa anrop; kvitto kvar vid läsfel, väntespärr/stängningsinformation kvar och ingen horisontell överströmning. `coverage/kan153-3B/browser-2026-12-22T18-54-34.348Z/` och `invoice-browser-2026-12-22T18-54-44.483Z/`. Mobilens omladdningsbesked visuellt granskat.
- Befintligt `test-standard-booking-attempt.ts`, TypeScript och riktad diffkontroll **PASS**. Ny kod lint-ren/inga ökade lintanmärkningar mot HEAD; äldre lintfel kvarstår. Ingen full regression/build/domänomkörning i övrigt.
- Jämförelse av tjänsteanrop, RPC-underlag och nyckeloperationer mot sparad 3B-kod **PASS**: `coverage/kan153-3B1/scope-1797965725490/result.json`. Förebytes för berörda filer bevaras i `coverage/kan153-3B1/before-2026-12-22T18-50-49.172Z/`. Ekonomisk logik, serverkontrakt och nyckellivscykel är oförändrade.

## Preview och paus

[Uppdaterad lokal preview](http://127.0.0.1:3165/). HTTP 200, versionsmarkering **3B.1**, åtgärdstexter och CSP `connect-src 'none'` verifierade. Välj åtgärd/resultat, klicka **Visa valt förlopp** och sedan **Slutför syntetiskt svar**. Endast syntetiska exempel. Tidigare previews/artefakter är bevarade.

Samma branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt fortfarande **okommitterat**. Ingen verklig bokföring, DB-/serverändring, extern tjänst, Jira-ändring, kandidataktivering, commit, push eller publicering. Admin-implementationen och dess provflagga är orörda; senast verifierad flagga false enligt 2D.1, ingen ny DB-kontroll. Staging, Production och Kontrollcenter orörda. KAN-127 fortsatt pausat.

**Kvarstående 3C-risker är oförändrade** enligt [3B](../KAN-153-3B/README.md#kvar-till-separat-3c-beslut): återupptagning, återskapade vyer, flera flikar och serverkvitton/lås. **Invänta separat GO.**
