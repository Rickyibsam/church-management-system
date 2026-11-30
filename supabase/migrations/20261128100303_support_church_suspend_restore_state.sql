alter table public.platform_church_controls
  add column if not exists suspended_user_state jsonb not null default '[]'::jsonb;
