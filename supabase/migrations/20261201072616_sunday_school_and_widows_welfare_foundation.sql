-- Sunday School and Widows Support & Welfare foundations.
-- All records are church-scoped and protected by action-level permissions.

create table if not exists public.sunday_school_classes (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 name text not null check(length(trim(name)) between 2 and 120),
 age_min integer check(age_min is null or age_min between 0 and 25),
 age_max integer check(age_max is null or age_max between 0 and 25),
 teacher_member_id uuid references public.members(id) on delete set null,
 room text,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 check(age_min is null or age_max is null or age_max>=age_min),
 unique(church_id,name)
);
create table if not exists public.sunday_school_students (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 member_id uuid references public.members(id) on delete set null,
 class_id uuid references public.sunday_school_classes(id) on delete set null,
 first_name text not null check(length(trim(first_name)) between 1 and 100),
 last_name text,
 date_of_birth date,
 gender text check(gender is null or gender in ('male','female','other','unspecified')),
 enrollment_status text not null default 'active' check(enrollment_status in ('active','inactive','transferred')),
 created_at timestamptz not null default now(),
 unique(church_id,id)
);
create unique index if not exists sunday_school_one_profile_per_member
 on public.sunday_school_students(church_id,member_id) where member_id is not null;
create table if not exists public.sunday_school_student_safety (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 student_id uuid not null references public.sunday_school_students(id) on delete cascade,
 guardian_name text not null,
 guardian_phone text not null,
 guardian_relationship text,
 emergency_contact text,
 allergies_or_medical_notes text,
 consent_status text not null default 'pending' check(consent_status in ('pending','granted','declined')),
 photo_permission boolean not null default false,
 pickup_authorized_people text not null default '',
 safety_notes text,
 created_at timestamptz not null default now(),
 unique(church_id,student_id)
);
create table if not exists public.sunday_school_sessions (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 class_id uuid not null references public.sunday_school_classes(id) on delete cascade,
 session_date date not null,
 starts_at time,
 ends_at time,
 lesson_title text,
 teacher_member_id uuid references public.members(id) on delete set null,
 notes text,
 created_at timestamptz not null default now(),
 unique(church_id,class_id,session_date,starts_at)
);
create table if not exists public.sunday_school_attendance (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 session_id uuid not null references public.sunday_school_sessions(id) on delete cascade,
 student_id uuid not null references public.sunday_school_students(id) on delete cascade,
 attendance_status text not null default 'present' check(attendance_status in ('present','absent','late','excused')),
 check_in_at timestamptz,
 checked_in_by uuid references auth.users(id) on delete set null,
 checked_out_at timestamptz,
 collected_by text,
 notes text,
 created_at timestamptz not null default now(),
 unique(session_id,student_id)
);

create table if not exists public.welfare_beneficiaries (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 member_id uuid references public.members(id) on delete set null,
 full_name text not null check(length(trim(full_name)) between 2 and 160),
 beneficiary_type text not null default 'widow' check(beneficiary_type in ('widow','orphan','other_dependent')),
 deceased_spouse_name text,
 date_of_widowhood date,
 income_band text check(income_band is null or income_band in ('no_income','low','irregular','stable','unknown')),
 housing_status text check(housing_status is null or housing_status in ('own_home','rented','living_with_family','shelter','other','unknown')),
 contact_number text,
 address text,
 dependents_count integer not null default 0 check(dependents_count between 0 and 30),
 eligibility_status text not null default 'pending' check(eligibility_status in ('pending','under_review','eligible','ineligible','suspended')),
 assessment_notes text,
 confidential_notes text,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create unique index if not exists welfare_one_profile_per_member
 on public.welfare_beneficiaries(church_id,member_id) where member_id is not null;
create table if not exists public.welfare_assistance (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 beneficiary_id uuid not null references public.welfare_beneficiaries(id) on delete cascade,
 assistance_type text not null check(assistance_type in ('monthly','emergency','medical','food','rent','utilities','education','other')),
 amount numeric(14,2) not null check(amount>0),
 currency_code text not null default 'PKR',
 requested_on date not null default current_date,
 period_start date,
 period_end date,
 status text not null default 'submitted' check(status in ('submitted','under_review','approved','rejected','paid','cancelled')),
 approved_by uuid references auth.users(id) on delete set null,
 approved_at timestamptz,
 paid_at timestamptz,
 payment_method text,
 payment_reference text,
 decision_notes text,
 created_at timestamptz not null default now(),
 check(period_end is null or period_start is null or period_end>=period_start)
);
create table if not exists public.welfare_fund_transactions (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 branch_id uuid references public.church_branches(id) on delete set null,
 transaction_type text not null check(transaction_type in ('contribution','disbursement','adjustment')),
 amount numeric(14,2) not null check(amount>0),
 currency_code text not null default 'PKR',
 transaction_date date not null default current_date,
 donor_name text,
 beneficiary_id uuid references public.welfare_beneficiaries(id) on delete set null,
 assistance_id uuid references public.welfare_assistance(id) on delete set null,
 payment_method text,
 reference_number text,
 notes text,
 created_at timestamptz not null default now()
);

create index if not exists sunday_school_students_church_class_idx on public.sunday_school_students(church_id,class_id,enrollment_status);
create index if not exists sunday_school_sessions_church_date_idx on public.sunday_school_sessions(church_id,session_date desc);
create index if not exists sunday_school_attendance_church_session_idx on public.sunday_school_attendance(church_id,session_id);
create index if not exists welfare_beneficiaries_church_status_idx on public.welfare_beneficiaries(church_id,eligibility_status);
create index if not exists welfare_assistance_church_status_idx on public.welfare_assistance(church_id,status,requested_on desc);
create index if not exists welfare_fund_transactions_church_date_idx on public.welfare_fund_transactions(church_id,transaction_date desc);

do $$
declare t text; m text;
begin
 foreach t in array array['sunday_school_classes','sunday_school_students','sunday_school_student_safety','sunday_school_sessions','sunday_school_attendance','welfare_beneficiaries','welfare_assistance','welfare_fund_transactions'] loop
  m:=case when t='sunday_school_student_safety' then 'sunday_school_safety' when t like 'sunday_school_%' then 'sunday_school' else 'welfare' end;
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists %I on public.%I',t||'_select',t);
  execute format('create policy %I on public.%I for select to authenticated using(private.has_church_permission(church_id,%L,''view''))',t||'_select',t,m);
  execute format('drop policy if exists %I on public.%I',t||'_insert',t);
  execute format('create policy %I on public.%I for insert to authenticated with check(private.has_church_permission(church_id,%L,''create''))',t||'_insert',t,m);
  execute format('drop policy if exists %I on public.%I',t||'_update',t);
  execute format('create policy %I on public.%I for update to authenticated using(private.has_church_permission(church_id,%L,''edit'')) with check(private.has_church_permission(church_id,%L,''edit''))',t||'_update',t,m,m);
  execute format('drop policy if exists %I on public.%I',t||'_delete',t);
  execute format('create policy %I on public.%I for delete to authenticated using(private.has_church_permission(church_id,%L,''delete''))',t||'_delete',t,m);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('grant all on public.%I to service_role',t);
  execute format('drop trigger if exists %I on public.%I','audit_'||t,t);
  execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.write_church_audit_log()','audit_'||t,t);
 end loop;
end $$;

-- Grant sensible defaults to church staff while keeping welfare records restricted.
create or replace function private.has_church_permission(p_church_id uuid,p_module_key text,p_action_key text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1 from public.church_members cm
  where cm.church_id=p_church_id and cm.user_id=auth.uid() and cm.status='active'
  and (cm.role in ('owner','admin') or coalesce(
   (select cmp.allowed from public.church_member_permissions cmp where cmp.church_member_id=cm.id and cmp.module_key=p_module_key and cmp.action_key=p_action_key limit 1),
   case
    when cm.role='branch_admin' then
      p_module_key in ('members','families','family_relationships','member_documents','certificates','certificate_documents','attendance','services','events','ministries','assets','inventory')
      and p_action_key in ('view','create','edit','delete','approve','issue')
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
$$;
revoke all on function private.has_church_permission(uuid,text,text) from public,anon;
grant execute on function private.has_church_permission(uuid,text,text) to authenticated;

insert into public.platform_module_catalog(module_key,label,group_name,icon_name,is_active,sort_order)
values
 ('sunday_school','Sunday School','Ministry','Baby',true,95),
 ('welfare','Widows Support & Welfare','Care','HeartHandshake',true,145)
on conflict(module_key) do update set label=excluded.label,group_name=excluded.group_name,icon_name=excluded.icon_name,is_active=true,sort_order=excluded.sort_order,updated_at=now();

-- Keep linked students as a single source of truth: copy identity fields from the
-- existing member record and reject cross-church links.
create or replace function private.sync_sunday_school_student_member()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_member public.members%rowtype;
begin
 if new.member_id is not null then
  select * into v_member from public.members m where m.id=new.member_id and m.church_id=new.church_id;
  if not found then raise exception 'The selected member does not belong to this church.'; end if;
  if not exists(select 1 from public.family_relationships fr where fr.church_id=new.church_id and fr.member_id=new.member_id and fr.relationship in ('child','son','daughter')) then
   raise exception 'Only children already registered in a church family can be linked here. Register other children directly in Sunday School.';
  end if;
  if v_member.branch_id is not null then new.branch_id:=v_member.branch_id; end if;
  new.first_name:=v_member.first_name;
  new.last_name:=v_member.last_name;
  new.date_of_birth:=v_member.date_of_birth;
  new.gender:=v_member.gender;
 end if;
 return new;
end;
$$;
revoke all on function private.sync_sunday_school_student_member() from public,anon,authenticated;
drop trigger if exists sync_sunday_school_student_member on public.sunday_school_students;
create trigger sync_sunday_school_student_member before insert or update of member_id,church_id,first_name,last_name,date_of_birth,gender
on public.sunday_school_students for each row execute function private.sync_sunday_school_student_member();

-- Extend the versioned, transactional church backup restore allowlist.
do $$
declare v_definition text; v_old text; v_new text;
begin
 select pg_get_functiondef('private.restore_church_backup_impl(uuid,jsonb)'::regprocedure) into v_definition;
 v_old:='''church_services'',''ministries'',''ministry_members'',''church_events'',''attendance_records'',';
 v_new:='''church_services'',''ministries'',''ministry_members'',''church_events'',''attendance_records'',''sunday_school_classes'',''sunday_school_students'',''sunday_school_student_safety'',''sunday_school_sessions'',''sunday_school_attendance'',';
 if position(v_new in v_definition)=0 then
  if position(v_old in v_definition)=0 then raise exception 'Could not locate the backup restore table order for Sunday School.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
 end if;
 v_old:='''pastoral_requests'',''pastoral_followups'',''financial_accounts''';
 v_new:='''pastoral_requests'',''pastoral_followups'',''welfare_beneficiaries'',''welfare_assistance'',''welfare_fund_transactions'',''financial_accounts''';
 if position(v_new in v_definition)=0 then
  if position(v_old in v_definition)=0 then raise exception 'Could not locate the backup restore table order for welfare.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
 end if;
 v_old:='p_snapshot->>''version''<>''5''';
 v_new:='p_snapshot->>''version''<>''6''';
 if position(v_new in v_definition)=0 then
  if position(v_old in v_definition)=0 then raise exception 'Expected version 5 restore validation was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);
  v_definition:=replace(v_definition,'Unsupported backup format. Select a version 5 church backup.','Unsupported backup format. Select a version 6 church backup.');
 end if;
 execute v_definition;
end $$;
