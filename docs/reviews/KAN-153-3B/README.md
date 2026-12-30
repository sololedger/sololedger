# KAN-153 3B – ekonomiska resultatbesked och väntelägen

**PASS inom lokal klientomfattning.** Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitlig bokföring, moms, bokslut och begripliga deklarationsbelopp för Jessika år efter år. Korrekthet, spårbarhet och användarisolering först. **Osäker → SoloLedger gissar inte.** Tekniskt resultat och produktägarens praktiska prov är godkända enligt GO för [3B.1](../KAN-153-3B1/README.md). Återupptagningsrisker nedan är inte lösta av 3B.

## Arbetsläge och gränser

- Verifierad checkout `C:/Users/Familjedator/Desktop/Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Allt arbete är fortsatt **okommitterat**.
- 3A godkänd inom läsande omfattning; riktat implementations-GO för klient, syntetiska prov och lokal preview. 2A–2D.1:s giltiga resultat återanvändes utan omkörning.
- Hela tidigare Admin-implementationen, migrationen, ospårade KAN-152-filer och tidigare provartefakter lämnades kvar. Inga brancher/worktrees/databaser skapades eller togs bort.
- Ingen server-/DB-ändring i 3B. Ingen verklig bokföring, extern tjänst, Staging, Production, Kontrollcenter, Jira, commit, push, deployment eller kandidataktivering. KAN-127 fortsatt pausat.
- Admin-raderingens provflagga är **orörd**; senast verifierad avstängd i [2D.1](../KAN-153-2D1/README.md). Ingen ny DB-kontroll av flaggan har gjorts.

## Levererat

- Gemensam klientmodell och synligt besked för **genomförd**, **bekräftat avvisad**, **pågår**, **okänt resultat** och **genomförd med omladdningsfel**. Den sparar inget nytt bokningsförsök och gör inga egna anrop eller omförsök.
- Bekräftad framgång registreras före efterföljande läsningar. Läsfel får inte ersätta kvittot med ett skrivfel. Lokala loaders lämnar uttryckligt läsresultat där de tidigare svalde felet. Förälderns callback använder befintlig `refreshDataWithStatus` och förmedlar misslyckad omladdning.
- Vanlig bokföring och utlandsköp använder det gemensamma beskedet. Befintliga sparade vanliga/periodiserade försök, fliklås och kvitton är kvar. Ändring av befintlig verifikation skiljer också sparande från omladdning.
- Fakturor, betalningar, kundfordringar och betalningsångring får synkron anropsspärr. Batchbesked bevarar antalet redan bekräftade fakturor även om ett senare svar och omladdningen fallerar. Kvittot ligger utanför fakturavyns laddningsgräns.
- Rättelser och årslås får synkron spärr, väntetext och inaktiva kontroller. Befintligt dialogunderlag för blockerad rättelse bevaras, med information om resultatets osäkerhet.
- SIE-import/ångring, moms inklusive periodskapande, inventarieköp/avskrivning/registerstatus och bokslutsskulder behåller bekräftad framgång vid läsfel. Inventarieköp/avskrivning har synkron spärr; tidigare fungerande dialogspärrar återanvänds.
- Väntetexten förklarar att stängning inte avbryter ett redan skickat anrop. Dialogernas Avbryt/Escape-spärrar bevaras. En browserstängning under ett aktivt försök får webbläsarens vanliga lämna-sidan-skydd där det stöds; ingen avbrytning av serveranrop införs.
- Bekräftat avslag används bara när klienten inte skickat den ekonomiska åtgärden eller ett redan befintligt uttryckligt avslagskontrakt finns, exempelvis vanlig bokföring/bokslutsskuld och specifika SIE-avslag. Andra skrivfel visas konservativt som okända. Inga råa transport-/SQL-fel läggs till i det gemensamma resultatbeskedet.

## Ekonomisk integrationsyta

Ändringen gäller klientens orkestrering, anropsspärrar och presentation. Samma tjänster/RPC:er och argument används för journal, betalning, rättelse, SIE, moms och årslås. Inga nya transaktionskällor, konton, beräkningar eller klassificeringar införs. Befintliga ägar-, profil-, kvot-, konto-, datum-, moms- och årslåsspärrar har inte tagits bort. NE/resultat/balans, dashboard, fordran/skuld, periodisering och SIE-journalregler ändras inte. Samma princip gäller rättelse-/ångravägarna.

Något nytt verkligt bokförings-E2E körs inte i denna klientetapp. Syntetiska handlerprov och återanvända domänprov ger den riktade verifieringen; de bevisar inte serverns samtidighets-/återupptagningsgarantier. Sådan analys och eventuell ekonomisk kedjeverifiering kräver 3C:s separata GO.

## Ändrade filer i 3B

Produkt:

- `src/lib/economicAction.ts`, `src/hooks/useEconomicAction.ts`, `src/components/EconomicActionNotice.tsx` (nya).
- `src/app/page.tsx`.
- `src/components/CustomerInvoicesPanel.tsx`, `FixedAssetsPanel.tsx`, `FixedAssetRetirementAction.tsx`, `Momsrapport.tsx`, `ProfileSettings.tsx`, `SieImportModal.tsx`, `SieImportUndoAction.tsx`, `SupplierYearEndPanel.tsx`, `VatPeriodCreationPanel.tsx`.
- `package.json`: riktat `test:economic-action`; samma provkedja är ansluten till framtida ordinarie regression. Inga beroenden eller lockfil ändrade. Full regression har **inte** körts.

Prov/preview: nya `scripts/test-economic-action.mjs`, `scripts/test-economic-action-browser.mjs`, `scripts/test-economic-action-invoice-browser.mjs`, `scripts/check-economic-action-lint.mjs`, `scripts/economic-action-harness.mjs`, `scripts/preview-economic-action.mjs`, `tests/fixtures/economicAction.mjs`. Dokumentation: denna rapport och tillägg överst i `PROJECT_STATE.md`.

## Verifiering

| Kontroll | Resultat och bevisgräns |
| --- | --- |
| Faktiska klienthandlers och gemensam modell | **75 kontroller PASS**. Verkliga handlerkroppar kompileras med syntetiska beroenden: lyckad skrivning+läsfel, uttryckligt avslag där kontrakt finns, förlorat svar, dubbla anrop, väntespärr, vanlig bokförings återupptagning samt partiell fakturabatch med läsfel. Ingen verklig tjänst importeras. `coverage/kan153-3B/handlers-2026-12-22T18-39-02.887Z/result.json`. |
| Gemensam preview och faktiska SIE-/inventariedialoger | **24 browsergrupper PASS** på 320/768/1024/1440 px. Fem resultatlägen inklusive väntan, dubbelklick, stängd visning, Avbryt före anrop, spärrad Escape under anrop, stängningsvarning och ingen horisontell överströmning. Noll browserfel/externa anrop. `coverage/kan153-3B/browser-2026-12-22T18-38-26.702Z/`. |
| Faktisk fakturakomponent | **4 browsergrupper PASS**: normal betalning, fakturaläsfel, centralt läsfel och förlorat svar. Dubbelklick ger ett syntetiskt anrop; kvittot förblir synligt även när fakturalistan ersätts av laddningsfel. Noll browserfel/externa anrop. `coverage/kan153-3B/invoice-browser-2026-12-22T18-38-41.215Z/`. |
| Befintliga riktade domänprov | `test-standard-booking-attempt.ts`, `test-vat-runtime-booking.ts`, `test-fixed-assets.ts` **PASS**; inga nyckel- eller ekonomiska testförväntningar ändrade. |
| Statiskt | `npm run typecheck` och riktad `git diff --check` **PASS**. Ny kod lint-ren; inga ökade lintanmärkningar per fil/regel jämfört med HEAD. Äldre lintfel finns kvar; ingen full lint-PASS påstås. `coverage/kan153-3B/lint-2026-12-22T18-38-56.245Z/result.json`. |
| Preview | HTTP **200**, rätt titel/syntetisk körfunktion samt CSP `connect-src 'none'` verifierade på 127.0.0.1:3165. |

Provverktygen skriver alltid till nya tidsmärkta mappar under `coverage/kan153-3B/`. Tidigare försök/artefakter är kvar. Browserprovet behövde ange den redan installerade Playwright-katalogen via `PLAYWRIGHT_BROWSERS_PATH=C:/Users/Familjedator/AppData/Local/ms-playwright`; ingen installation gjordes. Fakturafixturen korrigerades till ett avlyssnat HTTPS-testursprung för `randomUUID` samt rätt väntetikett. Slutresultaten ovan är de giltiga. Ingen full regression, build eller hosted verifiering ingår.

## Preview och manuell acceptans

[Lokal syntetisk förhandsgranskning](http://127.0.0.1:3165/). Startkommando: `node scripts/preview-economic-action.mjs`. Endast 127.0.0.1, inga externa anslutningar eller verkliga uppgifter. Tidigare previews på 3163/3164 lämnades orörda.

Välj resultatläge och klicka **Visa valt förlopp**. Vänteläget visas först; klicka **Slutför syntetiskt svar** för resultatet. För läget **Pågår** lämnas svaret väntande. Stäng/öppna visningen eller prova de verkliga SIE-/inventariedialogerna medan svaret väntar. Flödesväljaren byter exempeltext, inte till en fullständig kopia av respektive produktvy. Besked/hook/dialoger är faktiska produktkomponenter. Detta är inte ett nytt server- eller återupptagningsprotokoll.

## Kvar till separat 3C-beslut

1. **Försöksnycklar oförändrade:** fakturor/betalningar skapar fortfarande ny nyckel per anrop; inventarieköp har nyckel i komponentminnet och nyckelbyte vid ändrade uppgifter; utlandsköp och momshändelser har befintlig sessionslagring, återställningsvillkor och nyckelbyte vid ändrad avsikt. Dessa tidigare risker har inte lösts eller fått nya garantier i 3B.
2. **Ingen allmän beständig anropsspärr:** den nya spärren skyddar samma monterade komponent. Navigation, återskapad vy, annan flik/enhet och förlorat svar kräver analys av befintliga serverkvitton, lås och läsbar status före säkra omförsök. Ett nytt generellt återupptagningsflöde är inte infört. Vanlig bokförings och bokslutsskulders befintliga mekanismer bevaras.
3. **Avslag kontra tidigare okänt försök:** de äldre tjänsternas felklasser och resetvillkor granskas i 3C. En strukturerad server-/gatewayavvikelse får inte användas som bevis för att ett tidigare försök aldrig genomfördes. Klientbeskedet är nu försiktigt, men gamla nyckelbeslut är uttryckligen orörda.
4. **Serveranalys före lösning:** verifiera aktuella live-definitioner, kvitto-/unikhets-/samtidighetsgränser och rättigheter inom separat läsande GO. Ingen faktisk dubbelbokning har påvisats i 3B. Syntetiska prov bevisar bara klientbeteendet.

Integritetsreferens, migrationslås och kandidatregister är inte ändrade. Kandidaten är inte aktiverad och ingen permanent referensövergång görs. **Paus: invänta separat projektledar-GO för visuell acceptans/3C och senare integritets-/regressionsförfarande. Ingen automatisk publicering följer.**
