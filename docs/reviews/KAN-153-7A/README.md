# KAN-153 7A – läsande inventering

Etapp 5 och 6 slutgodkända med PASS inom lokalt verifierad omfattning enligt aktuellt GO. Etapp 6 uppfylls genom etapp 5. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsflöden för Jessika; Osäker → SoloLedger gissar inte.

Arbetskopia: `C:\Users\Familjedator\Desktop\Sololedger-NY`, branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`. Okommitterat arbete bevarat; inget staged. Jira KAN-153 läst: High/To Do.

Källinventering i `src`: **33 alert, 5 confirm, inga prompt**. Lokala confirm-funktioner undantagna.

| Källa | Alert/confirm | Återstående presentation |
|---|---:|---|
| [page](../../../src/app/page.tsx:441) | 18/2 | Export, bokning/återhämtning, redigering/rättelser, systemspärrar; småföretagarbekräftelse och årslås |
| [Kontoplan](../../../src/components/Kontoplan.tsx:249) | 4/1 | Sparfel, använt konto, radering |
| [Momsrapport](../../../src/components/Momsrapport.tsx:858) | 2/1 | Deklarationsmarkering och resultat |
| [Profil](../../../src/components/ProfileSettings.tsx:303) | 4/1 | Sparfel, rensa betalningskonto, kundportal |
| [Prenumeration](../../../src/components/SubscribeButton.tsx:23) | 3/0 | Sessions-/betalningsstartfel |
| [Historik](../../../src/components/TransactionTable.tsx:126) | 2/0 | Bilagefel |

[OverviewCards](../../../src/components/OverviewCards.tsx:162) har fyra div-överlägg utan modal fokus-/Escape-hantering. [Fakturaredigering](../../../src/components/CustomerInvoicesPanel.tsx:548) sparar direkt; inkludera presentationsbekräftelse av befintliga ändringar, ingen ny servergranskning. Behåll moms-/års-/bilagevillkor, försöksprotokoll och avsaknad av VER. Byt ”Kundfordran kvar” till ”Kvar att bokföra vid bokslut”; samma antal/belopp.

Föreslagen modell: återanvänd befintligt dialogmönster och EconomicActionNotice. Grönt/check för framgång, rött/felikon för bekräftat fel, bärnsten/varning för osäkert resultat; text bär betydelsen. Ett besked ovanför berörd arbetsyta. Rena framgångar kan försvinna efter fem sekunder, först efter avslutad uppdatering; fel, varningar, delresultat och lagringsproblem kvarstår. Ingen timer ändrar försök/spärrar. Bekräftelser: Avbryt-fokus, Tab-loop, Escape/fokusretur, synlig footer; återkontrollera mål/villkor efter väntan.

Föreslagen ordning efter separat GO:

1. Gemensam beskedspresentation; ta bort dubbla browserbesked.
2. Fem bekräftelser samt fakturaredigering; bevara uttryckligt småföretagarmedgivande.
3. Fyra detaljöverlägg och småtexter; riktade mobil-/tangentbords-/timer-/anropsbevarandeprov.

Återanvänd [8A-kartan](../KAN-152-8A/README.md), [3B](../KAN-153-3B/README.md), [4E](../KAN-153-4E/FINAL.md), [5F.1](../KAN-153-5F/5F1.md), [5U.3](../KAN-153-5U/5U3-VISUAL-COMPLETION.md), [5V.3](../KAN-153-5V/5V3-FINAL-COMPLETION.md) och [5W](../KAN-153-5W/README.md). Godkända dialoger/ekonomiska regler/serverkontrakt bevaras; inget generellt ramverk. Källfynd är inte nya praktiska testresultat eller påvisad felbokföring. Inga tester, implementationer, DB-/Jira-ändringar, commits eller publiceringar. Adminflaggan orörd/fortsatt avstängd enligt tidigare underlag, inte omverifierad. KAN-127 pausat. **Invänta separat GO.**
