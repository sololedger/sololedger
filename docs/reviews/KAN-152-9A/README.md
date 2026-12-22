# KAN-152 – 9A: slutgodkännande, omfattning och verifieringsberedning

**Senare status:** projektledaren accepterade 9A med PARTIAL och godkände därefter 9A.1:s rekommendation. [9A.2 har implementerat/provat manifestversion 2 och förberett ett nytt manifest](../KAN-152-9A2/README.md), utan aktivering eller permanent referensövergång. Nedanstående formatbegränsning och hash gäller historiskt 9A-utkast, inte det nya v2-manifestet.

**Status: PARTIAL.** Den visuella leveransen är slutgodkänd med **PASS**, inklusive 8C och hela etapp 8. Inventering, bevarandekontroll, komplett granskningsmanifest och slutverifieringsplan är förberedda. Ett aktiverbart slutmanifest kan däremot inte färdigställas med nuvarande KAN-124-format för denna filomfattning. Inget produktfel eller underkänd visuell acceptans följer av detta; det är ett uttryckligt kontrollhinder inför nästa beslut.

Produktmålet/prioriteringarna i AGENTS.md gäller. Jessikas bokföring, spårbarhet och användarisolering kommer först. Samma befintliga checkout, branch `codex/KAN-152-invoices`, exakt arbetsbas/HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Den skyddade produktdelen i denna Git-bas är identisk med fast referens `ba24113c5e5794f3b42de317cd828a0383221d50`. Ingen ny arbetskopia, commit eller permanent referens har skapats.

## Manifest och kontrollhinder

- [Samlat granskningsutkast](candidate-manifest.draft.json), [SHA-256](candidate-manifest.draft.sha256): **`e9d7c8d51ff7d8dc2f9dc8efea42688a401a5ddac1cf0aad6fe4e5bd32cc0965`**.
- **21 skyddade produkt-/konfigurationsfiler:** 15 ändrade och 6 nya. Förehashar är Git-bytes från både arbetsbasen och fasta referensen; efterhashar är råa arbetsbytes, utan normalisering. Nya filers frånvaro markeras uttryckligt med null-förehash, inte en påhittad basfil.
- **12 ändrade test-/harness-/fixturfiler:** 2 befintliga skript och 10 nya filer. Manifestets `supportFiles` binder totalt **131** fristående kontroll-/mjs-/json-källor, inklusive obligatoriska KAN-124- och NE-UX-kontroller. [Kompletterande indataindex](verification-inputs.json) binder **215** skript-/fixturkällor, även TS/TSX; indexets hash ingår i manifestet. Detta är inte ett nytt kandidatgodkännande eller en ersättning för KAN-124.
- Ytterligare 39 dokumentationsposter före 9A redovisas som sökvägsmetadata i [inventeringen](inventory.json); 9A:s egna rapport-/manifestfiler hålls utanför den självbeskrivande listan. Projektstatus och dokumentation ingår inte i produktgodkännandet. Ignorerade lokala förhandsvisningar, före-kopior och provkvitton bevaras; inga env-/auth-/credentialfiler läses eller hashas.

**Åtta produktposter stöds inte av dagens kandidatmetod:** `src/app/globals.css`, `package.json` och de sex nya komponent-/hookfilerna nedan. `verifyCandidateIntegrity` tillåter enbart befintliga `src/*.ts/tsx` som finns i fasta referensen. Se [befintliga regler](../../PRODUCT-INTEGRITY.md#framtida-godkända-produktändringar), särskilt punkt 5 om separat godkänt kontrollförfarande för nyfiler/migrationer. CSS/paket ligger också utanför det faktiska tillåtna filformatet.

Manifestet omfattar därför **hela ändringen**, men är uttryckligen ett granskningsutkast och kan inte användas med nuvarande kandidatkontroll. De åtta posterna får inte utelämnas för att få ett till synes grönt 13-filsmanifest. Ingen katalogöppning, kontrolländring, ny permanent referens, temporärt återställande av produktfiler eller aktivering har gjorts. Separat GO behövs först för ett avgränsat, fortsatt fail-closed kontrollförfarande för exakt denna typ av filer. En sådan kontrolländring kräver därefter ny manifesthash eftersom kontrollkoden själv är bunden. Den nu redovisade hashens godkännande skulle alltså inte i sig lösa hindret.

## Samtliga produktändringar mot utgångsläget

| Etapp | Filer | Innebörd och funktionell gräns |
| --- | --- | --- |
| 3/3.1 Fakturor | `CustomerInvoicesPanel.tsx` | Godkänd registrering, filter/lista/detaljer/betalning/rättelse, konkreta synliga bokslutsvarningar och utkast kvar vid infällning. Knappgiltighet speglar befintlig moms-/datum-/årsspärr. Befintliga ekonomiska handlers oförändrade. |
| 4 Moms | `Momsrapport.tsx`, `VatPeriodCreationPanel.tsx`; ny `useVatDateField.ts` | Godkänd presentation/status/färger/spärrförklaringar. Godkänd Moms-lokal datumrättning förhindrar dolt tidigare datum i tre åtgärder. Ingen ändrad beräkning, period-/RPC-/serverregel. |
| 5 Inventarier | `FixedAssetsPanel.tsx`; ny `FixedAssetRetirementAction.tsx` | Godkänd symmetrisk/infällbar layout, fullbreddsregister/historik och bevarade utkast. Bekräftelse före oförändrat retire-anrop, säkert Avbryt samt dubbla/gamla callbacks spärrade. Ingen återaktivering implementerad. |
| 6 Profil/SIE | `ProfileSettings.tsx`, `SieImportModal.tsx`; nya `SieImportDialogFrame.tsx`, `SieImportUndoAction.tsx` | Godkänd layout, separata sparåtgärder och dialoger. Godkänd rättning av tömt/ogiltigt momsstartdatum enligt sparreglerna. Väntande import kan inte stängas/dubbelstartas; tydlig vägledning vid oklart utfall. Native ångringsbekräftelse med samma RPC/rättelseväg. |
| 7 Admin | `AdminPanel.tsx`; ny `AdminDeletePreviewDialog.tsx` | Godkänd lista/status/33 räknarkategorier. Synkron spärr mot dubbelklick/stängning/Avbryt och målbyte under pågående radering. Befintliga HTTP-/server-/raderingskontrakt kvar. |
| 8 Bokslutsskulder/Auth/Premium/navigation | `SupplierYearEndPanel.tsx`, `page.tsx`, `Layout.tsx`, `Paywall.tsx`, `SubscriptionGuard.tsx`, `SubscribeButton.tsx`; ny `PremiumQuotaDialog.tsx` | Godkända knapp-/spärrbesked, synliga Auth-etiketter/status, kompakt Premium/kvotdialog, läsbart gemensamt sidhuvud och kraftig kursiv logotyp. Samma sex kategorier, menyrutter, årsväljarvillkor, Auth-/Stripe-/behörighetsflöden. |
| Gemensam styling | `src/app/globals.css` | Tidigare CSS bevarad och scoped block tillagda; slutlig navigation/sidhuvud är en gemensam yta. |
| Testregistrering | `package.json` | Nya riktade tester registrerade. Beroenden, låsfil och övrig paketmetadata oförändrade; samtliga tidigare testkommandon finns kvar i samma ordning. |

Alla komponentnamn i tabellen ligger under `src/components/`, utom uttryckligen angivna app-/paketfiler. Exakta sökvägar, före-/efterhashar och 12 supportändringar finns i `inventory.json`. Ändrade befintliga tester är `scripts/test-ui-round.mjs` och `scripts/test-fixed-asset-panel.mjs`: öppna infällningar, rätta selektorer/fixturer och tillagda väntan-/utkast-/dialogprov. Ursprungliga ekonomiska belopps-, moms-, datum-, RPC-/nollanropskrav är bevarade; inaktiva knappar provas även med Enter/forcerad submit där det behövs. Nya harnessar/fixturer ger syntetiska tjänster, inte produktens ekonomiska implementation.

## Bevarandekontroll i 9A – läsande evidens

- Fasta referensen validerad med ordinarie `loadIntegrityContext`: **352** basfiler. **337** är oförändrade enligt befintlig byte-/helfil-CRLF-regel; inga extra oannonserade produktändringar eller borttagna skyddade filer. Aktuell omfattning **358** skyddade filer efter sex nytillkomna komponenter.
- `src/lib`, hooks, API-/Stripe-/serverkod, samtliga Supabase-/migrationsfiler, ekonomiska rapportmotorer och behörighetsgränser ligger bland de bevarade filerna. Inga nya transaktionskällor/RPC-vägar eller ändrade ekonomiska klassificeringar. Detta bevisar källbevarande, inte ny live-DB-/Auth-/Stripe-paritet.
- KAN-122/124:s migrationsbytes matchar den fasta referensen med redan tillåten helfil LF→CRLF. KAN-145 är **exakta LF-bytes**. Den första analyskontrollens antagande om rå LF även för 122/124 rättades till den befintliga regeln; inga migrationsfiler ändrades och ingen kontrollregel lättades.
- KAN-124-kontrollkoden oförändrad och registret **`{}`**. Ordinarie strikt kontroll nekar som avsett: `Unapproved new protected file: src/components/AdminDeletePreviewDialog.tsx`. Detta är fail-closed, inte produktintegritets-PASS eller kandidataktivering.
- `Kontoplan`, `YearEndGuide`, `NEBilaga`, `FAQ` oförändrade mot arbetsbasen. De tidigare godkända panelernas tillstånd vid start av 8C har jämförts med nuvarande filer där sparade före-kopior finns. Övrig bevarandekedja återanvänder de dokumenterade etappkontrollerna. Ingen ny designändring i 9A.
- [Handlerinventeringen](handler-inventory.json) jämför namngivna funktioner/utvalda callbackdeklarationer. Inga ursprungliga funktioner i urvalet har tagits bort. Förändrade funktioner är de tidigare godkända datum-/bekräftelse-/väntespärrarna i Moms, Profil/SIE och Admin samt Admins statusetikett. Kundfaktura-, inventarie-, bokslutsskuld-, årslås-/boknings-/SIE-export- och Subscribe-handlers i urvalet är oförändrade. Detta är avgränsad AST-evidens, inte ett påstående att all klientlogik är byteidentisk.

Underlag: [inventering](inventory.json), [bevarade skyddade filer](preserved-protected-files.json), tidigare etappers länkar/kvitton i inventeringen och [planen](FINAL-VERIFICATION-PLAN.md). Kontrollcenter ligger utanför uppdraget och har inte använts eller ändrats.

## Kvarstående begränsningar och kommande ärenden

1. **Kandidatformatet:** ovanstående åtta filer kräver separat beslutat kontrollförfarande innan kandidat-GO/slutregression kan bli aktuellt. Inget kringgående eller automatiskt godkännande.
2. **TypeScript:** samma fyra kända fel i genererad `test-results/kan114-production-public-1797798086399/public-auth.spec.ts`. Relevant produktkontroll var grön i 8C. Inför samlad slutverifiering behövs avgränsat beslut om den genererade testartefaktens hantering; ingen radering eller generell undantagslista införs här.
3. **Lint:** ingen ny diagnos i 8C, men full lint är inte grön. Befintliga fel i Fakturor/Profil/page/Paywall/Guard/SubscribeButton finns dokumenterade. Jämför mot basen och redovisa dem; kalla inte full lint PASS och gör ingen bred refaktorering som del av designavslutet.
4. **Syntetisk verifieringsgräns:** inga riktiga Auth-, återställningsmejl-, Stripe-, import-/bokförings-/raderings- eller hosted-RPC-prov har gjorts i designetapperna. Full regression, produktbuild och faktiskt lokalt Next-röktest återstår för den slutliga kandidaten.
5. **Separat användarsäkerhetsärende:** [samlat befintligt underlag](../KAN-152-7B/USER-SAFETY-NOTES.md) – generella bekräftelser/native browserdialoger; mål-/sekvens-/giltighetsbindning utanför pågående Admin-radering; okänt antal kontra noll; partiella/oklara raderingsutfall i flera system (KAN-127). Felaktig målradering eller livefel med saknade antal är inte påvisade. Årslås, spårbara rättelser och KAN-124 får inte försvagas.
6. **Separata framtida funktioner:** inventariers [återaktivering](../KAN-152-5B/REACTIVATION-PROPOSAL.md) och möjlig översyn av Bokslutsskulders sex fasta kostnadskategorier. Inte felrättningar i KAN-152. SIE:s dubblettskydd mot samma kanoniska filinnehåll är kvar; ändrade filer med överlappande vanliga verifikationer har en tidigare känd begränsning, inte ett nytt verifierat produktfel.

## Nästa beslut

Först separat GO för att förbereda/granska det avgränsade kontrollförfarandet och hanteringen av genererade typkontrollartefakter. Därefter nytt komplett manifest och särskilt GO för exakt hash, lokal testomfattning och UTC-sluttid högst 24 timmar. Inget aktiveras av denna rapport. Ingen Jira-ändring.

I 9A har endast käll-/Git-/hash-/AST-inventering och dokumentation utförts. Ingen ny funktionell testkörning, designändring, kandidataktivering, full regression, commit, push, DB-ändring eller publicering. **Inväntar separat GO.**
