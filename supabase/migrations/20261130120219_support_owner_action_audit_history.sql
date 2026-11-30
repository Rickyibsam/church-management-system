create table if not exists public.platform_support_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  actor_username text not null,
  action text not null check (length(action) between 2 and 80),
  church_id uuid null references public.churches(id) on delete set null,
  target_user_id uuid null references auth.users(id) on delete set null,
  target_label text null,
  outcome text not null default 'success' check (outcome in ('success','partial','failed')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists platform_support_audit_logs_created_at_idx
  on public.platform_support_audit_logs (created_at desc);
create index if not exists platform_support_audit_logs_church_created_idx
  on public.platform_support_audit_logs (church_id, created_at desc);
alter table public.platform_support_audit_logs enable row level security;
revoke all on public.platform_support_audit_logs from anon, authenticated;
grant all on public.platform_support_audit_logs to service_role;
