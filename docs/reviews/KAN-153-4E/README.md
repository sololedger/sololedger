# KAN-153 – 4E

[Aktuell slutkontroll och samlad status för etapp 4](FINAL.md).

**PASS inom riktad lokal omfattning. Visuell acceptans godkänd.** 4D:s tekniska och visuella acceptans är godkänd enligt 4E-GO.

Samma diskreta **Rensa formulär** finns nu i ny faktura, inventarieinköp och ny manuell kategori. Kontoplan saknade motsvarande återställning utan att stänga formuläret. Länken visas inte vid kategoriredigering.

Fakturan återställs inklusive osparad bilaga, ofullständigt datum och momsval. Inventarieinköpet återfår ordinarie datum, betalning, momsval och tomma paket-/livslängdsval. Dess befintliga formulär saknar bilagefält. Separat årsavskrivningsbekräftelse och sparat register lämnas kvar. Manuell kategori återfår tomma uppgifter, kreditkonto 1930 och förvald moms 0 %.

Sex syntetiska provkedjor på 1440/390 px PASS: grundläge, tillval, bilaga, Tab/Enter, väntan, direkt aktiveringsförsök, oklart svar och bevarade försöksmarkörer/sparade uppgifter. Inga browserfel eller externa anrop. TypeScript PASS; inga nya lintanmärkningar; ekonomiska tjänsteanrop bevarade. Bilder granskade utan överlapp. Datumstörning från den nya utkastkontrollen rättades före godkända prov. Tidigare godkända prov återanvändes.

[Öppna lokal förhandsvisning](http://127.0.0.1:3171/). Ordinarie komponenter med syntetiska tjänster. Kör vid behov: node scripts/preview-clear-drafts.mjs.

Gör följande även i mobilbredd:

1. **Fakturor → Registrera faktura:** skriv ett nummer, välj PDF via previewns nedladdningslänk och ändra momsval. Välj Rensa formulär. Tomma fält, ingen bilaga och ordinarie momsgrundläge; befintlig faktura kvar.
2. **Inventarier → Registrera inköp:** ändra datum/betalning, välj Del av paket och fyll gruppnamn. Rensa. Ordinarie datum/betalning, tom beskrivning och inga paketval; registret kvar.
3. **Ny manuell kategori → Lägg till kategori → Lägg till egen kategori manuellt:** fyll fält och ändra kredit/moms. Rensa med Tab/Enter. Formuläret stannar öppet, kredit 1930/moms 0 %, befintlig kategori kvar.
4. **Fakturor:** fyll nummer, kund, tre giltiga datum, belopp 125 och PDF. Registrera. Rensa är spärrad med väntetext. Slutför syntetiskt svar avslutar väntan.

Ingen server-/DB-ändring, verklig bokföring, full regression, commit eller publicering. Admin-provflaggan inte aktiverad. KAN-127 pausat. Manuella godkännandeförfrågningar: 0. **Invänta separat GO.**
