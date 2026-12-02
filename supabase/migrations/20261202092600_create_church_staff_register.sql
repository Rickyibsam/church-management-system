-- Staff & Teams: separate employment records from church login accounts and member records.
create table if not exists public.church_staff (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  branch_id uuid references public.church_branches(id) on delete set null,
  member_id uuid references public.members(id) on delete set null,
  staff_number text,
  display_name text not null check (length(btrim(display_name)) > 0),
  designation text not null check (length(btrim(designation)) > 0),
  department text,
  employment_type text not null default 'full_time'
    check (employment_type in ('full_time','part_time','contract','volunteer')),
  employment_status text not null default 'active'
    check (employment_status in ('active','on_leave','suspended','left','retired')),
  start_date date,
  end_date date,
  phone text,
  email text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists church_staff_church_staff_number_unique
  on public.church_staff(church_id,staff_number)
  where staff_number is not null and length(btrim(staff_number)) > 0;
create unique index if not exists church_staff_one_record_per_member
  on public.church_staff(church_id,member_id)
  where member_id is not null;
create index if not exists church_staff_church_department_idx
  on public.church_staff(church_id,department,employment_status);
create index if not exists church_staff_church_branch_idx
  on public.church_staff(church_id,branch_id);

alter table public.church_staff enable row level security;
revoke all on public.church_staff from anon;
grant select,insert,update,delete on public.church_staff to authenticated;
grant all on public.church_staff to service_role;

-- Preserve tenant integrity even if a client submits a foreign church's member or branch ID.
create or replace function private.validate_church_staff_relations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.member_id is not null and not exists (
    select 1 from public.members m where m.id=new.member_id and m.church_id=new.church_id
  ) then
    raise exception 'Linked member must belong to the same church.';
  end if;
  if new.branch_id is not null and not exists (
    select 1 from public.church_branches b where b.id=new.branch_id and b.church_id=new.church_id
  ) then
    raise exception 'Selected branch must belong to the same church.';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_church_staff_relations() from public,anon,authenticated;
drop trigger if exists validate_church_staff_relations on public.church_staff;
create trigger validate_church_staff_relations
before insert or update of church_id,member_id,branch_id on public.church_staff
for each row execute function private.validate_church_staff_relations();

create or replace function private.touch_church_staff_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.touch_church_staff_updated_at() from public,anon,authenticated;
drop trigger if exists touch_church_staff_updated_at on public.church_staff;
create trigger touch_church_staff_updated_at before update on public.church_staff
for each row execute function private.touch_church_staff_updated_at();

-- Staff module permissions: owner/admin full access, branch admins scoped to their branch,
-- pastors and secretaries can maintain the employee directory with no delete permission.
create or replace function private.has_church_permission(p_church_id uuid, p_module_key text, p_action_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
 select exists(
  select 1 from public.church_members cm
  where cm.church_id=p_church_id and cm.user_id=auth.uid() and cm.status='active'
  and (cm.role in ('owner','admin') or coalesce(
   (select cmp.allowed from public.church_member_permissions cmp where cmp.church_member_id=cm.id and cmp.module_key=p_module_key and cmp.action_key=p_action_key limit 1),
   case
    when cm.role='branch_admin' then
      p_module_key in ('members','families','family_relationships','member_documents','certificates','certificate_documents','attendance','services','events','ministries','assets','inventory','staff')
      and p_action_key in ('view','create','edit','delete','approve','issue')
    when p_module_key='staff' then
      p_action_key in ('view','create','edit') and cm.role in ('pastor','secretary')
    when p_module_key='sunday_school' then
      (p_action_key in ('view','create','edit') and cm.role in ('pastor','secretary','ministry_leader','staff','volunteer'))
      or (p_action_key='delete' and cm.role in ('pastor','secretary'))
    when p_module_key='sunday_school_safety' then
      (p_action_key in ('view','create','edit') and cm.role in ('pastor','secretary')) or (p_action_key='delete' and cm.role='pastor')
    when p_module_key='welfare' then
      (p_action_key in ('view','create','edit') and cm.role in ('pastor','accountant','finance'))
      or (p_action_key in ('approve','delete') and cm.role in ('pastor','accountant'))
    when p_module_key in ('members','families','family_relationships','member_documents') then
      (p_action_key in ('view','create','edit') and cm.role in ('pastor','secretary','staff')) or (p_action_key='delete' and cm.role='pastor')
    when p_module_key in ('certificates','certificate_documents') then
      (p_action_key in ('view','create','edit') and cm.role in ('pastor','secretary')) or (p_action_key in ('approve','issue','delete') and cm.role='pastor')
    when p_module_key in ('attendance','services','events','ministries') then
      (p_action_key in ('view','create','edit') and cm.role in ('pastor','secretary','ministry_leader','staff','volunteer')) or (p_action_key in ('delete','approve') and cm.role in ('pastor','secretary'))
    when p_module_key in ('finance','donations','expenses','accounts','budgets') then
      (p_action_key in ('view','create','edit','approve') and cm.role in ('accountant','finance'))
    when p_module_key='assets' then
      (p_action_key in ('view','create','edit') and cm.role in ('staff','accountant','finance')) or (p_action_key in ('delete','approve') and cm.role in ('accountant','finance'))
    when p_module_key='pastoral' then (p_action_key in ('view','create','edit') and cm.role='pastor')
    else false
   end
  ))
 );
$function$;

create or replace function private.has_church_branch_permission(p_church_id uuid,p_module_key text,p_action_key text,p_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
 select exists(
  select 1 from public.church_members cm
  where cm.church_id=p_church_id and cm.user_id=auth.uid() and cm.status='active'
   and private.has_church_permission(p_church_id,p_module_key,p_action_key)
   and (cm.role<>'branch_admin' or (p_branch_id is not null and cm.branch_id=p_branch_id))
 );
$$;
revoke all on function private.has_church_branch_permission(uuid,text,text,uuid) from public,anon;
grant execute on function private.has_church_branch_permission(uuid,text,text,uuid) to authenticated;

drop policy if exists church_staff_select on public.church_staff;
create policy church_staff_select on public.church_staff for select to authenticated
using (private.has_church_branch_permission(church_id,'staff','view',branch_id));
drop policy if exists church_staff_insert on public.church_staff;
create policy church_staff_insert on public.church_staff for insert to authenticated
with check (private.has_church_branch_permission(church_id,'staff','create',branch_id));
drop policy if exists church_staff_update on public.church_staff;
create policy church_staff_update on public.church_staff for update to authenticated
using (private.has_church_branch_permission(church_id,'staff','edit',branch_id))
with check (private.has_church_branch_permission(church_id,'staff','edit',branch_id));
drop policy if exists church_staff_delete on public.church_staff;
create policy church_staff_delete on public.church_staff for delete to authenticated
using (private.has_church_branch_permission(church_id,'staff','delete',branch_id));

create or replace function private.audit_church_staff_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_church_id uuid;
  v_record_id uuid;
  v_before jsonb;
  v_after jsonb;
  v_action text;
begin
  v_church_id := coalesce(new.church_id,old.church_id);
  v_record_id := coalesce(new.id,old.id);
  if tg_op='INSERT' then
    v_action := 'staff_record_created';
    v_after := jsonb_build_object('staff_number',new.staff_number,'display_name',new.display_name,'designation',new.designation,'department',new.department,'member_id',new.member_id,'branch_id',new.branch_id,'employment_status',new.employment_status);
  elsif tg_op='DELETE' then
    v_action := 'staff_record_deleted';
    v_before := jsonb_build_object('staff_number',old.staff_number,'display_name',old.display_name,'designation',old.designation,'department',old.department,'member_id',old.member_id,'branch_id',old.branch_id,'employment_status',old.employment_status);
  else
    v_action := 'staff_record_updated';
    v_before := jsonb_build_object('staff_number',old.staff_number,'display_name',old.display_name,'designation',old.designation,'department',old.department,'member_id',old.member_id,'branch_id',old.branch_id,'employment_status',old.employment_status);
    v_after := jsonb_build_object('staff_number',new.staff_number,'display_name',new.display_name,'designation',new.designation,'department',new.department,'member_id',new.member_id,'branch_id',new.branch_id,'employment_status',new.employment_status);
  end if;
  insert into public.audit_logs(church_id,actor_user_id,action,table_name,record_id,before_data,after_data)
  values(v_church_id,auth.uid(),v_action,'church_staff',v_record_id,v_before,v_after);
  return coalesce(new,old);
end;
$$;
revoke all on function private.audit_church_staff_change() from public,anon,authenticated;
drop trigger if exists audit_church_staff_changes on public.church_staff;
create trigger audit_church_staff_changes after insert or update or delete on public.church_staff
for each row execute function private.audit_church_staff_change();

insert into public.platform_module_catalog(module_key,label,group_name,icon_name,is_active,sort_order)
values('staff','Staff & Teams','People','Briefcase',true,45)
on conflict(module_key) do update set label=excluded.label,group_name=excluded.group_name,icon_name=excluded.icon_name,is_active=true,sort_order=excluded.sort_order,updated_at=now();


-- Keep Staff & Teams included in the existing version 6 export/restore workflow.
-- UUID references (member_id and branch_id) are remapped by remap_church_backup_row.
do $backup_patch$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('private.assert_church_backup_target_empty_impl(uuid)'::regprocedure)
    into v_definition;
  v_old := $old$'chart_of_accounts','members','families','family_relationships','member_documents',$old$;
  v_new := $new$'chart_of_accounts','members','church_staff','families','family_relationships','member_documents',$new$;
  if position(v_old in v_definition)=0 then
    raise exception 'Staff backup target-empty allowlist patch point was not found.';
  end if;
  execute replace(v_definition,v_old,v_new);

  select pg_get_functiondef('private.restore_church_backup_impl(uuid,jsonb)'::regprocedure)
    into v_definition;
  if position(v_old in v_definition)=0 then
    raise exception 'Staff backup restore allowlist patch point was not found.';
  end if;
  execute replace(v_definition,v_old,v_new);
end;
$backup_patch$;
