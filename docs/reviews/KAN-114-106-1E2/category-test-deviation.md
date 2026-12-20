# Avvikelse – kategorihjälpens texturval

Samma gamla exakta texturval avbröt även `scripts/kan114-local-preview.mjs --check`; se `111-kan114-local-preview.mjs.log`. Det separata `--category-check` använder knappens tillgängliga namn och passerade för 390/768/1280 px. Det innebär totalt två misslyckade provkommandon med samma konstaterade urvalsorsak. Det breda förhandsvisningsprovets senare assertions nåddes inte. Ingen av de misslyckade körningarna har gjorts om eller ändrats.

`scripts/test-standard-booking-browser.mjs:254` avbröt vid första KAN-9-sökningen. Testet använder `getByText('Hjälp mig välja kategori', { exact: true })`. Den visuellt godkända hjälpikonen är ett frågetecken med `aria-hidden="true"` i samma knapp, vilket ger DOM-texten `?Hjälp mig välja kategori` men det tillgängliga knappnamnet `Hjälp mig välja kategori`.

En avgränsad, läsande browserdiagnos på den oförändrade samlade syntetiska förhandsvisningen bekräftade noll exakta textträffar och en träff för `getByRole('button', { name: 'Hjälp mig välja kategori', exact: true })`. Ikonen är dold för hjälpmedel. Se `category-locator-diagnosis.json`. Detta förklarar det misslyckade texturvalet; det räknas inte som ett nytt godkänt regressionsprov.

De tio tidigare loggade scenarierna i samma provfil passerade: ordinarie bokföring på desktop/mobil med återhämtning och laddningsfel, leverantörsskuldens retry samt årslåsning kring Stockholms midnatt. Kategoriguidens efterföljande KAN-9-scenarier nåddes inte och är inte slutverifierade av denna körning.

Inget test, testförväntning eller produktinnehåll har ändrats. Det avbrutna provet har inte körts om. Rekommenderat separat beslut: byt endast hjälpknappens urval till dess roll/tillgängliga namn, behåll guidens samtliga funktionella assertions, bind teständringen i nytt kandidatmanifest och godkännande, och kör därefter det avbrutna provet. Oförändrade godkända prov kan återanvändas med verifierade hashvärden. Ingen produktändring föreslås för denna avvikelse.
