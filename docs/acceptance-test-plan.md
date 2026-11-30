# Acceptance Test Plan

Status: planned; full execution is intentionally deferred until the online feature build is complete.

## Test environment prerequisites

- A dedicated Supabase test project or isolated test workspace.
- A first owner account and at least two test church workspaces.
- Two or more test users with different roles and branch assignments.
- A verified SMTP sender and the deployed application origin/redirect URL.
- A version 5 backup from a source workspace and a newly created empty target workspace.
- A deployed Cloudflare Worker build corresponding to the tested Git commit.

Never use real CNIC scans, medical/pastoral details or donor financial data in test fixtures.

## Authentication, tenancy and invitations

- Register a church with a required official church email; verify the email is persisted on the church record.
- Reject missing/invalid church email, duplicate usernames and weak passwords; confirm failed registration leaves no orphan church or Auth user.
- Sign in/out with Church ID + username + password. Staff users must not need individual email addresses.
- Verify password reset works through the supported church-admin recovery flow.
- Create the first church and verify the creator becomes its owner.
- Switch between multiple church workspaces without leaking data.
- Create staff accounts without an email address; verify the internal Auth identity, username mapping, branch assignment and Church ID + username + password login.
- Confirm duplicate usernames are rejected and failed creation rolls back the Auth user and church membership.
- Confirm only the owner can grant administrator or Branch Administrator roles.
- Verify branch administrators can create and manage only permitted non-privileged accounts within their assigned branch.
- Confirm the retired email-invitation endpoint returns HTTP 410 and cannot create an account.

## Platform Supporting Portal

- Confirm the Supporting Portal is a separate login tab and is not available to church staff accounts.
- Configure the exact allowed Worker origin and a private one-time Support Owner bootstrap key.
- Register the single Support Owner; verify a second registration is permanently rejected, including concurrent attempts.
- Verify incorrect username/password, missing setup key, wrong origin and non-Support-Owner tokens are rejected.
- Verify only the registered singleton Support Owner can load the church directory; normal church admins cannot enumerate other churches.
- Confirm the Support Owner identity is separate from all church memberships and does not bypass church RLS through the browser.

## Members, families and children

- Create a family and verify the database generates a unique `FAM-000001`-style code.
- Verify users cannot manually set or change the generated code.
- Delete a family and confirm its sequence number is never reused.
- Create a child from the family detail action and verify the family link is saved.
- Verify family detail lists children, parents, gender, date of birth and membership status.
- Confirm family and member reports show the same family code and relationship totals.
- Verify duplicate relationships and cross-church links are rejected.

## Certificates and private documents

- Submit each certificate type with its required supporting documents.
- Test country-specific document requirements, MIME restrictions and file-size limits.
- Verify review, rejection-note requirement, approval, issue, cancellation and reissue flows.
- Verify issued certificate numbers are unique and immutable.
- Verify PDF template layout, signatures/seals, QR verification and archived-file retrieval.
- Confirm public QR verification reveals only the approved minimal fields.
- Confirm private identity documents cannot be accessed through public URLs or another church.

## Attendance, services and events

- Create services and events; check in members and visitors.
- Validate visitor name/phone and attendance status/method.
- Verify duplicate or invalid attendance entries are rejected.
- Compare daily attendance summaries with the underlying register.
- Verify branch-scoped attendance access.

## Pastoral care

- Create a confidential case and assign a pastor.
- Verify assignment notifications contain no case subject or private notes.
- Schedule, reassign and complete follow-ups.
- Verify due/overdue report access is limited by pastoral RLS.
- Confirm unrelated staff cannot read confidential case details or attachments.

## Finance, donations, assets and inventory

- Verify chart-of-account and cash/bank mappings are church-scoped.
- Post donations and expenses and verify balanced journal entries.
- Reject unbalanced journals and edits to posted entries.
- Allocate posted donations to pledges; test partial payments, currency mismatch and over-allocation.
- Import bank CSV with quoted fields, duplicates, invalid dates and oversized files.
- Match/ignore reconciliation rows and verify bank summary totals.
- Approve budgets and compare planned vs posted actuals.
- Post asset depreciation and disposal; verify balanced journal impact.
- Receive, issue and adjust inventory; reject negative stock and verify branch-scoped low-stock alerts.

## Permissions, RLS and storage security

- Test view/create/edit/delete/approve/issue independently for every module.
- Repeat sensitive actions by calling the database RPC directly, bypassing UI controls.
- Verify cross-church and cross-branch reads/writes are denied.
- Verify member-document and certificate storage access with signed URLs and expiry.
- Verify notification inbox rows are visible only to their intended user.
- Review Supabase security and performance advisors and resolve unintended findings.

## Backup and restore

- Export a source workspace and verify row counts, table list and binary storage files.
- Restore to a newly created empty target workspace as the same active owner.
- Verify every restored row uses the target church ID while preserving intra-snapshot foreign keys.
- Verify family codes, certificate sequences, chart-account hierarchy and inventory history.
- Reject a non-empty target, wrong owner, malformed counts, unsupported backup version, invalid storage path, path traversal and missing/oversized files.
- Inject upload and database failures; verify database rollback and safe storage cleanup.
- Simulate an ambiguous network outcome and confirm uploaded files are retained for recovery rather than deleted.

## Reports, notifications and exports

- Reconcile member, family, certificate, attendance, financial, donor, pledge, bank, budget, inventory and pastoral reports with source records.
- Verify CSV, XLSX and PDF exports contain only authorized rows.
- Verify notification creation, realtime delivery, read/unread state and duplicate suppression.
- Verify all displayed dates and numbers use English formatting.

## Release and offline readiness

- Test desktop, tablet and mobile layouts, keyboard navigation and screen-reader labels.
- Verify the production Cloudflare Worker serves the tested commit and Supabase environment.
- Record defects, fixes, test evidence and release approval.
- Only after all online acceptance tests pass, begin the offline PWA phase. Do not cache identity documents or sensitive pastoral notes by default.

## Added security regression checks — 26 November 2026
- [ ] Confirm authenticated and anonymous roles cannot execute the legacy church-creation RPC.
- [ ] Confirm only service_role can execute the owner-ID church-creation RPC.
- [ ] Register a church through the official registration form; verify official email is saved, Church ID is generated, one owner and one head-office branch are created, and the initial username/password can log in.
- [ ] Confirm direct RPC attempts cannot create a second workspace or bypass official church email registration.


## Support Owner audit history regression checks
- Confirm the Audit History tab is available only after authenticating as the singleton Support Owner.
- Suspend and reactivate a test church; verify both events record actor, church, old/new state and timestamp.
- Set and reset an individual password and perform a controlled bulk reset; verify target usernames and counts are logged but no password or temporary credential appears in audit details.
- Change a plan, update a backup schedule, send a support reply, mark an inbox item read and run a restore; verify each action creates the expected event.
- Force a partial bulk reset and a failed restore in an isolated test workspace; verify outcomes are marked partial/failed without recording credentials.
- Confirm anonymous and authenticated client roles cannot SELECT, INSERT, UPDATE or DELETE Support Owner audit rows directly; only the server-side service-role function can access them.
- Confirm the audit history endpoint rejects non-Support-Owner tokens and returns no more than the requested maximum (200) newest entries.

## Scheduled backup worker regression checks
- Confirm the five-minute cron job remains enabled and worker requests are authorized only with the private job token.
- Create a due test schedule and verify the worker creates a running record, stores the database snapshot and private storage attachments, and marks the run completed.
- Verify the next run respects the configured frequency, local time zone and retention count.
- Verify failed backup attempts are marked failed and retried later without deleting prior completed backups.
- Confirm backup object paths remain church-scoped and one church cannot access another church's backup files.


## Asset accounting permission regression checks
- Verify a user with `assets:approve` and `accounts:edit` but without `accounts:approve` can post authorized asset depreciation and disposal for their permitted branch.
- Verify that same user cannot call `post_journal_entry` directly to post an arbitrary journal.
- Verify a user without `assets:approve` cannot use the internal asset posting path, even if they have `accounts:edit`.
- Verify unbalanced entries, inactive accounts, cross-church accounts and out-of-branch assets remain rejected.

- Suspend and reactivate a test church; inject an account or membership update failure and verify the portal reports a partial recovery and writes a partial audit event rather than claiming every account was restored.


## Database migration reproducibility and Auth hardening
- Create a clean Supabase test project and apply every committed migration in timestamp order; verify all required tables, constraints, functions, triggers, RLS policies, storage buckets and cron jobs are recreated.
- The 11 previously missing migration SQL sources have now been reconstructed and committed. Apply all 121 migrations to a clean Supabase test project in timestamp order and compare the resulting schema, functions, triggers, RLS policies, storage buckets and indexes with the live project.
- Confirm all 121 migration files' 14-digit versions and names exactly match the corresponding `supabase_migrations.schema_migrations` entries.
- Enable Supabase Auth leaked-password protection in project settings and verify known compromised passwords are rejected.
- Review the `pg_net` extension schema warning and move it only if the scheduled backup cron job can be migrated safely and its HTTP calls remain successful.
- Confirm public QR verification remains anonymous-accessible but exposes only the approved minimal certificate fields.
- Directly call every authenticated SECURITY DEFINER RPC with users lacking the required module permission, approval permission or branch access; verify all unauthorized attempts are rejected.

- Verify the service role has no UPDATE/DELETE table privileges. In an isolated database-owner test session, attempt UPDATE/DELETE and verify the append-only trigger rejects the mutation and the original event remains unchanged.

- Configure the five-minute `platform-backup-worker` pg_cron HTTP job in the clean test project using that project's own URL and publishable key; verify the worker authenticates with its database-stored private job token and never uses the service-role key in the cron command.

- Compare every main navigation key in `src/App.tsx` with the active `platform_module_catalog`; verify all 19 keys exist and that disabled modules are hidden consistently without breaking header navigation.

- Verify Team Management creates staff accounts without email addresses, assigns the correct church and branch, and issues Church ID + username + initial password. Confirm the legacy `invite-church-member` endpoint returns HTTP 410 and cannot create an email invitation.

## Role-aware navigation regression checks
- Sign in as owner, admin, branch admin, pastor, accountant, secretary, ministry leader, staff, volunteer and member.
- Verify navigation entries appear only when the active user's `can_church_action(..., 'view')` permission is granted for the module; Dashboard, personal Notifications and Church Support remain available to active church members.
- Verify Reports appears only when the user has view access to at least one report source module.
- Verify team management is visible only to owner/admin/branch_admin and church settings only to owner/admin.
- Revoke a user's view permission and confirm the module disappears and an already-open unauthorized route redirects to the first permitted module.
- Repeat the checks after switching between two church workspaces with different role permissions.

- Verify church audit logs capture staff account creation, membership status/role/branch changes, permission changes and password resets, with no password values or temporary credentials in any audit row.
- Verify account creation is rolled back if its audit event cannot be saved.
- Verify version 5 backup exports and restores custom donation types and preserves active/inactive state.

- Change a team member's role as Church Owner, Church Admin and Branch Admin. Verify each role hierarchy rule at both the UI and direct Data API/RLS boundary; confirm every accepted change is recorded in `audit_logs`.

- Verify Donation Types create, edit, activate/deactivate and delete actions are independently enabled/denied according to the user's `donations` action permissions, including direct API requests.

- Compare the Branch Administrator permission matrix defaults with the database `can_church_action` results for all six actions and each permitted/restricted module.

- Verify create/update/delete audit events for chart of accounts, journals, budgets, pledges, bank reconciliation, inventory, donation types and asset maintenance/depreciation.
- Restore a version 5 snapshot and verify restored rows do not generate duplicate audit records; the Support Owner platform audit must still record the restore outcome.
