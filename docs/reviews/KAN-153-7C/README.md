# KAN-153 7C – enhetliga bekräftelsedialoger

**7C genomförd inom lokalt verifierad omfattning. Produktägaren har visuellt godkänt de provade dialogerna. Invänta separat GO.** 7B är godkänt inom lokalt verifierad omfattning; tidigare testbegränsningar följs upp i etapp 9. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsflöden för Jessika; Osäker → SoloLedger gissar inte.

Alla fem native confirm är ersatta: småföretagarundantaget, årslås, kontoradering, betalningskonto och inlämnad momsdeklaration. Fakturaredigeringen har en bekräftelse med datum, belopp, moms och bilaga innan något laddas upp eller sparas.

Dialogerna återanvänder den godkända SIE-dialogramen. Avbryt har initialt fokus; Enter, Escape, Tab, fokusretur och mobilrullning är verifierade. Avbryt bevarar indata och filval. Ändrat mål, underlag eller profil stoppar en gammal bekräftelse. Bara en bekräftelse kan vara öppen; ingen automatisk kö skapas.

**[Öppna samlad provvy](http://127.0.0.1:3197/).** Välj en av sex dialoger. För fakturaredigering: ändra uppgifter, välj eventuell provbilaga och tryck Spara ändringar.

1. Prova Avbryt och Escape; uppgifterna ska finnas kvar.
2. Bekräfta och välj Slutför simulerat svar för vänteläget.
3. Prova mobilbredd; knapparna ska finnas kvar när innehållet rullas.

Småföretagarmedgivandet följs av befintlig ekonomigranskning i produkten. Provvyn markerar detta nästa steg utan bokföring. Alla tjänstesvar är syntetiska; ingen databas kontaktas.

PASS: 86 nya browsergrupper, käll-/payloadbevarande, 24 tidigare browsergrupper, elva resultat-handlerscenarier, TypeScript och riktad lint utan nya anmärkningar. Betalningskontots befintliga fastnade väntespärr är rättad och återtestad.

[Detaljer och verifieringsbevis](TECHNICAL-NOTES.md). Tidigare arbete/data/bevis bevarade; samma branch/HEAD, inget staged. Ingen full regression, DB-/Jira-ändring, commit, push eller publicering. Adminflaggan orörd/fortsatt avstängd enligt tidigare underlag; KAN-127 pausat. **Invänta separat GO.**
