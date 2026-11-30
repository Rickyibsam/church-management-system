create table if not exists public.platform_super_admin_accounts (
  singleton boolean primary key default true check (singleton = true),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  username text not null unique,
  auth_email text not null unique,
  created_at timestamptz not null default now()
);
alter table public.platform_super_admin_accounts enable row level security;
revoke all on table public.platform_super_admin_accounts from anon,authenticated;
grant all on table public.platform_super_admin_accounts to service_role;

alter table public.platform_support_audit_logs
  add column if not exists actor_role text not null default 'support_owner'
  check (actor_role in ('support_owner','platform_super_admin'));
