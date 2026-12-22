# KAN-152 – 7A: Admin, läsande inventering och syntetiskt designförslag

Produktmålet och prioriteringarna i AGENTS.md gäller. Etapp 6 är slutgodkänd med PASS. Samma befintliga checkout, branch `codex/KAN-152-invoices`, HEAD `195d6458d6a25a02de44c648b34c230e6d47adc7`. Tidigare godkända produktändringar bevaras okommitterade och opublicerade. Kontrollcenter ingår inte.

[Lokal jämförelse](http://127.0.0.1:3158/): **Befintlig design** / **Designförslag**. Befintlig vy direktimporterar `AdminPanel`. Förslaget är en virtuell presentationskopia med originalets laddnings-/förhandsvisnings-/raderingshandlers. Data, session och HTTP-svar är enbart syntetiska i sidans minne; ingen faktisk administratör är inloggad och inget anrop lämnar webbläsaren. Alla ”raderingar” i provvyn påverkar bara de syntetiska exemplen tills de återställs.

## Inventering och källor

Admin har en vy med följande funktioner:

- Användarlista från profiler, sorterad på företagsnamn. Företagsnamn, e-post, abonnemangstyp, slutdatum och adminmarkering. Laddning och felbesked.
- Torrkörning/raderingsförhandsvisning för ett valt icke-adminkonto. Visar samtliga **33 räknarkategorier** från `adminDeleteDryRun`, inklusive bokföring/journaler, fakturor, moms, inventarier, rapport-/deklarationsunderlag, SIE, låsta år, profiler och Storage-bilagor.
- Permanent radering efter förhandsvisning, Avbryt, väntestatus samt framgångs-/felbesked och omläsning av listan efter framgång. Rollen admin har en inaktiv förhandsvisningsknapp.

Inga separata undersidor, rollredigering eller abonnemangsredigering hittades i denna Adminvy. Abonnemang visas som status. Produktintegration i `page.tsx` visar Admin endast för adminrollen; verklig auktorisering sker separat på serversidan.

Läst `src/components/AdminPanel.tsx` i sin helhet, `src/lib/adminDeleteDryRun.ts`, Admin-integrationen i `src/app/page.tsx` samt relevanta delar av `supabase/functions/delete-user/index.ts`. Återanvänder dialogreferenser från 5B/6B och tidigare underlag i PROJECT_ARCHIVE om KAN-30:s atomiska DB-radering och KAN-137:s verifierade syntetiska radering/restkontroller. AGENTS.md hänvisar dessutom till KAN-127:s kända risk för partiell radering. Historiska serverprov är tidigare evidens inom angiven omfattning, inte färsk verifiering av driftsatt miljö. Ingen livekatalog, kundlista eller administrativ endpoint har lästs/anropats i 7A.

## Designförslag

- Kompakt översikt med lika höga kort för läst användarantal, vanliga konton och skyddade administratörer. Okänd/ej läst lista visas med streck; läsfel skiljs från faktiskt tom lista.
- Fullbreddstabell på desktop med företag/konto, abonnemang, behörighet och enhetliga åtgärdsknappar. Långa företagsnamn/e-postadresser kan läsas utan trunkering. På surfplatta blir raderna kort i två kolumner med gemensamma innehållsrader och linjerade knappar; mobil använder en kolumn med naturliga höjder.
- Svenska abonnemangsstatusar med originalets befintliga statusvillkor. Inaktiv adminknapp får synlig förklaring. **Förhandsgranska radering** är en neutral läsåtgärd; permanent radering är röd och tydligt skild.
- Förhandsvisningen visas i native dialog med 5B/6B:s visuella ram, tydligt målkonto och konsekvenser i punktform. Alla räknare är kvar, i två kolumner på bred skärm och en på mobil; rullning sker inne i dialogen. Rubrik och åtgärder förblir åtkomliga. Avbryt får initialt fokus/Enter-standard; Escape avbryter före raderingsanrop och fokus återgår till utlösaren.
- Förslaget demonstrerar en tydlig väntespärr för Avbryt/Escape efter att raderingen skickats. Det ändrar inte serveranropet eller ger möjlighet att avbryta ett redan skickat anrop. Fel efter raderingsförsök visas också inne i den öppna dialogen. Det är en lokal presentationsvariant, ingen införd produktspärr eller generell dialogmodernisering.

Originalets `loadUsers`, `handleDryRun`, `handleDelete` och `errorMessage` är jämförda exakt oförändrade i prototypen. Typ-/abonnemangsvillkor, adminspärr, räknarnormalisering, begäransfält och befintliga callbacks är kvar. Inga nya roller, RPC:er, raderingssteg eller ekonomiska beräkningar införs.

## Känsliga åtgärder och befintliga gränser

Den lästa Edge-koden verifierar användaren från token och läser anroparens adminroll server-side. Eget konto och mål med adminroll avvisas, målprofilen måste finnas och handlingen kontrolleras. Torrkörningen returnerar antal innan någon Stripe-/Storage-/DB-/Auth-radering utförs.

Vid verklig radering avslutas eventuell Stripe-prenumeration först; ett obekräftat Stripe-avslut stoppar fortsatt radering. Storage tas därefter bort, databasdata raderas via `delete_user_data_atomic`, DB-rester kontrolleras och en ytterligare Storage-svepning görs före Auth-radering sist. Databasdelen är atomisk, men hela förloppet över Stripe, Storage, DB och Auth är inte en gemensam transaktion. Dessa skydd/livscykelgränser får inte försvagas. Inga driftsatta definitioner eller behörigheter har verifierats på nytt eller ändrats.

## Underlag till separat Jira-ärende om användarsäkerhet

Föreslagen titel: **SoloLedger – Säkrare bekräftelse och återkoppling vid permanent användarradering**. Inget Jira-ärende skapat. Samordna hantering av partiella utfall med KAN-127; generell dialogmodernisering är separat.

Konkreta observationer att ta ställning till:

1. **Felklick/oåterkallelighet:** efter torrkörning räcker ett klick på permanent radering. Originalvyn saknar en separat slutbekräftelse med tydliga konsekvenser för bokföring, bilagor, inloggning och eventuell prenumeration. Överväg uttrycklig målbekräftelse och kontroll av aktuellt underlag före förstörande åtgärd.
2. **Avbryt under väntan:** reproducerat med faktisk original-UI/handler och fördröjt syntetiskt svar. Avbryt stänger förhandsvisningen, men redan skickad radering fortsätter och kan därefter ge framgångsbesked. Det är en verifierad UI-begränsning i det syntetiska provet, inte en utförd administrativ åtgärd. Framtida krav bör skilja stängd visning från avbruten operation och hindra missledande avbrytande/dubbla åtgärder under väntan.
3. **Fördröjda förhandsvisningar:** reproducerat syntetiskt. Svar för först valt konto kan ersätta förhandsvisningen för ett senare valt konto när svaren kommer i annan ordning. Vyn identifierar fortfarande sitt eget målkonto; någon radering av fel konto har inte påvisats. Föreslå tydlig laddnings-/mål-/sekvensbindning så att endast aktuell begäran används.
4. **Delvis/oklart utfall:** källan har uttryckligt fel när DB-data tagits bort men Auth-radering misslyckats, och fler delsteg kan redan vara utförda vid andra senare fel. Ett generellt ”Radering misslyckades” betyder därför inte att allt är orört. Framtida återkoppling/återupptagning ska ange vad som faktiskt är gjort, vad som återstår och säker manuell verifiering före ett nytt försök. Ingen sådan återställnings-/återförsöksfunktion implementeras nu.
5. **Saknade räknare:** befintlig normalisering visar saknade fält som noll. Bekräftat i ett uttryckligen syntetiskt felaktigt svar; ingen sådan liveavvikelse har observerats. Framtida granskning bör skilja okänt från verifierat noll och stoppa destruktiv bekräftelse om nödvändigt underlag saknas/förändrats.

Föreslagna acceptanskriterier för det separata ärendet: tydlig och kontobunden slutbekräftelse, säkert Avbryt före anrop, entydig väntestatus, gamla/förändrade underlag kan inte användas, okända antal blir inte falskt noll, partiellt utfall ger konkret fortsatt hantering och bevarad spårbarhet, samt bibehållna serverbaserade roll-/eget-konto-/admin-/livscykelkontroller. Säkerhetsändringar, serverprotokoll och faktisk raderingsverifiering kräver eget GO och relevant riskbaserad verifiering.

## Riktade resultat och avgränsning

PASS inom syntetisk designomfattning:

- Befintlig/föreslagen vy vid **320/390/768/1024/1440 px**, alla statusvarianter och alla 33 räknarkategorier. Översiktskortens symmetri, mobil utan vågrät överflytning samt dialogens innehåll/rullning kontrollerade. Slutlig surfplattelayout vid 768/900 px har lika korthöjd och linjerade åtgärdsknappar.
- Avbryt/Enter/Escape ger noll simulerade raderingsanrop, Tab/Shift+Tab hålls inom dialogen och fokus återgår. Adminmålets knapp är spärrad med förklaring.
- Simulerad framgång och uppdaterad lista; läsfel, tom/laddande lista, saknad session, servernekat svar, förhandsvisningsfel, raderingsfel, partiellt utfall och väntespärr. Fel är synliga även inne i dialogen. Okänd lista efter läsfel presenteras inte som verifierat noll.
- De avgränsade observationerna ovan är reproducerade med originalhandler och syntetisk transport. Detta är inte ett nytt server-/RLS-/Stripe-/Storage-/DB-/Auth-prov. Ingen sådan faktisk operation körd.
- Lokal typkontroll av den virtuella Admin-komponenten/dialogen PASS. Produktdiffen för `src`, `scripts`, `tests`, `supabase`, `package.json` och `package-lock.json` exakt oförändrad mot före 7A. Inga externa browseranrop eller browserfel i godkända prov, ingen browserlagring. CSP `connect-src 'none'`, strikt syntetisk fetch-adapter och spärrad XHR/WebSocket. Server endast `127.0.0.1`.

En lokal provselektor avgränsades till framgångsbeskedet för att skilja det från samtidig laddningsstatus; inga funktionskrav sänktes. Tidigare relevanta resultat återanvänds; ingen full regression eller ny full produkt-TypeScript/lintkörning. Etapp 6:s accepterade begränsningar är oförändrade.

Endast git-ignorerad `coverage/kan152-admin/` och denna dokumentation/projektstatus ändrade. Kvitton: `verification.json`, `final-verification.json`, före-diff och skärmbilder i samma katalog. Bygg: `node coverage/kan152-admin/build.mjs --build-only`; start: `node coverage/kan152-admin/build.mjs` på `127.0.0.1:3158`. Befintliga förhandsvisningar på 3152/3155/3156/3157 är bevarade. Inga produktfiler eller beroenden ändrade.

Ingen verklig kunddata, faktisk administrativ åtgärd, databasändring, kandidataktivering, permanent integritetsreferens, full regression, commit, push, deployment, Jira-ändring eller publicering. KAN-124 och Kontrollcenter orörda. **Inväntar produktägarens visuella acceptans och separat GO före produktimplementation.**
