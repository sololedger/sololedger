# Förslag – separat Jira-ärende, inte skapat

**Titel:** Inventarier – spårbar återställning av felaktig markering ”Inte längre i bruk”

**Typ:** Task

**Prioritet:** Medium

**Beskrivning:** Ett felklick lämnar utrustningen avslutad och utesluter den från framtida paketkoppling. Inför ett kontrollerat ”Ångra markering” för felaktigt avslutad direktkostnadsförd utrustning, med koppling till den ursprungliga historikhändelsen.

**Acceptanskriterier:**

- Användaren granskar namn, datum och konsekvens och bekräftar uttryckligen; Avbryt är standard.
- Återställ rätt tidigare registerstatus; gör inte utrustningen till aktiverad tillgång.
- Servern verifierar ägare, årslås och oförändrat aktuellt underlag; dubbla/stale anrop hanteras säkert. Senare händelser som kräver separat rättning ska stoppa automatisk återställning.
- Spara en ny spårbar händelse med referens till avslutet. Ursprungshistoriken bevaras.
- Ingen ny anskaffning, verifikation, betalning, moms eller avskrivning skapas. Säker framtida paketkoppling verifieras utan duplicerade köp.

Kräver separat GO, databasgranskning och relevant integritets-/funktionsverifiering. Ingår inte i KAN-152 etapp 5B.
