# KAN-153 8B – rapport

**8B och tekniska kontraktet godkända med PASS enligt projektledarens GO för 8C.** [Lokal implementation och acceptans](../KAN-153-8C/README.md). Ursprunglig rapport och dess dåvarande bevisgräns nedan bevaras.

**8A godkänd med PASS enligt projektledaren.** [Tekniskt kontrakt](TECHNICAL-CONTRACT.md) framtaget; ännu inte implementerat eller testat. Produktmål/prioriteringar i [AGENTS.md](../../../AGENTS.md) gäller.

1. Endast `retired` → `expensed` för verifierad fristående direktkostnadsförd utrustning. Aktiverade, gruppkopplade och oklara fall spärras. Ingen ny bokföring, försäljning, utrangering eller avyttring.
2. Obligatorisk orsak, exakt avslutsreferens, aktör, servertid, åtgärdsdatum och före/efterstatus sparas i ny oföränderlig händelse. Originalhistoriken bevaras.
3. Servern återkontrollerar ägare, underlag och belopp. Befintliga behörigheter/skydd återanvänds. Första versionen spärras om fastställda år från anskaffningsåret finns, eftersom registerstatus ingår i historiska checklistunderlag.
4. Befintliga års-/inventarie-/radlås samordnas. Försök och kvitton binds exakt; unika villkor hindrar dubbla händelser. Även avslut versionsbinds så sena gamla anrop inte kan avsluta återaktiverad utrustning. Okänt resultat behåller sparat försök.
5. Utrustningen blir åter valbar enligt befintliga paketregler. Eventuell framtida omklassning kräver separat granskat köp; ändrade gamla köpplaner nekas.
6. Etapp 7:s dialogram, Avbryt-fokus, tangentbord och resultatbesked återanvänds. Dialogen visar datum, orsak, fortsatt direktkostnadsföring och framtida paketpåverkan. Kvitto och återhämtning finns kvar efter toasten.
7. Minsta ändring: en ny migration med händelsetyp, validering/index och avgränsade serverfunktioner; statusförsök, tjänsteanrop och panelvisning. Ingen ny tabell eller ekonomisk beräkning. Raderingslivscykeln ska bevaras.
8. Planerade prov täcker historik, ägarisolering, årslås, samtidighet, sena anrop, omsändning/förlorade svar, paketköp, ekonomisk oförändring, checklistunderlag och dialoger.

Tidigare arbete/bevis bevarade. Endast dokumentation ändrad. Ingen implementation, testkörning, databasändring, commit, push, publicering eller Jira-ändring. Adminflaggan orörd/avstängd enligt tidigare underlag; KAN-127 pausat. **Invänta separat GO.**
