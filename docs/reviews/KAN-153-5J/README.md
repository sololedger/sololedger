# KAN-153 5J – granska utlandsköp

**PASS inom riktad lokal syntetisk omfattning. Produktägarens visuella godkännande och separat GO återstår.** 5I är godkänt tekniskt kontrakt. 5H är slutgodkänd, inklusive praktisk acceptans, enligt aktuellt 5I/5J-GO; äldre väntetexter i 5H-underlaget är historiska. Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. Osäker → SoloLedger gissar inte.

Utlandsköp → **Granska utlandsköp** → **Tillbaka / Bekräfta och bokför**. Blå identitet och godkänd dialog/knappplacering återanvänds. Datum, kategori med förklaring, land/inköpstyp, fakturabelopp, beräknad svensk moms, avdrag, kostnad, betalning, bilaga och namngiven journal med totalsummor visas. Tillbaka bevarar alla fält och filval. Granskning skapar inga bokningar, nummer, försök eller uppladdningar.

## Praktiskt prov

Öppna [lokal provvy](http://127.0.0.1:3174/). Välj **Utlandsköp**, datum under 2026, valfri syntetisk beskrivning, **Irland**, **Programvara/prenumeration**, **Moms på fakturan: Nej**, inköpsbelopp **1000**. Bifoga bara en syntetisk fil om du vill prova bilagan.

1. **Fullt avdrag enligt Profil:** granska. Leverantören får 1 000 kr; beräknad svensk moms 250 kr, momsavdrag 250 kr, kostnad 1 000 kr och ökad moms att betala 0 kr.
2. Välj **Tillbaka**, kontrollera att uppgifter och bilaga finns kvar. Välj **Ingen avdragsrätt** och granska igen. Leverantörsbeloppet är fortfarande 1 000 kr; avdrag 0 kr, kostnad 1 250 kr och ökad moms att betala 250 kr. Journalen visar två debetrader på 4535.
3. Bekräfta om du vill prova bokningen. Exakt en verifikation ska skapas. För nya oberoende prov finns **Öppna ett nytt syntetiskt företag** i den blå förklaringen.

Verkligt: produktkomponenter, faktiska sidhandlers och isolerad SQL. Simulerat: Auth, prenumeration och sidram; bilagebytes ersätts av syntetisk Storage-metadata. Vyn omfattar endast utlandsköp; tidigare 5F/5H-vyer är bevarade.

[Tekniskt kontrakt, exakta bevis, begränsningar och återupptagning](TECHNICAL-NOTES.md). Ingen full regression/build, hosted ändring, commit, push, deployment eller Jira. Admin-provflaggan inte aktiverad; KAN-127 fortsatt pausat.
