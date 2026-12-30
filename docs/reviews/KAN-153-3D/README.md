# KAN-153 3D – beständiga köpförsök

**PASS inom godkänd lokal klientomfattning.** Utlandsköp och inventarieköp kan återupptas med samma sparade underlag efter oklart svar. Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller fortsatt. **Osäker → SoloLedger gissar inte.** 3B/3B.1:s tekniska och praktiska resultat samt 3C:s läsande analys är godkända enligt projektledarens GO.

## Lösning

- Ett gemensamt beständigt köpförsök per användare innehåller version, användare, köpets typ och exakt befintligt RPC-underlag inklusive försöksnyckel. JSON-validering och exakt återläsning krävs före sändning. Fel i lagringen stoppar bokningen.
- Web Locks samordnar båda köpflödena mellan flikar. Lagringshändelser och en datalös lokal händelse uppdaterar öppna vyer. En andra flik får inte skapa ett nytt försök eller byta underlag. Webbläsare utan nödvändigt stöd spärras med ett begripligt besked.
- Återupptagning använder det sparade underlaget direkt, även om aktuellt formulär eller årsvy ändrats. Nybokningens ekonomiska kontroller bevaras; serverns befintliga validering och kvitto gäller även vid återupptagning. Ändrade fält skapar ingen ny nyckel över ett oklart försök.
- Försöket läses endast under aktuell verifierad användare. Profilens befintliga generationskontroll och tokenbundna RPC-anrop används; identiteten kontrolleras även efter asynkron sessionskontroll. Sena svar för tidigare användare visas inte för den nya användaren och får inte radera det tidigare försöket.
- Endast strikt validerat framgångskvitto från samma befintliga serveranrop frigör försöket. Saknat/felaktigt kvitto och generella transport-/SQL-fel behåller det spärrat. Misslyckad lokal städning efter framgång behåller kvittot som framgång och instruerar om samma försök. 3B.1:s åtgärdsspecifika resultatbesked återanvänds.
- Äldre sessionmarkörer för utlandsköp saknar verifierad ägare. Deras innehåll visas, övertas eller raderas aldrig. När en sådan markör påträffas sparas endast en anonym beständig granskningsspärr; nya köp förblir blockerade tills separat säker hantering beslutas.

## Ändrade filer i 3D

| Del | Filer |
| --- | --- |
| Beständigt försök, fliklås, ägar-/kvittokontroll | `src/lib/purchaseBookingAttempt.ts`, `src/hooks/usePurchaseBookingAttempt.ts` |
| Återupptagningsvy och båda köpflödena | `src/components/PurchaseBookingRecovery.tsx`, `src/app/page.tsx`, `src/components/FixedAssetsPanel.tsx` |
| Oförändrade underlagsbyggare extraherade och tokenbundet återanrop | `src/lib/accountingService.ts` |
| Riktade prov och syntetisk fixtur | `scripts/test-purchase-booking-attempt.mjs`, `scripts/test-purchase-booking-browser.mjs`, `tests/fixtures/purchaseBooking.mjs` |
| Befintlig handlerfixtur, lintjämförelse, engångskontroll av underlag | `scripts/test-economic-action.mjs`, `scripts/check-economic-action-lint.mjs`, `scripts/check-purchase-payload-preservation.mjs` |
| Provkommando och framtida regressionskedja | `package.json` (`test:purchase-booking`; inga beroende-/lockfilsändringar) |
| Pausrapport och denna rapport | `PROJECT_STATE.md`, `docs/reviews/KAN-153-3D/README.md` |

## Verifiering

Alla skrivningar nedan är syntetiska i minne eller isolerad browserlagring. Browseranrop uppfylls lokalt; ingen faktisk bokföring eller databaskontakt. De verkliga klientkomponenterna och transportens profil-/tokenkontroll används med syntetisk Supabase-gräns.

- **15 modellgrupper PASS:** båda flödenas lagringsfel före sändning, förlorat svar, oföränderligt underlag, samma nyckel, felaktiga/avvisande svar, städfel efter kvitto, verkligt överlappande fliklås, användarbyte och äldre markörer. Bevis: `coverage/kan153-3D/domain-2026-12-22T19-31-44.032Z/result.json`.
- **Fem browserkedjor PASS:** båda flödenas lagringsfel, förlorat svar efter syntetisk commit, omladdning, stängd browser och ny persistent kontext, ändrade formulär, två samtidiga flikar, uppdatering även mellan vyer i samma flik, användarbyte och samma sparade underlag/nyckel/kvitto. Separata kedjor provar sent svar för A under B och ändrad session i annan flik. Äldre anonym spärr överlever browserstängning. **Noll browserfel och externa anrop.** Bevis/skärmbilder/bevarade syntetiska profiler: `coverage/kan153-3D/browser-2026-12-22T19-31-46.872Z/`. Fyra syntetiska journalposter totalt; återupptagningen skapar ingen ytterligare post.
- **75 befintliga modell-/handlerkontroller och 25 textgrupper PASS:** `coverage/kan153-3B/handlers-2026-12-22T19-26-38.914Z/result.json` samt textprovets terminalresultat.
- **PASS:** `test-fixed-asset-service.mjs`, `test-fixed-assets.ts`, `test-vat-runtime-booking.ts`, `test-standard-booking-attempt.ts`, `npm run typecheck` och riktad diffkontroll. Ingen ny lintanmärkning/ökning mot jämförelsebasen: `coverage/kan153-3B/lint-2026-12-22T19-32-36.512Z/result.json`. Äldre lintfel kvarstår; ingen full lint-PASS påstås.
- **Underlag och ekonomiska kontroller oförändrade:** AST-jämförelse av extraherade byggare mot sparad föreversion PASS, `coverage/kan153-3D/payload-2026-12-22T19-30-25.396Z/result.json`. Föreversionen bevaras i `coverage/kan153-3D/before-2026-12-22T19-12-56.828Z/`. Engångsskriptet använder denna lokala föreversion och ingår inte i regressionskedjan.

Integrationsyta: samma transaktionskällor, RPC-namn, journal-/momsunderlag, inventariebedömning och serverkvitton. Årslås, kontroller för betalningskonton, profil, kvot och momsbehandling är bevarade. Rapport-, NE-, saldo-, dashboard-, SIE-, rättelse- och bokslutsberäkningar ändras inte. Ingen ny bokföringskälla eller klientbaserad ekonomisk skrivkedja införs. Därför körs riktade klient-/kontraktsprov, inte en verklig ekonomisk E2E-kedja i denna etapp. Befintliga servergarantier återanvänds från godkänd läsande 3C; ingen ny live-verifiering i 3D.

## Kvar till separat 3E-beslut

1. Ett generellt serverfel, även en vanlig valideringsorsak, bevisar inte att ett tidigare försök aldrig genomförts. Försöket förblir därför spärrat. Säkert avslag/avslut kräver ett serverbundet besked för just användaren, nyckeln och underlaget; ingen knapp för osäker nollställning införs.
2. Äldre ägarlösa utlandsmarkörer och redan förlorade äldre inventarieförsök behöver separat hantering före eventuell aktivering. En klient kan inte återskapa en borttappad nyckel. Den anonyma äldre-spärren kan även blockera andra inloggningar i samma browser; den får inte tas bort utan säkert granskat förfarande.
3. Raderad webbläsarlagring, annan enhet eller annan browserprofil omfattas inte av klientens beständighet. Serverbaserad upptäckt av tidigare försök är ett separat kontraktsbeslut. Oförändrat sparat underlag kan behöva serverstött avslut om underliggande inventariebedömning har ändrats innan någon bokning lyckades.
4. Fakturor/betalningar, rättelser och årslås ingår inte i 3D. 3C:s kvarstående kontraktsfrågor för dessa flöden är inte lösta här. Full regression, bredare äldre fixturers kompatibilitet och nytt kandidat-/publiceringsbeslut återstår; ingen full regression/build har körts.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`; allt fortsatt **okommitterat**. Admin-implementationen och tidigare provartefakter bevaras. Admin-provflaggan orörd, senast verifierad false i 2D.1; ingen ny DB-kontroll. Ingen server-/DB-ändring, verklig bokföring, commit, push, deployment, Jira-ändring eller kandidataktivering. Staging, Production och Kontrollcenter orörda. Tidigare preview lämnas orörd; 3D-browserfixturen är ett automatiserat syntetiskt prov, ingen ny publicerad preview. **KAN-127 fortsatt pausat. Invänta separat GO.**
