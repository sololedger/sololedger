# KAN-153 5L – lokal inventariegranskning

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga årsvisa arbetsflöden för Jessika. 5K är godkänt tekniskt kontrakt. 5J är slutgodkänd inklusive produktägarens praktiska acceptans enligt 5K/5L-GO; äldre väntetext i tidigare dokument är historisk.

**Lokal implementation och riktade prov; produktägarens visuella acceptans och separat GO återstår.** Exakt slutstatus, bevis och begränsningar finns i [tekniska noterna](TECHNICAL-NOTES.md).

## Praktiskt prov

Öppna [den isolerade lokala provvyn](http://127.0.0.1:3175/). Klicka på ett nytt provföretag och öppna **Registrera inköp**. Ange datum 2026-09-15 och en beskrivning. Behåll 25 procent och fullt momsavdrag för nedanstående belopp.

1. **Direktkostnad:** välj nytt prov för direktkostnad, ange 1 250 kr inklusive moms och Fristående köp. Granskningen ska visa kostnad 1 000 kr, momsavdrag 250 kr och betalning 1 250 kr.
2. **Aktivering:** välj nytt prov för aktivering, ange 50 000 kr inklusive moms, Fristående köp och mer än tre år. Granskningen ska visa inventarievärde 40 000 kr och momsavdrag 10 000 kr. Ingen avskrivning bokas genom denna bekräftelse.
3. **Grupp med omklassning:** välj nytt grupprov, ange 25 000 kr inklusive moms, paket och markera **Tidigare del**. Välj mer än tre år. Bedömningsvärdet blir 30 000 kr. Nytt inköp aktiveras med 20 000 kr och tidigare kostnad 10 000 kr omklassas separat D1220/K5410. Resultatet ökar 10 000 kr och inventarievärdet ökar sammanlagt 30 000 kr. Ingen extra betalning eller moms genom omklassningen.

Kontrollera **Tillbaka**, ändra en uppgift och granska igen. Hela formuläret ska vara kvar. Rulla ned och kontrollera båda journalerna i grupprovet. **Bekräfta och bokför** skriver endast i den särskilda syntetiska provdatabasen. Det går också att prova inget momsavdrag och privat betalning. Använd inga verkliga kunduppgifter.

Provvyn använder produktens faktiska panel, dialog, hook och tjänster samt verklig isolerad SQL. Auth, prenumeration och sidram är syntetiska. Ingen bilagefunktion, extern anslutning, återaktivering eller ändrad avskrivningsregel ingår. Alla tidigare företag, databasprov och artefakter bevaras. En omstart skapar en ny syntetisk startkohort; starta inte en andra server på samma port.
