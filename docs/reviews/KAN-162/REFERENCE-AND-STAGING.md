# KAN-162 – permanent referens klar, Staging förbereds

**Permanent referens PASS. Visuell acceptans och V3 är godkända.**
Godkänt förslag `a2d3e3ff98c54ff88af58925c264efde338717f2a34041b2b252f2ae0b3afc6f`.
Produktcheckpoint `4fd6b1b4ebf7be7200c2ad376e1815678d00a8c0`, referensmanifest
`bc1379db3c070fc5f56771ff98b6abdc1a3f206b19b72c8e3619b13357003654`.
[Samlat kvitto](permanent-reference-result.json): 454 skyddade filer och
103 migrationer. Alla 453 tidigare sökvägar, 102 gamla migrations-Git-bytes och
KAN-122/124/145 bevaras. Enbart exakt godkända fasta pinnar och referenstext ändrades.
Ordinarie självtest samt V2/V3:s logiska/fysiska prov PASS. Fyra historiska
kandidater nekas och registret är tomt. Inga ekonomiska prov kördes om.

Produktmål/prioriteringar enligt [AGENTS.md](../../../AGENTS.md) och KAN-156:
enkelt, korrekt och spårbart för Jessika. Accepterade K1-avgränsningar och
historiska rättelsegränser kvarstår. Ingen annan produktfunktion ändras.

## Scrollning före bokföring

Det tidigare browserunderlaget styrkte innehåll/bekräftelse men saknade uttrycklig
scrollkontroll. [Riktat scrollprov](scroll-result.json) PASS på 1280/390 px:
verklig dialog och CSS samt befintlig accepterad serverplan, scrollning med mushjul.
Båda konteringarna inklusive slutsummor är läsbara ovanför den fasta knappraden
före bokföring. Noll bokförings-/DB-/transportanrop. [Dator](scroll-desktop.png),
[mobil](scroll-mobile.png). Befintlig visuell acceptans är bevarad; ingen UI-ändring.

## Kontrollerad publiceringsväg

Återanvänd KAN-161:s etablerade väg för ensam produktägare, stängda gamla flikar
och inga pågående ekonomiska försök. Sparade försök ska bevaras. Utloggning garanterar
inte att token omedelbart upphör eller att en redan skickad RPC avbryts. Stoppa
vid oväntad aktivitet/osäkert försök. Ingen ny underhållsmekanism eller generell
lösning för framtida fleranvändardrift införs.

| Kombination | KAN-162:s kontrakt och gräns |
| --- | --- |
| Gammal klient + ny SQL | Nya obokförda förskott utan uttrycklig K1-bekräftelse stoppas. Äldre klient kan visa gamla förslag. |
| Ny klient + gammal SQL | Parsern stoppar avvikande betalningsdatum, men gammal SQL saknar K1-gränserna; t.ex. betalning på 31 december kan ha samma datum i båda versionerna. Ingen användning under blandversionen. |
| Sparat gammalt försök | Exakt avslutat kvitto återges utan ny bokning eller flyttad historik. Äldre ännu obokförd plan avvisas och måste granskas på nytt. |

SQL installeras först, därefter publiceras klienten. Ingen automatisk rättning av
historiska journaler. Vid SQL-fel ska CLI-batchen lämna gammalt läge. Vid senare
klient-/aliasfel hålls appen stängd; återställning kräver separat beslut, inte en
automatisk återgång av enbart klienten.

[Migrations-/CLI-underlag](staging-preparation.json): befintlig officiell CLI
**2.120.0**, versionskontrollerad utan uppgradering, och tidigare verifierad
versionsbevarande TLS-session-poolerväg med PGPASSFILE. Migrationen innehåller
två exakta förbildskontroller och två CREATE OR REPLACE; inga top-level-dataändringar,
nya tabeller, ändrade signaturer eller grants. Samtliga fyra satser och historikposten
ryms i den tidigare verifierade atomiska CLI-batchen; ingen egen COMMIT eller
inkompatibel sats. Ingen DB-anslutning eller hosted dry-run i förberedelsen.

Efter separat Staging-GO: verifiera aktuell identitet/ledger, två live-förbilder,
behörigheter och Git-refar. Dry-run ska visa exakt en ny migration och inga
seeds/roller. Bevara accepterad Staging-markör `20261205074651` utan history repair
eller omspelning. Tre små syntetiska SQL/RPC-fall i ROLLBACK provas enligt underlaget:
årsmoms/fullt avdrag, kvartalsmoms/fullt avdrag med skilda periodlås, månadsmoms/inget
avdrag. Kontrollera journal/bank/moms/resultat/NE/dashboard, replay, ägargräns och
noll testrester. Lokalt årslås/IB och övriga giltiga prov återanvänds.

Verifiera Git-triggerad READY Preview, exakt SHA/team/projekt, levererad klient,
avsedd Staging-Supabase och fast alias med befintlig hjälpare. Alla Production-alias
förblir orörda. Skrivfri publik smoke och avgränsad acceptans i ny privat session;
ingen verklig bokning som test. Detta innebär inte full hosted Auth-/sessionsparitet.

Exakt releasekandidat och samlat begärbart GO sparas i `staging-candidate.json`
och `STAGING-GO.md`. Förberedelsen ger ingen publiceringsrätt. Ingen hosted migration,
push, deployment eller ändring av verkliga kunduppgifter/Kontrollcenter har gjorts.
Fortsätt i samma chatt för separat Staging-beslut.
