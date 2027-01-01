# KAN-161 – V3 klar, permanent referens föreslagen

**PASS inom verifierad lokal omfattning. Kandidaten är återkallad och registret
exakt tomt. Ingen permanent referens är aktiverad.** Produktcheckpoint
`b389bdd03d48516ac117f5b64995ca0fa8adb564` är oförändrad.

Projektledaren har godkänt implementationen, den rapporterade ekonomiska
verifieringen och den konservativa spärren för faktura-/tjänstedatum i olika år.
Fullständig hantering av legitima kundförskott och andra giltiga fakturaflöden
över årsskiftet dokumenteras som framtida produktförbättring inför eventuell
kommersiell lansering. Detta uppdrag inför ingen sådan ny funktion.
Produktmål och prioriteringar enligt [AGENTS.md](../../../AGENTS.md) gäller:
enkelt, korrekt, spårbart och användbart för Jessika.

## Exakt lokal kandidatverifiering

Godkänt V3-manifest:
`bceee057be3d6b17c54ce44e9715b37f00e0aea8c9e049f67507cddd3964f316`.
Första verifierade mottagningstid 2027-01-01 20:26:31 UTC. Det registrerade
fönstret var 23 timmar, till 2027-01-02 19:26:31 UTC, inom högst 24 timmar
från mottaget GO. Ingen förlängning har gjorts.

[Kvitto](v3-gate-result.json): exakt V3-grind, KAN-141-klientprov,
NE-navigering och NE-UX passerade. [NE-navigering](ne-navigation-result.json)
och [NE-UX](ne-ux-result.json). Efter återkallelse nekades både kandidatläget
och ordinarie läget. Registerfilens ursprungliga tomma bytes är återställda.
Alla godkända produkt-, stöd- och granskningsbytes bevaras.

Första browserstarten stoppades av sandboxens saknade Playwright-sökväg.
Försöket återkallades säkert. Den etablerade PowerShell-vägen utanför sandboxen
använde befintlig installation och passerade. Ingen installation eller
konfigurationsändring gjordes. Det inledande infrastrukturfelet bevaras i
coverage/kan161-v3/result.json; den giltiga fortsättningen i verified/.

[Återanvända bevis](reused-evidence.json): accepterade ekonomiska prov och
befintliga syntetiska kohorter har inte körts om. V2/V3-mekanismens logiska
och fysiska PASS återanvänds efter kontroll av exakta kontroll-/testhashar och
logghashar. Ingen full systemregression, ny implementation eller DB-skrivning.

## Permanent referens – endast förslag

[Exakt förslag](permanent-reference-proposal.json) och
[läsande verifiering](reference-proposal-verification.json) anger produktcommit,
träd, manifest samt exakta framtida ändringar av fasta kontroll-/testpinnar
och referensdokumentation. 453 skyddade filer och 102 migrationer; alla 452
tidigare sökvägar, 101 gamla migrationer och KAN-122/124/145 bevaras.
Framtida kontroll provades i en privat modulkopia med sex negativa filprov.
Ingen verklig kontrollkod eller permanent referens har ändrats.

## Enkel visuell acceptans

1. Öppna [datorbilden](advance-desktop.png) och [mobilbilden](advance-mobile.png).
2. Kontrollera att meddelandet är läsbart och förklarar varför datum i olika
   år stoppas, att redovisningshjälp behövs och att datumen inte ska ändras
   för att kringgå spärren. Knappen **Granska faktura** ska vara spärrad.
3. Svara **Visuellt PASS** eller beskriv vad som behöver ändras.

Fortsätt i samma chatt. Permanent referens kräver separat exakt GO; därefter
återstår separata beslut om eventuell Staging/Production. Ingen hosted
migration, push, deployment, ändring av verkliga kunduppgifter eller ändring
av Kontrollcenter har gjorts. Äldre ospårat/ignorerat material bevaras.
