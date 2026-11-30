create table if not exists public.platform_backup_restore_runs (
  id uuid primary key default gen_random_uuid(),
  backup_run_id uuid not null references public.platform_backup_runs(id) on delete restrict,
  church_id uuid not null references public.churches(id) on delete cascade,
  status text not null default 'running' check (status in ('running','completed','failed')),
  restored_by uuid references auth.users(id) on delete set null,
  tables_restored integer,
  rows_upserted bigint,
  storage_files_restored integer not null default 0,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
alter table public.platform_backup_restore_runs enable row level security;
revoke all on table public.platform_backup_restore_runs from anon,authenticated;
grant all on table public.platform_backup_restore_runs to service_role;
