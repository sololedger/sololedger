# KAN-153 8C.1 – bevis och gränser

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller. Projektledaren har funktionellt godkänt 8C inom lokalt verifierad omfattning och gett separat GO för endast två presentationsförbättringar. Detta är inte slutgodkännande av etapp 8.

## Ändring

Enda ändrade befintliga produktfil: `src/components/FixedAssetStatusPanel.tsx`. Händelse-ID i dialog, kvitto och historik flyttas till infällda native-details, utan förkortning eller borttagning. Datum, orsaker, affärsinnebörd och fulla kvitton bevaras. Ny ren presentationsmodul `FixedAssetStatusPresentation.tsx` samlar detaljvisning och svensk registreringstid. `Intl.DateTimeFormat('sv-SE', { dateStyle: 'long', timeStyle: 'long' })` använder webbläsarens lokala tidszon inklusive dess sommartid. Den synliga tiden visar tidszonen och ”lokal tid”; time-elementets `dateTime` samt den expanderbara ursprungliga tidsstämpeln bevarar exakt servervärde. Saknad/ogiltig eller tidszonslös tidsstämpel visas inte som en gissad tid.

`ConfirmationDialog`, `SieImportDialogFrame`, resultatbesked, formulärspärrar, tjänster, försöksmodell, hook, lagring och serverfunktioner är oförändrade. Typescripts AST-jämförelse normaliserar enbart JSX till presentationsmarkörer och visar att samtliga komponent-/handlerkroppar i den ändrade panelen i övrigt är identiska med 8C. Inga nya affärsregler, ekonomiska belopp eller serverfält.

## Skrivfri provvy

`http://127.0.0.1:3201/`, artefakt `coverage/kan153-8C1/preview-2dba4a9b-2e73-4e05-9350-b8156bdb04e1/`. Startverktyg `scripts/preview-asset-status-presentation.mjs`, byggare `scripts/asset-status-presentation-harness.mjs`.

Visar den riktiga statuspanelen, dess hook, tjänstegränssnitt, profilkontext, dialog och kvittopresentation, med syntetisk SDK/transport. Den återanvänder ett oförändrat sparat 8C-kvitto/kommando från `coverage/kan153-8C/server-9ca486f9-915a-4d18-b101-52a0e754eb40/group-1.json`. Historikens kompletterande återaktiveringsrad och dess tidsstämpel är uttryckligen en syntetisk presentationsfixture. Den ska inte tolkas som ny läsning av aktuell databashistorik.

Ingen DB-adapter importeras; ingen DB-anslutning, fixturebokning, migration eller databasskrivning görs. HTML är statisk, loopback-bunden och har CSP `connect-src 'none'`. Endast HTML-GET erbjuds av servern; presentationsval ändrar bara lokala visningsdata. Bekräfta i denna vy sparar inte någon status i DB; använd Avbryt för visuell acceptans. Den tidigare funktionella 8C-vyn/artefakten på 3200 och samtliga tidigare bevis lämnas kvar. Den äldre artefakten representerar dess dåvarande källversion och har inte uppdaterats eller funktionstestats på nytt.

## Utförda kontroller

- **Fem grupper PASS**, `coverage/kan153-8C1/presentation-d282eaf8-d44f-436e-bfab-647c8e352c4d/result.json`: exakt serverad HTML/källbindning och JSX-normaliserad handlerbevaring; fyra browserkombinationer 1440/Stockholm, 390/Stockholm, 320/UTC och 390/New York. Infällda fullständiga ID i alla tre ytor, ut-/infällning med tangentbord, svensk registreringstid, midnatt över datumgräns, svensk sommartid, felaktig/tidszonslös tidsstämpel, mobilbredd, fokusloop, synlig footer och Avbryt/Escape med bevarad orsak. Sparat fullständigt kvitto är identiskt före/efter; inga skriv-RPC-anrop. Noll browserfel/externa anrop.
- TypeScript och riktad ESLint för båda produktfilerna PASS. Ingen full regression/build och inga ekonomiska/serverprov körs om.
- Föreunderlag: `coverage/kan153-8C1/start-d1deff5c-35fe-4e6a-9a7b-78ea07c9e70b/`, 858 tidigare käll-/test-/migrations-/konfigurationsfiler samt kopia av panelen. Slutlig bevarande-/hashkontroll redovisas i `verification.json`. 8C:s verifieringskvitto och alla dess bundna server-/försöks-/migrationsfiler bevaras; ingen ny DB-katalogkontroll behövs för denna rena presentation.

8C:s redan godkända server-, samtidighets-, rapport-, SIE-, livscykel- och återhämtningsbevis återanvänds inom deras dokumenterade lokala omfattning. Inget nytt sådant PASS påstås.

## Handoff

Samma aktiva checkout, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Inget staged/commit/push/publicering, ingen Staging-/Production-/Jira-/miljö-/worktreeåtgärd eller databasändring. Tidigare arbete/data/bevis bevarade. Inget verifierat skydd mot appens automatiska worktree-rensning finns; ingen sådan funktion används. Adminflaggan orörd/fortsatt avstängd enligt tidigare underlag, inte omverifierad. KAN-127 pausat. Invänta slutgodkännande av etapp 8; ingen ny etapp startas.
