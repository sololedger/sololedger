# KAN-135 B.1 – PASS inom riktad lokal omfattning, 2026-12-14

Elva riktade kontrollpunkter PASS. Vanlig Supabase Auth-registrering via `/signup` skapar korrekt profil efter nyinstallation och uppgradering. Inget aktuellt produktfel i KAN-135 påvisades. Invänta projektledarens beslut; inga publicerings- eller Jira-åtgärder är godkända genom rapporten.

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga och begripliga arbetsflöden för Jessika, korrekthet och isolering före hastighet. Befintlig arbetskopia `C:/Users/Familjedator/Desktop/Sololedger-NY`, branch `codex/KAN-141-year-close-client`, HEAD `86cbcc8b0aeec0b249e73a9f902d33d2c7077df7`. KAN-141 och Kontrollcenter berördes inte. Steg A:s godkända driftmetadata återanvändes utan ny hosted anslutning.

## Diagnos och tillfällig åtgärd

Databaslogg och `pg_isready` visar att PostgreSQL blir redo inne i containern. Docker visar samtidigt `5432/tcp: []`, utan publicerad värdport på det interna nätet. CLI ansluter till `127.0.0.1:61322`, där anslutningen nekas. Det observerade felet är därför portvägen till CLI, inte en PostgreSQL-startkrasch. Den exakta underliggande Docker-orsaken till den uteblivna publiceringen är inte självständigt fastställd. Ingen tidigare portkonflikt påvisades; ett separat försök med lokal vidarekoppling skapade en egen bindkonflikt och avbröts.

Säker tillfällig lösning: nya databas-/Auth-/Storage-containrar på ett märkt **internt nät**, helt utan publicerade portar. SQL kördes via `docker exec`; vanlig HTTP-registrering skickades med `curl` från databascontainern till Auth-tjänsten på samma nät. Ingen extern nätåtkomst eller e-postleverans behövdes; lokal e-postbekräftelse var avstängd. Inga kunddata lästes.

Oförändrade befintliga versioner: Docker 29.9.2, Supabase CLI 2.119.0, PostgreSQL 17.11 (`supabase/postgres:17.11.0.002`), Auth `v2.197.0`, Storage `v1.90.0`. Avbildnings-ID för DB/Auth finns i [testresultatet](test-result.json). Ingen installation, versionsuppdatering eller permanent inställning gjordes.

Plattformen behövde databasägare `postgres` och Storage-grundschema innan appmigrationerna. Endast den nya tomma, markeringsskyddade testinstallationen återskapades vid förberedelserna. En sammanhängande installation av alla 75 aktuella lokala migrationer före KAN-135 lyckades därefter. Källfilerna bevarades; SQL transporterades med LF, som de exakta historiska definitionsspärrarna kräver. Inga hashar eller spärrvillkor ändrades. Filhashar och separat LF-hash för KAN-135 redovisas.

## Riktade prov

| Kontroll | Resultat |
|---|---|
| Tomt och isolerat Auth-utgångsläge; appkedja före KAN-135 utan profiltrigger | PASS |
| Befintlig SQL-testfil: installation, rättigheter, Auth-rollens profilskapande, återkörning, bevarad/omdöpt trigger, ärvd EXECUTE-konflikt och avstängd trigger | PASS |
| SQL-provets rollback lämnar noll Auth-användare och profiler | PASS |
| Nyinstallation: KAN-135 följt av vanlig `/signup`; exakt en profil med rätt ID, e-post, `user`, `free` | PASS |
| Uppgradering med korrekt trigger: funktion, trigger och hela befintliga profilvärden bevaras; ny vanlig registrering får rätt profil | PASS |
| Ny återkörning bevarar båda profilerna | PASS |
| Exakt en aktiv trigger; korrekt sökväg/ACL; API-/Auth-roller saknar effektiv EXECUTE | PASS |
| Befintlig syntetisk användare kan logga in efter uppgradering | PASS |

Den oförändrade fristående SQL-testfilen förutsätter superuser för rollväxling och INHERIT för sitt ärvda behörighetsfall. Dessa attribut sattes **enbart i en yttre rollback-transaktion** i det nya klustret; testets ROLLBACK återställde dem. Återställningen verifierades före de vanliga Auth-proven. Funktionella registrerings-/uppgraderingsprov kördes med `postgres` **utan** superuser och Auth-rollen med **NOINHERIT**, samt med nekad direkt EXECUTE. Detta skiljer testfixturens negativa behörighetsfall från den verkliga lokala Auth-körningen. Produktens testfil eller migration ändrades inte.

Se [samtliga elva kontrollpunkter och migrationsmanifest](test-result.json), [diagnosmetadata](diagnosis.json) och [oförändrad SQL-fixtur](existing-fixture.sql). Temporära testverktyg sparas här som reproduktionsunderlag; inga genererade lösenord, JWT-hemligheter, åtkomst-/refresh-token eller kunddata ingår.

## Avslut och begränsningar

Före avveckling verifierades exakt två syntetiska Auth-användare, två profiler, två identiteter, tre sessioner/refresh-token och noll Storage-objekt. Endast de tre nya märkta containrarna avvecklades. Databasens minneslagring försvann med testcontainern; inga nya datavolymer skapades. Testnätet kontrollerades tomt och togs bort. [Städkvittot](cleanup.json) visar noll nya containrar/volymer/nätverk och exakt bevarade 43 tidigare containrar med ID/status, 15 volymer och 17 nätverk. Gamla testdatabaser startades eller återställdes inte. Docker Desktop förblir igång enligt steg B.

Miljödiagnostik och funktionella prov genomfördes cirka 15:15–15:27 svensk tid, inom den angivna ungefärliga tidsramen. Ingen full projektregression, app-/browseracceptans eller KAN-126-återställning ingår. Ingen Staging-/Production-, Jira-, Kontrollcenter-, produktkod-, migrations- eller integritetsspärrändring; ingen commit, push eller deployment.

**Manuella godkännanden:** noll ytterligare produktägarbeslut utöver GO för B/B.1. Exekveringseskalering användes för Docker-operationer och hanterades av miljön. Nästa steg är projektledarens bedömning av detta riktade underlag.
