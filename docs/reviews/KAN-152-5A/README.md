# KAN-152 – 5A: Inventarier, syntetiskt designförslag

[Lokal jämförelse](http://127.0.0.1:3156/): **Befintlig design** respektive **Designförslag**. Öppna **Provkontroller och instruktioner** för exempel och återställning. Endast syntetiska data i sidans minne; ingen extern anslutning, kunddata eller databas. Momsreferensen på 3155 och fakturareferensen på 3152 bevaras.

Produktmål/prioriteringar enligt AGENTS.md gäller. Etapp 4 är godkänd med PASS inom verifierad omfattning enligt 5A-GO. Tidigare faktura-/Momsändringar är oförändrade, okommitterade och opublicerade. Fyra äldre genererade TypeScript-fel lämnas till samlad slutverifiering enligt projektledarens beslut.

## Underlag och förslag

Återanvänder `FixedAssetsPanel`, dess hjälpbubblor, domänbedömningar och befintliga register-/avskrivningsdata, samt Layout och tidigare godkänd kort-/formulär-/knappdesign. Avgränsningar och tidigare inventariearbete återanvänds från Architecture.md och INVENTORY-UX-LOCAL-PASS.md. Ingen omgranskning av redovisningsregler eller ny beräkningsmodell.

- Infällbar inköpsyta med uppgifter, samband och bedömning. Native details behåller monterade formulär och utkast; plus/minus följer öppet/stängt tillstånd.
- Kompakt register med oförändrade värden. Tabell på bred skärm, märkta registerkort på mobil/surfplatta. Fullständiga kolumner/status/åtgärder finns kvar.
- Separat avskrivningsyta, befintlig bekräftelse före åtgärd och historik från redan laddade årsavskrivningskörningar. Historiken visar bokförda belopp och underlag; ingen ny historikkälla hämtas.
- Gröna aktiva primärknappar med vit text; grå inaktiva knappar med synlig, aria-kopplad orsak/nästa steg. Registeravslut fortsätter att endast ändra status. Avyttring, okända regler/ingångsvärden och andra befintliga avgränsningar får inget nytt stöd.
- Viktiga varningar och globala kvitton/fel är synliga även om registreringen är infälld.

Ingen inventarieproduktfil eller annan produktfil ändras. Prototypen använder en lokal virtuell JSX-variant. Originalets kod före huvudrenderingen är exakt bevarad efter borttagning av det lokala UI-tillägget. Samtliga tre ursprungliga disabled-villkor finns kvar. Inköpsknappen speglar dessutom native required-fält och kontoläsningsspärrar som redan finns i originalets handler. Originalhandlers, moms-/beloppsbedömningar, idempotens, årslås och övriga ekonomiska kontroller ändras inte. Server-/DB-/journal-/NE-/SIE-verifiering ingår inte i denna presentationsetapp.

## Riktad verifiering

PASS vid **320/390/768/1440 px**:

- Befintlig jämförelse, native obligatoriska fält, in-/utfällning med bevarat utkast.
- Direkt kostnad, exakt beloppsgräns, kort livslängd, aktivering och privat betalning.
- Paketkoppling till del B utvidgas av originalbedömningen till del A+B; samma förväntade prior-ID:n, bedömningsvärde och omklassningsbelopp skickas till den syntetiska tjänsten.
- Osäkert samband/utland, årslås, saknat/laddande/felande betalningskonto, delvis/oklar momsavdragsrätt, regel-/läsfel och synliga spärrorsaker.
- Redan bokförd årsavskrivning blockerar ny aktivering men tillåter fortsatt säkert direktavdrag enligt originalbeteendet. Blockerat/tomt/nollunderlag, årsbekräftelse och historik provade.
- Simulerad anskaffning, pågående knappspärrar, årsavskrivning med originalets granskade signatur och registeravslut. Inga verkliga bokningar eller RPC-anrop görs.
- Tangentbord, hjälpbubblans Escape/placering, historikens underlagsvisning och ingen dokumentöverströmning. Separata livekontroller av länken och slutlig layout vid alla fyra bredder PASS; endast localhost-dokumentet efterfrågas. Inte en full tillgänglighetsrevision.

Lokal TypeScript-kontroll av den virtuella komponenten PASS. Produktdiff jämförd exakt med etappstart, inklusive tidigare ändringar i src/scripts/tests/package. Faktura-/Momsfiler, gemensam datumkomponent och CSS bevarade; tidigare ospårade produktfiler omfattas också av separat bytejämförelse. Ingen ny integritetsreferens skapas av denna lokala jämförelse.

## Lokala artefakter och nästa beslut

Git-ignorerad `coverage/kan152-assets/` innehåller `preview.mjs`, `preview.css`, `fixture.jsx.txt`, `mocks.js.txt`, `check.mjs`, genererad komponent/HTML, `scope.json`, `verification.json`, `live.json` och skärmbilder. Bygg med `node coverage/kan152-assets/preview.mjs --build-only`, starta med `node coverage/kan152-assets/preview.mjs`, prova med `node coverage/kan152-assets/check.mjs` och befintlig Playwright-browserinstallation. Servern är bunden till 127.0.0.1:3156 och läser den lokala HTML-filen på nytt vid sidladdning. CSP och transportblockering hindrar externa anrop.

Ingen ordinarie produktimplementation, kandidataktivering, permanent integritetsreferens, full regression, commit, push, deployment, Jira- eller databasändring. Kontrollcenter och KAN-124 orörda. Inväntar visuell acceptans; produktimplementation kräver separat GO.
