# KAN-153 – etapp 9B, integritetsförfarande

**PASS för den lokala integritetsmekanismen.** Ingen verklig kandidat eller
publiceringsklar produkt godkänns här. Projektledaren har godkänt 9A med PASS
och samtliga etapper 1–8 inom tidigare lokalt verifierad omfattning. Produktmål
och prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga
årsvisa arbetsflöden för Jessika; Osäker → SoloLedger gissar inte.

## Ändringen

Samma KAN-124-kontroll, manifestmodell, CLI och tomma godkännanderegister
återanvänds. Ny manifestversion 3 kan binda exakt SQL-/Edge-diff tillsammans
med klient/config. V1/V2 får inga nya sökvägsrättigheter.

- Nya aktiva migrationer är endast tillägg efter båda basernas sista version
  och det obligatoriska migrationslåset. Befintliga migrationer är låsta.
  Hela migrationsordningen binds som exakta sökvägar och råhashar med unika
  14-siffriga versioner; inga utelämnade mellanpatchar eller fri ordning.
- Edge-TS-filer får uttryckliga modify/add-poster, med förehash i båda baserna
  respektive frånvaro i båda, och exakt efterhash. Delete/rename nekas.
- Fast integritetsrevision/träd/manifest samt arbetsrevision/träd binds.
  Skyddsomfattning, basens 358 filer och KAN-122/124/145:s hash-/sökvägslås
  är oförändrade. Nya SQL-/Edge-källor kan inte döljas med Git-ignore.
- Komplett befintlig supportinventering binds; även det nya mekanismprovet
  är obligatoriskt i V3. Registret kan inte godkänna sig självt. Samma högst
  24-timmarsfönster, återläsning/återkallande och kanoniska filläsning gäller.

[Exakt manifestmodell och körgränser](../../PRODUCT-INTEGRITY.md#manifestversion-3--kan-153-9b-lokal-mekanism).
Ingen undantagslista, automatisk förnyelse, permanent referensövergång eller
alternativ godkännandeväg har införts.

## Verifiering

- [Nya mekanismprovet](server-mechanism.json): **118/118 PASS**. Syntetiska
  blandade kandidater, exakt CRLF efter separat syntetisk ombindning, manipulerat
  manifest/baser/filer, saknade filer, olistade ändringar, alla migrationslås,
  fel/duplicerad/bakdaterad migrationsordning, LF/CRLF/blandade radslut/ensamt CR,
  supportbindningar, >24 timmar, exakt 24 timmar, utgång vid exakt sluttid och
  återkallande i samma process, dolda serverkällor och fysiska sökvägs-/junctionprov.
- [Befintligt V1/V2-mekanismprov](legacy-mechanism.json): **119/119 PASS**;
  hela den befintliga testfilen kördes oförändrad. Det inkluderar ändrade/saknade
  basfiler, radslut, felaktiga fasta pinnar och syntetisk permanent övergång.
- [Verkligt ordinarie läge](ordinary-mode.json): arbetskopian nekas som väntat
  före produktregression. Tomt verkligt register nekar även de syntetiska
  manifesten; inget verkligt kandidatmanifest framställdes.
- Syntaxkontroll av kontrollen och det nya provet samt riktad diffkontroll.
  Ingen Next-/produktkod ändrad; bokförings-/rapporthelkedja är inte tillämplig
  på denna mekanismändring och full regression var uttryckligen utanför GO.

Båda testernas första sandboxkörningar nådde de fysiska junctionproven men
stoppades av Windows `EPERM` vid skapandet. Samma prov kördes sedan med
godkänd exekveringsbehörighet utanför sandboxen. Ingen assertion försvagades.
Syntetiska filkataloger från båda försöken bevaras under `coverage`.
Alla godkännanden fanns endast i isolerade modulkopior i minnet; SQL-texten
kördes aldrig. Testernas antal är separata mekanismmått, ingen summerad
produktregression eller omprövning av tidigare etappers ekonomiska bevis.

## Bevarande och leveransgränser

[Föreinventering](preservation-before.json) binder 743 befintliga filer:
9A:s tidigare 731 ändrade/ospårade filer, 9A-underlaget samt befintlig kontroll,
mekanismprov, register och integritetsdokument. [Efterkontroll](preservation-after.json)
redovisar exakt de avsedda ändringarna; övriga bytes ska vara identiska.
Äldre ignorerade coverage-bevis hashas inte om; proven skriver endast nya
unika kataloger och lämnar tidigare kataloger kvar.
[Verifieringsbindningar](verification.json) binder provkällor, resultat och
kontrollens fasta referenser. Detta är mekanismbevis, inget kandidatgodkännande.

Ändrade befintliga filer: `scripts/check-kan124-product-integrity.mjs`,
`docs/PRODUCT-INTEGRITY.md`, `PROJECT_STATE.md`. Ny testfil:
`scripts/test-product-server-candidate-integrity.mjs`. Nya rapport-/bevisfiler
finns i denna katalog. Befintligt mekanismprov och register är oförändrade.

Aktiv checkout/branch är fortsatt `C:\Users\Familjedator\Desktop\Sololedger-NY`,
`codex/KAN-153-admin-delete-safety`, HEAD
`e714b5bab647080ae79597deb29ac45347efef02`. Inget staged/committat/pushat.
Inga ekonomiska produktfiler, migrationer eller Edge-filer ändrades i 9B.
Ingen DB-anslutning/ändring, full regression/build, publicering eller Jira-mutation.
Jira lästes: KAN-153, Task, To Do, ej tilldelad; denna äldre arbetsköstatus
ersätter inte projektledarens GO eller den dokumenterade lokala leveransen.

**Begränsningar:** Kontrollkodens granskning och projektledarens separata
beslut är fortsatt förtroendegrunden; ingen extern signatur eller kontinuerlig
filövervakning. Framtida körningar måste kontrollera samma bundna bytes före
och efter. Supportinventeringens filtyper är samma MJS/JSON/TS/TSX som V2;
den är ingen automatisk frysning av övrig dokumentation/verktyg eller rätt att
köra dem. SQL/Edge-innehåll, hela migrationsinstallationens samverkan,
hosted Auth/Storage/Edge och kompatibilitet verifieras inte av hashproven.
9A:s kvarstående produkt-/publiceringsgränser gäller fortsatt.

**Nästa: invänta separat GO för 9C.** 9D.1:s verkliga manifestfrysning,
9D.2:s exakta tidsbegränsade godkännande och slutregression samt 9E:s
checkpoint/permanenta referens kräver sina separata GO. Adminflaggan är
orörd/fortsatt avstängd enligt tidigare bevis, inte omverifierad. KAN-127 pausat.
