# KAN-153 2A – lokalt säkrare beslutsunderlag vid Admin-radering

Produktmålet och prioriteringarna i [AGENTS.md](../../../AGENTS.md) gäller: tillförlitlig bokföring för Jessika år efter år; korrekthet, historik och användarisolering först. **Osäker → SoloLedger gissar inte.**

## Leveransstatus

**PASS för den avgränsade lokala klientdelen; PARTIAL för fullständig bindning mellan granskning och radering.** Ingen serverändring är implementerad eller godkänd. KAN-127 förblir pausat. Ingen produktägaracceptans av denna kandidat är ännu genomförd.

- Branch: `codex/KAN-153-admin-delete-safety`, skapad från godkänd HEAD `e714b5bab647080ae79597deb29ac45347efef02`. HEAD är oförändrad; allt arbete är okommitterat.
- Tidigare brancher och de 232 avsiktligt ospårade KAN-152-provartefakterna bevarade. Ingen worktree skapad/raderad; inget nytt skydd mot appens automatiska worktree-rensning påstås.
- KAN-153 1A/1B är godkända enligt projektledarens GO i sessionen. Ingen Jira-mutation ingår.

## Ändring

- Sekvensbindning gör att endast senaste valets svar/fel kan påverka förhandsvisningen. Avbryt och unmount ogiltigförklarar tidigare svar/callbacks.
- Svar måste ange lyckad dry-run, rätt konto-ID och exakt e-post från vald rad samt känt Stripe-abonnemangstillstånd. Förhandsvisningen binds också till inloggad aktör; förändrad session stoppar bekräftelsen.
- Samtliga 33 räknarkategorier/etiketter behålls. Endast egna fält med ändliga, säkra heltal >= 0 accepteras. Saknat/ogiltigt värde är `null`, visas som **Okänt** och spärrar radering. Verifierat noll förblir noll.
- Underlaget gäller högst två minuter från kontrollanropets start och ogiltigförklaras när sidan blir dold före bekräftelsen. Det är en konservativ klientregel, ingen servergaranti. Uppdatera förhandsvisning öppnar för ny granskning.
- Slutlig bekräftelse tar en synkron väntespärr före första await. Ny dry-run jämför identitet, alla 33 antal och Stripe-flagga. Förändring uppdaterar underlaget, skickar inget delete och kräver en ny avsiktlig bekräftelse. Ofullständig kontroll spärrar. Utgången tid och aktuell session kontrolleras igen direkt före delete.
- Väntestatus skiljer **kontrollerar underlaget** från **radering skickad/pågår**. Avbryt-fokus, fokusretur, Tab/Escape-skydd och designkomponent/CSS bevaras.
- Framgång kräver uttryckligt success/action samt matchande konto-ID/e-post. Fel, felaktigt svar och nätverksfel efter skickat delete beskrivs som obekräftat/kan vara delvis genomfört. Målet spärras mot nytt försök i den öppna panelen, även efter stängd/återöppnad dialog. Ingen automatisk omkörning eller återställning införs.

## Kvarstående servergräns – separat GO behövs

Befintligt lokalt Edge-kontrakt accepterar `action` och `userId`; delete skickar inget förväntat versions-/räknarunderlag. Dry-run och delete är separata anrop, och räknarna är inte en gemensam atomär ögonblicksbild. Nya ändringar efter sista läsningen kan därför inte stoppas säkert av klienten. Oförändrade antal bevisar inte heller identiskt innehåll; Stripe-flaggan identifierar inte ett visst abonnemang.

Fullständigt skydd behöver ett serververifierat granskningsunderlag och en uttrycklig kontroll under raderingens relevanta lås/samtidighetsgräns innan irreversibla delsteg tillåts. Exakt utformning kräver separat analys av aktuellt live-kontrakt, samtidiga skrivningar/uppladdningar och rättigheter. Den här uppgiften har inte inspekterat eller ändrat live Edge/RPC/RLS.

Spärren efter oklart utfall är endast i panelens minne och överlever inte sidomladdning/remount. Beständig status, verifiering och säker återupptagning över Stripe/Storage/DB/Auth hör till den separata livscykelfrågan KAN-127. Den får inte anses löst av ny dry-run eller omkastad raderingsordning.

## Verifiering

- `node scripts/test-admin-delete-dry-run.ts`: PASS, inklusive saknade/ogiltiga tal, verifierat noll och ärvda fält.
- `node scripts/test-admin-delete-safety.mjs`: PASS, 13 grupper: omvända/sena svar och målbyte; fel identitet/svar; ogiltiga räknare; ändrade antal/Stripe-flagga och gamla callbacks; ofullständig slutkontroll; utgången tid; dold sida; ändrad aktör; fel/partiella/nätverks-/JSON-/felmålssvar; återöppning efter oklart utfall; saknad session/nekad behörighet; 320/768/1440, Enter/Avbryt/Escape/Tab/fokus/dubbelbekräftelse; bevarade serverkontroller i källan och noll externa browseranrop/fel.
- Befintligt `node scripts/test-admin-presentation.mjs`: PASS på 320/768/1024/1440, 33 etiketter, väntespärrar, tangentbord, fokus, sent svar under radering och gammal callback efter unmount. Testets väntan har anpassats till obligatorisk extra dry-run; felprov kräver nu spärrat omförsök. Första körningen behövde denna väntjustering; slutlig körning PASS.
- `npx tsc --noEmit --incremental false`: PASS. Riktad ESLint för båda produktfilerna: PASS. `git diff --check`: PASS.
- Browserprov körs med befintlig lokalt installerad Playwright-browser utanför sandboxen och ersatt transport. Första sandboxförsöket hittade inte browsern; inget browserprov startades då. Inga verkliga administrativa anrop gjordes.
- Serverbehörigheter är endast kontrollerade i oförändrad lokal källkod (verifierad användare, adminroll, eget-konto-spärr, adminmålsspärr). Ingen ny hosted Auth/RLS-/raderingsverifiering påstås.
- Full regression/build har inte körts. Ordinarie integritetskontroll PASS före ändring och avvisar nu kandidaten som väntat. Permanent referens, verifierarkod, migrationslås och tomt godkännanderegister är oförändrade. Inget kandidatgodkännande har skapats; detta är ingen full produktregressions-PASS eller In Review-flytt.

Slutbevis: `coverage/kan153-admin/2026-12-22T14-27-30-821Z/result.json` och skärmbilder; tidigare riktade prov är bevarade. Äldre Admin-provet skriver till separat `coverage/kan153-admin/legacy-presentation/`. Tidigare KAN-152-underlag skrivs inte över. Preview-servern verifierad med HTTP 200, KAN-153-innehåll och CSP `connect-src 'none'` på `127.0.0.1:3163`.

## Ändrade filer

- Produkt: `src/components/AdminPanel.tsx`, `src/lib/adminDeleteDryRun.ts`.
- Prov/preview: `scripts/admin-presentation-harness.mjs`, `scripts/test-admin-delete-dry-run.ts`, `scripts/test-admin-presentation.mjs`, `tests/fixtures/adminPresentation.mjs`; nya `tests/fixtures/adminDeleteSafety.mjs`, `scripts/test-admin-delete-safety.mjs`, `scripts/preview-admin-delete-safety.mjs`.
- Dokumentation: denna rapport och `PROJECT_STATE.md`.

## Lokal visuell granskning och nästa beslut

[Syntetisk lokal förhandsgranskning](http://127.0.0.1:3163/). Faktisk Admin-komponent och CSS; alla sessioner/listor/HTTP-svar simuleras i minnet. CSP blockerar externa anslutningar. Prova normalt flöde, **Saknade räknare**, **Delvis genomförd radering**, Avbryt/Enter/Escape och vänteläget. Sidan kan inte påverka verkliga konton.

Startkommando: `node scripts/preview-admin-delete-safety.mjs` på enbart `127.0.0.1:3163`. Inga nya beroenden eller miljöfiler.

Nästa steg: projektledargranskning och produktägarens visuella acceptans, därefter separat GO för fortsatt kandidatverifiering/commit eller serveranalys. Ingen commit, push, deployment, databas-/Stripe-/Storage-/Auth-ändring eller Jira-ändring har genomförts. Staging, Production och Kontrollcenter orörda.
