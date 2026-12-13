# KAN-141 – RPC-verifieringens avgränsning

B.7:s resultat återanvänds enligt projektledarens GO för B.8. Ingen produktkod,
SQL-definition, migration eller RPC har ändrats under B.8.

De 17 gränsproven anropade den befintliga `public.close_year_atomic(2025)` som
rollen `authenticated` med en ny syntetisk användaridentitet per prov i den
tidigare verifierade lokala, syntetiska databasen:

- databas `sololedger_kan62_disposable_20261021`
- TCP `127.0.0.1:5432`, PostgreSQL 17, OID `57199`
- markör `KAN62 disposable synthetic only 24656ce5-f60d-479e-8664-040667dc021c`

Målidentiteten kontrollerades före varje transaktion. Balanserade syntetiska
journalrader skapades som provfixturer. Varje prov rullades tillbaka. Efteråt
kontrollerades noll återstående rader för respektive ny identitet i Auth,
profil, journal och årslås. Inga tidigare fixturer raderades eller återställdes.
Ingen schema-, roll-, lösenords- eller serverinställning ändrades.

Proven omfattade negativt bankbelopp 0/0,01/0,02/0,50/1/1,01 kr, blandade
positiva och negativa bankkonton samt NE-differens ±0,01/0,02/0,50/1/1,01 kr.
Samtliga förväntade tillåtelser och avslag passerade; avslag hade SQLSTATE 23514.

Den lokala inre kontrollfunktionen `close_year_unchecked_inventory(integer)`
är exakt byteidentisk (9 372 tecken) med den läsande serverdefinition som
hämtades i steg A. B.7:s lokala definitioner och utfall finns i
`../KAN-141-B7/local-rpc-metadata.json` och `../KAN-141-B7/rpc-boundaries.json`.

Den lokala **yttre** funktionen är äldre än serverdefinitionen från steg A.
Proven styrker därför de berörda bank-/balansgränserna, men inte full likhet
med alla senare årslås-/resultatkontroller på dagens hosted server.
Sessionens syntetiska identitet ersätter inte en verklig JWT/HTTP-inloggning;
full Supabase Auth/PostgREST-paritet eller ett sammanhängande hosted
browser–RPC-prov påstås inte.

Det funktionella browserprovet använde verkliga produktkomponenter med
syntetiska tjänster. Browser- och RPC-resultat är kompletterande, separata
bevis. Ingen verklig kunddata, Staging eller Production användes i B.7/B.8.
