# KAN-164/165 – permanent referens verifierad

**PASS.** Projektledaren godkände referensövergången vid checkpoint `fbda53f`
enligt exakt förslag `821d20f0300ae6b41a9a67052b0e9e87013fd0cf3875ac21551e7cd30c211964`.
Produktmål/prioriteringar enligt [AGENTS.md](../../../AGENTS.md) och KAN-156:
Jessikas enkla, korrekta och spårbara bokföring först.

## Verifierad övergång

[Kvitto](permanent-reference-result.json) och [initial aktivering](reference-activation.json).
Före ändringen verifierades exakt förslag, godkänd V3-kandidat, samtliga bundna
produkt-/stöd-/granskningsbytes och frånvaro av oväntade spårade ändringar.
Endast de tre angivna kontroll-/testfilernas fasta pinnar och det exakta
tillägget i PRODUCT-INTEGRITY.md ändrades.

- Produktreferens: `82fee4fa4e786ed3445f13282ccd7e07f8d017ae`.
- Träd: `516eee86750cfe35653ac232c9b7f227858f9a40`.
- Referensmanifest: `9f67454f23abfc602c302beaf7578720a28ffded2ad5ce380dea6cd9fad831e1`.
- **456 skyddade filer och 104 migrationer.** Alla 455 tidigare skyddade
  sökvägar, migrationernas Git-/arbetsbytes och KAN-122/124/145 bevaras.

Ordinarie grind och självtest för 456 ändrade/saknade filer PASS.
V2/V3:s logiska och fysiska mekanismprov PASS. Sex återkallade/historiska
kandidater nekas; registret är exakt tomma originalbytes. Kontrollernas regler
är oförändrade. Inga produktbytes eller radslut har skrivits om.
Loggar: `coverage/kan164-165-reference/`.

Tidigare accepterade riktade browser-/domänprov, typkontroll, lint och
[V3/KAN-141/NE](V3-AND-REFERENCE.md) återanvänds. Ingen ny generell regression
eller omfrysning. Verklig Chrome-autofill och faktisk Auth-/profilserverparitet
återstår i Staging enligt projektledarens beslut.

## Staging – förbereds, inte publicerat

Detta är en klientrelease med sju godkända produktfiler och **noll migrationer**.
SQL/RPC/RLS/Edge, rapportberäkningar och historiska journaler ändras inte.
Befintligt serverkontrakt och [läst profilstruktur](live-profile-schema.json)
återanvänds; ingen ny generell DB-granskning krävs för denna publicering.

Origin lästes skrivskyddat: `staging` = `39a0807ad919ddf4442d06c0941de76fb3f8353b`,
`main` = `245c1f74876029310f22dc2dd4a186b09bd22fe3`. Refarna måste kontrolleras
igen före publicering. En separat lokal releasekandidat får Staging som förälder
och bevarar Stagings hela `.github`-träd; två Production-workflows följer inte med.
Ingen ny worktree, ändring av main/staging eller extra direktdeployment behövs.

Exakt releasecommit, mål, avgränsade Auth-/profilprov och begärbart GO finns i
[Staging-GO](STAGING-GO.md) och [kandidatbevis](staging-candidate.json).
**Fortsätt i samma chatt** för separat Staging-beslut.
Ingen migration, push, deployment, kunddata- eller Kontrollcenterändring här.
