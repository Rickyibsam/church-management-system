-- Branch-scoped authorization for the new operational modules.
create or replace function private.has_church_branch_permission(p_church_id uuid,p_module_key text,p_action_key text,p_branch_id uuid)
returns boolean language sql stable security definer set search_path=''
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

-- Minimal, permission-scoped lookup views avoid exposing the full member directory
-- to Sunday School volunteers or welfare finance users.
create or replace view public.sunday_school_family_children with (security_barrier=true) as
 select distinct m.id,m.church_id,m.member_number,m.first_name,m.last_name,m.date_of_birth,m.gender,
  f.family_number,f.family_name
 from public.members m
 join public.family_relationships fr on fr.member_id=m.id and fr.church_id=m.church_id
 join public.families f on f.id=fr.family_id and f.church_id=fr.church_id
 where fr.relationship in ('child','son','daughter')
  and private.has_church_branch_permission(m.church_id,'sunday_school','view',m.branch_id);

create or replace view public.welfare_member_lookup with (security_barrier=true) as
 select m.id,m.church_id,m.member_number,m.first_name,m.last_name
 from public.members m
 where private.has_church_branch_permission(m.church_id,'welfare','view',m.branch_id);

revoke all on public.sunday_school_family_children from anon;
revoke all on public.welfare_member_lookup from anon;
grant select on public.sunday_school_family_children to authenticated;
grant select on public.welfare_member_lookup to authenticated;

alter table public.sunday_school_attendance add column if not exists branch_id uuid references public.church_branches(id) on delete set null;
do $$
declare t text; m text;
begin
 foreach t in array array['sunday_school_classes','sunday_school_students','sunday_school_student_safety','sunday_school_sessions','sunday_school_attendance','welfare_beneficiaries','welfare_assistance','welfare_fund_transactions'] loop
  m:=case when t='sunday_school_student_safety' then 'sunday_school_safety' when t like 'sunday_school_%' then 'sunday_school' else 'welfare' end;
  execute format('drop policy if exists %I on public.%I',t||'_select',t);
  execute format('create policy %I on public.%I for select to authenticated using(private.has_church_branch_permission(church_id,%L,''view'',branch_id))',t||'_select',t,m);
  execute format('drop policy if exists %I on public.%I',t||'_insert',t);
  execute format('create policy %I on public.%I for insert to authenticated with check(private.has_church_branch_permission(church_id,%L,''create'',branch_id))',t||'_insert',t,m);
  execute format('drop policy if exists %I on public.%I',t||'_update',t);
  execute format('create policy %I on public.%I for update to authenticated using(private.has_church_branch_permission(church_id,%L,''edit'',branch_id)) with check(private.has_church_branch_permission(church_id,%L,''edit'',branch_id))',t||'_update',t,m,m);
  execute format('drop policy if exists %I on public.%I',t||'_delete',t);
  execute format('create policy %I on public.%I for delete to authenticated using(private.has_church_branch_permission(church_id,%L,''delete'',branch_id))',t||'_delete',t,m);
 end loop;
end $$;

create or replace function private.guard_welfare_assistance_transition()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_eligible boolean; v_disbursed numeric(14,2);
begin
 if new.status is distinct from old.status then
  if new.status in ('approved','rejected','paid') and not private.has_church_permission(new.church_id,'welfare','approve') then
   raise exception 'You do not have permission to approve or pay welfare assistance.';
  end if;
  if new.status in ('approved','rejected') and old.status not in ('submitted','under_review') then
   raise exception 'Only submitted or reviewed applications can be approved or rejected.';
  end if;
  if new.status='approved' then
   select eligibility_status='eligible' into v_eligible from public.welfare_beneficiaries where id=new.beneficiary_id and church_id=new.church_id;
   if not coalesce(v_eligible,false) then raise exception 'The beneficiary must pass eligibility review before assistance can be approved.'; end if;
   new.approved_by:=auth.uid();new.approved_at:=now();
  elsif new.status='rejected' then
   new.approved_by:=auth.uid();new.approved_at:=now();
  elsif new.status='paid' then
   if old.status<>'approved' then raise exception 'Only approved assistance can be marked as paid.'; end if;
   select coalesce(sum(x.amount),0) into v_disbursed from public.welfare_fund_transactions x
    where x.church_id=new.church_id and x.assistance_id=new.id and x.transaction_type='disbursement';
   if v_disbursed<new.amount then raise exception 'Record the full approved amount in the welfare fund ledger before marking this assistance as paid.'; end if;
   new.paid_at:=now();
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.guard_welfare_assistance_transition() from public,anon,authenticated;
drop trigger if exists guard_welfare_assistance_transition on public.welfare_assistance;
create trigger guard_welfare_assistance_transition before update on public.welfare_assistance
for each row execute function private.guard_welfare_assistance_transition();

create or replace function private.guard_welfare_disbursement()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_assistance public.welfare_assistance%rowtype; v_paid numeric(14,2);
begin
 if new.transaction_type='disbursement' then
  if new.assistance_id is null then raise exception 'A disbursement must reference an approved assistance application.'; end if;
  select * into v_assistance from public.welfare_assistance a where a.id=new.assistance_id and a.church_id=new.church_id;
  if not found or v_assistance.status not in ('approved','paid') then raise exception 'Only approved assistance can receive a disbursement.'; end if;
  if new.currency_code<>v_assistance.currency_code then raise exception 'Disbursement currency must match the approved assistance currency.'; end if;
  select coalesce(sum(x.amount),0) into v_paid from public.welfare_fund_transactions x
   where x.church_id=new.church_id and x.assistance_id=new.assistance_id and x.transaction_type='disbursement'
    and (tg_op='INSERT' or x.id<>new.id);
  if v_paid+new.amount>v_assistance.amount then raise exception 'Total disbursements cannot exceed the approved assistance amount.'; end if;
 end if;
 return new;
end;
$$;
revoke all on function private.guard_welfare_disbursement() from public,anon,authenticated;
drop trigger if exists guard_welfare_disbursement on public.welfare_fund_transactions;
create trigger guard_welfare_disbursement before insert or update on public.welfare_fund_transactions
for each row execute function private.guard_welfare_disbursement();

-- Require recorded guardian consent before attendance and verify authorized pickup.
create or replace function private.guard_sunday_school_attendance_safeguarding()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_consent text; v_guardian text; v_pickups text;
begin
 select consent_status,guardian_name,pickup_authorized_people
   into v_consent,v_guardian,v_pickups
   from public.sunday_school_student_safety
  where church_id=new.church_id and student_id=new.student_id;
 if new.attendance_status in ('present','late') and coalesce(v_consent,'')<>'granted' then
  raise exception 'Guardian consent must be granted before a child can attend Sunday School.';
 end if;
 if new.check_in_at is not null then new.checked_in_by:=coalesce(new.checked_in_by,auth.uid()); end if;
 if new.checked_out_at is not null then
  if new.check_in_at is null then raise exception 'A child must be checked in before being checked out.'; end if;
  if nullif(trim(new.collected_by),'') is null then raise exception 'Record the name of the adult collecting the child.'; end if;
  if lower(trim(new.collected_by))<>lower(trim(coalesce(v_guardian,'')))
     and not exists(select 1 from unnest(string_to_array(coalesce(v_pickups,''),',')) p(name) where lower(trim(p.name))=lower(trim(new.collected_by))) then
   raise exception 'The collecting adult is not listed as an authorized pickup person.';
  end if;
 end if;
 return new;
end;
$$;
revoke all on function private.guard_sunday_school_attendance_safeguarding() from public,anon,authenticated;
drop trigger if exists guard_sunday_school_attendance_safeguarding on public.sunday_school_attendance;
create trigger guard_sunday_school_attendance_safeguarding before insert or update on public.sunday_school_attendance
for each row execute function private.guard_sunday_school_attendance_safeguarding();
