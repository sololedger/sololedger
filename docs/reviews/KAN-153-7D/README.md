# KAN-153 7D – detaljdialoger och text

**Slutgodkännande enligt projektledarens GO för 8A: 7D och hela etapp 7 PASS inom lokalt verifierad omfattning. Samtliga fyra praktiska acceptanstester godkända.** Inga tester körs om; tidigare bevis bevaras. Detta ersätter väntestatusen nedan. [8A:s läsande analys](../KAN-153-8A/README.md) bekräftar att provvyns statiska fakturahjälptext orsakar motsägelsen efter simuleringen till noll. Ingen produkt-/provvyändring ingår i avslutet. Nästa åtgärd kräver separat GO.

**Lokalt implementerat och riktat verifierat. Visuellt godkännande och separat GO återstår.** 7C är slutgodkänt med PASS inom lokalt verifierad omfattning enligt aktuellt GO. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsflöden för Jessika; Osäker → SoloLedger gissar inte.

Bank, skatt, moms och resultat använder nu samma godkända dialogram som övriga SoloLedger-dialoger. Stäng har initialt fokus; Escape och fokusretur fungerar. Detaljinnehåll och banklista nås med Tab och kan rullas med tangentbordet. Stäng-knappen ligger kvar vid rullning, även i kort mobilvy.

Översiktskorten och de ekonomiska beräkningarna är bevarade. Detaljtexterna har läsbarare storlek och kontrast. ”Kundfordran kvar” heter **”Kvar att bokföra”**, och summans rubrik **”Belopp att bokföra”**. Samma fakturor, antal och belopp används. Resultatets slutrad heter ”Bokfört resultat”; bankens granskningsetikett har en mindre språkjustering.

**[Öppna samlad provvy](http://127.0.0.1:3198/).**

1. Öppna de fyra korten. Prova Stäng, Escape och Tab/Shift+Tab.
2. Välj Lång bankhistorik och prova rullning, gärna i mobilbredd.
3. Välj momsfordran, nollmoms och granskningsfall; varningar och saknat underlag ska synas.
4. Kontrollera fakturasammanfattningen. Simuleringsknappen ändrar bara provvyns uppgifter.

PASS: 48 browsergrupper, käll-/lintkontroll, typkontroll och befintligt momsprov. Dialoginnehållet jämförs med föreversionen. Kontroll av 242 produktfiler hittar **noll native alert/confirm/prompt**; elva detektorprov skiljer native anrop från lokala metoder.

[Detaljer och bevis](TECHNICAL-NOTES.md). Tidigare arbete/data/bevis bevarade; samma branch/HEAD, inget staged. Ingen full regression, DB-/Jira-ändring, commit, push eller publicering. Adminflaggan orörd/fortsatt avstängd enligt tidigare underlag; KAN-127 pausat. **Invänta visuellt godkännande och separat GO.**
