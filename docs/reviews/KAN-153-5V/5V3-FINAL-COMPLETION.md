# KAN-153 5V.3 – riktad slutkomplettering

**Lokalt klart och riktat verifierat. Invänta separat GO.** Projektledaren har godkänt 5V.2:s ekonomiska flöden och dialogernas visuella utformning inom praktiskt verifierad omfattning. Dessa omprövas inte. Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Praktiskt prov

**[Uppdaterad lokal provvy, port 3190](http://127.0.0.1:3190/)**. Välj **Nytt prov: import** före varje ny importomgång. Tidigare provföretag, vyer och bevis bevaras.

1. Hämta den syntetiska SIE-filen. Öppna SIE-import och klicka på valfri del av filvalsrutan: text, ikon eller tom yta. Filväljaren ska öppnas. Prova även Tab till **Välj SIE-fil**, sedan Enter eller mellanslag, samt dra-och-släpp. Alla vägar ska ge samma granskning. Avbrutet filval ska lämna rutan användbar.
2. Importera den lilla filen. Kvittot ska visa **en importerad vanlig verifikation** och separat att **en extra teknisk verifikation för ingående balans (IB)** skapats. Det ska finnas ett framgångsbesked. Stäng och öppna igen: föregående kvitto ska inte ligga kvar i nästa filval.
3. Välj ett nytt importprovföretag och **Hämta större SIE-fil (100 + IB)**. Granska alla 100 original via de expanderbara sektionerna. Kontrollera gärna sista originalet och mobilbredd. Efter import ska kvittot visa 100 vanliga importerade verifikationer plus separat IB. Den tidigare knappen **Nytt prov: större paket** avser fortsatt den redan bokförda 20-originalsfixturen för ångringsgranskning; den nya nedladdningslänken är det större importprovet.

Provvyn använder samma produktkomponenter, verklig fil-only-serverimport och tidigare godkänd isolerad SQL som 5V.2. Auth, transportadapter och sidram är syntetiska; inga riktiga kunduppgifter. Artefakt: `coverage/kan153-5V/preview-4c4986d4-fd0c-4d9e-9355-e66426d5f81a/`. Källavtryck binder aktuell produktkod till serverad HTML. Äldre 3188/3189 och andra tidigare vyer finns kvar.

## 1. Filväljaren – fastställd orsak och ändring

I den testade Chrome-miljön öppnade **den befintliga explicita knappen** filväljaren korrekt. Däremot gav klick på den stora rutans text/övriga yta ingen filväljare, trots klickmarkör. Det bekräftades före ändring i den befintliga källbundna provvyn på 3188 och motsvarar produktkoden: endast den inre knappen hade klickhantering. Det var därför inte en avvikande implementering enbart i provvyn. Den exakta ursprungliga användarens klickpunkt/OS-dialog har inte återskapats; inget ytterligare fel i själva OS-filväljaren påstås.

Hela rutan är nu **en riktig knapp**, med en separat dold native-filinput. Text, ikon och kant aktiverar samma filval. Native Enter/mellanslag fungerar utan egna tangentbordsgenvägar eller nästlade knappar. Samma befintliga `handleFileInputChange` och `handleFile` används; dra-och-släpp går genom samma filhantering som tidigare. `accept=.se,.sie`, 4 MB-gränsen, avkodning, strikt parser, balansvalidering och generation-/pendingkontroller är bevarade. Endast drop-händelsens TypeScript-elementtyp ändras till knapp; inga parser-/tjänst-/payloadändringar.

Förebevis: `coverage/kan153-5V3/file-before-f4b9af9d-6749-46d1-b642-151b6f8099ef/result.json`: explicit knapp öppnar, rutans text öppnar inte. Nytt automatiserat presentationsprov skulle falla på den gamla rutans text-/ikon-/kantaktivering och ingår nu genom `npm run test:sie-presentation` i den befintliga säkra SIE-regressionskedjan. Ingen full regression kördes.

## 2. Ett tydligt importkvitto

Det befintliga serverresultatets `openingBalanceImported` används för att uttryckligen visa när extra tekniskt IB-VER skapats. Normalantalet räknas inte om och IB blandas inte in i `importedCount`/`verificationCount`. Ingen serverändring behövs.

Det separata generiska framgångsmeddelandet visas inte samtidigt med resultatkvittot. Gamla besked visas inte vid ett nytt filval. Bekräftat resultat bevaras även vid uppdateringsfel, men det verkliga läsfelet visas som separat varning med instruktion att inte importera igen. Avkodnings-/parser-/NE-/personalrelaterade granskningsvarningar följer med till kvittot. En fil med personalrelaterad kontroll får inte samtidigt kallas helt varningsfri. Inga nya skattebedömningar eller personalfunktioner införs.

## 3. Äldre profilbreddprovet

Produktens profilsparande ändras inte. Etapp 4:s gemensamma formulärspärr gör korrekt knappen inaktiv när datum saknas/är ogiltigt. Det äldre provet försökte klicka den inaktiva knappen och väntade därefter på JavaScript-alert. Den aktuella produkten visar i stället spärr/orsak och avvisar även direkt inskickning i handlern.

Det uppdaterade provet kontrollerar båda skydden: native datumvaliditet, inaktiv knapp och synlig orsak samt ett **framtvingat submit-event som fortfarande måste ge noll skrivningar**. Både manuellt angivna datum och kalenderdatum måste sparas exakt. Efter andra sparningen kontrolleras stabilt sparad profil, tömt inlämnat datumutkast och inaktiv knapp; den första sparningen verifierar även framgångsbeskedet. Detta ersätter beroendet av ett tresekundersbesked vars äldre timer annars kan löpa ut under nästa sparning.

Två andra presentationsantaganden uppdateras till redan godkänd produkt: fokusvarvet omfattar nu även expanderbara sektioner, och ett obundet importfel ska ge det konservativa **okänt**-beskedet från etapp 3, inte en felaktigt säker rå feltext. Avbryt/Enter/Escape, väntespärr/dubbelklick, exakt ett importanrop, inget framgångskvitto vid fel, samma-originalfil-instruktion, dubblett-/kvotspärr, bevarade utkast och sena gamla callbacks kontrolleras fortsatt. Inga fall tas bort eller görs villkorligt överhoppbara för att få grönt.

Hela den uppdaterade `test-profile-sie-presentation.mjs` passerar, inte enbart `--review-only`. Testunderlaget använder produktens faktiska komponenter med syntetiska tjänster. Dess IB-flagga motsvarar nu det redan befintliga verkliga serverfältet; sparad profil exponeras endast i testfixturen för exakt kontroll. Alla nya bevis får unika kataloger.

## Riktade resultat och bevisgräns

- **17 presentationsgrupper PASS**: klick på text/ikon/kant, Enter/mellanslag, dra-och-släpp, avbryt/omval av samma fil, ett kvitto med/utan IB, inget gammalt framgångsbesked vid återöppning, bevarat läsfel/NE/personalkontroll, oförändrad obalans-/4 MB-spärr, mobil 320/390 px och 100 vanliga original plus IB. `coverage/kan153-5V3/presentation-99e85d4d-6c32-4881-a20e-0dfff2b35111/result.json`.
- **Hela profil-/SIE-presentationsprovet PASS**, inklusive datum-/handler-/skrivskydd och 320/390/768/1024/1440 px. `coverage/kan153-5V3/profile-9e1c96b3-b2da-4531-86d3-0db6966b4079/presentation-result.json`.
- **Två riktade SQL-importer PASS**, en respektive 100 vanliga verifikationer med IB, för att kontrollera filvalsvägen och kvittots verkliga normal-/IB-antal. Journalökningen är 2×normalantal + fyra IB-rader. `coverage/kan153-5V3/preview-check-69afbb8d-ce53-4c0d-b34a-905a532001c9/result.json`. Ingen ny ekonomisk provmatris eller ångring kördes.
- **Tre läsande slutvygrupper PASS** med slutlig källbunden artefakt: klick/mellanslag, IB, hela 100-originalsgranskningen, åtgärdsfält/no overflow på 1440/390/320 px och stängning med exakt oförändrad SQL-census. `coverage/kan153-5V3/final-preview-a7cd7db2-ecbf-4b8f-87f0-9065e14e73a9/result.json`.
- TypeScript och riktad lint av enda ändrade produktkomponenten PASS. Sparade skärmbilder granskade för mobilkvitto och större mobilpaket. Föregående godkända ekonomiska referenser, lås-/säkerhets-/återhämtningsprov och visuella acceptans återanvänds.

Förberedelse/manifester: `coverage/kan153-5V3/prepare-eb938503-9392-4ac0-8130-bb70d5202d2a/`, 26 908 inventerade filer och tidigare källkopior. Slutlig bevarande-/SQL-/kandidatkontroll finns i `verification-5V3.json`. Samtliga 191 lokala funktionsdefinitioner och ACL ska matcha 5V.2 exakt; parser, ekonomiska bibliotek, serverhandler, RPC-kontrakt och alla migrationsfiler är oförändrade. Enda ändrade produktfil är `SieImportModal.tsx`; övriga ändringar är fokuserade test-/provvy-/dokumentfiler och registrering av presentationsprovet.

Samma godkända isolerade mål: `sololedger_kan153_5d_20261223_9eb8acbc`, 127.0.0.1:5432, OID111848/unik 5D-markör, PostgreSQL17/postgres, inga foreign servers/subscriptions. Nya importer/kohorter är enbart syntetiska; ingen radering/reset eller installation. Ingen ny databasdefinition, ekonomisk regel, serverkontrakt, full regression/build, hosted verifiering eller breddad rättelse/importfunktion.

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt fortsatt okommitterat/inget staged. Ingen commit, push, publicering, Jira eller Staging/Production. Adminflaggan orörd/inte aktiverad och ska förbli avstängd. **KAN-127 pausat. Invänta separat GO.**
