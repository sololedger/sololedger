# KAN-163 – permanent referens klar, Staging förbereds

**Permanent referens PASS. Projektledaren har godkänt V3 och visuellt
underlag för dator/mobil.** Godkänt referensförslag:
`8f5f9f28ff40c0e62d32bbefb010027fc2e38b20a8116edb42f86053e5120be1`.
Produktcommit `62e78482b6537348eaabca087a004662d31366d5`, manifest
`8b62b9e298f20c3b6a6456631ef3b42a898aa14c12e857c5a02cdab7f913c545`.

[Referenskvitto](permanent-reference-result.json): 455 skyddade filer och
104 migrationer; samtliga 454 tidigare sökvägar, 103 tidigare migrations-
Git-/arbetsbytes och KAN-122/124/145 bevaras. Enbart de tre exakt föreslagna
kontroll-/testfilernas fasta pinnar och referenstexten ändrades. Självtest
för 455 ändrade/saknade filer samt V2/V3:s logiska/fysiska prov PASS.
Fem historiska kandidater nekas; registret är exakt tomt. Ingen normalisering,
ny implementation eller ekonomisk regression. Tidigare accepterade prov återanvänds.
Diffkontroll med Git:s `cr-at-eol` bevarar uttryckligen accepterade CRLF.

Produktmål/prioriteringar enligt [AGENTS.md](../../../AGENTS.md) och KAN-156:
Jessikas enkla, korrekta och spårbara bokföring först. KAN-163 är en separat
produktrelease. KAN-83, andra auditfynd, kundhistorik och Kontrollcenter ingår inte.

## Kontrollerad publiceringsväg efter separat GO

Återanvänd ensam produktägares etablerade väg: appen stängd på alla enheter,
gamla flikar stängda och inga pågående eller osäkra ekonomiska/importförsök.
Sparade försök bevaras. Utloggning garanterar inte att en token omedelbart
upphör eller att en redan skickad RPC avbryts. Stoppa vid oväntad aktivitet.
Ingen ny underhållsmekanism eller generell fleranvändarlösning införs.

| Kombination | KAN-163:s gräns |
| --- | --- |
| Gammal server + ny SQL | Gamla obundna importkvitton nekas. Originalfilen måste uttryckligen skickas igen efter releasen. |
| Ny server + gammal SQL | Gamla SQL saknar det nya överlappsskyddet. Ingen användning eller acceptans under blandversionen. |
| Tidigare importer/journaler | Förblir oförändrade. Överlapp avvisar hela filen; inget automatiskt bortval, sammanslagning eller rättelse. |

SQL installeras **före** klient/serveradaptern. Vid SQL-fel ska CLI-batchen
behålla gammalt läge. Vid senare klient-/aliasfel hålls appen stängd;
återställning kräver separat beslut, inte automatisk återgång av enbart klienten.

[Migrations-/CLI-plan](staging-preparation.json): befintlig officiell CLI
**2.120.0**, lokalt versionskontrollerad utan uppgradering, samma etablerade
TLS-session-pooler/PGPASSFILE. Migrationen har tre top-level-satser: en DO med
två exakta funktionsförbilder och två CREATE OR REPLACE. Inga top-level-
dataändringar, nya tabeller, ändrade signaturer eller grants. Samtliga satser
och versionsposten ryms i den tidigare verifierade atomiska CLI-batchen.
Ingen DB-anslutning eller hosted dry-run gjordes i denna förberedelse.

Efter separat Staging-GO: verifiera refar, miljöidentitet, ledger, exakta
live-förbilder och relevanta behörigheter/skydd. CLI:s dry-run måste visa
**endast 20270102125412**, inga seeds/roller. Återanvänd versionsbevarande
scratch-arbetskatalog med exakta Git-migrationer och oförändrad projektion av
redan accepterad Staging-markör `20261205074651`; ingen repair eller omspelning.

Den föreslagna avgränsade Staging-kontrollen efter separat GO använder två nya
syntetiska ägare i ROLLBACK: A1/överlapp/A2 med bank 175, resultat/NE 100 och
moms 100/25/25; samt IB med gammal momsskuld och egen insättning utan ny moms.
Kontrollera importens precision/valuta/konflikt/replay/ägare och noll testrester.
Detta är en framtida plan, inte en ny körning eller nuvarande DB-behörighet.
Tidigare lokala ekonomiska prov, årslås, ångring och samtidighetsbevis återanvänds.
Ingen full regression eller full hosted Auth/HTTP-paritet påstås.

Publicera därefter endast exakt godkänd lokal releasekandidat via Git `staging`,
aldrig extra direktdeployment. Verifiera Vercel READY, exakt SHA, Preview,
team/projekt, levererad klient och avsedd Staging-Supabase. Fast alias hanteras
med befintlig [hjälpare](../../STAGING-ALIAS.md); övriga alias, särskilt
Production, lämnas oförändrade. Skrivfri publik smoke och produktägarens
acceptans sker i ny privat session utan att bekräfta en verklig import.

Exakt kandidat och samlat begärbart GO finns i `staging-candidate.json`
och `STAGING-GO.md`. Förberedelsen ger ingen publiceringsrätt.
Ingen hosted migration, push, deployment, kunddata- eller Kontrollcenterändring.
**Fortsätt i samma chatt** för separat Staging-beslut.
