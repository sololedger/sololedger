# KAN-153 9D.16 – riktad KAN-141-lokatorrättning

**PARTIAL. Fyra entydiga lokatorfel är rättade och statiskt verifierade. Hela KAN-141 kan inte köras utan aktivering genom något befintligt tillåtet produktläge. Båda riktiga grindarnas avslag är verifierade. Ingen manifestförnyelse görs, eftersom GO uttryckligen kräver ett verifierat helt prov före förnyelsen.**

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitliga årsvisa arbetsflöden för Jessika och ”Osäker → SoloLedger gissar inte”. Projektledaren har godkänt 9D.15:s integritetskontroller/återkallande; dess [fulla misslyckade prov och efterkontroller](../KAN-153-9D15/README.md) är bevarade.

## Orsak och avgränsad rättning

NEBilaga visar samma yearCloseBlockReason både i en förklarande div och i ActionReason för den spärrade årslåsknappen. Den senare har id=ne-lock-reason och knappen pekar på den med aria-describedby. Därför fick den globala textväljaren för ”SYN-141 är obetald” två träffar. Syftet med assertionen är att kontrollera varför årslåset är spärrat vid obetald kundfaktura; den länkade orsaken är ett entydigt och relevant mål.

Endast **scripts/test-kan141-client.mjs** ändras:

1. Varningen verifieras via #ne-lock-reason: exakt ett element, rätt obetald-text och synlighet. Dessutom verifieras årslåsknappens aria-describedby-koppling. Ursprungliga disabled-kontroller är kvar. Ingen first()/nth()-genväg eller borttagen textassertion.
2. Kortets befintliga granskningsknapp kontrolleras med aktuell etikett ”Granska kundfordran”.
3. När kortdetaljerna stängts kontrolleras att samma granskningsknapp inte exponeras.
4. Samlingsåtgärden väljs med aktuell etikett ”Granska kundfordringar”.

De tre sista äldre Bokför-etiketterna var entydigt fel enligt oförändrad CustomerInvoicesPanel. Befintliga kontroller av antal, keyboard/disclosure, noll bokningar före bekräftelse, verklig granskningsbekräftelse, kvitto, läsningar, fördröjda svar, retry, ägar-/årsskiften, öresgränser och förbjudna transporter kvarstår. En exakt reversibel kontroll visar att inga andra källbytes än dessa fyra lokatoruttryck ändrats. Hela grind-/körlägesprefixet är byteidentiskt.

## Vad som faktiskt verifierats

- **PASS:** statisk koppling till de faktiska produktetiketterna och ActionReason-kopplingen; endast fyra tillåtna ändringar; alla övriga assertions och grindar bevarade; JavaScript-syntax och diff-whitespace. Detta är inte ett nytt browser-PASS.
- **Verkligt baslinjeavslag:** `node scripts/test-kan141-client.mjs --baseline` gav exit 1 före browserstart: Unapproved new protected file: src/components/ActionReason.tsx. Arbetskopian innehåller godkända KAN-153-produktändringar som den permanenta baslinjen inte omfattar. Ingen basövergång får göras här.
- **Verkligt kandidatavslag:** `node scripts/test-kan141-client.mjs --candidate docs/reviews/KAN-153-9D14/candidate-manifest.json` gav exit 1 före browserstart: Candidate has no project-owner approval. Registret är exakt tomt.
- `--harness-check` har samma baslinjespärr och monterar dessutom bara en syntetisk prob; det är ingen befintlig väg för hela produktprovet. Ingen ny körväg, strippad grind eller alternativ körning skapades.

Båda kontrollerna kördes inne i den tidigare godkända officiella MXC-profilen med oförändrad profilhash, ärvda proxyvariabler och syntetiska icke hemliga processvärden. Båda processträden avslutades vid avslag; ingen browser/server eller DB startades. Tidigare accepterad UDPv6-paketspårsbegränsning består.

**Hela KAN-141 är fortfarande inte verifierat.** Senare eventuella lokator-/fixturfel kan därför inte upptäckas eller klassificeras genom produktkörning inom detta GO. Inget nytt produktfel eller säkerhetsfel har belagts här; avbrottet är den avsedda integritetsgrinden. De två förberedande lokala hjälpfelen inträffade före produkt-/browserkörning: en överstrikt återställningskontroll stoppade före källskrivning, varefter verifieringshjälpen saknade dess kvitto. Exakta förebytes bevarades; rättningen fullföljdes med kontrollerad reversibel ändring. Inget befintligt godkänt test kördes om.

## Manifest, återanvändning och nästa beslut

**Ingen ny manifest-SHA256 finns.** Villkoret ”När hela provet är verifierat” är inte uppfyllt. Det tidigare a807df38a4e99dec32247e72b454d475555357125c64b4f7b4a7597b37ce7ab5-manifestets bytes är bevarade men omfattar inte den rättade testfilen eller nya statusbytes. Kontextindex, fasta baser och migrationslås är orörda. Ingen automatisk godkännandeförlängning eller aktivering har gjorts.

140/140 ordinarie PASS, TypeScript, full produktionsbuild, skrivskyddsprov, offline-smoke 3/3 och tidigare giltiga mekanism-/migrations-/samverkansbevis behåller sina förutsättningar: den enda ändrade körkällan är extra-KAN-141-provet. Inga produkt-, SQL-, Edge-, config-, paket- eller typfiler ändras. Ingen onödig regression/build/lint kördes. Lint kvarstår som accepterad FAIL med 43 fel/118 varningar.

Aktuell status har lagts till i PROJECT_STATE.md med exakt bevarade tidigare bytes. [Maskinkvitto](verification.json). Bevisrot: **coverage/kan153-9D16/bdc5a003-95dd-4e7d-9524-95d8d3dc8045/**. Tidigare ändringar, råhashar, manifest och verifieringsbevis bevaras. Ingen kandidataktivering, DB-anslutning, commit, push, deployment, Jira-ändring eller permanent referensövergång. Admin fortsatt av; KAN-127 pausat.

**Nästa steg kräver separat projektledarbeslut om en ordning för kandidatförberedelse och exakt aktiverat fullprov som är förenlig med den befintliga grinden.** Ingen sådan omordning genomförs inom detta GO. 9E fortsatt NO-GO.
