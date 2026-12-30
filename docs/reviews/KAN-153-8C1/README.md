# KAN-153 8C.1 – presentation

**8C funktionellt godkänd inom lokalt verifierad omfattning.** De två visuella justeringarna är genomförda. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller.

Händelse-ID ligger nu under **Tekniska detaljer** i historik, kvitton och dialoger. Fullständiga ID och ursprungliga tidsstämplar finns kvar. Registreringstiden visas med svenskt datum, klockslag och webbläsarens lokala tidszon.

**[Öppna uppdaterad presentationsvy](http://127.0.0.1:3201/).**

1. Välj **Visa återaktiveringskvitto**. Fäll ut Tekniska detaljer i kvittot och historiken.
2. Välj **Visa avslut och dialog**, ange orsak och granska. Kontrollera detaljerna och välj Avbryt.
3. Kontrollera att registreringstiderna är lättlästa.

Fem riktade presentationsgrupper PASS: dator/mobil, tangentbord, svenska tider, lokala tidszoner och bevarade uppgifter. Typkontroll och riktad lint PASS. 8C:s funktionsbevis återanvänds.

Provvyn använder sparat syntetiskt underlag, utan databasanslutning. Serverkontroller, ekonomi, historik och återhämtningsskydd är oförändrade. Ingen full regression, databasändring, commit, push, publicering eller Jira-ändring. Adminflaggan orörd; KAN-127 pausat. **Inväntar slutgodkännande av etapp 8.**

[Bevis och gränser](VERIFICATION-NOTES.md).
