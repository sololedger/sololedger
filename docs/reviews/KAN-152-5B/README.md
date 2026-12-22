# KAN-152 – 5B: lokal produktimplementation Inventarier

Produktmål/prioriteringar enligt AGENTS.md gäller. **Produktägaren och projektledaren har slutligt visuellt godkänt inventariedesignen och bekräftelsedialogen i 5B med PASS.** Samma checkout/branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Inget är publicerat, kommitterat eller integritetsgodkänt.

Bekräftelsedialogen ska även vara designreferens för kommande SoloLedger-dialoger: tydliga konsekvenser, säkert Avbryt-standardval, fokus/tangentbord och tydliga aktiva/inaktiva/väntande tillstånd. Återaktivering lämnas till ett separat framtida Jira-ärende. Godkännandet innebär ingen ytterligare implementation, full regression, kandidataktivering, commit eller publicering.

## Ändringar

- `src/components/FixedAssetsPanel.tsx`: slutgodkänd presentation, självständiga disclosures, matchande yttre korthöjder när båda är stängda/öppna på bred skärm, kompakt motsatt stängt kort, naturlig innehållshöjd på smala skärmar, integrerad hjälp, Bokför-knapp, fullbreddsregister och infällbar historik. Utkast och årsbekräftelser förblir monterade vid in-/utfällning. Ursprungliga värden och funktioner återanvänds.
- `src/components/FixedAssetRetirementAction.tsx`: native bekräftelsedialog före befintlig `handleRetire`. Namn, datum, befintlig bokföring/moms/avskrivning, framtida paketkoppling och avsaknad av Ångra förklaras. Avbryt är första knapp/fokus; Enter avbryter, Escape avbryter före bekräftelse och fokus återgår till utlösaren. Explicit Tab/Shift+Tab-cykel. Ref-spärr mot dubbel bekräftelse och gamla callbacks efter unmount; kontextnyckel per inventarie/år. Pågående anrop kan inte felaktigt avbrytas i dialogen. Efter anrop används originalets kvitto/felhantering.
- `src/app/globals.css`: endast tillagd `.sl-assets`-avgränsad produkt-/dialogdesign. All tidigare CSS är exakt bevarad, liksom tidigare faktura-/Momsfiler.
- `scripts/test-fixed-asset-panel.mjs`: öppna befintliga disclosures före interaktion, fullständigare fixture för historik och avgränsad beloppsselektor för dubblerat preliminärt belopp. Ursprungliga ekonomiska assertions bevarade. Dialog, standardavbryt, Escape, fokusriktning, väntespärr och exakt ett oförändrat retire-anrop tillagda.
- `scripts/test-fixed-asset-presentation.mjs`, `tests/fixtures/fixedAssetsPresentation.mjs`, `package.json`: reproducerbar testmiljö för faktisk produktvy och syntetiska tjänster. Registrerad efter befintligt paneltest i domain-/inventory-UX-kedjorna. Ingen full regression körd.

## Redovisningsintegration

51 ursprungliga deklarationer, alla ursprungliga effekter, hjälpare och handlers är jämförda oförändrade. Native formulärgiltighet och kontoläsningsspärrar speglas i presentationen utan att ta bort någon ursprunglig kontroll. Registerknappens tidigare direktanrop ersätts av bekräftelse som därefter kallar exakt samma handler, med samma inventarie, 31/12 i valt år och orsak.

Inga nya transaktionskällor, journaler, moms-/resultat-/NE-/dashboard-/SIE-beräkningar, RPC-signaturer, idempotensregler eller server-/migrationsändringar. Anskaffning, omklassning, kollektiv avskrivning, historik, profilkontroller och årslås förblir originalets. Tidigare läsande kontroll av driftsatt retire-RPC/trigger/anskaffningsdefinition återanvänds från [5A.2](../KAN-152-5A/5A2.md); inget nytt live DB-prov behövs för denna UI-barriär. Full journal-/hosted RPC-E2E är inte tillämplig på ändringen och har inte körts. Syntetiska UI-prov ersätter inte server-/Auth-/DB-paritet.

## Riktad verifiering

PASS:

- `scripts/test-fixed-asset-presentation.mjs`: faktisk produktlayout vid 320/390/768/1024/1280/1440 px, lika yttre ramar utan innehållssträckning, kompakt stängt kort, hjälp innanför kort, knappmått/placering, fullbreddsregister, bevarat utkast/årsbekräftelse, tangentbord och varningar/årslås.
- Samma skript, dialog vid 320/390/768/1440 px: namn/datum/alla konsekvenser, initialt Avbryt-fokus, Enter/Avbryt/Escape ger noll anrop, fokusretur och tabbcykel, gammal callback efter kontextremount ger noll anrop, dubbel Bekräfta ger exakt ett anrop, väntande knappar/Escape spärrade, exakt oförändrade retire-argument och registerstatus efter kvitto. Inga externa anrop eller browserfel.
- Befintligt `scripts/test-fixed-asset-panel.mjs`: bruttobelopp/nettobas, exakt gräns, kort livslängd, fullständig grupp, omklassningsunderlag, betalning/momsavdrag, års-/underlagssignatur, tomt/blockerat underlag och registeravslut. Anpassningar gäller presentation/fixture; inga borttagna ekonomiska krav.
- `test-fixed-assets.ts`, `test-fixed-asset-rule-contract.ts`, `test-fixed-asset-service.mjs`, `test-inventory-reports.ts`.
- Relevant TypeScript-kontroll via tidigare lokala konfigurationen som undantar genererade testartefakter; berörd lint **0 fel/0 varningar**; `git diff --check`.
- Lokal källjämförelse av originalfunktioner, effekter, spärrvillkor, tidigare faktura-/Momsfiler, tidigare CSS och redan ändrat UI-round-test. Ekonomiska tjänster, domän och migrationsfiler är orörda.
- Startad faktisk produktvy/dialog separat vid 390/768/1440 px, Avbryt ger noll anrop och endast localhost-dokumentet efterfrågas.

Ordinarie `npm run typecheck` har samma fyra kända fel i `test-results/kan114-production-public-1797798086399/public-auth.spec.ts` (saknad fixture och följdfel), enligt tidigare beslut lämnat till samlad slutverifiering. Ingen ny produkt-/testkodstypavvikelse i relevant kontroll. Full tillgänglighetsrevision och full regression ingår inte.

## Granskning och nästa beslut

[Faktisk produktpresentation med syntetiska uppgifter](http://127.0.0.1:3156/): **Implementerad inventariedesign** är förvald. Faktisk direktimport av produktkomponenten och dialogen; inga virtuella produktändringar. Tidigare jämförelsevyer finns kvar med lokalt avgränsade stilar. Alla ekonomiska teståtgärder är simulerade i sidans minne; transportblockering och CSP kvarstår. Faktura-/Momsreferenser på 3152/3155 är bevarade.

Kvitton och snapshots i git-ignorerad `coverage/kan152-assets/5B/`: `presentation-result.json`, `preservation.json`, `lint-final.json`, `live.json`, fyra testloggar, före-kopior och skärmbilder. Bygg/start använder `node coverage/kan152-assets/preview.mjs --build-only` respektive `node coverage/kan152-assets/preview.mjs` på 127.0.0.1:3156. Befintlig server läser nybyggd HTML vid nästa sidladdning.

[Separat Jira-förslag för återställning](REACTIVATION-PROPOSAL.md) är endast text; ingen återaktivering implementerad och inget ärende skapat.

Ingen kandidataktivering, permanent integritetsreferens, full regression, commit, push, deployment, Jira- eller databas-/kunddataändring. KAN-124 och Kontrollcenter oförändrade. Godkända ändringar och tidigare testresultat bevaras. **Inväntar nästa GO.**
