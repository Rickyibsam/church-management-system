# Development Status

Delivery order requested by the project owner:
1. Complete the online Church ERP.
2. Only after feature completion, perform full functional, security and end-to-end testing and fix defects.
3. Build the offline edition after the online release passes testing.

## Implemented foundation
- React + TypeScript + Vite application shell and responsive navigation.
- Supabase Auth client wiring and first-church onboarding RPC.
- Multi-church schema foundation with branch and church membership records.
- RLS policies and role-aware access for church data, finance, pastoral notes and certificate documents.
- Member and family starter registers.
- Branch, service, ministry, event, expense, donation and asset starter forms.
- Certificate registration with transaction-safe church/year/type numbering.
- Default document checklists for marriage, birth, death, baptism and family registrations.
- Private certificate document upload and document verification workflow.
- Certificate submission, review, approval and issue workflow.
- Church logo/header/footer profile settings.
- Branded print preview, browser Print/Save PDF and privacy-minimized QR verification.
- Church team membership and custom permission storage foundation.
- Audit trigger foundation and Cloudflare Workers Static Assets hosting configuration.

## Production configuration and acceptance checkpoints
- Official church registration requires and stores one church email. Staff accounts use Church ID + username + password; individual staff email addresses and SMTP are not required.
- The Support Owner singleton is already registered in the selected Supabase project. The live database currently reports 3 Auth users, 2 church workspaces, 1 Support Owner account, 2 enabled backup schedules and 5 completed backup runs (30 November 2026). Do not run the one-time Support Owner registration again.
- Deployed Supabase Edge Functions are ACTIVE: `register-church` v10, `support-portal-auth` v36, `login-church-user` v6, `create-church-user` v10, `reset-church-user-password` v9 and `platform-backup-worker` v4. The legacy `invite-church-member` endpoint is v13 and intentionally returns HTTP 410; staff onboarding is email-free.
- The Support Portal origin guard is in use with the production Worker origin `https://church-management-system.ibsamricky.workers.dev`. The private `SUPPORT_BOOTSTRAP_KEY` is a first-registration secret only; do not expose or commit its value.
- Cloudflare Workers Builds must use the browser-safe variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; use `npm run build` and `npx wrangler deploy` from the repository root. Never expose the Supabase service-role key in Worker build variables.
- The scheduled backup worker is deployed and the five-minute cron job is enabled. Recent worker calls returned HTTP 200 without timeout and completed backup records exist. A controlled restore to a separate empty target workspace remains a final acceptance requirement; existing church workspaces must not be overwritten.
- Staff onboarding uses Church ID + username + password through `create-church-user`; individual staff email addresses and SMTP are not required. The legacy email invitation endpoint is disabled. See `docs/email-invitations.md`.
- Confirm the latest Cloudflare Worker deployment is complete before the release acceptance pass; a successful build alone does not prove deployment completed.
- Run the full functional, security/RLS, storage, workflow and end-to-end acceptance pass only after the online feature build is complete. Use a controlled isolated test environment; never overwrite either existing church workspace.

## Testing and offline
Selected SQL checks, schema/security inspections, database advisor reviews, Edge Function deployments and GitHub production builds have been run during development. The full functional, security/RLS, storage, workflow and end-to-end acceptance phase has not started, per the requested delivery order. The selected Supabase project has existing Auth users and church workspaces, but role-by-role, invitation, restore and cross-tenant workflows still require a controlled acceptance environment. Offline caching, local queues and synchronization remain deferred until online feature completion and acceptance testing.

## Online build additions (current development pass)
- Expanded the online database for member identity-document metadata and family-to-member relationships.
- Extended attendance records for event attendance, visitor contact details and check-in attribution.
- Added pastoral follow-up scheduling, chart of accounts, journal headers/lines, annual budgets and budget lines.
- Added donation pledge tracking, asset maintenance records and audit-export job metadata.
- Added a unified online operations workspace for pastoral care, finance/accounting registers, assets/maintenance, notifications and audit records.
- Repaired literal escaped newline sequences in the main application source and connected the operations workspace to navigation.
- The migration is applied to the selected Supabase project and its SQL is committed to the repository.
- This entry describes the initial expansion stage. Subsequent sections record the later posting controls, journal validation, pastoral authorization, file handling, invitations, member/family editing and reporting integrations. Full workflows remain subject to the planned acceptance tests.
- Per project-owner instruction, functional, security and end-to-end testing remain deferred until the online feature build is complete.

- Added a dedicated attendance workspace with service scheduling and member/visitor check-in registers; the generic register component now supports table-specific sort columns.

- Added a JWT-protected Supabase Edge Function for church-owner/admin email invitations, including role validation, existing-account assignment, and server-side membership checks. Team management now invokes this function instead of requiring a raw user UUID.
- Added an individual module/action permission editor and connected the database permission helper to RLS policies for core member, certificate, attendance, ministry, asset and finance tables. Certificate history remains read-only.
- Expanded member and family registers with search, profile editing, family linking and archive-without-delete behavior.
- Generic data registers now support record editing, deletion where RLS permits, required-field and numeric/date validation, loading states and read-only report registers.

- Added country-specific certificate-document requirement lookup, with configured requirements taking precedence over built-in defaults for the selected church country.
- Added multi-church workspace selection so users with multiple active church memberships can switch workspaces without signing out.
- Added journal posting RPC with debit/credit balance validation, active same-church account validation, and immutable posted-entry/line triggers. Journal registers now expose a Post action.
- Restricted pastoral follow-up records to church owners/admins, pastors, and the pastor assigned to the related case.
- Added invitation-confirmation activation so newly invited users receive active church membership after email confirmation; the invite function was redeployed with existing-account handling.

- Added live dashboard counts and monthly donation totals, and corrected member, certificate and document-review screens to follow the currently selected church workspace in multi-church accounts.
- Added family relationship labels and primary household contact assignment from member profiles.
- Connected certificate status actions to the database workflow, including submission, review, approval, rejection with a reason, cancellation and issuance.
- Added PDF generation and private storage archival for issued certificates, with signed-link access to the archived file.
- Certificate approval now evaluates required supporting documents for the church's configured country rather than mixing requirements from other countries.

- Reconciled the repository migration filenames with the actual applied Supabase migration versions, including the separate read-only certificate-history policy correction, to prevent duplicate migration execution during future deployment workflows.

- Added a private member-document manager for identity and supporting records, including file-type/size checks, signed-link viewing, document verification metadata and church-scoped access.
- Added email-free church registration and Church ID + username + password login, with system-generated Church IDs and branch-specific username accounts.
- Added owner/admin password reset for active church users through a JWT-protected Edge Function; owners can reset non-owner accounts, while administrators cannot reset another administrator.
- Added attendance integrity rules requiring a member or visitor name, restricting attendance statuses/methods and recording the authenticated check-in user by default.

- Added editable certificate document-requirement and certificate-template registers in church settings, including country applicability, required/active flags, language, paper layout, header/footer and pastor details. Default template text and configured signature/seal assets are now reflected in certificate preview/PDF output.
- Added private member-document upload and verification controls, and connected them to the member directory.
- Added accounting links between cash/bank accounts and chart-of-accounts assets, donation income accounts and expense accounts. Donation posting generates a receipt number and balanced journal entry; expenses require approval before posting. Posted source records are locked.
- Added a read-only posted financial ledger view and UI actions for donation posting and expense approval/posting.

- Added church-scoped foreign-key dropdowns to operational forms for cash/bank accounts, chart accounts, journal entries, budgets, pastoral requests, attendance services/events/members and asset maintenance, replacing several manual UUID fields.

- Financial forms now use same-church account selectors rather than requiring staff to type account UUIDs. Donation registers show generated receipt numbers and posting status; expense registers show approval/posting status; the financial ledger displays the full posted transaction summary.

- Added church-scoped, read-only reporting views for member directory, certificate register, attendance summaries, monthly posted financial summaries and donor statements; connected them to the Reports workspace.

- Added a persistent notification inbox with per-user read/unread state and a mark-all-read action. Certificate status transitions and accepted church invitations now generate notifications, and the header bell opens the inbox.

- Completed the default document-requirement catalogue for every certificate type (including membership, dedication, confirmation, ordination and transfer) and seeded both new and existing church workspaces. Approval checks now have configured requirements to validate against.

- Added CSV, Excel (.xlsx) and PDF export actions to generic registers, including read-only report views and permission-filtered data.

- Expanded certificate application forms to capture event location, identity references, parents and witness details in structured form data; selected family/witness details now appear on the certificate preview and archived PDF without printing private identity numbers.

- Certificate document uploads now enforce the configured MIME allow-list and maximum file size for each requirement, with a 10 MB fallback limit.

- Issued certificate PDF generation now honors the active default template's A4/Letter paper size and portrait/landscape orientation.

- Added a controlled certificate reissue workflow: issued certificates remain unchanged, a replacement draft receives a fresh registration number, links to the original record and records the correction reason in history.

- Certificate creation, document review, approval and issuance now call the action-level permission helper; the team permission editor includes explicit approve and issue overrides as well as view/create/edit/delete.

- Applied action-level permissions to confidential pastoral requests and follow-ups while retaining access for the pastor assigned to an individual case. Owners/admins and explicit pastoral permission overrides are enforced through RLS.

- Added a certificate-template asset uploader for pastor signatures, church seals and background images. Uploaded assets are stored in private church storage and applied to the print preview and archived PDF.

- Replaced several free-text values with controlled dropdowns for chart-account types, cash/bank types, attendance status/method and certificate types; default attendance values are preselected.

- Added fixed-asset straight-line depreciation schedules and disposal workflows. Monthly depreciation and asset disposal generate balanced journal entries using mapped asset, accumulated-depreciation, expense, gain/loss and cash/bank accounts; disposed assets are locked against direct changes.

- Added account-activity and budget-versus-actual reports based on posted double-entry journal lines, with church-scoped read-only views in the Finance workspace.

- Added budget-line entry and approval workflow. Budgets must contain at least one line before approval; approved/closed budgets and their lines are protected from direct edits, and budget-vs-actual reporting is available.

- Added a family-relationship register with household/member selectors, relationship types and primary-contact designation, linked from the Family Directory.

- Family registration certificates can now link directly to an existing household during secure certificate creation; family and event-place references are validated and saved in the same database operation.

- Added database-level same-church reference checks across member/family, certificate, attendance, pastoral, accounting, budget, asset, permission and document records to prevent cross-tenant foreign-key references.

- Extended tenant integrity checks to branch assignments, pastoral case assignees and notification recipients so referenced users must belong to the same church workspace.

- Deployed invitation function version 3 with JWT verification still enabled. Only active church owners/admins may invite; only the church owner may grant the administrator role. The team UI now labels the action as an invitation.


## Hosting target update

- Hosting target changed from Render to Cloudflare Workers Static Assets on the Free plan, using the existing Worker name `church-management-system`.
- Added `wrangler.jsonc` for the `dist/` Vite output with SPA fallback, plus `cf:dev` and `cf:deploy` scripts.
- Removed the obsolete Render Blueprint. Supabase remains the selected database, authentication and private file-storage backend; no database migration or data deletion is part of this hosting change.
- At the time of the initial hosting change, Cloudflare deployment was not yet verified. Subsequent GitHub Actions runs confirmed successful production Worker builds and deployments. The Worker continues to use `npm install && npm run build`, `npx wrangler deploy`, and the browser-safe `VITE_SUPABASE_*` variables.

- Family relationship rules now enforce one household head and one primary contact per family; assigning a relationship as `head` synchronizes the family record's head-member reference.

- Family member editing now removes stale household links when a member is moved. Family-head and primary-contact assignments automatically replace previous assignments and stay synchronized when relationships change or are removed.


- Finance workspace hardening: removed duplicate Budget Lines navigation/register entry and removed the editable journal status field. Journal entries now start as drafts and must use the validated Post action to enter the ledger workflow; entry number, date and description are required in the draft form.

- Added ministry leader assignment and a ministry-team membership register with member/ministry selectors; database constraints prevent duplicate assignments and cross-church membership links.
- Pastoral care workspace now uses controlled request categories and the database-supported open/in-progress/closed lifecycle; follow-up records expose due and completion timestamps for the care team.

- Completed pastoral case forms with member linkage, active-pastor assignment and case status, plus follow-up scheduling/assignment. Assigned pastors receive private notifications when cases or follow-ups are assigned or updated.

- Member and family profiles now support branch assignment from the active church's branch list, with same-church reference validation at the database layer.

- Added branch assignment to certificate applications and branch selectors to event, ministry, donation, expense, service and asset registers, extending the multi-branch workflows.

- Updated the secure invitation Edge Function to accept a validated branch assignment; new and existing-account invitations can now be assigned to a specific church branch. JWT verification remains enabled and only owners can invite administrators.

- Deployed invitation function version 5. Existing unconfirmed accounts receive a renewed signup confirmation email, and new invitations can use the configured application redirect URL (`APP_REDIRECT_URL`).

- Added restrictive branch-scope RLS policies across branch-owned records and their related documents, attendance, pastoral, ministry and accounting rows. Existing non-admin team memberships were assigned to the head-office branch; owners/admins retain church-wide access. Invitations without an explicit branch now default to head office.

- Existing branch-owned records without a branch were assigned to head office. New member, family, certificate, service, event, ministry, donation, expense and asset records now default to the active user's branch (or head office for central users).

- Private Storage access now follows the same branch and action-level permissions as the database: member documents, certificate attachments and template assets are checked against their parent records before read/upload/update/delete.

- New church workspaces now receive a starter chart of accounts and a mapped Cash on Hand account automatically; existing church workspaces were backfilled so donation, expense and asset workflows have usable account defaults.


## Additional online development pass
- Expanded the Donation Pledges register with linked member selection, pledge date, due date, currency, notes and explicit open/partially-paid/fulfilled/cancelled status fields.
- Removed a duplicate Journal Lines register definition so the finance navigation has a single unambiguous entry.
- Hardened CSV export against spreadsheet formula injection by prefixing dangerous formula-leading cell values before quoting and exporting.
- These are implementation changes only; the requested full functional/security/end-to-end test phase remains deferred until online feature development is complete.


## Certificate document review refinement
- The document review UI now requires a non-empty reviewer reason before a rejection can be submitted; the reject action remains disabled until a reason is entered.
- The RPC receives the trimmed reviewer note. Database-side authorization and workflow constraints remain authoritative and still require comprehensive testing in the planned test phase.

- Donation pledge status is displayed read-only in the register until pledge receipt/allocation workflows are implemented; users cannot manually mark a pledge partially paid or fulfilled without recorded payments.

## Donation pledge payment allocation (online development)

- Added an append-only `donation_pledge_allocations` register linking posted donation receipts to pledges.
- Added the `allocate_donation_to_pledge` RPC. It requires an authenticated user with donation edit permission, checks same-church and branch access, requires a posted receipt and matching currency, and prevents allocation beyond either the pledge balance or receipt balance.
- Pledge status is recalculated as open, partially paid, or fulfilled from recorded allocations. Direct status edits are blocked; amount/currency changes are blocked after allocations exist.
- Allocation records cannot be edited or deleted through the client. Multiple partial allocations from the same receipt to the same pledge are supported.
- Added the Donation Pledge Payments workspace for selecting pledges and posted receipts, allocating a payment amount, and reviewing recent allocations.
- Fixed a malformed currency field declaration in the pledge register discovered during source inspection.
- This was implementation work only at the time of the earlier entry; subsequent production Worker deployments succeeded. End-to-end and security testing remain intentionally deferred until the online feature build is complete.
- Added a security-invoker pledge balance report showing pledged, allocated and outstanding amounts; it follows the underlying pledge/allocation row-level access rules.


## Bank statement reconciliation (online development)
- Added a church-scoped bank reconciliation register for cash/bank statement lines, including statement date, reference, description, amount, currency and matching status.
- Added database RLS policies tied to the existing Accounts view/create/edit/delete permissions.
- Added database validation so a statement item can only be matched to a posted journal line in the same church and the chart-of-accounts asset mapped to the selected active financial account. A ledger line cannot be reconciled twice.
- Added the Bank Reconciliation workspace under Finance & Accounting.
- Supabase migration `20261125072855_bank_statement_reconciliation` is applied and the new table is visible in the selected project.
- This was the first reconciliation increment. CSV statement import and reconciliation summary/totals were added in the subsequent section below; only full functional/security verification remains in the deferred acceptance phase.

## Operational notifications expansion (online development)
- Added database-triggered notifications when a journal entry is posted, a financial budget is approved, or a church asset is marked disposed.
- Notifications are delivered individually to active church owners, administrators, pastors and secretaries, excluding the acting user where available.
- Notification text is intentionally generic and does not disclose donor, transaction, or confidential pastoral details.
- Applied Supabase migration `operational_event_notifications` and verified that all three database triggers are installed.
- This increment had not yet undergone functional/security end-to-end testing when first recorded. Subsequent GitHub Actions runs completed the production build and Cloudflare deployment; end-to-end verification remains deferred.


## Bank statement import and reconciliation reporting (online development)
- Added CSV statement import to the Bank Reconciliation workspace. It accepts Date, Description and Amount headers, plus optional Reference; signed positive/negative amounts are retained.
- Added validation for required headers, date and non-zero numeric amounts, three-letter currency code, 10 MB file size and 5,000-row import cap.
- Added duplicate reference/date checks against both the CSV itself and existing statement records before inserting.
- Added a security-invoker reconciliation summary view grouped by church, bank account and currency, showing matched, pending and ignored counts plus net amounts and statement date range.
- Added the summary report as a read-only finance register. The CSV import and summary UI are committed; the summary view migration is applied to Supabase.
- Statement file bytes are not retained after import; only normalized statement rows are stored. CSV import and reconciliation matching still require the deferred functional/security test phase.


## Church data backup export (online development)
- Added an owner/admin-only JSON data snapshot export in Church Settings.
- Export is restricted to the selected church workspace and reads through the signed-in user's existing RLS policies. The export includes row counts and a format/version manifest.
- Authentication credentials are excluded. This initial export did not include private Storage file bytes; subsequent version 5 backup work added private Storage files with explicit size/path limits.
- This initial increment was only a data-export foundation. Subsequent version 5 work added an owner-only transactional restore RPC, storage manifest validation, upload rollback/recovery behavior and a new-empty-workspace requirement.
- Full backup/restore verification remains part of the deferred acceptance and security test phase.


- GitHub Actions production TypeScript/Vite build passed for the bank CSV import and church backup settings integration (run 45570122849, commit `e3f3491`). This is a compile/build check only, not end-to-end or security acceptance testing.


## Realtime notification inbox (online development)
- Enabled the notifications table in the Supabase Realtime publication.
- The inbox subscribes to new inserts for the selected church and displays only rows addressed to the signed-in user; existing per-user RLS remains in force.
- Realtime publication membership was verified in the selected Supabase project. Functional multi-user delivery and reconnect behavior remain for the deferred acceptance test phase.


## Dashboard operational alerts and KPI drill-downs (online development)
- Expanded the live dashboard with permission-aware counts for pending certificate reviews, due pastoral follow-ups, draft/approved expenses, low-stock inventory and upcoming services/events within the next seven days.
- Sensitive pastoral counts are queried only when the signed-in user has pastoral view permission; finance, inventory and event counts are likewise gated by their module view permissions.
- KPI cards now navigate directly to their relevant registers, and each operational alert opens its corresponding module.
- Alerts show only counts and generic descriptions; they do not expose pastoral notes, donor details or private case information.
- GitHub build verification passed for the dashboard alert logic (run 210, commit 3f90b27). CSS polish is included in the following commit and its build verification is pending.


- GitHub Actions build passed after fixing the nullable Supabase client guard in the realtime notification subscription (run 45570409248, commit `39b5ffd`). This build includes the dashboard KPI and realtime inbox changes.


## Family registration code and child profiles
- New family records receive a church-scoped, system-generated registration code in the format `FAM-000001`; users cannot manually change the code.
- Existing family records with a missing code are backfilled when the migration runs. Number allocation is transaction-locked per church to prevent concurrent duplicate codes.
- The Family Register displays the code and provides a family detail view showing linked household members, relationship, member code, date of birth and primary-contact status. Children are identified by the configured child relationship and remain linked to their own member profiles.
- The application interface remains English; Roman Urdu is not used in software labels, forms, reports or system messages.
- Basic implementation/build verification is separate from the deferred full functional, security and end-to-end testing phase.


## Family register and English interface update
- Family registration numbers are generated server-side in the format `FAM-000001`, scoped to each church, protected from manual edits, and unique by the existing `(church_id, family_number)` constraint.
- The family detail view now displays the family code and all linked members. The child count uses the configured `child` relationship value and child rows include member code, gender, date of birth and membership status.
- The application interface is English-only. Roman Urdu is not used in labels, navigation, reports, notifications or errors. Urdu-script text may still be configured as certificate/document content, while the surrounding application controls remain English.
- Family UI changes and the system-generated code migration have passed GitHub build verification.

## Invitation delivery hardening
- The invitation Edge Function now requires the exact `APP_ALLOWED_ORIGIN` secret and rejects requests when the origin is missing or mismatched; wildcard CORS is no longer used.
- Newly invited users are assigned to the resolved branch, including the head-office default. If account creation succeeds but church membership insertion fails, the temporary invited Auth user is deleted to avoid an orphan account.
- The function is deployed with JWT verification enabled. Actual email delivery still requires a verified custom SMTP sender in Supabase Auth, an allowed Site URL/redirect URL, and the `APP_ALLOWED_ORIGIN` and `APP_REDIRECT_URL` Edge Function secrets. Those provider credentials and the final app origin must be configured by the project owner in the dashboard; they are not stored in source control.

## Database RPC security hardening
- Revoked anonymous/public execution from expense approval, budget approval, asset disposal, depreciation posting, donation posting, expense posting, journal posting and certificate reissue RPCs; authenticated execution remains granted and each function retains its in-function church/action permission checks.
- The public certificate QR verification RPC remains intentionally available to anonymous users and returns only its limited verification projection.
- Supabase Security Advisor now reports no anonymous-executable SECURITY DEFINER RPCs other than the intentionally public certificate verification function. Authenticated SECURITY DEFINER functions remain subject to their own authorization checks and are reviewed during the deferred full security test phase.


## Backup snapshot coverage update
- The JSON snapshot now includes certificate numbering sequences (owner/admin read-only access), audit export metadata and the current user's notification records, in addition to the previously listed church-scoped tables.
- The backup format version is now 2 so that future restore validation can reject older snapshots that omit sequence and operational metadata.
- The export still does not include Auth identities/passwords or private Storage object bytes. A transactional restore is not enabled until the restore path can validate those dependencies and safely recover private files.


## Finance notification coverage
- Donation receipts now notify active owner/admin/accountant/finance users when a receipt transitions to posted; the posting user is excluded.
- Expenses now notify active owner/admin/accountant/finance users when an approved expense transitions to posted; the posting user is excluded.
- Notification bodies are generic and do not disclose donor details, amounts, private notes or pastoral case information. The existing realtime inbox delivers the records to each recipient.


## Action-specific permission defaults
- The server-side `private.has_church_permission` helper now applies separate defaults for view, create, edit, delete, approve and issue instead of granting every action merely because a role can access a module.
- The team permission editor uses the same action-specific defaults. Owners and administrators retain full access; explicit per-user permission overrides continue to take precedence for other roles.
- Existing RLS policies and protected RPCs call the shared helper, so the tightened defaults apply at the database boundary as well as in the UI.


## Family code sequence durability
- Family codes now use a private per-church sequence table instead of calculating the next number from the highest visible family record.
- Deleting a family cannot cause its code to be reused. The sequence table is not exposed through the public API; only the server-side trigger can advance it.
- The selected database currently has no family records, so no existing family data was changed by this update.


## Family-to-child relationship consistency
- Member profiles now use the same `child` relationship value as the Family Relationships register; older `son`/`daughter` values remain visible and counted for compatibility.
- The member-to-family selector displays both family name and the generated Family Code, reducing the chance of linking a child to the wrong household.


## Family relationship validation alignment
- Expanded the database relationship constraint to accept the relationship values used by both the member profile and family relationship forms, including child, grandparent, sibling, guardian, dependent and member.
- The forms now share the same relationship vocabulary. Existing son/daughter values remain valid so historical links are not invalidated.


## Church inventory module
- Added branch-aware inventory item records with unique church-scoped stock codes, categories, units, reorder levels and optional branch restrictions.
- Added append-only stock movement records for receipts, issues and adjustments. Database validation checks item/branch ownership, quantity direction and prevents stock from falling below zero.
- Added read-only stock-on-hand and low-stock report views grouped by branch.
- Low-stock threshold crossings create generic notifications for active church owners, administrators, pastors, secretaries and staff; the user posting the movement is excluded.
- Added Inventory to the action-level permission editor and Assets & Maintenance workspace. Stock movements cannot be edited or deleted; corrections must be entered as adjustments.
- Added inventory records to the church data export and advanced the snapshot format to version 3.
- Inventory workflows are implementation-complete at the schema/UI level but remain untested until the planned full functional/security/E2E phase.


## Inventory branch notification privacy
- Low-stock notifications are now restricted to church staff whose membership is global or assigned to the affected branch. Staff assigned to another branch do not receive the alert.


## Register pagination
- Generic operational registers now fetch records in 500-row pages instead of silently stopping at the first 100.
- The UI supports up to 10,000 rows per register load and displays an English warning when that safety cap is reached; larger datasets should be narrowed by date or exported in smaller ranges.


## Approval permission enforcement
- Financial approval/posting RPCs now require the explicit `approve` action instead of treating ordinary `edit` permission as approval authority.
- This covers expense approval/posting, budget approval, donation posting, journal posting and asset depreciation/disposal. Document verification/rejection also requires the certificate-documents `approve` action.
- Asset disposal/depreciation additionally require accounting edit permission for the ledger impact.


## UI action permission enforcement
- Added an authenticated, read-only permission-check RPC that delegates to the same database permission helper used by RLS.
- Generic registers now hide Add, Edit, Delete and approval/posting actions when the signed-in user lacks the corresponding action permission.
- Member and family screens now hide create/edit/archive/document controls according to their module permissions. Database RLS and protected RPC checks remain the final authority.


## Dependency security update
- Replaced the stale npm-registry SheetJS package with the official SheetJS 0.20.3 tarball from the vendor CDN.
- Upgraded jsPDF to 4.2.1 and Vite to 6.4.5 to address published security advisories.
- GitHub production build completed successfully after the upgrades; the install step reported **0 npm audit vulnerabilities**.


## Dashboard inventory alert KPI
- Added a low-stock item count to the dashboard. The count is shown only when the current user has inventory view permission; otherwise the KPI displays `Restricted` rather than leaking branch inventory information.


## Certificate workflow notifications
- Certificate status transitions (submitted, under review, approved, issued, rejected or cancelled) now send generic notifications to active church reviewers and the applicant, where applicable.
- Notifications are branch-scoped for reviewers, exclude the acting user, avoid duplicate applicant delivery and do not disclose personal details or private reviewer notes.


## Backup storage coverage
- Version 5 JSON exports now include the binary contents of files under the church's private-document and branding storage folders, with MIME type, path and size metadata.
- Export safety limits are 2,000 files and 50 MB total. If listing or downloading any file fails, the export is aborted rather than silently creating a partial archive.
- Added owner/admin-only read access for listing branding assets. Private documents continue to use the existing church document view policy.
- Authentication identities and passwords remain excluded. Transactional database restore and storage-file recovery are now implemented with owner-only preflight and tenant/path validation; see the restore-integrity sections below. The workflow is not yet functionally tested.


## Transactional backup restore implementation
- Added an owner-only `restore_church_backup` RPC that restores the database snapshot in one PostgreSQL transaction. Any validation or foreign-key failure rolls back all database changes.
- Restore is restricted to a newly created target church containing only its initial owner and head-office branch. It refuses to overwrite a workspace that already has operational data.
- The current signed-in owner must also be the active owner in the source backup. Referenced Auth users must still exist in the same Supabase project; passwords and Auth identities are not recreated.
- Restore preserves original family codes, certificate numbering sequences, chart-of-account hierarchy, member/family links and certificate correction chains. Inventory history is replayed chronologically and checked for negative running balances.
- Private documents and branding files are uploaded to the target church paths before the database transaction. If file upload or the database transaction fails, uploaded files are removed as a compensating rollback. PostgreSQL data is atomic; Supabase Storage and PostgreSQL cannot share one cross-service ACID transaction.
- The UI accepts version 5 JSON backups, validates row/file counts and sizes, and requires explicit confirmation before restoring. Safety limits: 100,000 database records, 2,000 files and 50 MB storage data.
- **Restore is implemented but not yet functionally tested.** The earlier note that the selected project had no Auth users or church workspaces is superseded: the live project now has 3 Auth users, 2 church workspaces and the registered Support Owner. A controlled restore into a separate new empty target workspace remains a final acceptance requirement; existing workspaces must not be overwritten.

- Version 5 restore now validates the exact storage object manifest, bucket, target path, file count and byte totals inside the database restore transaction; direct RPC calls cannot skip the file upload step.

- Notification backup rows remain scoped to the signed-in owner by the existing per-user inbox RLS policy; other members' inbox notifications are intentionally not exported.


## Database performance hygiene
- Added covering indexes for all public foreign-key columns to prevent slow parent-row deletes/updates and improve joins as church data grows.
- Removed redundant duplicate indexes and combined overlapping branch/profile SELECT policies without weakening their access conditions.
- Optimized pastoral RLS policies to evaluate the current authenticated user once per statement.
- The Supabase performance advisor now reports no unindexed foreign keys, duplicate indexes or multiple-permissive-policy warnings. It still lists unused indexes because this project currently has no real church workload; retain the FK indexes until workload-based measurements justify any removal.

- Additional custom UI gates now cover certificate submit/review/approve/issue/reissue/print actions, dashboard member registration and bank-statement CSV import.


## Backup restore integrity hardening
- Corrected the server-side row remapper so every restored database record is reassigned from the source `church_id` to the target workspace while retaining source record UUIDs to preserve all snapshot foreign-key relationships.
- Tenant-scoped storage paths are remapped to the target workspace. The remapper rejects any row whose source tenant key does not match the declared backup workspace.
- The remapping helper was applied to Supabase and included as migration `20261125190000_fix_backup_restore_tenant_remapping.sql`. A direct SQL unit check confirmed that both `church_id` and storage paths map to the target while unrelated fields remain unchanged.
- The browser restore flow now avoids deleting uploaded storage files when the RPC outcome is ambiguous (for example, a network failure after the server may have committed). It cleans up only when the database explicitly rejects the transaction, preventing a committed restore from being left with missing files.

## Family registration and child workflow
- Family registration codes are generated by the database sequence and displayed in the family register and family detail view.
- Family detail now provides an Add child / member action that opens a member profile pre-linked to that family. Relationship choices distinguish child, son and daughter; member profile captures gender, date of birth and membership status.

## Access matrix coverage
- Added member-document actions to the team custom permission matrix. Server-side RLS remains the enforcement boundary; UI checks are supplementary.
- Software interface copy is maintained in English; Roman Urdu is not used in application labels or system messages.


## Reporting and email delivery notes
- Added the read-only `family_directory_report` view (security-invoker) with generated family code, family name, primary contact, linked member count and child count. It is available in the Reports hub and inherits row-level security from its source tables.
- The invitation Edge Function is deployed with JWT verification and server-side role/branch checks. SMTP delivery is code-ready but still requires the deployed app origin, redirect URL and a verified SMTP sender to be configured in Supabase Dashboard. See `docs/email-invitations.md`; credentials must never be committed to Git.
- Build checks have passed for the family report migration and UI commits. Full transactional restore testing still requires a controlled source backup and a newly created empty target workspace; it is not being simulated against live church data.

- Added a confidential, security-invoker pastoral due/overdue follow-up register. It exposes only the case subject, due time, assigned user and overdue flag; access continues to follow the source pastoral tables' RLS policies.

- Standardized date, time and number formatting to the explicit English `en-GB` locale instead of inheriting the browser language. Certificate PDF generation selects English templates so the generated document language matches the current PDF renderer; Urdu-script PDF output is not advertised until proper font shaping is implemented.

- Added source/target tenant remapping and strict storage-path validation to backup restore. Both the browser and transactional database function reject dot-segment paths; a SQL check confirmed normal target paths are accepted and traversal paths are rejected.
- Restore now rejects database storage references that are not inside the source church folder, in addition to validating every uploaded manifest path and rejecting `.` / `..` path segments. A SQL check confirmed valid tenant-scoped paths are remapped to the target workspace.
- The separate church workspace logo path is also validated against the source tenant before it is remapped; blank logo paths remain null. This closes the metadata path outside the table-row restore path.
- Added an owner-only server-side restore preflight. Before any file upload, the RPC verifies the target has only its initial owner/head-office branch, no operational rows and no objects in either church storage bucket. Anonymous execution is revoked; authenticated execution is granted. This prevents overwriting existing target storage during restore.


## Church username-login foreign-key indexing
- Added covering indexes for the branch, creator and Auth user foreign keys on `church_login_accounts`.
- Applied migration `20261125121057_index_church_login_account_foreign_keys` to the selected Supabase project and committed the matching migration file.
- Supabase Performance Advisor now reports zero unindexed foreign keys and zero duplicate-index findings. Unused-index notices remain expected while the project has no real church workload.


## Operations permission-key alignment
- Audited the live Supabase RLS policies against the operations workspace UI permission checks.
- Finance registers now resolve to their actual database permission modules: expenses, donations, budgets or accounts. Attendance service scheduling now checks the dedicated services permission instead of reusing attendance permissions.
- Dashboard expense alerts now require the same expenses:view permission used by the expense register and its RLS policies.
- This aligns UI action visibility with database authorization without broadening any role or bypassing RLS. Full role-by-role verification remains part of the later acceptance phase.


## Branch Administrator role
- Added a dedicated `branch_admin` church membership role. The database requires every Branch Administrator to have a branch assignment.
- Branch Administrators can manage branch-scoped people, families, member documents, certificates, attendance, services, events, ministries, assets and inventory. They cannot manage church-wide finance, pastoral case records, branches or church settings by default.
- Branch Administrators can create only secretary, ministry leader, staff, volunteer and member accounts, and can reset passwords only for non-privileged active users in their own branch. They cannot promote users to pastor, accountant, branch administrator or church administrator. Only the Church Owner can assign another Branch Administrator or Church Administrator.
- Membership update policies prevent Branch Administrators from changing their own membership or promoting users into privileged roles. Branch-scoped access excludes unassigned/global rows and does not grant finance or pastoral permissions. Branch-level RLS denies access to unassigned/global rows for Branch Administrators.
- Updated the team management screen and deployed both user-creation and password-reset Edge Functions (version 3).
- Full branch-isolation and role-escalation tests remain in the deferred acceptance phase.


## Platform Support Owner console
- A separate Supporting Portal tab, Support Owner login, one-time bootstrap registration and church-directory overview are implemented. This identity is separate from every church account and is not assigned ordinary church-admin permissions.
- The singleton database record prevents a second Support Owner registration. The Edge Function validates the Support Owner role and singleton account before returning cross-church directory data.
- The singleton Support Owner was registered in the selected project; never run the one-time registration again. Subsequent work added audited account recovery, bulk password-reset history, church access/plan controls, backup scheduling/restore history, demo-request inbox and support replies.


## Branch authorization hardening — 26 November 2026
- Added server-side branch-scope checks to certificate creation, status transitions, document verification/rejection and certificate reissue. Reissued certificates now retain the original branch assignment.
- Added branch-scope checks to expense approval and posting, donation posting, and asset depreciation/disposal RPCs. Church-wide financial journal posting remains governed by the explicit accounts approval permission and is not granted to Branch Administrators by default.
- Applied the SQL changes directly to the selected Supabase project and committed matching migrations: `20261126100000_enforce_certificate_branch_scope.sql`, `20261126110000_enforce_branch_scope_on_financial_and_certificate_rpcs.sql`, and `20261126120000_enforce_branch_scope_on_asset_accounting_rpcs.sql`.
- SQL definition checks confirmed the branch helper is present in the modified RPCs. Runtime role-isolation tests remain pending until test church, branch and user accounts exist.
- The two RLS-enabled account tables with no policies (`church_login_accounts`, `platform_support_accounts`) have no direct anon/authenticated grants; they remain accessed through their controlled server-side functions. Do not add permissive policies to silence the informational linter notice.
- GitHub build #250 passed for the first certificate branch-scope migration. Later branch-hardening migrations require their own build run; the GitHub workflow verifies frontend compilation only and does not deploy Cloudflare.

- Tightened `private.has_church_branch_access`: users assigned to a branch can no longer see records with a NULL/unassigned branch. Only church owners/admins or genuinely unassigned global church staff can access unassigned records; assigned branch staff must match the record's branch. This is applied centrally to RLS policies and protected RPCs that use the helper.

## Church creation authorization hardening — 26 November 2026
- Closed a church-onboarding bypass: the former authenticated `create_church` RPC allowed any signed-in user to create additional church workspaces without the required official church email.
- Revoked execution of the old RPC from PUBLIC, anon, authenticated and service_role. Added a service-role-only creation RPC that requires an existing initial owner Auth user and explicitly checks the PostgREST service_role claim.
- Updated the `register-church` Edge Function to create the initial church through the trusted service-role RPC while retaining the official church email validation, owner account, username mapping and returned login session. Deployed Edge Function version 6 (ACTIVE).
- Removed the in-app “Create another church” shortcut. New church workspaces must go through the official registration form and supply the church email.
- Database and source changes are committed. A live registration test still requires an actual registration using a valid official church email and a test administrator password; no church or Auth user currently exists in the selected project.


## Online development continuation — 30 November 2026
- Added a dedicated Notifications destination in the church workspace navigation and connected the header notification button to the persistent per-user inbox. Existing realtime delivery and read-state actions are reused.
- Tightened Support Owner church registration so an official church email is required and validated in the UI before submission, matching the server-side onboarding requirement. Staff users still do not need individual email addresses.
- Cloudflare production workflow completed successfully for the notification navigation commit (`ffe007d36dbdbf4f58840363b1f2c0fd642f465e`) and the official-email registration requirement commit (`437abae56ae45c4cbd2257c557af9efc751cdf29`). This confirms the build and deploy steps completed; it does not replace the deferred functional/security acceptance phase.


## Support Owner audit history and scheduled backup readiness — 30 November 2026
- Added a private `platform_support_audit_logs` table with RLS enabled and no direct `anon` or `authenticated` privileges; only the Supabase service role can write or read it through the Support Owner Edge Function.
- Added Support Owner audit events for church suspension/reactivation, individual and bulk password resets, plan changes, backup schedule changes, backup restores/failures, support replies and inbox read actions. Audit details never contain password values or temporary credentials.
- Added a read-only Audit History tab to the Supporting Portal, restricted by the existing Support Owner authentication guard and limited to the latest 200 records.
- Deployed `support-portal-auth` version 34 (ACTIVE). The function uses a pinned npm dependency rather than the previously used esm.sh import to avoid a deployment bundling failure.
- Confirmed the audit table has RLS enabled, no SELECT privilege for `anon` or `authenticated`, and INSERT privilege for `service_role`. No audit events exist yet because no Support Owner operation has been executed since the audit trail was installed.
- Confirmed the scheduled backup worker is ACTIVE, the five-minute `pg_cron` job is enabled, the private job token is configured, recent worker HTTP calls returned 200 without timeout, and five completed backup records exist. A controlled restore remains part of the final acceptance-testing phase.
- The Supabase security advisor still reports pre-existing security-definer RPC notices and intentionally server-only tables with RLS but no direct client policies. These are not to be “fixed” by adding permissive policies; each RPC must be reviewed against its authorization checks before changing grants.
- The Cloudflare workflow for the Support Portal UI and documentation is running; production deployment is not claimed until the latest workflow finishes successfully.


## Asset accounting permission alignment — 30 November 2026
- Corrected an authorization mismatch where asset depreciation/disposal checked `assets:approve` plus `accounts:edit`, but their nested journal posting call also demanded `accounts:approve`. The UI exposed the asset action based on the asset approval permission, so this could reject valid users unexpectedly.
- Added a transaction-local internal posting context used only by the protected asset depreciation/disposal RPCs. The parent RPCs still require asset approval, accounts edit permission and branch access; direct journal posting still requires `accounts:approve`.
- Journal balance, minimum line count, active same-church account validation and posted-entry locking remain enforced.
- Applied and committed migration `20261130120640_align_asset_posting_permissions.sql`. Database definition checks confirmed the internal context is present in both asset RPCs and the journal posting permission gate.
- Runtime role-based posting checks remain part of the final acceptance phase; no financial entries were created during this development change.


## Support access recovery integrity — 30 November 2026
- Hardened church reactivation so every saved user account and membership restoration result is checked rather than silently ignored.
- If any user state fails to restore, the church-level access status is still made explicit, a partial audit event records restored/failed user counts and failed user IDs, and the Support Owner receives a visible error directing them to the audit history.
- Deployed `support-portal-auth` version 35 (ACTIVE). Runtime failure-injection remains for the final acceptance phase.


## Platform foreign-key indexing — 30 November 2026
- Re-ran the Supabase Performance Advisor after adding the Support Owner audit and platform operations tables. It identified 11 missing FK indexes across backup history, schedules, platform module mapping, support messages and Support Owner audit history.
- Added all 11 covering indexes in migration `20261130120804_index_platform_foreign_keys.sql` and applied it to the selected Supabase project.
- Re-ran the Performance Advisor: the unindexed-foreign-key finding is now absent. Remaining notices are unused indexes, expected because the project has only a small amount of operational test data; indexes are retained for expected production access paths.


## Migration archive and security-advisor reconciliation — 30 November 2026
- Aligned every committed migration filename with its applied Supabase migration version. The four branch-scope migration files were re-applied idempotently to record them in the migration ledger, then renamed to the exact applied versions. The asset migration includes the internal journal-posting permission context.
- The repository now has 129 migration files and all 129 exactly match the live Supabase migration version/name ledger. Eleven previously missing SQL sources were reconstructed from the live schema, constraints, policies, triggers and function definitions, then committed under their already-applied migration versions. A clean-room migration execution remains part of final acceptance; the backup worker's five-minute cron HTTP job is project-specific and must be configured with the new project's URL and publishable key.
- Four branch-scope migrations are now recorded in the database migration history and match the repository filenames exactly.
- Security checks confirm all 54 public tables have RLS enabled. The 10 RLS-enabled tables with no policies have no direct `anon` or `authenticated` table privileges and are intentionally accessed only by controlled server-side functions.
- All public SECURITY DEFINER RPCs except the public QR verifier reject anonymous execution. The public QR verifier intentionally returns only church name, certificate type, registration number, issue time and validity; it exposes no personal identity fields. Thirteen authenticated SECURITY DEFINER operations enforce module/branch permissions and require direct-RPC authorization tests in final acceptance.
- All SECURITY DEFINER functions in the `public` and `private` schemas have an explicit fixed/empty search_path. The Supabase Security Advisor also reports the `pg_net` extension in the public schema and disabled leaked-password protection; leaked-password protection requires a Supabase Auth dashboard setting and remains an external release-hardening item.
- The Supabase Performance Advisor reports no unindexed foreign keys after the platform indexing migration. Unused-index notices remain informational while the project has little production workload.


## Church onboarding entry-point cleanup — 30 November 2026
- Removed the unused legacy public church self-registration branch from the main login interface and deleted its optional-email validation path. The main login now exposes Sign In, Supporting Portal and Request a Demo only.
- Church registration remains a Support Owner operation in the Supporting Portal, where the official church email is required. Staff still do not need individual email addresses.
- The Supporting Portal remains login-only for the singleton Support Owner; no public Support Owner registration tab is exposed.

- Made Support Owner audit history append-only: update/delete are blocked by a database trigger, and the service role has only SELECT/INSERT privileges. Verified the trigger exists and service-role UPDATE/DELETE privileges are false.

## Recovered migration source archive — 30 November 2026
- Recovered the 11 previously uncommitted SQL migration sources from the live Supabase schema and function definitions. The reconstructed files cover certificate notification deduplication, platform controls/module catalog/support messages, suspension state, private support storage, scheduled backup tables/secrets, backup export/merge restore, restore history, automatic schedule initialization, donation types and multiple support attachments.
- Confirmed the repository contains 129 SQL migration files and the live Supabase migration ledger contains 121 entries; every version/name pair matches exactly, with no missing database source and no unrecorded repository migration.
- The recovered scheduled-backup foundation migration intentionally does not hard-code a project URL or publishable key. On a new Supabase project, configure the five-minute pg_cron HTTP call after deploying `platform-backup-worker`; use the new project's publishable key only, never the service-role key.
- The recovered SQL files have not yet been applied to a clean project. A clean-room migration run, schema diff and backup-worker cron setup remain in the final acceptance phase.


## Notifications module visibility alignment — 30 November 2026
- Audited all 19 main navigation keys against `platform_module_catalog` and found `notifications` was missing. Because navigation is filtered by the active module catalog, the new Notifications page and header Bell action could be hidden for churches with module filtering enabled.
- Added the `notifications` module catalog row (Communication / Bell) in migration `20261130122136_add_notifications_module_catalog_entry.sql`.
- Rechecked the live database: all 19 navigation keys now have an active catalog entry; no unused catalog keys remain.

- A separate Platform Super Admin identity was briefly proposed during development but was not part of the confirmed role requirements. Its unused table and audit-role column were rolled back, its endpoint was replaced with a disabled response, and the separate UI/route was removed. The single registered Support Owner remains the only global portal identity.

- The temporary `platform-admin-auth` function is now a disabled 410-response stub with no database access; no Platform Super Admin account exists, and the unrequested UI route/component has been removed. The migration history records the add/rollback pair so all 128 migrations remain reproducible and aligned.

- Disabled the legacy `invite-church-member` email endpoint (ACTIVE version 13 returns HTTP 410). The active Team Management workflow uses `create-church-user` with an internal non-deliverable auth alias; staff do not need email addresses or SMTP.

- Restored the requested login footer credits in the live global login settings and changed the UI to render multi-line footer text without appending the old generic credit. The footer now credits NOSHAAB TECH, AI ChatGPT and Ricky Hameed for concept, writing and testing.

- Removed the configured login logo image from the live login screen while retaining the full background wallpaper and multi-line NOSHAAB TECH credit footer. The login designer now defaults to no logo; a logo appears only when explicitly enabled.

- Added per-user navigation filtering using the authenticated member's server-side `can_church_action(..., 'view')` permissions. Dashboard, personal notifications and church support remain available to active members; Team is limited to owner/admin/branch-admin, Settings to owner/admin, and Reports appears only when at least one report source is viewable. The active route falls back to an allowed module after permission or workspace changes.
- Added append-only church audit events for membership create/role/status/branch/removal changes and custom permission changes. Staff account creation and password resets now write church audit records; passwords and credential values are never stored. Failed account-creation audit writes roll back the new Auth user, membership and username mapping.
- Extended church data backup/restore to include custom Donation Types. The restore RPC allowlist and version 6 export table list now both include `donation_types`.
- Disabled the legacy email invitation endpoint; staff account onboarding remains email-free.

- Migration reconciliation after team-audit and donation-type restore additions: the repository contains 128 SQL migration files and the live Supabase ledger contains 128 entries; all 128 version/name pairs match exactly.

- Added controlled team-role editing in Team Management. The Church Owner can assign supported church roles; Church Admin cannot promote users to Admin/Branch Admin; Branch Admin can change only permitted non-privileged roles inside the assigned branch. Database trigger enforcement protects direct API updates, and the after-trigger records every role change in the church audit log.

- Migration reconciliation after the team-role guard: 133 repository SQL migration files and 133 live Supabase ledger entries, with all 133 version/name pairs matching exactly.

## Security advisor review — 30 November 2026
- The 10 RLS-enabled tables with no client policies are server-only identity/platform tables (`church_login_accounts`, backup job secrets/runs/schedules, church controls, Support Owner accounts/audit/messages and login-screen settings). They remain inaccessible through ordinary client RLS; Edge Functions use the service role after explicit authentication and authorization.
- The 13 authenticated SECURITY DEFINER workflow RPCs flagged by the advisor were inspected. They require active church permissions; branch-scoped workflows also validate branch access. They are intentional transactional operations for posting journals/donations/expenses/budgets/assets, certificate workflows and pledge allocations. They are not granted to anon.
- `verify_certificate` is intentionally callable by anon for QR verification and returns only church name, certificate type, registration number, issue timestamp and validity; it does not return personal names, CNICs or private attachments.
- `pg_net` remains in the public schema because the enabled five-minute backup cron calls `net.http_post`; moving the extension without migrating the cron command would break scheduled backups.
- Leaked-password protection remains an account-plan limitation on the current Free-tier Supabase setup; application password minimums remain enforced. Revisit this setting only if the Supabase plan supports it.

- Added explicit create/edit/delete permission checks to the Donation Types screen. The UI now follows the same `donations` action permissions enforced by its RLS policies, including activation/deactivation and removal controls.

- Corrected the permission editor's Branch Administrator default display to match the database helper: all six actions are available only across the assigned branch's permitted people, certificate, attendance, ministry, asset and inventory modules.

- Expanded church audit coverage to chart of accounts, journal entries/lines, budgets, pledges/allocations, bank reconciliation, inventory, donation types, asset maintenance and depreciation. The audit trigger skips backup-restore transactions so restoring a snapshot does not generate duplicate audit entries; Support Owner restore history remains recorded separately.

- Latest online development additions: user-permission-aware navigation, editable role hierarchy with database guard, church team audit trail, operational audit coverage, and Donation Types permission enforcement. Final build/deployment status is tracked by the latest GitHub Actions run.

- Added a built-in Node test suite (`npm test`) with nine CI invariant checks: navigation/type/permission-map consistency, backup-export/restore table-set parity, email-free staff onboarding and server-side role checks, database role guard/audit wiring, Donation Types action permissions, unique migration naming, and no service-role secret in browser source. The latest workflow run passed all nine tests, the production TypeScript/Vite build, dependency audit and Cloudflare deployment.


## Sunday School and Widows Support & Welfare — 1 December 2026
- Added the Sunday School module with child registration, classes and age bands, teacher assignments, lesson sessions and attendance/check-in/check-out.
- Family-registered children link to their existing Member ID. The database copies the child's name, date of birth and gender from the Member Register and rejects links unless the member is recorded in a family relationship as child/son/daughter. External children can be registered directly without creating a duplicate Member or Family record.
- Added a separate safeguarding record with guardian contact, emergency contact, allergy/medical notes, consent, photo permission and authorized pickup. Safeguarding access is separately permissioned; medical, contact and pickup details are redacted from general audit snapshots. Attendance requires granted guardian consent, and check-out validates the collecting adult against the guardian/authorized pickup list.
- Added Widows Support & Welfare with widow/other dependent registration, household income and housing assessment, eligibility review, monthly/emergency/medical/food/rent/utility assistance, approval controls, payment history and a currency-separated fund ledger/balance summary.
- Welfare approval requires eligible status. A case cannot be marked paid until the full approved amount is recorded in the welfare disbursement ledger; disbursements cannot exceed the approved amount or use a mismatched currency.
- All new records have church/branch scoping, action-level RLS, audit events and version 6 backup/restore coverage. Member lookup views use security-invoker mode; Sunday School sees only family-registered children, and welfare member lookup respects the existing Member Directory permissions.
- Applied four migrations to the live Supabase project: 20261201072616, 20261201072630, 20261201072638, and 20261201072737. All eight new data tables currently contain zero rows; no test church or dummy records were created.
- GitHub PR #1 contains the frontend and migration files. Pull-request CI passed dependency audit, all nine project invariant tests and the production build. Production deployment is intentionally skipped on the feature branch; merge/deployment and end-to-end testing remain pending.
- Security Advisor confirms no remaining security_definer_view findings. Existing platform-only RLS notices and the previously documented SECURITY DEFINER workflow warnings remain; no blanket all-clear claim is made.


## E2E acceptance testing — 1 December 2026
- Ran nine rollback-only database acceptance tests covering family-child identity linking, rejection of adult member links, external child registration, guardian-consent attendance blocking, authorized pickup enforcement, welfare eligibility/approval/payment gates, currency and overpayment rejection, sensitive audit redaction, branch-scoped permission checks and cross-church relation isolation. All nine passed.
- Ran a version 6 restore acceptance test against a newly created synthetic target workspace with the normal system-seeded chart of accounts and Cash on Hand account. Preflight passed; the restore RPC processed all 48 backup tables and restored 16 synthetic records across branch membership, family/member relationships, chart-of-accounts hierarchy, financial account links, Sunday School safeguarding/attendance and Welfare ledger records. Tenant-owned UUIDs and their foreign-key references were remapped; authentication user IDs were preserved. All assertions passed.
- The tests ran inside rollback-only database subtransactions. Final verification found zero E2E test churches and all eight Sunday School/Welfare tables still contain zero records. No live church records or financial data were modified.
- Fixed the version 6 restore blockers found during acceptance: new churches seed default chart/financial accounts, so restore preflight now recognizes only the exact system defaults and rejects customized targets; restore removes those defaults before applying the backup. Tenant-owned UUIDs and cross-table references are now deterministically remapped to the target church. The backup screen's file label now correctly says Version 6.
- Added and applied migration `20261201075712_harden_v6_backup_restore_remapping.sql`. The live migration ledger and repository now include this 134th migration.
- Remaining browser-level acceptance: signed-in owner export/download, private storage file upload/restore, real UI permission checks across roles and branches, and a final visual workflow pass. These require a live authenticated browser session; the database restore RPC itself has passed the synthetic end-to-end test.
- Existing Supabase Advisor warnings remain documented: public QR verifier SECURITY DEFINER access, 13 authenticated workflow SECURITY DEFINER RPCs, pg_net in public, leaked-password protection disabled on the current plan, and two intentional child-lookup permissive-policy performance warnings. No blanket security-clear claim is made.
