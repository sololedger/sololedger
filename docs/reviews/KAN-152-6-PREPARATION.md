# KAN-152 – nästa etapp: Profil och SIE-dialog

Läsande inventering och designförberedelse. Produktmål/prioriteringar enligt AGENTS.md gäller. 5B är avslutad/godkänd; Fakturor, Moms och Inventarier bevaras okommitterade/opublicerade. Samma befintliga checkout, branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Ingen produktändring, ny förhandsvisning, testkörning eller extern dataåtkomst i denna förberedelse.

## Beslutad etappordning

1. Inventering – genomförd.
2. Gemensamt designuttryck – godkänt.
3. Fakturor – lokalt/visuellt PASS.
4. Moms – lokalt/visuellt PASS.
5. Inventarier – 5B avslutad med visuell PASS.
6. **Profil och SIE-dialog – aktuell läsande förberedelse.**
7. Admin.
8. Inloggning och Premium.
9. Helhetsgranskning.
10. Slutverifiering och publicering – separat GO för respektive steg.

Ordningen följer projektledarens KAN-152-etappindelning. Ingen ordinarie implementation av etapp 6 är ännu godkänd.

## Källor och återanvändning

Läst relevanta render-/state-/handlerdelar i `ProfileSettings.tsx`, `SieImportModal.tsx`, `page.tsx`, `DashboardOverview.tsx`, `profileSettingsDraft.ts`, `sieImport.ts` och inventerade import-/profiltester. Tidigare bevis återanvänds från KAN-104:s profilkontextgranskning, INVENTORY-UX-LOCAL-PASS:s profilutkast, KAN-106:s accepterade skatteinställningar och KAN-152-5B:s dialogreferens. Tidigare PASS är historisk evidens inom dokumenterad omfattning, inte en ny verifiering av framtida design.

## Presentation och konkret lösning

**Profil:** nuvarande företags-/momsfält är redan grupperade och skatteinställningarna är tidigare accepterade. Övriga kort blandar stora rundningar, mycket små versalrubriker, olika avstånd och knappstilar. Behåll fungerande struktur och ersätt presentationen med samma typografi, kompakta kort, marginaler och grön/vit respektive grå knappdesign som godkända sidor.

Föreslagen ordning: kompakt kontosammanfattning → Företag och moms → Betalningskonton → befintliga Skatteinställningar → SIE-importhistorik → Lösenord och befintlig portallänk. Företags-/momsdelarna behåller ett gemensamt befintligt sparformulär; betalningsroller, skatt och lösenord behåller sina separata sparåtgärder. Synliga etiketter visar sparat/utkast/behöver åtgärdas och konkret spärrorsak. Längre vägledning och sekundära avsnitt kan fällas in med bibehållna monterade fält; viktiga varningar/utkaststatus lämnas synliga. Bred skärm: högst två kolumner inom lämpliga fältgrupper; surfplatta/mobil: en kolumn och primärknapp med användbar bredd. Befintliga kontroller och callbacks återanvänds.

**SIE-dialog:** behåll befintliga steg, källfil och resultatdata. Tydlig stegvis presentation: Välj fil → Granska → Importerar → Kvitto. Kompakt översikt visar fil/företag/år/verifikationer/kodning, följd av blockerande fel, varningar och NE-granskningsbehov utan att allvarliga besked göms. Lång teknisk detalj kan fällas in, men antal/grad och ekonomiskt viktiga besked ska synas. Sidfot håller relevanta åtgärder åtkomliga. Använd 5B-referensens dialogram, fokuscykel/fokusretur, säkert avbryt före skrivning och tydliga väntespärrar. Filval ska fungera med riktig knapp och tangentbord, inte bara klick/släppyta. På mobil begränsas dialogen av skärmen med intern rullning.

**SIE-historik/ångring:** läsbara rader/kort med filnamn, år, antal, datum och textstatus. Ångra är en separat tydlig åtgärd med bekräftelse enligt 5B; behåll hela innebörden att original ligger kvar och KORRVER skapas. Den är ekonomiskt annorlunda än inventariernas registermarkering och får inte ärva texten ”bokföringen ändras inte”.

## Funktionella gränser och riktade granskningspunkter

- Profilutkast är ägarbundna och endast i minnet. De överlever intern navigation och refresh men ska rensas vid kontobyte/utloggning; ekonomin får fortsatt bara använda sparad profil. Profilsparning får inte spara lösenord eller betalningsroller. Svar efter kontextbyte och ändringar under pågående sparning måste behålla nuvarande skydd.
- Sparad momsprofil påverkar fakturor, moms, inventarier och andra rapportflöden. Bevara momsregistrering/start/period, försäljningsbehandling, avdragsrätt och kontovalidering. Skatteinställningarnas valda inkomstår ska fortsatt vara skilt från sidans bokföringsår; bevara direktnavigation, konflikt-/laddningsskydd och historik från KAN-106.
- Importen skickar originalfilen via befintlig servergräns. Bevara 4 MB-gräns, strikt parsing/kodning, autentisering, dubblett-/IB-kontroller, räknad kvot, servervalidering, årslås, moms-/NE-/kontovarningar och principen Osäker → SoloLedger gissar inte. Ingen automatisk omklassificering eller nytt personal-/löneflöde.
- Nuvarande `SieImportModal` är ett div-överlägg utan native dialog/fokuscykel och med klickbar filyta utan separat synlig filvalsknapp. Stäng-knappen anropar reset även under läsning/import. Detta är observerat i källan; konkret runtime-fel eller bokföringsfel påstås inte. En framtida prototyp måste tydligt skilja stängd visning från avbruten serveråtgärd och undvika nya importförsök vid oklart utfall. Ingen ändring av import-/återförsöksprotokoll ingår i denna förberedelse.
- Profilens momsstartdatum använder `SwedishDateInput` utan required-prop. Samma komponent hade tidigare begränsning med dolt senast giltigt datum. Profilens faktiska sparbeteende för tom/ogiltig text ska provas riktat innan eventuell rättning; det är här en granskningspunkt, inte ett verifierat nytt Profilfel. Gemensam datumkomponent får inte ändras som en oavsiktlig bieffekt.
- SIE-ångring använder befintlig RPC, behåller original och skapar rättelseverifikationer. Bevara kontroller kring öppna momsperioder, låsta år, osäker omvänd moms och tidigare rättelser. Ingen historikradering eller förenklad klientbokning.

Admin, Kontrollcenter och modernisering av Inloggning/Premium tillhör inte denna etapp. Befintlig prenumerationsinformation/portallänk i Profil kan behålla sin placering/funktion utan nytt abonnemangsflöde.

## Rekommenderat nästa GO

Skapa enbart lokal syntetisk jämförelse av befintlig och föreslagen Profil/SIE. Visa sparad/osparad/laddande/felande profil, separata konton/lösenord, giltiga/ogiltiga datum, SIE med rena/blockerade/varnade/NE-granskningskrävande filer, pågående import/oklart utfall, kvitto och ångringsbekräftelse. Kontrollera desktop/surfplatta/mobil, tangentbord och bevarade utkast. Återanvänd `test-profile-drafts`, `test-profile-context`, `test-profile-draft-domain`, SIE-importens befintliga verifiering och KAN-106:s underlag; kör sedan endast proportionerliga nya lokala prov när prototyp finns. Visuell acceptans före produktimplementation.

Ingen produktimplementation, kandidataktivering, permanent integritetsreferens, full regression, commit, push, deployment, Jira- eller databasändring. Tidigare produktändringar och KAN-124 bevaras. Inväntar GO.
