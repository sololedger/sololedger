# KAN-152 – föreslagen samlad slutverifiering, inte startad

**Uppdatering efter 9A.2:** det separata kontrolluppdraget är implementerat och riktat verifierat med PASS; [nytt komplett v2-manifest och aktuella kontrollkrav](../KAN-152-9A2/README.md). Ingen kandidat aktiverad. Förutsättningarna nedan om att först införa kontrollförfarandet är därmed hanterade; nästa GO behöver avse granskning/godkännande av exakt nytt manifest och båda UTC-tiderna. Beslut om genererade TypeScript-artefakter och själva produktens slutverifiering återstår. Övrig återanvändnings-/risk-/miljöplan gäller fortsatt.

Planen ska möjliggöra beslut om en **exakt lokal kandidat**, inte om publicering. Produktmål och prioriteringar enligt AGENTS.md gäller. Ingen testkörning eller kandidataktivering följer av 9A-GO.

## 1. Förutsättningar före kandidat-GO

- Granska det kompletta 21-filsutkastet och de 12 ändrade kontroll-/test-/fixturfilerna. Lös KAN-124-formatets hinder för CSS, paket och sex nya filer genom separat uttryckligen godkänt, avgränsat kontrollförfarande. Behåll fasta referensen, råbytesbindning, krav på separat godkännande, tomt register mellan körningar och strikt nekande av okända filer/migrationer. Ingen generell kataloglista.
- Kontrollkodens eventuella ändring ska granskas och provas positivt/negativt inom det separata uppdraget. Därefter omhashas **hela** manifestet inklusive kontroll-/testindata. Nuvarande utkast kan inte aktiveras med dagens mekanism.
- Besluta avgränsat om den genererade public-auth-fixturens fyra TypeScript-fel; bevara relevant bevismaterial. Inga produktfiler undantas och inga funktionella testkrav tas bort. Befintliga lintfynd redovisas mot basen.
- Frys aktuella produkt-/testbytes. Bekräfta uttryckligen godkänd manifesthash, enbart lokal omfattning och exakt UTC-sluttid högst 24 timmar. Endast detta senare GO kan tillåta registerposten.

## 2. Gemensam statisk kontroll och startgrind

Efter sådant GO: kandidatkontroll och kompletterande indatajämförelse **före** prov. Kontrollera KAN-122/124/145, okända/borttagna filer, beroenden, regressionens kommandokedja, före-/efterhashar och att Kontrollcenter är uteslutet. Kandidaten får inte godkänna sig själv.

Kör TypeScript efter beslutad artefakthantering, relevant ESLint med dokumenterad basjämförelse och diffkontroll. Ny avvikelse ska utredas; gamla kända fynd får inte ometiketteras till full PASS. Ingen ny ekonomisk end-to-end-/DB-skrivkedja behövs för oförändrad server-/beräkningslogik. Om nya konkreta ekonomiska fynd uppstår krävs riskanpassad plan och separat miljö-/skriv-GO.

## 3. Återanvändning och minsta motiverade omkörning

| Yta | Giltigt underlag att återanvända | Vad slutkandidaten behöver |
| --- | --- | --- |
| Oförändrade beräkningar, RPC-klienter, ägar-/år-/momsregler | Tidigare godkända domän-/transport-/guardprov när källor, testskript och hela relevanta fixtur-/beroendeytan matchar hashmässigt. | Återanvändningskvitto per kommando/beroendeyta. Ingen generell överföring av historisk helregressions-PASS till KAN-152. |
| Fakturor 3/3.1 | Datum/moms/årsspärrar, exakta betalnings-/återföringsanrop, utkast/filval, rättelsedialog och befintligt UI-round-prov. | Kort samlat current-CSS-/navigationsprov. Återkör relevant interaktionsprov bara där slutlig kandidatyta/indata faktiskt skiljer sig eller täckning saknas. |
| Moms 4B | Alla periodstatusar, rapport/avräkning, synligt datum, manuell inmatning/kalender, Enter/forcerad/gammal handler och exakt datum/payload. | Bind det registrerade `test-vat-presentation.mjs` och fixturen. Återanvänd djupa datum-/domänprov vid exakt relevant likhet; granska aktuellt sidhuvud/periodkontext. |
| Inventarier 5B | Disclosures/utkast/årsbekräftelse, Avbryt/Enter/Escape/Tab, gammal callback, dubbel Bekräfta och oförändrat retire-anrop. | Kort kontroll i slutligt skal. Ingen verklig avsluts-/återaktiveringsåtgärd. |
| Profil/SIE 6B | Datumtömning, separata sparåtgärder, symmetri, import-/ångringsdialoger, fel/oklart utfall, väntespärrar och gamla callbacks. | Bind båda presentationsskripten/harnessarna och fixturen. Ingen riktig import eller mejl. |
| Admin 7B | 33 räknare, oförändrat HTTP-kontrakt, säkert Avbryt, väntestatus/dubbel-/stängningsspärr och sena svar under radering. | Kort slutligt skal-/tangentbordsprov, syntetiska svar. Ingen verklig användarlista eller radering. |
| Etapp 8 | 8C:s 40 befintliga leverantörskontroller, 12 interaktionsgrupper, fem bredder, sex kategorier, logotyp, Auth-/Premium-fel/väntan/framgång, kvotdialog/fokus. | Återanvänd aktuell scoped evidens när bytes stämmer. Gemensamt navigations-/sidhuvudsprov med år-/periodkontext och aktuell CSS är motiverat för samtliga berörda vyer eftersom detta ändrades sist. |
| Kategorier, Årsavslut, NE, FAQ | Oförändrade produktfiler samt tidigare domän-/guide-/FAQ-/NE-prov; enkel 8B-visuell kontroll. | Behåll innehåll/siffror/lås. Kontrollera gemensamt skal, inte ny designgranskning av redan godkända sidor. |

Tidigare kvitton är indexerade i `inventory.json`. De är begränsad evidens, inte ny funktionell körning i 9A. Historiska bevarandeskript som avsiktligt förväntar sig en viss etapps hela dåvarande träd får inte köras om blint mot senare etappers ändringar; jämför i stället rätt beroendeyta med aktuell kandidats hash. Förhandsvisningarna är hjälpmedel, inte ersättning för kandidatens faktiska produktprov.

## 4. En samlad säker regression – utan dubbelkörning

Inventera/lös upp nuvarande `npm run test:regression` och dess underkommandon till unika körsteg. Behåll alla funktionella krav. Kör varje nödvändigt steg en gång eller markera det uttryckligen återanvänt med kontrollerade indata, tidigare kvitto och motivering. Nya registrerade Moms-/Inventarie-/Profil-/Admin-prov ska ingå; etapp 8:s lokala verktyg/indata behöver bindas vid körningen om de används.

NE-UX och KAN-141-klientprovet använder befintlig uttrycklig kandidatväg först när den fullständiga kandidaten kan valideras. Inga `harness-check`-/baseline-lägen får ersätta kandidatregressionskraven. Behåll även KAN-124-/kandidatmekanismens relevanta positiva och negativa prov. Inga DB-/write-E2E-/externa autentiserade prov får följa med av misstag.

Kör ett syntetiskt produktbuild och ett kort offentligt, icke skrivande röktest mot verklig lokal Next-app på **127.0.0.1**, med verifierad preflight/miljögräns. Statisk syntetisk designpreview på 3159 får inte ersätta Next-röktestet. Bekräfta nätgränsen innan servern startas; ingen Production-/Stagingreservmiljö. Vid konkret selektor-/miljöfel: en avgränsad diagnos enligt AGENTS.md, därefter rapportera hindret och spara redan giltiga resultat. Inga borttagna ekonomiska assertions för att få grönt.

## 5. Avslut och rapport

Jämför exakt samma kandidat-/indatahashar efteråt. Redovisa PASS/PARTIAL/FAIL per steg, nytt/återanvänt, faktisk typ-/lintstatus, build/röktest och begränsningar. Återkalla det tillfälliga godkännandet vid avslut/stopp och verifiera avslag/tomt register. Ändrade bytes kräver nytt manifest och nytt GO; ingen automatisk förnyelse.

Ingen permanent referens, commit, push, Jira-, DB- eller publiceringsändring ingår i verifierings-GO utan separat beslut. Kontrollcenter orört. **Planen inväntar separat GO.**
