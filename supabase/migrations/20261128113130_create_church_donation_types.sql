create table if not exists public.donation_types (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint donation_types_church_id_name_key unique (church_id,name)
);

create index if not exists donation_types_church_active_idx
  on public.donation_types(church_id,is_active,name);

alter table public.donation_types enable row level security;
drop policy if exists donation_types_permission_select on public.donation_types;
create policy donation_types_permission_select on public.donation_types
for select to authenticated using (private.has_church_permission(church_id,'donations','view'));
drop policy if exists donation_types_permission_insert on public.donation_types;
create policy donation_types_permission_insert on public.donation_types
for insert to authenticated with check (private.has_church_permission(church_id,'donations','create'));
drop policy if exists donation_types_permission_update on public.donation_types;
create policy donation_types_permission_update on public.donation_types
for update to authenticated using (private.has_church_permission(church_id,'donations','edit'))
with check (private.has_church_permission(church_id,'donations','edit'));
drop policy if exists donation_types_permission_delete on public.donation_types;
create policy donation_types_permission_delete on public.donation_types
for delete to authenticated using (private.has_church_permission(church_id,'donations','delete'));

revoke all on table public.donation_types from anon;
grant select,insert,update,delete on table public.donation_types to authenticated;
grant all on table public.donation_types to service_role;

insert into public.donation_types(church_id,name)
select c.id,v.name
from public.churches c
cross join (values
  ('General Donation'),('Building Fund'),('Mission Fund'),('Welfare'),('Charity'),('Other')
) as v(name)
on conflict(church_id,name) do nothing;
