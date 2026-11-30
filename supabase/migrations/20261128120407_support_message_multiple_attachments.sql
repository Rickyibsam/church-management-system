alter table public.platform_support_messages
  add column if not exists attachment_items jsonb not null default '[]'::jsonb;
