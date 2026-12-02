import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (path) => readFileSync(join(process.cwd(), path), "utf8");

test("all navigation keys are typed and have an access rule or an explicit public-member exception", () => {
  const app = read("src/App.tsx");
  const types = read("src/types.ts");
  const navBlock = app.match(/const nav:[\s\S]*?=\s*\[([\s\S]*?)\];/);
  assert.ok(navBlock, "main navigation declaration exists");
  const navKeys = [...navBlock[1].matchAll(/key:\s*"([^"]+)"/g)].map((match) => match[1]);
  const typeKeys = [...types.matchAll(/"([A-Za-z][A-Za-z0-9_]*)"/g)].map((match) => match[1]);
  const permissionBlock = app.match(/const moduleChecks:[\s\S]*?=\s*\{([\s\S]*?)\};/);
  assert.ok(permissionBlock, "per-user module permission map exists");
  const checkedKeys = [...permissionBlock[1].matchAll(/^\s*([A-Za-z][A-Za-z0-9_]*):\s*\[/gm)].map((match) => match[1]);
  const exceptions = new Set(["dashboard", "team", "settings", "notifications", "support", "reports"]);
  for (const key of navKeys) {
    assert.ok(typeKeys.includes(key), `ModuleKey must include ${key}`);
    assert.ok(checkedKeys.includes(key) || exceptions.has(key), `Navigation module ${key} needs an explicit access rule`);
  }
});

test("church backup export and transactional restore use exactly the same table set", () => {
  const backup = read("src/components/ChurchDataBackup.tsx");
  const backupBlock = backup.match(/const BACKUP_TABLES = \[([\s\S]*?)\] as const/);
  assert.ok(backupBlock, "backup table list exists");
  const exported = [...backupBlock[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  const migrationName = readdirSync("supabase/migrations").find((name) => name.endsWith("_include_donation_types_in_church_backup_restore.sql"));
  assert.ok(migrationName, "version 5 restore allowlist migration exists");
  const restore = read(join("supabase/migrations", migrationName));
  const restoreBlock = restore.match(/v_order text\[\]:=array\[([\s\S]*?)\];/);
  assert.ok(restoreBlock, "transactional restore table order exists");
  const restored = [...restoreBlock[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  const staffRestorePatch = readdirSync("supabase/migrations")
    .filter((name) => name.endsWith(".sql"))
    .map((name) => read(join("supabase/migrations", name)))
    .find((sql) => sql.includes("restore_church_backup_impl") && sql.includes("'chart_of_accounts','members','church_staff','families'"));
  assert.ok(staffRestorePatch, "Staff & Teams must be included in the transactional restore allowlist");
  restored.push("church_staff");
  assert.equal(new Set(exported).size, exported.length, "backup table list contains no duplicates");
  assert.equal(new Set(restored).size, restored.length, "restore table list contains no duplicates");
  assert.deepEqual([...exported].sort(), [...restored].sort(), "every exported table must be restored and vice versa");
});

test("staff onboarding stays email-free and validates church role and branch server-side", () => {
  const fn = read("supabase/functions/create-church-user/index.ts");
  assert.match(fn, /auth\.getUser\(\)/);
  assert.match(fn, /church_members/);
  assert.match(fn, /callerMembership\.role/);
  assert.match(fn, /login\.church360\.invalid/);
  assert.match(fn, /Only the Church Owner can create another administrator/);
  assert.match(fn, /Branch Administrators can create only/);
  assert.match(fn, /audit_logs/);
});

test("church role changes are guarded in the database and audit history", () => {
  const migration = readdirSync("supabase/migrations").find((name) => name.endsWith("_guard_church_member_role_changes.sql"));
  assert.ok(migration);
  const sql = read(join("supabase/migrations", migration));
  assert.match(sql, /guard_church_member_role_change/);
  assert.match(sql, /Only the Church Owner can assign Administrator or Branch Administrator roles/);
  assert.match(sql, /Branch Administrator/);
  const audit = read("supabase/migrations/20261130124924_audit_church_team_membership_and_permissions.sql");
  assert.match(audit, /team_member_role_changed/);
  assert.match(audit, /team_permission_changed/);
});

test("Donation Types UI follows create, edit and delete action permissions", () => {
  const component = read("src/components/DonationTypesModule.tsx");
  assert.match(component, /can_church_action/);
  for (const action of ["create", "edit", "delete"]) assert.match(component, new RegExp(`"${action}"`));
  assert.match(component, /disabled={!canEdit}/);
  assert.match(component, /disabled={!canDelete}/);
});

test("migration files are uniquely versioned and use the Supabase migration naming format", () => {
  const files = readdirSync("supabase/migrations").filter((name) => name.endsWith(".sql"));
  const versions = files.map((name) => {
    assert.match(name, /^\d{14}_[a-z0-9_]+\.sql$/);
    return name.slice(0, 14);
  });
  assert.equal(new Set(versions).size, versions.length, "migration versions must be unique");
});

test("browser source never includes a Supabase service-role secret", () => {
  const sourceFiles = readdirSync("src", { recursive: true }).filter((name) => String(name).endsWith(".ts") || String(name).endsWith(".tsx"));
  for (const file of sourceFiles) {
    const content = read(join("src", file));
    assert.doesNotMatch(content, /SUPABASE_SERVICE_ROLE_KEY/);
  }
});

test("Sunday School and welfare records are tenant-scoped, permission-checked and audited", () => {
 const migration=read("supabase/migrations/20261201072616_sunday_school_and_widows_welfare_foundation.sql");
 const hardening=read("supabase/migrations/20261201072630_secure_sunday_school_and_welfare_links.sql");
 for(const table of ["sunday_school_classes","sunday_school_students","sunday_school_student_safety","sunday_school_sessions","sunday_school_attendance","welfare_beneficiaries","welfare_assistance","welfare_fund_transactions"]) {
  assert.ok(migration.includes(table));
  assert.ok(migration.includes("private.has_church_permission"));
  assert.ok(migration.includes("create trigger %I"));
 }
 assert.ok(migration.includes("sync_sunday_school_student_member"));
 assert.ok(hardening.includes("validate_church_module_relations"));
 assert.ok(hardening.includes("confidential_notes"));
 const access=read("supabase/migrations/20261201072638_branch_scoped_sunday_school_and_welfare_approvals.sql");
 assert.ok(access.includes("has_church_branch_permission"));
 assert.ok(access.includes("guard_welfare_assistance_transition"));
 assert.ok(access.includes("guard_welfare_disbursement"));
 assert.ok(access.includes("guard_sunday_school_attendance_safeguarding"));
});
test("new modules are included in version 6 backup export and restore", () => {
 const backup=read("src/components/ChurchDataBackup.tsx");
 assert.ok(backup.includes("version:6"));
 for(const table of ["sunday_school_classes","sunday_school_students","sunday_school_student_safety","sunday_school_sessions","sunday_school_attendance","welfare_beneficiaries","welfare_assistance","welfare_fund_transactions"]) assert.ok(backup.includes('"'+table+'"'));
 const migration=read("supabase/migrations/20261201072616_sunday_school_and_widows_welfare_foundation.sql");
 assert.ok(migration.includes("restore_church_backup_impl"));
});


test("dashboard does not disguise failed data loads as zero and keeps currencies separate", () => {
  const app = read("src/App.tsx");
  const dashboard = app.match(/function Dashboard\([\s\S]*?\n}\n\nfunction Certificates/);
  assert.ok(dashboard, "dashboard component exists");
  assert.match(dashboard[0], /setLoadError/);
  assert.match(dashboard[0], /Unavailable/);
  assert.match(dashboard[0], /currency_code/);
  assert.match(dashboard[0], /donationTotals/);
  assert.match(dashboard[0], /availableNavKeys\.includes/);
  assert.doesNotMatch(dashboard[0], /Development roadmap/);
});


test("dashboard metrics and alerts are limited to modules the signed-in account can view", () => {
  const app = read("src/App.tsx");
  const dashboard = app.match(/function Dashboard\([\s\S]*?\n}\n\nfunction Certificates/);
  assert.ok(dashboard, "dashboard component exists");
  for (const key of ["members", "families", "certificates", "attendance", "donations"]) {
    assert.ok(dashboard[0].includes(`availableNavKeys.includes("${key}")`), `${key} metrics must be permission-gated`);
  }
  assert.match(dashboard[0], /stats\.filter\(s=>!s\.target\|\|availableNavKeys\.includes\(s\.target\)\)/);
  assert.match(dashboard[0], /availableNavKeys\.includes\("pastoral"\)/);
  assert.match(dashboard[0], /availableNavKeys\.includes\("finance"\)/);
  assert.match(dashboard[0], /availableNavKeys\.includes\("assets"\)/);
  assert.match(dashboard[0], /availableNavKeys\.includes\("events"\)/);
});

test("Support Portal configuration actions are backed by authenticated database handlers", () => {
  const fn = read("supabase/functions/support-portal-auth/index.ts");
  const ui = read("src/components/PlatformConfiguration.tsx");
  for (const action of ["module_configuration", "sync_module_catalog", "save_module_catalog", "set_church_modules", "save_login_settings", "create_login_asset_upload", "public_login_settings"]) {
    assert.ok(fn.includes('action === "' + action + '"'), `Edge Function must handle ${action}`);
  }
  assert.match(fn, /platform_module_catalog/);
  assert.match(fn, /platform_church_modules/);
  assert.match(fn, /platform_login_screen_settings/);
  assert.match(fn, /getPublicUrl\(path\)/);
  assert.match(ui, /Choose Church/);
  assert.match(ui, /OFF hides the module for this church but does not delete its records/);
  assert.match(ui, /catalog\.filter\(m=>m\.is_active\)\.map\(m=>/);
  assert.doesNotMatch(ui, /Central Module Catalog/);
});

test("Support Owner church registration creates an isolated church and initial admin without exposing a public registration action", () => {
  const fn = read("supabase/functions/support-portal-auth/index.ts");
  assert.match(fn, /action === "register_church_from_portal"/);
  assert.match(fn, /await requireOwner\(\)/);
  assert.match(fn, /admin\.auth\.admin\.createUser/);
  assert.match(fn, /admin\.rpc\("create_church"/);
  assert.match(fn, /church_login_accounts/);
  assert.match(fn, /church_registered_from_support_portal/);
  assert.match(fn, /No church account was kept/);
});
 
test("Church-wise module access loads on selection and saves each ON/OFF change immediately", () => {
  const ui = read("src/components/PlatformConfiguration.tsx");
  assert.match(ui, /Select a church above\. Its module list will load automatically/);
  assert.match(ui, /toggleChurchModule\(module:Module,enabled:boolean\)/);
  assert.match(ui, /call\("set_church_modules",\{churchId,churchModules:\[\{module_key:module\.module_key,is_enabled:enabled\}\]\}\)/);
  assert.match(ui, /Changes save automatically when you switch a module ON or OFF/);
  assert.match(ui, /catalog\.filter\(m=>m\.is_active\)\.map\(m=>/);
  assert.ok(ui.indexOf("Choose Church") < ui.indexOf("module-toggle-grid"), "church selection must appear before module toggles");
  assert.doesNotMatch(ui, /Central Module Catalog/);
});


test("Staff & Teams requires a central member record and keeps employment details separate", () => {
  const app = read("src/App.tsx");
  const types = read("src/types.ts");
  const ui = read("src/components/StaffManagement.tsx");
  const migration = read("supabase/migrations/20261202092600_create_church_staff_register.sql");
  assert.ok(app.includes('key: "staff", label: "Staff & Teams"'));
  assert.ok(app.includes('staff: ["staff"]'));
  assert.ok(app.includes('active === "staff" ? <StaffManagement'));
  assert.match(types, /"staff"/);
  assert.ok(ui.includes("Select existing church member *"));
  assert.ok(ui.includes("Personal details are taken from the central member record"));
  assert.ok(ui.includes("if(!form.member_id"));
  assert.ok(ui.includes("member_id:form.member_id,"));
  assert.ok(ui.includes('readOnly placeholder="Select a member above"'));
  assert.ok(migration.includes("member_id uuid not null references public.members(id) on delete restrict"));
  assert.ok(ui.includes('from("church_staff")'));
  assert.ok(!ui.includes('from("members").insert'));
  assert.ok(migration.includes("create table if not exists public.church_staff"));
  assert.ok(migration.includes("church_staff_one_record_per_member"));
  assert.ok(migration.includes("enable row level security"));
  assert.ok(migration.includes("has_church_branch_permission"));
  assert.ok(migration.includes("audit_church_staff_changes"));
});


test("Staff & Teams records are included in version 6 church backup and restore", () => {
  const backup = read("src/components/ChurchDataBackup.tsx");
  const migration = read("supabase/migrations/20261202092600_create_church_staff_register.sql");
  assert.match(backup, /"members","church_staff","family_relationships"/);
  assert.match(migration, /assert_church_backup_target_empty_impl/);
  assert.match(migration, /restore_church_backup_impl/);
  assert.match(migration, /'chart_of_accounts','members','church_staff','families'/);
  assert.match(migration, /remap_church_backup_row/);
});

test("Staff & Teams permissions are configurable separately from user-account management", () => {
  const team = read("src/components/TeamManagement.tsx");
  assert.match(team, /\["staff","Staff & Teams"\]/);
  assert.match(team, /moduleKey==="staff"\)return \["pastor","secretary"\]/);
  assert.match(team, /"staff","certificates"/);
});
