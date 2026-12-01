-- Convert lookup views to security-invoker and expose only child rows through
-- narrowly scoped underlying RLS policies. Finance users only see member lookup
-- rows when they already have Member Directory permission.
create or replace function private.is_sunday_school_family_child(p_church_id uuid,p_member_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1 from public.family_relationships fr
  where fr.church_id=p_church_id and fr.member_id=p_member_id
   and fr.relationship in ('child','son','daughter')
 );
$$;
revoke all on function private.is_sunday_school_family_child(uuid,uuid) from public,anon;
grant execute on function private.is_sunday_school_family_child(uuid,uuid) to authenticated;

drop policy if exists members_sunday_school_child_lookup on public.members;
create policy members_sunday_school_child_lookup on public.members
for select to authenticated
using (
 private.has_church_branch_permission(church_id,'sunday_school','view',branch_id)
 and private.is_sunday_school_family_child(church_id,id)
);

drop policy if exists family_relationships_sunday_school_child_lookup on public.family_relationships;
create policy family_relationships_sunday_school_child_lookup on public.family_relationships
for select to authenticated
using (
 relationship in ('child','son','daughter')
 and private.has_church_branch_permission(
  church_id,'sunday_school','view',
  (select m.branch_id from public.members m where m.id=member_id and m.church_id=family_relationships.church_id)
 )
);

create or replace view public.sunday_school_family_children
with (security_barrier=true,security_invoker=true) as
 select distinct m.id,m.church_id,m.member_number,m.first_name,m.last_name,m.date_of_birth,m.gender,
  null::text as family_number,null::text as family_name
 from public.members m
 join public.family_relationships fr on fr.member_id=m.id and fr.church_id=m.church_id
 where fr.relationship in ('child','son','daughter')
  and private.has_church_branch_permission(m.church_id,'sunday_school','view',m.branch_id);

create or replace view public.welfare_member_lookup
with (security_barrier=true,security_invoker=true) as
 select m.id,m.church_id,m.member_number,m.first_name,m.last_name
 from public.members m
 where private.has_church_branch_permission(m.church_id,'welfare','view',m.branch_id);

revoke all on public.sunday_school_family_children from anon;
revoke all on public.welfare_member_lookup from anon;
grant select on public.sunday_school_family_children to authenticated;
grant select on public.welfare_member_lookup to authenticated;
