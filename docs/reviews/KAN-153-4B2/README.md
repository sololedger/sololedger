# KAN-153 4B.2

**PASS inom lokal visuell omfattning. Visuell acceptans återstår.**

”Rensa formulär” visas som en liten understruken textåtgärd med återställningsikon under bokföringsknappen i vanlig bokföring och utlandsköp. Inaktivt läge har grå text utan knappbakgrund. Texten ”Formuläret är redan rensat” visas inte. Relevanta spärrförklaringar behålls.

Native `button type="button"`, disabled, fokusmarkering och Tab/Enter fungerar som tidigare. Återställningsfunktionen och dess tillgänglighets-/säkerhetsvillkor är exakt oförändrade jämfört med sparad 4B.1-kod. Ingen ekonomisk integrationsyta ändras; tidigare säkerhetsprov återanvänds.

Fyra fokuserade presentationskedjor på desktop 1440 och mobil 390 px passerar: placering under bokföringsknappen, understrykning, storlek/färg/bakgrund, borttagen grundlägesförklaring, tangentbord, bevarat bokföringsläge samt spärrar och förklaringar vid pågående/oklart försök. Noll browserfel/externa anrop. TypeScript och berörd produktfils lint passerar. Ingen full regression/build eller DB-/hosted kontroll.

[Uppdaterad förhandsvisning](http://127.0.0.1:3168/): skriv en beskrivning och prova textåtgärden under bokföringsknappen. Kontrollera båda lägena, mobilbredd och provlägena ”Pågår”/”Oklart försök”. Endast syntetiska data; externa anslutningar spärrade.

Bevis: `coverage/kan153-4B2/browser-2026-12-23T08-47-15.597Z/result.json` och skärmbilder; `preview-verification.json`, `preservation.json` och `before/` i samma 4B2-katalog. Test: `node scripts/test-clear-booking-presentation.mjs`; engångsjämförelsen använder `--compare-before`.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Tidigare arbete/artefakter bevarade. Ingen server-/DB-/publiceringsändring, verklig bokföring, commit, push eller Jira-ändring. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
