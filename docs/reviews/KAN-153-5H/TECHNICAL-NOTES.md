# KAN-153 5H – verifierad lokal implementation

5G:s godkända kontrakt har implementerats enbart för periodisering. [Produktmål, status och visuella prov](README.md), [5E-kontraktet](../KAN-153-5E/TECHNICAL-CONTRACT.md) och [5F.1-referensen](../KAN-153-5F/5F1.md) återanvänds.

## Identitet och bevarande

Branch `codex/KAN-153-admin-delete-safety`, HEAD `e714b5bab647080ae79597deb29ac45347efef02`, allt fortsatt okommitterat. Endast `C:/Users/Familjedator/Desktop/Sololedger-NY`. Startkopior/status finns i `coverage/kan153-5H/start/`. Tidigare 37 ändrade spårade filer och övrigt underlag bevaras; ingen worktree/databas/kohort har raderats eller återställts.

Enda DB-mål: `sololedger_kan153_5d_20261223_9eb8acbc`, PostgreSQL 17/postgres, `127.0.0.1:5432`, OID `111848`. Markör `KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d`. Varje skrivanslutning kontrollerar identitet, markör och frånvaro av främmande server/prenumeration. Nya syntetiska 5H-kohorter bevaras. Första previewversionen ärvde 5F:s syntetiska e-postprefix; bevarandekontrollen undantar bara nytillkomna syntetiska ägare och behåller den sparade listan över alla ursprungliga ägare. Slutlig preview använder prefix 5h.

## SQL och återhämtning

Ny migration `20261224103112_kan153_periodized_booking_review.sql`, skapad med officiella CLI. SHA256 `7707f8af2435b66294cbfd013c15f3571f244669aa6fbf6a4556ddeb96769ce4`. Installerad endast i 5D efter rollback-validering. Befintliga migreringar är orörda. Lokal applikation följer 5E:s isolerade SQL-flöde; detta är ingen hosted CLI-release eller styrkt hosted migrationsparitet.

- `preview_periodized_booking(jsonb)` är STABLE, ägarfiltrerad och skrivfri. Privat IMMUTABLE/SECURITY INVOKER `periodized_booking_plan_v1(jsonb,jsonb)` delas med bekräftelsen. Befintliga rena moms-/inventarie-/försäljningsvaliderare återanvänds utan vanlig bokförings journalformler.
- `periodized-review-v1`: exakt input, normaliserade datum/uppgifter, ägarkontext/kategori/profil, båda årsstatusarna/senast låst år, relevanta momsperioders identitet/status, serverbelopp och två separata journalplaner/totalsummor. Servern ger BAS-nummer; befintlig BAS-hjälp ger presentationsnamn. Formulärdatum och första faktiska bokföringsdatum skiljs tydligt åt.
- Årsgränslås → ägar-/nyckellås/kvitto → kategori/profil → momsmånad → periodrader. Efter låsväntan läses kontexten om och hela planen jämförs före nummer. READ COMMITTED-skyddet kvarstår. Befintlig momsrelevans vid decemberkonteringen och årsskydden för båda datumen behålls.
- Journalrader skrivs från serverplanen. Båda transaktionerna, numren, journalerna, bilagehistoriken och framgångskvittot hör till samma atomiska transaktion. Befintliga transaktionskällor, grupp-/vändningsmarkörer, belopp, datum, journalbeskrivningar och eftervalidering bevaras.
- Befintligt privat kvitto-CHECK utökas enbart för exakt bundna periodiseringsavslag. Avslagskvittot skrivs efter ekonomisk rollback under kvarhållet nyckellås. Användare, nyckel och hela requesten måste matcha. Sena omförsök kan inte återöppna en avslutad nyckel. Osäkra transport-/låsfel återupptar samma försök.
- Gamla underlag, sparade försök och protokoll 1 stöds utan injicerade granskningsfält. Versionsmärkt underlag får ingen legacy-fallback. Ingen ny tabell, datalivscykel, transaktionskälla eller generell bokningsmotor. Befintlig raderingsgräns för samma privata kvittotabell återanvänds.
- En befintlig RPC ändras; andra befintliga funktioner och deras ACL är verifierat identiska. PUBLIC/anon saknar EXECUTE på preview; endast authenticated/service_role får direkt åtkomst. Den privata hjälparen saknar app-/PUBLIC-grants. KAN-145:s indragningar och befintliga triggers lämnas orörda.

Klient: ny `periodizedBookingReview.ts`, `usePeriodizedBookingReview.ts` och `PeriodizedBookingReview.tsx`; små ändringar i page, TransactionForm, accountingService och standardBookingAttempt. Samma 5F.1-dialogutseende/knappplacering, strikt kontraktskontroll, profil-/File-/kontextbindning, sen-svarsspärr, fliklås, kvotkontroll för två verifikationer, beständig återhämtning och central status. Den vanliga granskningskomponenten/hooken/kontraktsfilen är byteidentiska med sessionsstart.

## Ekonomisk integrationsyta och verifiering

Journaler/metadata/skrivväg är jämförda mot föreunderlaget. Moms/VAT-dashboard, NE/resultat/balans och dashboard jämförs för 2026–2028 med befintliga beräkningsmoduler. Betalning sker bara genom befintlig kategoris kreditkonto; inga kundfordrings-/faktura-/betalningskällor tillkommer. Gruppbunden rättelse och låsta år verifieras riktat. SIE-kod och dess käll-/datumunderlag är oförändrade; separat full SIE-exportkedja eller årsbokslutskedja har inte nykörts. Befintliga bevis återanvänds där dessa ytor är oförändrade. Före framtida Staging/Production krävs godkänd exakt kandidat och en representativ kontroll av journal, moms, NE, dashboard samt relevant rättelse/årsskifte; inga fakturaflöden införs här.

Bevis under `coverage/kan153-5H/`:

| Kontroll | Bevis |
|---|---|
| 40 före-referenser, bokningar alltid rollback | `reference-5a661c6f-c747-446e-ba33-6c5ff2883771/baseline.json` |
| Reproducerbar omkörning före ändring | `reference-7365437a-1276-4467-876d-eba20d5579fd/baseline.json` |
| 40/40 identiska legacyutfall efter migration, inklusive rapporter | `reference-2fcb1de6-2152-4cbb-9c2f-d9e1a4179d26/baseline.json` |
| Definitioner/ACL, dataföreunderlag | `prepare-e8d705e6-2fff-46d1-a004-c237718ebd01/` |
| DDL rollback / lokal installation | `da663397-fe81-4a4e-8c56-ca7b66401a4a/result.json` / `0ca5e9f3-3b38-4e2a-85ff-2f93b854a507/result.json` |
| 40 READ ONLY-fall utan ändrade rader/fysiska sekvenser/Auth-/Storageantal; granskade journaler likvärdiga; 18 ändringar/manipulationer; nio verkliga låsväntningar; rollback i andra konteringen; replay/isolation/grants | `review-ea5d9540-d563-4414-a785-53010712b9c7/result.json` och delbevis |
| Gruppbunden rättelse, låst vändningsår, fem felbundna kvitton och databevarande | `integration-e20aafdf-9e00-4f36-94b0-1e9b17e489a8/result.json` |
| Fem klient-/presentationsgrupper; fem befintliga ordinary-grupper också PASS | `contract-42150d56-8c77-44b1-b18d-75d0ff6ee1cd/result.json`; ordinary: `coverage/kan153-5F/model-0d0c9a98-13e4-4e7f-a142-8763937cd0d6/result.json` |
| Elva browsergrupper, 1440/390 px: fil/form/periodbevarande, ändrat underlag, dubbelklick, två flikar, legacy, omladdning/förlorat svar, användarbyte/sena svar; noll browserfel/externa anrop | `browser-4f6d6d07-e824-4436-88fd-37881346c68a/result.json` |
| Slutvy: ordinary-skrivning och momsfri periodisering efter ändrad framtidsmånad | `final-701e2431-a1f9-45c9-93bb-10dd4763f2ae/result.json` |
| Inga nya lintanmärkningar mot start; tre nya moduler rena | `check-9154a847-5658-460a-87a0-59cc747fdf53/result.json` |
| Alla tidigare publika rader oförändrade i 34 tabeller; vanlig granskning/5E-migration orörda | `preservation-b10fc643-b07b-44d4-a502-df4c6d3392a0/result.json` |

`npm run typecheck` PASS på slutlig produktkod. Ingen full regression/build. Tidiga nya fixtureförväntningar rättades (deklarationsdatum, momsprofil, READ ONLY-replay och periodiserbar kategori); inga ekonomiska avvikelser konstaterades. Genererad migrationsdraft behövde rättas före installation efter SQL-syntaxfel i rollback-valideringen. Avbrutna underlag bevaras. Äldre installationskvittons ärvda fält `authCountUnchanged:true` var inte separat mätt och ska inte användas som bevis; själva migrationen har ingen Auth-DML. Browserkvittots ärvda etikett ”unchanged 5E functions” avser ordinary: periodiseringen kör verklig 5H-SQL, styrkt av RPC-händelser och DB-prov. Verktygens etiketter har rättats för framtida körningar; äldre bevis skrivs inte över.

## Provvy och återupptagning

Slutlig vy: [http://127.0.0.1:3173/](http://127.0.0.1:3173/), artefakt `preview-a04830a1-c736-41d8-9980-a54fe0d5f695/`. Verkligt/simulerat enligt README. Servern begränsar Host/Origin/nonce och tillåtna RPC:er. Ingen extern Auth/PostgREST/Storage HTTP-tjänst, verkliga bilagebytes, hosted rollparitet eller OS/servercrash verifieras.

```powershell
$env:SOLOLEDGER_KAN153_5D_GO='isolated-synthetic'
$env:SOLOLEDGER_KAN153_5D_MANIFEST='coverage/kan153-5D/9eb8acbc-97ac-4832-bf56-fbae9ad00e6d/identity.json'
$env:SOLOLEDGER_KAN153_5H_GO='periodized-review-implementation'
node scripts/preview-periodized-review.mjs
```

Starta inte en andra server på samma port. Varje omstart skapar en ny syntetisk kohort och bevarar tidigare. Kör inte förberedelse-/installationsverktyget igen på migrerad DB. Referensverktygets `--compare` återanvänder angiven bevarad kohort; utan argument skapas nya. Alla syntetiska uppgifter och bevis bevaras. Befintlig passfil används av PostgreSQL-klienten; innehållet läses/kopieras/hashas aldrig.

Ingen commit/push, Jira, Staging/Production, delad roll/serverinställning eller deployment ändrad. Admin inte aktiverad och KAN-127 pausat. Nästa steg är Pontus visuella acceptans och separat GO. Detta är inte en publicerad release eller full hosted acceptans.
