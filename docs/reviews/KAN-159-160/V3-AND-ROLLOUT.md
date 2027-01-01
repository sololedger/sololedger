# KAN-159/160 – V3-kvitto och avgränsad publiceringsbedömning

## Beslut och faktiskt resultat

Projektledaren har godkänt lokal implementation/ekonomisk verifiering och
samtliga sex fynd med PASS inom rapporterad omfattning. Begränsningarna för
äldre öresavslut och NE-granskning av 3740 accepteras för leveransen och ska
följas upp inför slutlig bokslutsverifiering. Gemensam publicering är beslutad
som planerad väg, inte som ett verkställighets-GO.

Exakt V3-GO: 963553ffe73535f17a3a4f4f8fa5e83f9e46f97e49543b3112597f09fb3bc653,
2027-01-01T15:53:31.000Z–2027-01-02T15:53:31.000Z. Den verkliga CLI-grinden
passerade för 18 ändringar, 452 skyddade filer och full migrations-/stöd-/
granskningsbindning. Därefter återställdes registret till exakt ursprungliga
tomma bytes. Kandidaten nekas utan godkännande; ordinarie grinden nekar
produktändringarna. [Maskinellt kvitto](v3-gate-result.json).

Det permanenta referensförslaget är fortfarande exakt giltigt:
e38cf3f450abc7ee962beb75fba520408cad6c10d15912bbf00d00bc0f8e8a0a.
Commit/träd, skyddat Git-manifest, tio föreslagna radslutsnormaliseringar,
virtuella pin- och dokumentändringar har läsande jämförts med förslaget.
Inget har aktiverats eller normaliserats. [Läskvitto](reference-proposal-verification.json).

## Faktisk kompatibilitet – läsande bedömning

Gammal klient avser lokal main c48150a, samma senast verifierade Production-
produkt som den godkända basen. Ingen ny driftinventering eller ekonomisk
regression har gjorts. Bedömningen använder denna kod, nya migrationen,
bevarade live-förbilder och tidigare godkända lokala resultat.

| Kombination | Verifierat kontrakt och begränsning |
| --- | --- |
| Gammal klient + ny SQL | RPC-signaturer och vat-action-review-v1 är oförändrade. Den gamla parsern accepterar 3740-rader och nya nollplaner. Servern bokför nya hela kronor/avrundning korrekt, men den gamla vyn kan ge fel informationsetiketter, fel förklaring av nollaktivitet eller blockera deklaration genom sin äldre nettojämförelse. Därför inte en avsedd brukskombination. |
| Ny klient + gammal SQL | Läsning och signaturer fungerar, men gamla avslut kan fortfarande ge öresbelopp utan 3740. Den nya klienten markerar då historisk avstämningsskillnad och stoppar fortsatt deklarationsbekräftelse/avräkning; nollaktivitet nekas av gammal SQL. Undvik att skapa fler sådana äldre avslut under övergången. |
| Sparad gammal granskningsplan | Oförändrad confirm jämför aktuell plan, journal och kontext under befintliga lås före skrivning. Ändrade kritiska belopp/rader eller nya stopp ger avslag. Samma nyckel med redan utfört försök återger sitt kvitto. Information ensam är inte ett nytt versionslås. |
| Äldre EU-klient vid halvöre | Serverns NUMERIC-beräkning är oförändrad och nekar fortfarande 32,03 när underlaget kräver 32,04. Ingen klient tillåts ändra serverns facit. |

Källor: src/lib/vatActionReview.ts (oförändrad parser/transport),
src/hooks/useVatActionReview.ts, gammal/ny Momsrapport och granskningsdialog,
20261227204232_kan153_vat_action_review.sql,
20261224110914_kan153_foreign_booking_review.sql och den nya KAN-159-migrationen.

## Befintliga skydd och kvarstående risk

Serverns ägarkontroller, transaktions-/månadslås, atomiska skrivningar,
granskningsjämförelse och replay-skydd är bevarade. Den nya migrationen
avvisar annan exakt funktionsförbild. Hosted-körningen ska använda officiell
versionsbevarande CLI-väg med verifierad transaktionsgräns före hosted-GO;
ingen hosted-körning har verifierats här. Inga grants, säkerhetskontroller eller användardata
ska ändras för att ordna en publiceringspaus.

Det finns inget verifierat serverstopp för alla äldre klientversioner.
Bygg-SHA:n är inte en sådan spärr för moms-RPC:erna. Ingen appregistrerad
service worker eller automatisk bakgrundssändning av sparade momsförsök
har hittats i berörd kod; återupptagning kräver uttrycklig användarhandling.

Utloggning får inte räknas som omedelbar indragning av alla åtkomsttoken.
Installerad auth-klient använder global signOut som standard, men appens
befintliga handler kontrollerar inte returnerat felvärde (redan känt 157-16).
En redan skickad RPC kan också slutföras efter att fliken stängts. Därför är
enbart utloggning/omladdning inte ett tekniskt fullständigt skrivstopp.

Produktägarens uppgift ändrar den praktiska risken: han är ensam användare,
ingen annan ska använda appen och samtliga flikar kan hållas stängda tills
hela övergången verifierats. Under dessa uttryckliga förutsättningar bedöms
en kontrollerad publicering utan aktiv användning vara tillräckligt säker
för denna leverans. Ny underhålls-/stoppmekanism rekommenderas inte.
Detta är inte en generell metod för framtida fleranvändardrift.

En bortglömd klient eller annan innehavare av en fortfarande giltig token
kan alltjämt nå API:erna. Serverns ekonomiska kontroller gäller då, men de
hindrar inte alla blandversionsproblem ovan. Upptäcks aktiv användning,
oklar pågående bokning eller en oväntad klient ska publiceringen pausas;
en ny teknisk stoppmekanism kräver ett separat beslut.

## Rekommenderad ordning efter separata GO

1. Slutför/stäm av eventuella pågående ekonomiska försök; radera inte sparade
   försök. Produktägaren loggar ut och stänger alla SoloLedger-flikar på alla
   enheter och avvaktar. Inga ekonomiska åtgärder ska vara pågående.
2. Staging först: verifiera avsedd miljö, exakta förbilder och migrationskedja.
   Kör endast den godkända nya SQL-migrationen atomiskt genom etablerad CLI.
3. Publicera därefter exakt godkänd klient via Git/Vercels ordinarie väg.
   Kontrollera migrationsversion/funktionsdefinitioner, exakt klient-SHA,
   team/projekt, miljö, alias och avsedd Supabase. Använd inga riktiga
   kundbokningar som verifiering.
4. Produktägaren öppnar en ny privat webbläsarsession först efter klartecken.
   Verifiera att rätt klient levereras och genomför avgränsad acceptans.
   Production följer samma ordning först efter Staging-acceptans och exakta GO.
5. Vid misslyckad SQL: transaktionen ska lämna gammalt läge. Vid misslyckad
   klientpublicering efter SQL: håll appen stängd, åtgärda klientleveransen
   eller begär separat återställningsbeslut. Återställ inte bara klienten
   och öppna för användning mot ny SQL utan ny kompatibilitetsbedömning.

Ingen permanent referensaktivering, ny stoppimplementation, hosted-migration,
push, deployment eller ändring av kunduppgifter/Kontrollcenter har gjorts.
Giltiga ekonomiska PASS återanvänds. Fortsätt i samma chatt med separat exakt
referensbeslut; eventuell publicering är en senare separat kontrollpunkt.
