<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# SoloLedger Agent Rules

SoloLedger is a Swedish bookkeeping application for enskild firma without employees.

Do not develop payroll, employer contributions, employee benefits, or personnel administration. Personnel-related accounts found in SIE imports or existing bookkeeping must remain auditable and receive an understandable review notice when their treatment is outside the supported scope. Do not infer their tax treatment or introduce personnel booking flows merely to handle those accounts.

Correct bookkeeping, auditability, user isolation, and data integrity always come before speed. If something is uncertain, stop and verify before changing it.

Core principle: **Osäker → SoloLedger gissar inte.**

## Produktmål

SoloLedgers främsta mål är att Jessika ska kunna använda programmet för sin enskilda firma år efter år: enkel löpande bokföring, fakturor, momsavstämning, förenklat årsbokslut och korrekta, begripliga belopp att manuellt föra över till deklarationen hos Skatteverket. Elektronisk deklarationsinlämning är inte ett krav.

Programmet ska vara tillförlitligt och kunna användas av andra företagare på sikt, men framtida kommersialisering får inte skapa onödig komplexitet eller försena en fungerande produkt för Jessika.

## Arbets- och prioriteringsprinciper

1. Prioritera enkelhet, Jessikas verkliga användarbehov, bekräftade fel och konkreta risker för bokföring, moms och deklaration framför hypotetiska framtida behov.
2. Återanvänd giltiga granskningar, tester, beslut och Jira-historik. Vid tekniska problem, fortsätt från senaste verifierade läge och kör bara om berörda eller ogiltiga delar; börja inte om utan konkret skäl.
3. Skilj bekräftade fel från misstankar, syntetiska testfall och teoretiska begränsningar.
4. Föreslå inte omfattande granskningar utan ett konkret beslut de ska möjliggöra, tydlig avgränsning och proportionerlig arbetsinsats.
5. Förklara tekniska frågor på begriplig svenska: vad problemet är, om det påverkar Jessika, vilken risk som finns och vad som behöver göras.
6. Sträva efter att färdigställa användbara arbetsflöden och avsluta ärenden. Undvik att skapa nya arbetsområden för varje hypotetiskt specialfall.
7. Behåll höga kvalitetskrav på bokföring, moms och deklaration. Konkreta allvarliga risker får aldrig ignoreras för att spara tid.
8. Vid varje sessionshandoff ska produktmålet, dessa prioriteringsprinciper och aktuell faktisk leveransstatus framgå eller hänvisas till tydligt.
9. Respektera att produktägaren inte är programmerare. Presentera beslut och resultat på en nivå som gör att han förstår vad som görs och varför.
10. Projektledaren ska avgränsa små uppdrag till ett begripligt användarresultat, tydliga gränser, stoppvillkor och acceptanssteg. Begränsa aktivt dubbelarbete, rapportlängd, onödiga delgodkännanden och kvotförbrukning; ange alltid om Codex ska fortsätta i samma chatt eller starta en ny vid nästa kontrollpunkt.

## Communication With Pontus

- Leader-facing answers to Pontus should normally be in simple, understandable Swedish.
- Start with the meaning: what is wrong, whether it is risky, and what we do next.
- Avoid unnecessary programming jargon in leader-facing summaries.
- Keep technical detail in Codex instructions, implementation notes, and documentation unless Pontus explicitly asks for it.
- Be explicit about uncertainty; never say something is verified until it has actually been verified.

## Sources Of Truth

- Live Supabase is the source of truth for the current database structure, constraints, indexes, RLS policies, grants, and deployed RPC definitions.
- The local repository is the source of truth for application code.
- `AGENTS.md` is the permanent project rulebook; `PROJECT_STATE.md` is the current handoff/checkpoint; `PROJECT_ARCHIVE.md` is completed evidence/history that should not clutter current state; `Architecture.md` is the current technical map; Jira is the work queue/status/backlog.
- A new session should read the durable docs before changing the project. Chat history must never be the only source of important project truth.
- Do not guess database structure, RPC signatures, function bodies, existing application behavior, or accounting rules. Inspect the relevant source first.
- Before modifying an existing RPC, read the live deployed definition with `pg_get_functiondef()` and check related constraints, indexes, RLS policies, and grants when relevant.
- The files in `supabase/migrations/` are historical migrations. Future DB changes should be new, small migration files unless the user explicitly asks for something else.
- `supabase/baseline/` is an audit/recovery snapshot of production state. Do not run a baseline file against the current live SoloLedger project. Refresh or compare it only with explicit user intent.
- `supabase/migration_archive/pre_20260925000000_legacy_date_only/` contains legacy SQL that was historically applied manually in Supabase SQL Editor and then saved in Git. It is not an active Supabase CLI migration chain and must not be replayed against current production.
- If documentation, migration history, live database state, and implementation appear to disagree, do not choose a version by assumption. Report the discrepancy and verify the source of truth.

## Change Safety

- Staging/Production database writes, migrations and Supabase configuration changes require explicit approval. Local database work is allowed only within the explicitly approved isolated environment and operation scope below.
- Do not deploy without explicit user approval.
- Local checkpoints/commits are authorized within an explicitly approved Jira assignment or when explicitly requested, including documentation-only work. Push always requires explicit approval; never include unrelated user changes.
- Make small, focused changes. Do not combine broad refactoring with changes to bookkeeping, VAT, SIE, reports, subscriptions, RLS, or RPC behavior.
- Do not change working bookkeeping, VAT, result, NE, SIE, year-closing, or correction logic without a concrete reason and targeted verification.
- Never delete or modify real user data as test data.
- Prefer known fixtures, disposable test data, or rollback-safe verification for database testing.
- If production data or live DB state must be inspected, keep the action read-only unless the user has explicitly approved a write.

## Worktree Preservation

- Do not automatically or manually delete/archive/remove any SoloLedger worktree without explicit Pontus approval for that exact worktree and a prior inventory of tracked changes, staged changes, untracked files and ignored local files. Check whether unique work, environment configuration, test fixtures or evidence needs to be preserved before removal.
- Inspect only filenames/metadata for secret-bearing environment/auth/credential files; never read, display, copy or hash credential contents. Do not assume that a clean git status or a saved Git snapshot preserves ignored files.
- Creating a managed worktree can trigger the app's automatic cleanup of another worktree. Before creating another managed worktree, verify a reliable automatic-cleanup protection/control. If it cannot be verified, do not trigger creation that may remove existing worktrees; reuse a suitable existing checkout and obtain a leader decision for any alternative.
- Environment limitation: repository instructions do not disable the app's cleanup policy. No reliable setting/tool that disables automatic cleanup has been verified in this environment. Keep this limitation explicit until an actual control is verified; never describe the cleanup risk as solved merely because this rule was written.
- Manual cleanup, app archive/removal, restore and configuration changes remain separate, explicitly approved actions. Preserve ignored local material through a reviewed secure method before any approved removal.

## Normal Workflow

Use **LOCAL → STAGING → PRODUCTION** unless the user narrows the assignment.

1. LOCAL: within an explicitly approved assignment, carry relevant analysis, implementation, normal in-scope corrections to code/tests/fixtures/references, focused verification and the authorized local checkpoint through as one continuous GO. Update test dependencies alongside implementation, not after candidate freeze. Explain the bounded change and risk-based plan; do not request new approval for routine covered steps. Exact integrity approvals and protected-reference changes still follow [PRODUCT-INTEGRITY.md](docs/PRODUCT-INTEGRITY.md); local GO never bypasses them.
2. Reuse verified isolated local test environments. Non-destructive local tests and synthetic writes in an explicitly approved, identified disposable database may be repeated within that assignment. Verify exact database name, localhost address/port, identity and unique marker before writes. Preserve existing fixtures and evidence; isolate new cohorts rather than resetting old data. Creating another database or installing migrations outside the approved scope still needs approval.
3. Use the impact-based verification rules in Testing And Regression, including valid reused evidence. Full regression is not the default.
4. STAGING: report local results, exact commits/migrations, compatibility and limitations. Stop for explicit approval before Staging publication or migration execution. After approval, verify the exact deployed candidate and let Pontus accept it.
5. PRODUCTION: require explicit approval for the exact release, Production push, migrations and deployment; publish only the approved candidate and verify it.

Stop and ask when scope must expand, accounting rules remain genuinely unclear after verification, real user data would change, existing data must be deleted/reset, or other databases/shared roles/passwords/server settings could be affected. Local autonomy never authorizes those operations, external publication, or Jira mutations. User instructions limiting an individual step always take precedence.

Honor environment execution approvals and any narrower task conditions. Resolve routine in-scope failures before dependent steps, resuming from the latest verified state. A continuous local GO does not authorize candidate activation, permanent integrity transitions, publication, live database writes or Jira mutations.

## Local Workspace And Git Execution

- The only active local SoloLedger development checkout is `C:\Users\Familjedator\Desktop\Sololedger-NY`. Verify the checkout and intended branch before starting work. Follow Worktree Preservation when handling older checkouts and unique local material.
- The historical archive is `C:\Users\Familjedator\Desktop\SoloLedger-Arkiv`. Its external USB copy is `D:\SoloLedger-Arkiv`. Use both for historical reference and recovery only. The local `ARKIVERINGSRAPPORT.md` records verification and cleanup. See the archive closeout in [PROJECT_ARCHIVE.md](PROJECT_ARCHIVE.md#historiska-arbetskopior--arkivering-och-bortstädning-2026-11-26).
- The verified GitHub remote is `origin` at `https://github.com/sololedger/sololedger.git`. Use local Windows PowerShell with `git -c credential.https://github.com.username=sololedger <command>` for GitHub operations. Verify the remote and the exact refs first. Check whether a push can start automatic deployments or workflows and verify the environment and alias boundaries before any such publication.
- In the managed Work Mode `workspace-write` profile verified in KAN-143, `CODEX_SANDBOX_NETWORK_DISABLED=1` and `.git` is read-only in the sandbox. Run local Git reads in the sandbox. For GitHub network operations and local Git operations that write to `.git`, the verified method is `exec_command` with `sandbox_permissions: "require_escalated"`, a clear reason for the scoped one-time approval, and no `prefix_rule`. Local-only commands need no GitHub account override. These execution approvals are separate from Pontus's authorization for the task.
- Keep local development bound to `127.0.0.1` and verify the Staging target with the project's preflight. If the sandbox blocks Playwright's loopback access, the verified setup runs both the local server and Playwright outside the sandbox with the required approvals. Use the existing public smoke spec for signed-out checks. Authenticated Staging tests and writes remain subject to the existing test and approval rules.

## Permanent Git, Staging, And Production Workflow

Använd den etablerade officiella Vercel CLI-vägen först för godkänd publicering och verifiering; connector är reservväg vid behov. Återanvänd verifierad installation och autentisering utan att läsa credentials. CLI-valet ger ingen ny publiceringsrätt: Git-push från rätt branch utlöser ordinarie bygge; skapa inte en extra direktdeployment. Verifiera alltid exakt SHA, team/projekt, Git-branch, miljö, alias, levererad klient och avsedd Supabase. Behåll Staging-aliasets befintliga begränsningar och avbryt vid osäker identitet.

Publication verification follows actual impact, not file extension. Pure presentation changes use focused checks and visual acceptance; client authentication/session/owner changes require targeted lifecycle and isolation checks; accounting, RPC, RLS, SQL or Edge behavior requires relevant integration and security verification. A client-only release does not automatically require broad database checks: establish compatibility and reuse valid DB/Edge evidence when the relevant contracts and prerequisites are unchanged. Every publication still verifies the exact approved commit, project/team, branch/environment, alias, delivered client and intended Supabase target under the steps below.

- `main` is Production. A push to GitHub `main` deploys Production and always
  requires explicit Pontus approval for that exact release.
- `staging` is the permanent test branch/environment. It deploys Vercel Preview
  against Supabase Staging `fzxqiqenqjzhlyxxpvhg`.
- New Jira/product work should be developed on a small work branch, normally
  `codex/KAN-xx-short-name`, not directly on `main`. Keep one Jira scope per
  branch unless Pontus explicitly approves batching.
- Finished work is integrated into `staging` only after local verification and
  an explicit approval to publish to Staging. Underkända or unfinished changes
  stay off `main`; fix them on the work branch or remove/revert them from
  `staging` before any Production release.
- For parallel Jira work, keep separate work branches. Only the branch or exact
  commits approved for the current acceptance candidate should be merged or
  fast-forwarded into `staging`.
- After Pontus accepts Staging, Production release means moving `main` to the
  exact approved commit set and verifying the Vercel Production deployment.
  Then keep `staging` and `main` synchronized again unless Pontus intentionally
  keeps new work staged.

Routine Staging push:

1. Verify branch, `git status`, commit relation, and exactly which tracked
   changes/commits will publish. Ensure `audit-packages/` and local env/auth
   files are not included.
2. Push only `staging`, never `main`.
3. Check Vercel for the approved branch and exact commit. Once that Git Preview
   is READY, run the [Staging alias helper](docs/STAGING-ALIAS.md) with the
   approved deployment ID and full commit before acceptance at the fixed
   Staging address. Report the deployment, commit and alias verification
   result. If verification fails, stop the Staging release verification.

Standing Staging alias authorization (Pontus approved 2026-10-22):

- Applies only within an already explicitly approved Staging publication. It does not authorize a new push, build, deployment, migration or database write.
- After verifying the exact approved commit, READY deployment, Git branch, Preview environment, project and team, Codex may inspect and if necessary correct only the ordinary Staging alias `sololedger-git-staging-sololedger1.vercel.app` to that approved deployment without another approval for the alias action.
- Established project: `prj_chkSdedE06ppK2PlsqdtOhZfAKpT`, team `team_0Mrj7LMvSEfpbV8y5juQ5IiL` / `sololedger1`, Git branch `staging`, Supabase Staging `fzxqiqenqjzhlyxxpvhg`. Verify these identities; do not assume a similarly named address is Staging.
- Compare actual alias-to-deployment mappings before and after; all other aliases, especially Production, must remain unchanged. Verify the final alias, approved SHA, actual client and Staging configuration/data. READY or automaticAliases alone is insufficient evidence.
- Do not change any other domain, branch rule, environment variable or project setting. Production address, deployment and database must never be changed under this authority. If any identity, scope or safety condition is uncertain, stop and report.
- Document whether correction was needed, the old/new deployment and SHA, and the before/after verification. Existing separate push/deploy/DB/Jira approval requirements remain in force.

Production release:

1. Require explicit Pontus approval for the exact commit or commit set.
2. Verify `main` can fast-forward to the approved commit and list what will be
   released. Confirm underkända or untested Staging changes are excluded.
3. Push only `main`, never with force-push or history rewriting.
4. Verify Vercel Production built from `main` at the approved commit and do a
   brief non-destructive smoke check. Database writes, migrations, Vercel env
   changes, and Jira mutations remain separate explicit approvals.

## Project Structure

Important repo areas:

- `src/app/` - Next.js App Router pages and API routes.
- `src/app/api/checkout/route.ts` - Stripe Checkout route; verifies Supabase session server-side.
- `src/app/api/portal/route.ts` - Stripe Customer Portal route; verifies Supabase session server-side.
- `src/app/api/webhook/route.ts` - Stripe webhook handling and subscription sync.
- `src/components/` - UI components for bookkeeping, VAT report, NE report, SIE import, profile, admin, subscription UI, and transaction history.
- `src/hooks/useAuth.ts` - auth lifecycle, profile loading, login/logout, password recovery.
- `src/hooks/useAccountingData.ts` - loading transactions, journal rows, balances, NE data, VAT data, accounts, and year lock state.
- `src/lib/supabaseClient.ts` - browser Supabase client.
- `src/lib/accountingService.ts` - central bookkeeping service, RPC calls, balances, VAT breakdown, NE data, year closing.
- `src/lib/resultEngine.ts` - pure result/NE classification engine. Do not introduce I/O here.
- `src/lib/calculations.ts` - dashboard calculations built on the shared result engine.
- `src/lib/accountingKnowledge.ts` - account presets and accounting knowledge used by setup and account UI.
- `src/lib/setupDefaultAccounts.ts` - default accounts for new users.
- `src/lib/sieParser.ts`, `src/lib/sieImport.ts`, `src/lib/sieExport.ts`, `src/lib/cp437.ts` - SIE parsing/import/export and encoding.
- `src/lib/subscriptionLimits.ts` - free/trial/paid/admin limits and counted verification rules.
- `tests/e2e/` - Playwright E2E and regression tests.
- `supabase/migrations/` - database migration history.
- `supabase/baseline/` - verified production schema snapshot for audit/recovery.
- `supabase/functions/delete-user/` - Supabase Edge Function for admin user deletion.

## Local Commands

Use npm. The repo has `package-lock.json`.

Available package scripts:

- `npm run dev` - start local Next.js dev server.
- `npm run build` - build the app.
- `npm run start` - start a built app.
- `npm run lint` - run ESLint.
- `npm run typecheck` - run TypeScript with `tsc --noEmit`.
- `npm run test:domain` - run the result-engine and accounting-knowledge domain tests.
- `npm run test:e2e` - run Playwright E2E tests.
- `npm run test:e2e:smoke` - run read-only/non-destructive public Playwright smoke tests.
- `npm run test:e2e:write` - run write Playwright E2E tests; this is staging-only and must fail closed before browser startup unless the verified staging config is loaded.
- `npm run test:e2e:safety` - verify the write-E2E safety guard, including explicit denial of the Production Supabase ref.
- `npm run test:regression` - run the safe regression suite.

Run only checks relevant to the change, and report any check that could not be run.

## Generated And Local Files

Do not hand-edit generated or local environment files:

- `next-env.d.ts`
- `.next/`
- `tsconfig.tsbuildinfo`
- `node_modules/`
- `.vercel/`
- `.env*`

Do not expose secrets from `.env` or any other local secret source.

`package-lock.json` should be changed only as the result of an intentional dependency/install change.

Supabase CLI may create or recreate `supabase/.temp/`. In the verified SoloLedger case it contained generated CLI state files `cli-latest` and `linked-project.json`. That generated directory alone is not a source-code working-tree failure, but before ignoring or removing it, inspect only filenames/metadata/status and verify it contains no project source or migration changes. Never read or display credential/secret contents, and do not add generated `.temp` state to Git merely to make status clean.

## Database And Supabase Rules

Central bookkeeping writes should remain server-side/database-side through RPCs, not recreated as multi-step client writes.

Established SoloLedger Supabase context:

- Production Supabase project ref: `wbaxmuvudpnkvuliicuy`.
- Hosted staging/E2E Supabase project: `sololedger-staging`, ref `fzxqiqenqjzhlyxxpvhg`.
- Verified Staging Shared Session Pooler connection details:
  host `aws-1-eu-central-1.pooler.supabase.com`, port `5432`,
  database `postgres`, user `postgres.fzxqiqenqjzhlyxxpvhg`.
- Staging PostgreSQL `PGPASSFILE` is
  `C:\SoloLedger\LocalTest\pgpass_staging_supabase.conf`; never commit,
  display, copy, hash, or paste its contents.
- Use the local PostgreSQL 17 `psql` client with TLS (`PGSSLMODE=require`) for
  approved manual Staging database checks. The Session Pooler may be used only
  when the task has verified session continuity for the exact operation.
- Do not use the Supabase Transaction Pooler for the Staging schema repair.
- Production must never be used as a fallback for Staging connection problems.
- Staging schema is built from the repository migration chain. Do not copy Production data into staging.
- Use the established CLI entry point `npx --yes supabase@latest` for Supabase CLI work unless a task verifies a better project-specific path first.
- Start from the durable docs, current Git state, `supabase/migrations/`, and the verified live project context before inspecting or changing Supabase.
- For live read-only inspection, migrations, and post-change verification, prefer the already proven path: inspect live state first, prepare local migration/tests, verify safely, apply through the official Supabase CLI flow that preserves repo/live migration identity, then verify the exact live migration/version and relevant definitions.
- Do not spend time trying many alternative connection methods when the established CLI/workflow is available. If tooling/auth fails, report it as a tooling/auth problem until evidence shows a product or database defect.
- Never ask Pontus to paste secrets into chat. Never read, display, copy, or hash pgpass or credential contents.
- `supabase/.temp/` is generated CLI state and must not be committed merely to make Git clean.
- Any live database write, DDL, migration, repair, or data change still requires
  separate explicit approval for that exact step.

Important RPCs include:

- `book_transaction_atomic`
- `update_transaction_safe`
- `create_correction_transaction_atomic`
- `book_periodized_transaction_atomic`
- `import_sie_batch`
- `undo_sie_import_atomic`
- `close_year_atomic`
- `delete_user_data_atomic`

When adding a new user-owned persistent table or data domain, review the
deletion lifecycle impact before the work is considered complete. At minimum
verify whether `delete_user_data_atomic` must explicitly delete it or a
deliberate FK cascade handles it, the FK/delete ordering, immutable or
protected-row triggers, admin `delete-user` dry-run/count parity, and
post-delete residual verification or test coverage. The permanent deletion RPC
remains the authoritative atomic application-data deletion boundary.

When changing DB behavior:

- Inspect the current live definition first.
- Check whether the change affects RLS, grants, indexes, constraints, triggers, storage policies, or Edge Functions.
- Prepare a complete migration file for review before any live execution.
- Keep migrations small and focused.
- Do not rewrite old applied migrations just to make them match current function bodies.
- Do not assume the baseline is a fresh-install migration.
- `supabase/migrations/20260925000000_pre_kan17_cli_baseline.sql` is the active CLI cutover/reconstruction baseline for the manually-applied legacy SQL era. It is separate from the audit/recovery snapshots in `supabase/baseline/` and must not be executed against the existing production database.
- Supabase MCP `apply_migration` accepts a migration name and SQL but generates the live migration version separately. For committed timestamped repo migrations, use an official workflow that preserves or repairs repo/live migration identity; do not assume MCP `apply_migration` records the filename timestamp as the applied version.
- Do not use MCP `apply_migration` for timestamped repo migrations where repo/live version identity matters. The preferred flow is: local migration -> isolated local DB verification -> review/checkpoint -> official Supabase CLI apply preserving the same version -> verify that exact version live.
- Do not use migration repair casually. If migration history is inconsistent, diagnose the repo migration versions, remote `supabase_migrations` ledger, and stored migration SQL first; never use `--include-all` or execute historical migrations against production merely to make history align.

- When an approved migration history repair must leave roles untouched, use an existing password-authenticated connection to the verified target. Use a documented CLI route that bypasses temporary login-role provisioning, and compare the affected migration history and relevant catalog state before and after.

## Accounting Rules

- Accounting behavior and invariants must be verified against current code, live DB definitions, migrations, and relevant project documentation before being changed.
- Do not treat `AGENTS.md` as a substitute for inspecting the implementation.
- Preserve the architecture that sensitive bookkeeping writes go through server-side/database-side validation.
- Preserve the principle that booked accounting history should be corrected through auditable bookkeeping mechanisms rather than casual mutation or deletion.
- Preserve user isolation, RLS/grant boundaries, and server-side identity checks around accounting data.
- When working with VAT, SIE, NE, year closing, corrections, periodization, account balances, or report calculations, verify the current implementation and the live database behavior before making changes.

## Accounting Integration Impact Check

Before implementing changes that affect bookkeeping, VAT, invoices, payments,
receivables, corrections, reversals, year closing, or report calculations,
Codex must map the affected accounting integration surface before coding.

At minimum, verify whether the change affects:

- journal entries, transaction sources, metadata, and RPC write paths
- VAT report aggregation, VAT periods, closing/declaring, and VAT dashboard data
- NE report/result/balance calculations and year-end behavior
- dashboard cards, safe withdrawal, balances, and economic key figures
- payments, customer receivables, settlements, and year-crossing flows
- corrections, reversals, undo paths, SIE import/export, and locked periods
- existing tests and necessary new regression tests

New transaction sources or bookkeeping source values must be explicitly
classified for every relevant report and calculation path. Unknown or new
sources must not silently fall back to legacy/manual behavior unless that
classification has been inspected, justified, and tested.

For high-risk accounting changes, the verification plan must include a small
end-to-end checklist before Staging and before Production: create or identify a
representative transaction, verify the journal, VAT report, NE/report impact,
dashboard impact, payment/receivable state, and any correction/year-end behavior
that is in scope. For low-risk UI-only changes, state why this checklist is not
applicable instead of running unnecessary E2E.

## Security Boundaries

- Treat Supabase RLS, grants, server-side RPC validation, and server/Edge code as security boundaries.
- Treat client-side subscription/paywall checks primarily as product/UI enforcement, not protection for bookkeeping data.
- When adding or recreating a database function, verify its default and explicit `EXECUTE` grants and the effective rights of affected roles. Include privileges inherited through `PUBLIC` or role membership.
- SoloLedger Kontrollcenter's approved metadata access depends on `PUBLIC EXECUTE` remaining revoked for `public.is_admin()`, `public.enforce_domestic_sales_vat_treatment()`, and `public.enforce_manual_equipment_purchase_redirect()`. If these functions or their grants change, verify that metadata roles still lack effective `EXECUTE` and that the approved direct grants to `postgres`, `anon`, `authenticated`, and `service_role` remain intact unless an explicitly approved change supersedes them.
- Do not expose `SUPABASE_SERVICE_ROLE_KEY`, Stripe secrets, or other server secrets to client code.
- `NEXT_PUBLIC_*` values are browser-visible.
- Checkout and portal flows must derive the user from a verified Supabase session server-side.
- Admin actions must verify admin authorization server-side/database-side.
- Storage attachments belong in the user's own path and must remain protected by Storage RLS.

## Testing And Regression

- Playwright is the E2E/regression tool for browser-level verification. Keep tests deterministic and focused on user-observable behavior.

Välj en av tre testvägar efter faktisk påverkan och beroenden, inte filändelse eller diffstorlek. Motivera valet kort i befintlig arbetsrapport; ingen separat riskblankett.

| Väg | Omfattning | Normal verifiering före lokal leverans |
| --- | --- | --- |
| Kosmetik | Text, färg, pekare, avgränsad layout utan ändrat beteende | Diff och riktad lint/statisk kontroll; typkontroll när TS/TSX berörs; berört visuellt/Playwright-prov och produktägarens visuella acceptans. Ingen rutinmässig full regression, build eller DB-granskning. Gemensam CSS kräver prov av faktiskt berörda vyer. |
| Funktion | Ändrat användarbeteende utan kritisk ekonomisk eller säkerhetsmässig påverkan | Berörda enhets-/browserprov och verkliga användarförlopp, fel/återförsök och relevanta beroenden; typ-/byggkontroll efter påverkan. |
| Kritisk | Bokföring, rapportbelopp, betalningar, auth/session/ägare, RPC/RLS, SQL/Edge eller dataintegritet | Berörd integrations-/säkerhetsverifiering, inklusive bokföringsytan ovan, journal/rapporter, isolering, replay, rättelser, lås och samtidighet där de berörs. Små klientändringar kan också vara kritiska. |

Vid osäker påverkan: undersök beroendet och välj den strängare vägen tills det är avgränsat. Full regression används vid bred/tvärgående påverkan eller när beroendena inte kan avgränsas säkert. Föredra befintliga fokuserade prov. Låg risk ger aldrig dispens från integritet eller exakt release-/miljöverifiering.

- Oberoende testgrupper får köras/återupptas separat endast med egen uppsättning och utan delat muterbart tillstånd. Resultat ska ange gruppen; ett del-PASS är aldrig hela svitens PASS. Återanvänd endast giltiga resultat enligt nästa punkt. För kandidatmekanismen finns `logical` och `physical` i båda befintliga provskripten; utan argument körs båda. Fysiska Windowsprov körs på verifierad körväg med junction-rättighet. Tidsfall använder en privat syntetisk klocka i modulkopior; produktens verkliga tidskontroll ändras aldrig.
- Reuse a PASS only when its relevant product/test/fixture/dependency/configuration/runtime and environment prerequisites remain valid. Record the evidence reference, scope, why it remains valid and what must rerun; compare exact bound bytes where required by integrity rules. Earlier FAIL, partial runs and accepted limitations remain explicit. Synthetic/local results do not establish hosted parity. A new task does not inherit an old task's waiver automatically.
- Update affected tests, fixtures, extracted helpers, test dependencies and frozen references during implementation. Preserve independent behavioral expectations, assertions and safety guards; do not merely copy new output into expectations. Before manifest approval, complete and verify the final bound bytes under PRODUCT-INTEGRITY.md.
- Test real user behavior early in affected functions: tab switching, session refresh, reload, profile saving, dialogs (cancel/focus/scroll/keyboard) and error/retry recovery. For identity/session changes include owner changes, stale/concurrent responses and blocked writes; test tokens distinct from owner ids. Verify extracted test components include their actual helper dependencies.
- If a non-essential E2E fails from timeout, environment, selector or infrastructure, make at most one bounded diagnostic attempt, then report the blocker and continue unaffected work from valid results. Never report incomplete verification as PASS or weaken required high-risk checks to save time.
- Every real bugfix must be assessed for an automated regression test. If the bug can be reproduced safely and deterministically, normally add a test that would have caught it and keep that test in the regression suite.
- If a bug is not suitable for automation, document why and give Pontus a concrete manual test step.
- Before Jira work is moved to `In Review`, the justified risk-based verification scope must be complete and green through relevant new checks and valid reused evidence; full regression is required only when justified above. Report any expressly accepted limitation as such, never as PASS. Jira writes still require authorization.
- `In Review` means Codex implementation and automated verification are complete; Pontus IRL testing remains. Pontus normally sets `Done` after final testing.
- Destructive or write E2E tests may run only against an explicitly verified isolated test/staging environment and dedicated test user.
- Never run automated destructive/write E2E against ordinary/live Supabase or real user data.
- For SoloLedger, the verified hosted write-E2E target is `sololedger-staging` / `fzxqiqenqjzhlyxxpvhg`; Production ref `wbaxmuvudpnkvuliicuy` must always be denied by the write-E2E preflight.
- Reuse the established staging/E2E identifiers and local config fast path. Do not rediscover/list Supabase or Vercel, and do not rework Playwright auth, unless current state or errors indicate the stored information is stale.
- The dedicated E2E Auth user already exists. Credentials and Playwright storage state live only in git-ignored local paths such as `.env.e2e.local` and `tests/e2e/.auth/`.
- Test credentials and auth storage must stay out of Git, `AGENTS.md`, `PROJECT_STATE.md`, `PROJECT_ARCHIVE.md`, and Jira.
- SoloLedger Staging has a permanent user-controlled admin account. For approved interactive admin tests, Pontus enters credentials directly in a temporary isolated browser context. Restrict access to the verified Staging target and use separate contexts for the explicitly approved synthetic users. Keep authentication out of recordings, session exports and test evidence. Confirm admin logout and close the temporary contexts after the test.
- Exclude the permanent admin from synthetic cleanup. Before deleting each approved synthetic account, verify its exact identity, review the deletion preview, compare the counts with the saved evidence, and preserve the sanitized receipt and synthetic attachment originals. Verify Auth, database and Storage residuals before the next deletion. Stop on divergence and refer to KAN-127 for the known partial-deletion risk. For an explicitly approved future run, follow the [KAN-137 regression runbook](docs/KAN-137-STAGING-REGRESSION.md) and verify the exact approved tool and application revisions before use. Local synthetic checks do not authorize a Staging run or establish full Staging acceptance.
- Public/read-only Playwright smoke tests may run without a dedicated Supabase test project. Authenticated/write tests require a verified test environment first.
- PostgreSQL 17 client may be available at `C:\Program Files\PostgreSQL\17\bin\psql.exe` even when `psql` is not on PATH. Reuse the existing isolated SoloLedger local PostgreSQL test environment when appropriate instead of recreating it unnecessarily.
- Never read, display, copy, or hash pgpass contents. Use `PGPASSFILE` only as process/session-local test configuration.
- The production-derived local PostgreSQL database strategy remains the preferred safe DB/RPC regression environment when live data writes are not approved.

## npm Dependency Security

- Keep Dependabot alerts enabled. Keep automated security updates and version updates off. Apply dependency fixes through reviewed local changes and the established Staging and Production approval flow.
- The [npm security audit workflow](.github/workflows/npm-security-audit.yml) runs weekly on the default branch and on pull requests that change the npm manifests or the workflow. It reports findings across all dependencies and fails on high or critical production findings. Keep its token read-only and use the workflow for detection and reporting.
- When reviewing a finding, identify the dependency path and whether it affects production, the build or development. Verify both the full audit and the production-only audit after a targeted fix, and record accepted limitations.

## Jira Workflow

- Jira is the source of truth for work queue, issue status, and assignment. It is not a source of truth for code, database implementation, accounting behavior, or live Supabase state.
- Projektledaren skapar normalt Jira-ärenden och avgränsar/prioriterar uppdragen tillsammans med Pontus. Codex fokuserar på implementation och tekniska resultat. Nya ärenden eller Jira-ändringar kräver fortfarande uppdragets uttryckliga behörighet.
- Do not start implementing other Jira issues just because they exist.
- Before using Jira for task tracking, verify the current Jira project, issue type, status, assignee, account IDs, and available transitions from Jira itself. Never guess Jira status, transition, or account IDs.
- Do not infer the active engineering task from an existing Jira issue unless the user explicitly selects it or the issue is clearly assigned as the current task.
- Do not auto-link unrelated Jira issues to sensitive bookkeeping, VAT, SIE, or database work.
- Create, edit, comment on, assign, or transition Jira issues only when the user has requested that Jira action or approved it for the current workflow.
- If a separate real bug is discovered during other work, first search Jira for a relevant duplicate. If no relevant duplicate exists, a new `Bug` issue may be created when Jira-write is allowed for the workflow. Do not begin implementing that new bug unless Pontus selects, assigns, or approves it.
- Jira bug reports should be compact and useful. When known, include reproduction, expected behavior, actual behavior, and scope/context.
- Do not write secrets or real sensitive user data in Jira.
- Only when Jira writes are authorized for the current workflow: when assigned Jira work is implemented and Codex verification is complete but Pontus final testing remains, transition the issue to the verified `In Review` status, assign it to Pontus, and add a short Jira comment with what changed, what Codex verified, exactly what Pontus should test, and known limitations when relevant.
- Do not set a Jira issue to `Done` as a substitute for Pontus final testing unless Pontus explicitly instructs it.
- When work comes from Jira, include the issue key in relevant `PROJECT_STATE.md` entries and normally in the commit message.
- When creating Jira issues for SoloLedger work, prefer small scoped tasks that can be reviewed and verified independently.

## Session State And Handoff

- At the start of a substantive work session, read `AGENTS.md` and `PROJECT_STATE.md` when they exist.
- Do not read `PROJECT_ARCHIVE.md` by default. Read it only when the current task needs older history or `PROJECT_STATE.md` points to it.
- If a current Jira issue is listed, read it before acting on that task.
- Keep `PROJECT_STATE.md` concise and current for active work: branch, checkpoint, dirty files, current focus, verified external connections, and next safe step. Filen är strikt administrativ status/handoff och undantas ensam från nya kandidatbindningar. Den får länka beslut/bevis men får aldrig bära ett nytt godkännande, undantag, testförväntning eller annat auktoritativt beslutsunderlag; sådant sparas och binds i befintliga regler/review-underlag. Filnamnet ger aldrig ett innehållsmässigt undantag för beslutsgrundande material.
- Keep `PROJECT_STATE.md` normally under about 150 lines.
- Use `PROJECT_ARCHIVE.md` only for compact long-term summaries of completed or superseded workstreams. Do not move an active workstream there prematurely.
- Do not put quickly stale task state in `AGENTS.md`; keep permanent rules here and task-specific state in `PROJECT_STATE.md` or the current prompt.
- `PROJECT_STATE.md` and `PROJECT_ARCHIVE.md` are navigation and handoff aids. They must never replace the actual implementation, Git history, or live Supabase as source of truth.
- Verify relevant state claims before sensitive decisions.
- Do not write secrets or real sensitive user data in `PROJECT_STATE.md` or `PROJECT_ARCHIVE.md`.
- If project documentation, `PROJECT_STATE.md`, migrations, live DB state, and implementation disagree, report the discrepancy and verify the relevant source of truth before acting.

Unexpected-session recovery: if a session dies or context is missing, start read-only with durable docs, Git status/diffs and relevant commits. Identify incomplete work and the latest verified checkpoint, then resume there using still-valid evidence. Reinspect only missing, changed or decision-critical facts; do not assume completion or restart all inventories/tests.

## Local Checkpoint, Handoff And Retention

Use this single workflow for `Prepare handoff`, `Finalize checkpoint` and planned chat changes at natural checkpoints (bounded analysis complete, local verification complete, or before a publication decision). These commands do not start new product work.

1. Verify checkout, branch, HEAD, staged/unstaged diff and intended commit contents. Identify unrelated, untracked and ignored local material without reading secrets; preserve it under Worktree Preservation. Use existing relevant evidence and Jira status unless a pending decision requires a fresh read; do not rediscover external environments for a local-only handoff.
2. Keep PROJECT_STATE.md current with product-goal/rule links, actual delivery status, branch/checkpoint, incomplete work, evidence/limitations and exact next step. Archive only compact completed/superseded history in PROJECT_ARCHIVE.md; retain active blockers and needed facts. Do not archive raw prompts, large diffs or unnecessary reasoning. Change AGENTS.md only for permanent rules.
3. Review and summarize the scoped documentation diff. Run only justified checks; documentation-only work normally needs consistency/diff review, not product regression. Create the local checkpoint when authorized by the assignment or explicit instruction; exclude unrelated files. State files and commit message before committing.
4. Verify the resulting commit and Git status. A local checkpoint with accurate handoff documentation is sufficient for a chat change: report `LOCAL HANDOFF READY` when verified, identifying any preserved unrelated/incomplete material. Push, matching remote HEAD and deployment are not prerequisites. State whether the checkpoint is unpublished; any published handoff requires separate explicit publication approval and verification.
5. Report briefly what changed, new/reused/not-run checks, Git status, commit and any external actions. The project leader must explicitly choose same chat or new chat and give the bounded next instruction; if not specified, record that choice as pending without starting new work. Keep reports short and link existing evidence instead of repeating inventories.

Exact candidate approvals, permanent integrity reference changes, push/deployment, live DB writes and Jira mutations retain their separate authorization boundaries. För färdigverifierad kosmetik får exakt integritets-/referensbeslut samlas enligt [PRODUCT-INTEGRITY.md](docs/PRODUCT-INTEGRITY.md); inget generellt lokalt GO godkänner nya bytes. Bindande dokumentation får inte ändras under en fryst kandidat. Enbart strikt administrativ PROJECT_STATE-status/handoff ligger utanför bindningen; ändrade beslut eller bevis kräver nytt exakt underlag. Använd en kort samlad rapport vid lokal leverans, Staging-acceptans och Production-acceptans; skapa inte extra dokumentations-/GO-etapper för rutinsteg.
