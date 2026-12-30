# KAN-153 – 8A, läsande analys

**8A godkänd med PASS enligt projektledarens GO för 8B.** [Nästa tekniska kontrakt](../KAN-153-8B/TECHNICAL-CONTRACT.md). Ursprunglig analys och bevisgräns nedan bevaras.

**7D och hela etapp 7 slutgodkända: PASS inom lokalt verifierad omfattning. Samtliga fyra praktiska acceptanstester godkända enligt projektledaren.** Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller.

**7D:** Ja, motsägelsen finns i provfixturens statiska hjälptext: ”den andra återstår att bokföra” ändras inte vid simuleringen. Produktens extraherade sammanfattning räknar då korrekt ned till noll. Ingen rättning gjord.

**Inventering:** `expensed`, `active`, `retired`; `active` avser aktiverad tillgång. Avslut saknar kodade orsaker: valfri text i oföränderlig `retirement`-händelse; appen skickar standardorsak och 31/12. Status/datum ändras, händelsen får nollbelopp/ingen journal. Ingen återaktiveringsfunktion finns. Ägarfiltrerad läsning via RLS; inloggade saknar direkta skrivrättigheter. Avslutsfunktionen kontrollerar ägare, radlåser, tar årsgränslås och nekar aktiverade tillgångar/låst avslutsår. Redan avslutad ger framgång utan nytt event, men saknar försöks-/cykelbindning.

**Minsta säkra förslag, kräver separat GO:**

- Återställ endast verifierat direktkostnadsförd utrustning till `expensed`, aldrig `active`. Första versionen begränsas till fristående utrustning; gruppkopplade eller oklara fall spärras.
- En atomisk serveråtgärd återkontrollerar ägare, belopp, exakt avslutshändelse och oförändrat underlag. Neka låst avslutsår eller åtgärdsår, datum före avslut och osäker historik.
- Behåll originalhändelsen; lägg till `reactivation` med hänvisning, orsak, aktör, servertid, före/efterstatus och nolleffekt. Utöka befintlig händelsetypkontroll och säkerställ unik återaktivering per avslut. Ingen ny tabell behövs; befintlig raderingslivscykel ska bevaras.
- Samordna års-/inventarie-/radlås med köp och avslut. Bind även framtida avslut till aktuell cykel; gamla sena avslutsanrop måste nekas efter återaktivering. Exakt kvitto och beständigt sparat försök hanterar dubbelklick, omsändning och förlorade svar.
- Bekräftelsedialog visar inventarie, avslut, datum, orsak och oförändrad bokföring. Visa historik/kvitto och spärr vid okänt resultat.

Journal, moms, NE, saldo, dashboardbelopp, betalningar, rättelser och SIE ändras inte direkt. Framtida paketval/omklassning och bokslutschecklistans underlagsfingeravtryck påverkas: riktad verifiering krävs senare. Ingen försäljning, utrangering eller avyttring ingår.

Underlag: [tidigare beslut](../KAN-152-5A/5A2.md), [5L](../KAN-153-5L/TECHNICAL-NOTES.md), aktuell kod/migrationer samt läsande Production-/5D-katalogkontroll. Inga kundrader/tester/skrivningar. Staging ej omverifierad. Adminflaggan orörd/avstängd enligt tidigare underlag; KAN-127 pausat. **Invänta separat GO.**
