# KAN-153 8C – lokal återaktivering

**8C funktionellt godkänd inom lokalt verifierad omfattning enligt projektledarens GO för 8C.1.** [Två presentationsjusteringar och ny skrivfri acceptansvy](../KAN-153-8C1/README.md). Ursprunglig rapport och funktionella bevis nedan bevaras; slutgodkännande av etapp 8 återstår.

**8B och kontraktet godkända med PASS enligt projektledaren. 8C implementerad och riktat verifierad lokalt; praktiskt/visuellt godkännande återstår.** Produktmål och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller.

Fristående direktkostnadsförd utrustning kan återaktiveras med obligatorisk orsak. Avslutet bevaras och en ny spårbar händelse visar återgången till bruk. Ingen ny bokföring skapas.

Servern kontrollerar ägare, profil, exakt historik, datum och årslås. Kvitton och sparade försök skyddar mot dubbletter och förlorade svar; gamla sena avslutsanrop spärras efter återaktivering. Gruppkopplade och aktiverade inventarier omfattas inte. Fastställda år från anskaffningsåret spärrar statusändringen.

PASS: 10 servergrupper, nio samtidighetsgrupper, sex integrationsgrupper, 22 modellkontroller och sex plus fyra browsergrupper. Verkliga lokala journaler, moms/NE/dashboard, SIE-export och uttagsunderlag bevaras vid återaktivering. Framtida separat paketköp och omklassning verifierade. Typkontroll, riktad lint och befintliga inventarie-/rapportprov godkända. Tidigare data i 34 tabeller, 28 250 inventerade filer och äldre funktionsbehörigheter bevarade. Ingen full projektregression.

**[Öppna lokal provvy](http://127.0.0.1:3200/).**

1. Välj **Nytt prov: i bruk**. I listan: **Avsluta / visa historik**. Ange orsak, granska och bekräfta.
2. Välj därefter **Återaktivera / visa historik**. Tom orsak ska spärra. Ange orsak och prova **Avbryt**; statusen ska vara oförändrad.
3. Granska igen och bekräfta. Kontrollera återaktiveringskvittot och båda händelserna under **Bevarad historik**.
4. Välj **Nytt prov: spärrad av årslås** och kontrollera den synliga spärren.

[Tekniska bevis och gränser](IMPLEMENTATION-NOTES.md). Två migrationer installerade endast i godkänd isolerad syntetisk 5D-databas. Ingen commit, push, publicering, Staging-/Production- eller Jira-ändring. Adminflaggan orörd/avstängd enligt tidigare underlag; KAN-127 pausat. **Invänta visuellt godkännande och separat GO.**
