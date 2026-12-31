# KAN-153 9G.3 – PARTIAL, exakt manifestgodkännande behöver kompletteras

Projektledaren har godkänt 9G.2-checkpoint `53e2f9afddc348dc1ea12208f42d40629529e17c`, de åtta förberedda testreferensändringarna och exakt manifest `67d194192e4eb4f0b70f21d5ab9b4b5512f6a4bc2e4ff5a737cf58f8ab61b9a1`. Produktmål/prioriteringar i AGENTS.md gäller. Adminaktivering NO-GO; KAN-127 pausat.

## Verifierat och genomfört

- Rätt arbetsbranch/checkpoint, rent spårat innehåll och byteexakt tomt godkännanderegister verifierade före ändring.
- Det godkända manifestets samtliga 31 produktbindningar, 517 supportbindningar och 99 migrationsbindningar matchade aktuella råbytes före ändringen. Fasta baser och alla 22 KAN-153-migrationer bevarade.
- Exakt de åtta uttryckligen godkända SHA256-referenserna i `tests/fixtures/confirmationWrites.json` ersatta enligt 9G.2:s förslag. Alla övriga bytes/radslut bevarade; samtliga skrivkontrakt/assertions och övriga referenser oförändrade.
- Originalfilen bevarad byteexakt i [confirmationWrites.original.json](confirmationWrites.original.json), dessutom i ursprunglig checkpoint och unika råbevis. Original-SHA256 `e75e0afa3931dced910b98352a99efe1debd9a1f90478534fd1ced77e9a365f0`. Uppdaterad referensfil `308e982c365581cb90d0dd1acbb34cd50ec44278fe498e1d5c16ee2b29643701`.

## Konkret blockerare

**9G.2:s manifestförberedelse hade en bindningsmiss:** den frysta referensfilen var själv bunden till den gamla råhashen i det manifest som sedan godkändes. De separat godkända åtta referensbytena gör därför att just detta manifest inte längre kan verifiera supportfilen. Den gamla manifestfilen är bevarad och inte omskriven.

V3-protokollet i `scripts/check-kan124-product-integrity.mjs` kräver både exakt godkänd manifesthash och att varje supportfils råhash matchar manifestet. Att använda gamla manifestet efter referensbytet skulle ge `Candidate control/test bytes changed`. Ingen exception, alternativ hashtolkning, automatisk förlängning eller in-memory-approval har införts.

## Förberett exakt nytt förslag

[candidate-manifest.proposed.json](candidate-manifest.proposed.json), SHA256:

**6113da7d92cde8047b3ed1b6111356c5a61279e74702eccca164cc1fb81ae9ec**

Det skiljer från det tidigare godkända manifestet **enbart i referensfilens enda support-hashbindning**. Samtliga produktbindningar, övriga supportbindningar, 99 migrationsbindningar/ordning, baser och kontrollkod är identiska. Bindningarna i förslaget matchar nu aktuella råbytes. Full aktiverad kandidatverifiering är inte utförd; verklig kandidatgrind verifierades neka saknat projektägargodkännande. Registret är fortsatt exakt tomt.

## Stoppat läge och nästa steg

Ingen kandidat aktiverad, inget UTC-fönster förbrukat. `test-confirmations` inte kört. Ingen permanent referensövergång, commit, Staging-push, deployment, databasanslutning/migration, Edge-uppdatering, Production- eller Jira-ändring. Tidigare giltiga 9G.2-resultat återanvänds och har inte körts om. Inga egna server-/browser-/isoleringsjobb startades.

**Nästa: explicit GO för exakt nya manifesthashen ovan**, därefter återuppta återstående 9G.3 utan omkörning av oförändrade prov. Registrera UTC-fönster före kandidataktivering enligt protokollet; kör test-confirmations under bevarad MXC, återkalla och fortsätt endast vid PASS. Inget Staging-acceptanstest lämnas som publicerat innan faktisk READY/alias/smoke har verifierats.

[Verifieringskvitto](verification.json). Råbevis `coverage/kan153-9G3/a34061a1-1435-4add-b997-d7b3e7778e10/`. Lokal referensändring och nya analys-/förslagsdokument är okommitterade; äldre material är bevarat.
