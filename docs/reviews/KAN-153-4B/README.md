# KAN-153 4B

**PASS – lokal implementation och riktade syntetiska prov. Visuell produktägaracceptans återstår.**

Vanlig bokföring, utlandsköp, historik/rättelser och bokslutsskulder använder samma tillgänglighetsresultat för knappens utseende, funktion, vänteläge och synliga förklaring. Befintliga aktiva färger och valideringar bevaras. Inaktiva knappar är grå med läsbar kontrast. Enter och direkt formuläraktivering kontrolleras också. Ekonomiska regler, tjänsteanrop och säker återhämtning är oförändrade.

Verifierat: 12 browserkedjor på 1440, 390 och 320 pixlar; tre modell-/bevarandegrupper; sex ekonomiska handlerkontroller; en rättelse-/årslåsspärrkedja. Proverna omfattar ofullständiga, ogiltiga och giltiga formulär, tangentbord, väntelägen, årslås, oklara försök och profilspärrar. Inaktiv knapptext klarar minst 4,5:1 kontrast. TypeScript och riktad lintjämförelse passerar; äldre lintfel kvarstår. [Exakta bevis och begränsningar](verification.json).

[Lokal förhandsvisning](http://127.0.0.1:3168/) använder ordinarie produktkomponenter, syntetiska uppgifter och simulerade svar. Externa anslutningar är spärrade.

Visuell acceptans:

1. Prova tomma och ifyllda formulär i de tre modulflikarna. I vanlig bokföring: välj Programvara, beskrivning och belopp 125. Kontrollera att förklaringen uppdateras och knappen blir aktiv.
2. Prova utlandsköp: Irland, programvara, ingen utländsk moms och belopp 100.
3. Växla mellan Grundläge, Låst år, Pågår, Oklart försök och Profil ej klar. Läs förklaringen nära knappen. Prova Tab/Enter och smal mobilbredd.
4. Prova bokslutsskuldernas datum, bilaga och bekräftelse. Efter en syntetisk åtgärd väljer du ”Slutför syntetiskt svar”.

Ingen full regression/build eller verklig bokföring. Inga server-/DB-/publiceringsändringar. Tidigare arbete bevarat. Admin-provflaggan inte aktiverad; KAN-127 pausat. **Manuella godkännandeförfrågningar: 0. Invänta separat GO.**
