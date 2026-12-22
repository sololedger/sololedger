# Underlag för kommande användarsäkerhetsärende

Ingen Jira-ändring eller generell dialogmodernisering görs i KAN-152 7B. Underlaget bygger på [7A:s inventering och avgränsade observationer](../KAN-152-7A/README.md), inte nya live-/raderingstester. Samordna partiella raderingsutfall med KAN-127.

## Hanterat inom 7B

- Godkänd konsekvensdialog med målidentitet, alla 33 räknarkategorier, tydlig permanent åtgärd och Avbryt som initialt fokus/Enter-standard.
- Synkron väntespärr i nuvarande Adminpanel för dubbel bekräftelse, Avbryt, Escape och andra förhandsvisningsåtgärder medan radering pågår. Redan påbörjad förhandsvisning får inte ersätta målet under raderingen.
- Synligt besked att raderingen pågår och inte längre kan avbrytas, även på mobil. Ett redan skickat serveranrop görs inte avbrytbart.

## Kvar till separat beslut/ärende

1. **Gemensamma bekräftelsedialoger och uttrycklig målbekräftelse.** Bedöm behov av t.ex. skriven målidentitet för irreversibla åtgärder, konsekvensinformation, fokus och enhetliga säkra standardval. 7B skapar inget generellt dialogramverk och ändrar inga andra sidor.
2. **Förhandsvisningars ordning/giltighet utanför pågående radering.** 7A reproducerade att sena svar kan ersätta en senare vald förhandsvisning. 7B blockerar ersättning under själva raderingen, men inför inte allmän sekvens-/tids-/versionsbindning eller hantering av ändrade antal mellan granskning och bekräftelse. Underlaget identifierar sitt eget konto; felaktig målradering har inte påvisats.
3. **Okända antal.** Befintlig klientnormalisering av saknade räknare till noll är bevarad. Ett sådant svar konstruerades syntetiskt i 7A; ingen liveavvikelse har observerats. Framtida krav bör skilja verifierat noll från okänt/inkomplett underlag och vid behov neka destruktiv bekräftelse.
4. **Delvis/oklart utfall och säkert nytt försök.** Stripe, Storage, DB och Auth är separata system; ett senare fel kan inträffa efter redan utförda steg. Befintlig raderingslogik och felhantering är bevarade. Ett allmänt felbesked är inte bevis på att allt är orört. Tydligare stegvisa besked, statuskontroll och eventuell återupptagning kräver separat server-/livscykelgranskning och GO. Ingen automatisk återkörning eller återställningsfunktion införs i 7B.

Föreslagen ärendetitel: **SoloLedger – Användarsäkerhet vid irreversibla åtgärder och gemensamma bekräftelsedialoger**.

Föreslagna acceptanskriterier: riskanpassad kontobunden bekräftelse; säkert Avbryt före anrop; entydig väntestatus; gamla/förändrade/inkompletta underlag kan inte användas; konkreta besked och beslutad hantering vid partiellt/oklart utfall; fortsatt serverbaserad identitets-/roll-/eget-konto-/admin-/livscykelkontroll. Administrativa produktförändringar och faktiskt raderingsprov behöver eget avgränsat GO. Ingen sådan ytterligare implementation är gjord här.

## 8A – kompletterad vy-/dialogkarta

Den läsande [8A-inventeringen](../KAN-152-8A/README.md) kompletterar underlaget med browserbekräftelser för årslås, rättelser, moms-/skattekontohändelser, bokslutsskulders betalning/återföring, kategoriradering och rensning av betalningskonto. Även ekonomöversiktens div-överlägg, Premium-/kvotöverlägg och bilagehantering är noterade inför gemensamma dialogprinciper. Befintliga specifika spärrar, ångra-/rättelsebetydelser, utkast och fokusbeteenden ska bevaras. KAN-124 öppnas inte på nytt. Detta är källbaserade observationer och återanvänt tidigare underlag; inga nya dialog-/raderingsprov, Jira-ändringar eller produktändringar görs i 8A.
