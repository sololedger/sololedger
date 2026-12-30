# KAN-153 2D.1 – återstående lokala prov och paus

**PASS inom den avgränsade lokala omfattningen.** Giltiga resultat från 2A–2D återanvänds; ingen produktkod eller migration har ändrats i 2D.1. Produktmålet/prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller fortsatt: korrekthet, spårbarhet och användarisolering först. **Osäker → SoloLedger gissar inte.**

## Exakt mål och genomförande

- Ny separat disponibel databas: `sololedger_kan153_2d1_20261222_03f68a41`, **127.0.0.1:5432**, PostgreSQL 17, **OID 86536**.
- Markör: `KAN153 2D1 disposable synthetic only 03f68a41-ccf8-4a26-a11d-13ecc6a40a8a`.
- Skapad från template0 med enbart schema från den redan verifierade lokala KAN117-databasen. **Inga användarrader, autentiseringshemligheter eller roller kopierades.** Endast nya syntetiska identiteter och ett litet balanserat journalunderlag skapades. Identitet/markör kontrolleras på varje anslutning.
- KAN-128-förutsättning och den oförändrade KAN-153-migrationen installerades bara i den nya databasen. Inga beständiga ändringar gjordes i befintlig KAN117-databas. Dess OID, originalfunktion, Auth-antal och avsaknad av Storage-/operationsschema matchade före/efter.
- **Ett manuellt godkännande i 2D.1:** endast nya databasens isolerade provflagga fick tillåta reservation. Ingen Edge-funktion eller extern tjänst var ansluten. Flaggan återställdes till **false** efter provet och kontrollerades. Ingen aktivering av applikationens raderingsfunktion gjordes.
- Inga PostgreSQL-serverinställningar eller delade roller ändrades. Endast provets egna identifierade backendanslutningar terminerades. Inget serverstopp/omstart genomfördes.

## Nya prov – inga omkörningar av oförändrade 2A–2D-sviter

1. **Verklig konkurrens:** två administratörer, två separata backend-PID:n och två separata transaktioner. Den första höll en ocommittad reservation. Den andra observerades faktiskt vänta på lås. Efter första commit nekades den andra med `ADMIN_DELETE_BLOCKED`. Exakt en verkställighetsrätt gavs.
2. **Avbrott efter commit:** reserverande backend terminerades. Ny anslutning läste samma `reserved`; upprepning och annan admins nya granskning gav ingen ny rätt. Även med syntetiskt förfallen granskningsgiltighet låg spärren kvar.
3. **Avbrott före commit:** backend terminerades med ocommittad reservation. Den rullades tillbaka. En senare reservation kunde committas exakt en gång. Ingen extern verkställighet hade påbörjats.
4. **Avbrott med beständig stegavsikt:** `executing` och väntande Stripe-steg committades, varefter backend terminerades. Ny anslutning fann markören och kunde inte återta operationen. Ingen Stripe-operation utfördes.
5. **Förlorat DB-svar:** ett committat, balanserat syntetiskt journalunderlag raderades via verkliga skyddade DB-funktionen. Svaret användes inte för fortsatt körning och backend terminerades. Ny anslutning fann fas 3 och atomiskt DB-kvitto, noll profil/journalrader och en kvarvarande syntetisk Auth-rad. Status fungerade även för den andra administratören trots borttagen målprofil. Upprepat anspråk gav ingen ny verkställighet.
6. **Förlorat framgångssvar:** hela syntetiska följden committades med föreskrivna steg/restkontroller; Auth simulerades med borttagning av enbart den nya syntetiska Auth-raden. Framgångssvaret kastades. Ny statusläsning gav `succeeded` och nytt anspråk gav `execute=false`.

Bevis: `coverage/kan153-2D1/03f68a41-ccf8-4a26-a11d-13ecc6a40a8a/identity.json` och `result.json`. Testverktyg: `scripts/test-kan153-committed.mjs` med explicit GO-variabel. Det skapar alltid ett nytt unikt mål, skriver inte över tidigare databaser och har ingen automatisk databasradering.

Proven avslutades med exit 0. Fyra redan frånkopplade psql-klienter behövde avslutas efter att samtliga assertions/resultatkvitton var klara; endast klienter med exakt provdatabasnamn berördes. Testverktygets framtida klientstängning korrigerades och syntaxkontrollerades utan att köra om sakproven. Ingen produktändring gjordes.

## Begränsningar och faktisk pausstatus

- Proven styrker avbruten backend-/klientkörning och beständighet över riktiga commits/nya anslutningar. **PostgreSQL-serverkrasch, OS-/strömavbrott och hosted Auth/PostgREST/Storage-paritet är inte provade.** En delad lokal server får inte startas om under detta GO.
- KAN-127 är fortsatt pausat. Skrivfrysning, tvärtjänståterställning och säker återupptagning är fortfarande utanför KAN-153. Kvarvarande olösta syntetiska operationer får inte låsas upp automatiskt.
- Den nya disponibla databasen och provkvittona är **bevarade**, med provflaggan avstängd. Ingen automatisk cleanup, gallring eller återanvändning av mål sker. Befintliga lokala databaser och alla tidigare provartefakter bevaras, inklusive de 232 avsiktligt ospårade KAN-152-filerna.
- Branch `codex/KAN-153-admin-delete-safety`; HEAD fortsatt `e714b5bab647080ae79597deb29ac45347efef02`. 2A–2D:s implementation/migration är alltjämt okommitterad. Nytt i 2D.1: ett riktat provskript och denna dokumentation/aktuell projektstatus.
- Integritetsreferens, kandidatregister, produktkod och migrationsfiler oförändrade från 2D. Ingen hosted kontroll, Git-commit, push, deployment, Jira-ändring eller kandidataktivering. Staging, Production och Kontrollcenter orörda.

**Paus:** ingen ny etapp är startad. Vid återupptagning läses denna rapport och 2D-underlaget; gör inte om dessa giltiga prov utan konkret skäl. Nästa beslut är separat projektledar-GO för fortsatt granskning/integritetsförfarande. Ingen publicering eller aktivering följer automatiskt.
