# Pontus praktiska acceptans – KAN-153 Staging

Gäller endast [Staging](https://sololedger-git-staging-sololedger1.vercel.app/). Production/main är oförändrade. Använd avsett Staging-testkonto och enbart syntetiskt underlag. Ange aldrig lösenord eller andra hemligheter i chatten. Adminradering ska inte aktiveras eller verkställas.

1. **Inloggning och översikt:** logga in på Staging. Kontrollera att översikt och vald period/år laddas utan fel. Prova navigering på dator och mobil.
2. **Vanligt köp:** fyll ett syntetiskt köp och välj Granska. Kontrollera belopp, moms, konton och journalens balans. Välj Tillbaka/Avbryt: fält och bilaga ska bevaras, ingen bokföring ska skapas av granskningen.
3. **Utlandsköp:** granska syntetiskt köp av programvara/tjänst från Irland för 1 000 kr, ingen moms på leverantörsfakturan. Med korrekt företagsprofil och fullt avdrag ska beräknad svensk moms och avdrag båda vara 250 kr, kostnad 1 000 kr. Ingen avdragsrätt ska i motsvarande godkända scenario visa kostnad 1 250 kr och moms att betala 250 kr. Avbryt granskningen; ändra inte verklig företagsprofil för att tvinga ett scenario.
4. **Fakturor och övriga granskningar:** öppna ett befintligt syntetiskt underlag. Kontrollera att granska/bekräfta/avbryt är begripliga och att osäker status leder till statusläsning, inte ett nytt bokföringsförsök. Prova tangentbord/fokus och responsivitet i berörda dialoger. Inget dubbelklick eller omförsök får skapa dubbel bokföring.
5. **Admin och avslut:** kontrollera att radering inte kan verkställas. Aktivera ingen flagga och försök inte radera en användare. Logga ut och redovisa vilka punkter som godkänts samt eventuella fel och skärmstorlek, utan känsligt innehåll.

De automatiska röktesterna omfattar utloggad klient och skyddad lästransport. Hosted Auth samt full ekonomisk skrivkedja är inte verifierade av dem. Om praktisk acceptans ska omfatta faktisk syntetisk bokföring behövs namngivet Staging-testunderlag och tydlig provomfattning: bekräfta en gång och jämför journal, moms, NE/rapport, dashboard, fakturastatus och relevanta lås/återhämtningssteg. Inga verkliga kundunderlag eller raderingar ska användas; ingen automatisk städning eller rollback.

**Inväntar produktägarens acceptans.** Ingen Production-publicering följer automatiskt.
