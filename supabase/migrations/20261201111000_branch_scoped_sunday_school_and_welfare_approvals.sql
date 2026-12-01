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
declare v_eligible boolean;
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
