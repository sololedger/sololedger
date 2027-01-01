# KAN-161 – permanent referens klar, Staging förbereds

**Permanent referens PASS. Visuell acceptans och V3 är godkända.**
Exakt godkänt referensförslag:
`c59d030d0be665557aae79bb2876d9933844711951c4b7c5178f3549cda06770`.
Produktcheckpoint `b389bdd03d48516ac117f5b64995ca0fa8adb564`, referensmanifest
`c967587b3cfa9fc9ab4f5694ea4adea9359a9d96dd42dde6b093248bd6ce01a6`.
[Samlat kvitto](permanent-reference-result.json): 453 skyddade filer,
102 migrationer; alla 452 tidigare sökvägar, 101 gamla migrationer och
KAN-122/124/145 bevaras. Enbart godkända fasta pinnar och referenstext ändrades.
Självtest samt V2/V3:s logiska/fysiska prov PASS. Tre historiska kandidater
nekas; registret är tomt. Inga ekonomiska prov kördes om.

Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller:
enkelt, korrekt och spårbart för Jessika. Den konservativa årsskiftesspärren
är accepterad; full hantering av legitima förskott/övriga giltiga årsskiftesflöden
är framtida produktförbättring inför eventuell kommersiell lansering.

## Kontrollerad publiceringsväg bedömd för KAN-161

Samma väg som KAN-159/160 är proportionerlig när produktägaren är ensam
användare, alla gamla flikar är stängda och inga ekonomiska försök pågår.
Ingen ny underhållsmekanism behövs för detta uppdrag. Utloggning är inte en
garanti för omedelbart indragna token och en redan skickad RPC kan slutföras.
Avbryt vid oväntad aktivitet eller oklart pågående försök. Detta är inte en
generell lösning för framtida fleranvändardrift.

| Kombination | KAN-161:s verifierade kontrakt och gräns |
| --- | --- |
| Gammal klient + ny SQL | Signaturer och review-v1 är oförändrade. Nya serverkontroller stoppar osäkra flöden även från äldre klient; gamla vyer kan fortfarande föreslå en spärrad åtgärd. |
| Ny klient + gammal SQL | Formuläret stoppar datum i olika år, men gammal SQL saknar 157-01/02-spärrarna. Ingen användning tillåts under blandversionen. |
| Sparad gammal plan | Aktuell servergranskning och lås används före ny skrivning; nya stopp ger avslag. Ett redan avslutat försök återger sitt kvitto utan ny bokning. Ingen automatisk historikrättelse. |

[Migrations-/CLI-underlag](staging-preparation.json): samma befintliga officiella
CLI 2.120.0 och versionsbevarande poolerväg som KAN-159/160. Versionen har
kontrollerats igen; ingen uppgradering görs. Migrationen har 13 förbildskontroller
och 13 CREATE OR REPLACE, inga top-level-dataändringar, nya tabeller, ändrade
signaturer eller grants. Alla satser och historikposten ryms i den tidigare
verifierade atomiska CLI-batchen; ingen inkompatibel sats eller egen COMMIT.
Enbart versionskontrollen behövde etablerad körväg utanför sandboxens lokala
telemetry-filspärr; ingen databasanslutning gjordes.

## Efter separat Staging-GO

1. Produktägaren avslutar/stämmer av pågående försök och håller appen stängd
   på alla enheter. Sparade försök raderas inte.
2. Verifiera Staging-identitet, exakta Git-refar, migrationshistorik, alla 13
   live-förbilder och ACL läsande. Dry-run ska visa exakt en ny migration och
   inga seeds/roller. Bevara den accepterade Staging-markören 20261205074651;
   ingen history repair eller omspelning av gamla migrationer.
3. Installera endast godkänd SQL atomiskt via den etablerade officiella CLI-vägen.
   Verifiera exakt version, registrerad SQL, funktioner, ACL och bevarad historik.
4. Publicera exakt klientkandidat genom Git-push enbart till staging. Vänta på
   READY för rätt SHA, Preview, team och projekt. Verifiera/korrigera enbart
   godkänt fast Staging-alias med befintlig hjälpare; Production-alias orörda.
5. Tre små syntetiska Staging-fall i ROLLBACK enligt underlaget: ångring över
   nyår stoppas; kundfordran före momsavslut och januarireglering; förskott stoppas.
   Kontrollera journal/moms/NE/dashboard, replay, isolering och noll testrester.
   Lokalt årslås/IB och övriga giltiga ekonomiska PASS återanvänds.
6. Skrivfri publik smoke och kontroll av levererad klient/Supabase. Produktägaren
   öppnar sedan ny privat session för avgränsad acceptans, utan verklig bokning.

Vid misslyckad SQL ska batchen lämna gammalt läge. Vid senare klient-/aliasfel
hålls appen stängd; återställning är ett separat beslut, inte automatisk rollback
av enbart klienten. Ingen verklig bokning används för releaseverifiering.

Exakt klientkandidat och samlat begärbart GO sparas i staging-candidate.json
och STAGING-GO.md. Inget Staging-GO har verkställts. Ingen hosted migration,
push, deployment eller ändring av verkliga kunduppgifter/Kontrollcenter.
Fortsätt i samma chatt för separat Staging-beslut.
