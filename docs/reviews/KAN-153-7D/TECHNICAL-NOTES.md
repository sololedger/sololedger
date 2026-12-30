# KAN-153 7D – implementation och verifieringsgränser

[Rapport och visuellt prov](README.md), [verifieringskvitto](verification.json). Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika, korrekt bokföring, spårbarhet och användarisolering först. 7C är slutgodkänt med PASS inom lokalt verifierad omfattning enligt 7D-GO. 7D är lokal kandidat; visuell acceptans återstår.

## Arbetsläge och bevarande

Arbetskopia `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Tidigare omfattande okommitterat arbete bevarat. Inget staged, commit, push, publicering eller Jira-mutation. Jira KAN-153 läst: High/To Do, inte ändrat.

Förekopior/Git-status och avtryck för 238 övriga befintliga TypeScriptfiler: `coverage/kan153-7D/start-d4dd86ed-109b-477d-b82f-927b865a1591/`. Dessa källfiler är oförändrade, inklusive ekonomiska motorer, tjänster, hooks och tidigare godkända gransknings-/resultatkomponenter. Endast OverviewCards, CustomerInvoicesPanel och dialogramens avgränsade valfria fokusparameter undantas från den filgruppen. CSS/paket/dokument har separata förekopior. Alla nya prover och vyer har egna kataloger; tidigare vyer/data/bevis, worktrees och credentialfiler lämnas kvar. Inga credentialinnehåll har lästs, kopierats eller hashats.

Ingen DB-anslutning, DDL, databasskrivning eller DB-test; ingen Staging/Production, verklig kunddata, Auth/Storage/Stripe- eller miljöändring. Adminflaggan orörd/inte aktiverad enligt tidigare underlag, ingen ny DB-kontroll. KAN-127 fortsatt pausat. Ingen full regression/build eller generell ombyggnad.

## Förändring

- `OverviewDetailDialog` återanvänder `SieImportDialogFrame` med samma SoloLedger-rubrik, grön markering, separat rullande innehåll och synlig Stäng-footer. Modalens namn och år är tillgängligt märkta. Stäng fokuseras först; Escape stänger och fokus återgår till det öppnande kortet. Kortens befintliga utseende är oförändrat; deras dialogavsikt/öppet läge anges med aria-attribut.
- Detaljinnehållet och banklistan är tangentbordsfokuserbara regioner. Ramen får en valfri `focusableSelector` så just dessa regioner kan ingå i fokusloopen. Den ursprungliga selektorn är fortfarande standard. Genom att återställa endast denna valfria signatur-/selectorändring blir ramens källa exakt lika med 7C:s förekälla: `coverage/kan153-7D/frame-preservation.json`. Ingen tidigare bekräftelses väntespärr, standardfokus, callback eller logik ändras.
- Samma bankhistorikbyggare, korrigeringsvisning, IB, verifikationsnummer, datum, etiketter och belopp används. Visa/Dölj bokföringsrättelser behåller sitt tillstånd när dialogen stängs/öppnas. Kontrollens tryckta läge är tillgängligt och banklistan går att rulla med PageDown utan att footern försvinner.
- Detaljtexternas små storlekar höjs avgränsat till 14 px. Ljusa grå och ljusare gröna/röda/orange detaljtexter får läsbarare nyanser inom samma färgfamilj. Översiktskortens CSS-klasser/färger ändras inte. Ingen generell kontrastcertifiering påstås.
- Textändringar: `Kundfordran kvar` → `Kvar att bokföra`; `Summa` → `Belopp att bokföra` på samma fakturasammanfattning. Detaljresultatets `Verksamhetens Resultat` → `Bokfört resultat`; banketikettens bindestreck blir tankstreck i `Rättelse – visas för kontroll`. Inga andra textytor eller bokföringsförklaringar byggs om. 7D:s uttryckliga formulering ersätter 7A:s längre textförslag.
- CustomerInvoicesPanel är exakt samma källa som före 7D efter att just de två textbytena återställts i jämförelsen. Filtrering, moms-/års-/försöksvillkor, betalningar, kundfordringar, beloppssummering, avbrytande och serveranrop är alltså orörda.

Detta är läsande presentation. Ingen ny transaktionskälla, journal, moms-/NE-/resultat-/balans-/dashboard-/uttagsregel, betalnings-/fordransregel, rättelse, SIE- eller årslåslogik. Inga serverkontrakt, RLS/grants, funktioner eller migrationer ändras. Ekonomisk DB-/rapport-E2E-checklista är inte tillämplig; 7A:s inventering och godkända etapp 3–7C-bevis återanvänds inom dokumenterad lokal omfattning. Skatte-/momsosäkerhet och viktiga granskningsbesked finns kvar.

## Native-dialoginventering

`scripts/check-native-dialogs.mjs` läser samtliga **242** `.ts`/`.tsx`-produktfiler under `src` med TypeScripts symbolinformation och identifierar DOM:s alert/confirm/prompt, även enkla alias, destrukturering, hakparentesanrop och call/apply/bind. Lokala modellmetoder/funktioner med samma namn är inte native dialoger.

**PASS: noll native anrop i produktkoden.** Elva positiva detektorfall och lokala negativa kontrollfall ingår som virtuell källkod i samma kontroll. Dessa provanrop analyseras statiskt och körs aldrig. Bevis: `coverage/kan153-7D/native-344b2fb9-ea4b-4b5f-ab41-bc2e43c7c555/result.json`. Ingen generell runtime-/dynamisk-kodgaranti utanför de granskade produktkällorna påstås.

## Riktade prov och giltiga bevis

| Kontroll | Resultat/bevis |
|---|---|
| **48 browsergrupper + en käll-/lintgrupp PASS** | `coverage/kan153-7D/check-d5af1852-dca4-49c0-ae50-ec681ae378e0/`. 320/390/1440 px, 13 relevanta kombinationer av vy/underlag per bredd: normal/lång/tom bank, normal/preliminär/saknad årsprocent/osäkert resultat för skatt, momsskuld/fordran/noll/kontrollkrav, normalt/osäkert resultat. Både Stäng och Escape, fokusretur, säkert initialfokus och Tab-loop; kvarvarande rättelsetillstånd/VER; kort mobilvy med verklig PageDown-rullning och synlig footer. Lokal lagringsmarkör och indata oförändrade. Noll browserfel/externa anrop. |
| Före-/efterparitet | Dialogkroppens text/beräknade värden jämförs med fryst verklig förekomponent, med endast de två avgränsade detaljtextbytena normaliserade. Den rena beräknings-/klassificeringsdelen i OverviewCards är exakt bevarad. Kortens CSS-klasser jämförs exakt. Förekällan bevaras i `tests/fixtures/overviewDetailsBefore.tsx.txt`; den används endast som dold jämförelse i provvyn/test, inte i produkten. |
| Fakturasammanfattning | Verkligt JSX-block och de tre verkliga deklarationerna för obetalda, bokslutskandidater och summa extraheras från produktkomponenten. Exempel: två obetalda, en redan bokförd, en kvar att bokföra för 1 250 kr. Simulerad redan bokförd status ger fortsatt två obetalda men noll kvar/noll belopp. Inga fakturawrites erbjuds i provvyn. |
| Typkontroll och lint | `tsc --noEmit --incremental false` avslutad med exit 0 efter implementationen. Återanvänd eftersom ingen TypeScript-implementation ändrats därefter; `coverage/kan153-7D/typecheck.json`. Riktad ESLint ren för de tre berörda befintliga modulerna och nya detaljdialogen; inga nya anmärkningar. `lint.json` i browserbeviset. CSS kompilerar i provbyggena. Avgränsad whitespacekontroll PASS. |
| Befintligt momsprov | PASS för verkligt översiktskort/detaljvy: momsfordran, momsskuld, neutralt noll, granskningsspärr och oförändrat tecken i det bakomliggande momsbeloppet. `coverage/kan153-7D/vat-net-presentation.txt`. |
| Skyddad källa | Alla **238** inventerade andra befintliga TypeScriptfiler oförändrade; `coverage/kan153-7D/preservation.json`. Dialogramens gamla standard/logik exakt bevarad enligt separat inversjämförelse ovan. |
| Exakt slutlig provvy | HTTP 200, sparad/serverad HTML och alla bundna källor matchar. **Elva läsande grupper PASS**: fyra dialoger och fakturatext på 390/1440 px samt kort bankvy. Fokusretur och Escape, noll browserfel/externa anrop. `coverage/kan153-7D/live-preview-2bbd9ef1-8016-4466-b489-3843f25b9fb5/`. Slutlig sparad vy `coverage/kan153-7D/preview-b5ebb390-18db-46df-ae43-d40417f881e0/`. |

Skärmbilder för dator, mobil och 390×480 har granskats. Den korta bankvyn visar att innehållet kan rullas medan rubrik och Stäng finns kvar. Framgångs-/granskningsdialoger från 7B/7C körs inte om i full omfattning när deras beteende inte ändrats.

### Avgränsade verktygsjusteringar

Det befintliga momsprovet använde Playwrights saknade förvalda headless-shell. En enda konfigurationsrad använder nu den redan installerade Chrome, samma etablerade väg som övriga riktade prov; produktassertionerna är oförändrade. Ingen browser eller dependency installerades. Första provbyggets extraherade deklarationer behövde en avskiljare före return; provfallsvalet fick entydiga aria-etiketter efter ett selektortimeout. Ingen ny produkt-/ekonomisk avvikelse konstaterades av dessa verktygsfel. Tidiga bevis ligger kvar.

## Acceptans och fortsatt arbete

[Öppna lokal provvy 3198](http://127.0.0.1:3198/). Produktens OverviewCards, ny detaljdialog och befintlig ram körs med syntetiskt presentationsunderlag. Den separata fakturasammanfattningen använder verkliga uttryck/markup; den är inte ett nytt fullt fakturaflöde. Provvyn kontaktar ingen DB eller extern tjänst. Skatte-/momsfallen är presentationsfall, ingen ny ekonomisk helkedja.

`npm run test:overview-details` registrerar native-dialogkontrollen och riktad UI-verifiering i den framtida regressionen. Den fulla regressionen har inte körts. [7C:s dokumenterade etapp 9-uppföljning](../KAN-153-7C/TECHNICAL-NOTES.md#samlad-provvy-och-nästa-chatt) av tidigare import-/mockbegränsningar och frysta källreferenser kvarstår. Ingen tidigare referens eller skyddsspärr försvagas här.

Vid behov startas endast denna nya statiska provvy med `node scripts/preview-overview-details.mjs`, på `127.0.0.1:3198`. Starta inte en andra server om porten redan lyssnar. Tidigare provvyer, deras data och bevis lämnas kvar; inga DB-/prepare-/installationsskript behövs.

Nästa steg är Pontus visuella godkännande och separat GO. Ingen följdetapp, Jira-, commit-, Staging- eller Productionåtgärd är förhandsgodkänd.
