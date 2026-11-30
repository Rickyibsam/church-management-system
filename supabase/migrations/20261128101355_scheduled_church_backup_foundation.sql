create table if not exists public.platform_backup_schedules (
  church_id uuid primary key references public.churches(id) on delete cascade,
  is_enabled boolean not null default false,
  frequency text not null default 'weekly' check (frequency in ('daily','weekly','monthly')),
  run_time time not null default '02:00:00',
  timezone text not null default 'Asia/Karachi',
  retention_count integer not null default 7 check (retention_count between 1 and 90),
  next_run_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.platform_backup_runs (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  schedule_id uuid references public.platform_backup_schedules(church_id) on delete set null,
  status text not null default 'queued' check (status in ('queued','running','completed','failed','restored')),
  backup_type text not null default 'scheduled' check (backup_type in ('scheduled','manual')),
  storage_path text,
  file_size_bytes bigint,
  tables_included integer,
  records_included bigint,
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_backup_job_secrets (
  singleton boolean primary key default true check (singleton = true),
  job_token text not null,
  created_at timestamptz not null default now()
);

alter table public.platform_backup_schedules enable row level security;
alter table public.platform_backup_runs enable row level security;
alter table public.platform_backup_job_secrets enable row level security;
revoke all on table public.platform_backup_schedules,public.platform_backup_runs,public.platform_backup_job_secrets from anon,authenticated;
grant all on table public.platform_backup_schedules,public.platform_backup_runs,public.platform_backup_job_secrets to service_role;

insert into public.platform_backup_job_secrets(singleton,job_token)
values(true,replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''))
on conflict(singleton) do nothing;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('platform-backups','platform-backups',false,104857600,array['application/json'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- The pg_cron HTTP job is project-specific because it needs the current project URL and publishable key.
-- Configure platform-backup-worker-every-5-minutes after deploying the Edge Function; never put a service-role key in cron.
