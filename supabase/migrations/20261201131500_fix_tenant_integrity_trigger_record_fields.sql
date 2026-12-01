-- Fix trigger record-field access for tables sharing tenant integrity checks.
-- PL/pgSQL evaluates NEW field references in boolean expressions even when
-- an earlier boolean term is false; access ministry-only fields in a nested IF.
create or replace function private.enforce_church_reference_integrity()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if tg_table_name='members' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) or not private.reference_belongs_to_church('public.families'::regclass,new.family_id,new.church_id) then raise exception 'Member branch and family must belong to the same church.'; end if;
 elsif tg_table_name='families' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.family_head_member_id,new.church_id) then raise exception 'Family branch and family head must belong to the same church.'; end if;
 elsif tg_table_name='certificates' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.primary_member_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.secondary_member_id,new.church_id) or not private.reference_belongs_to_church('public.families'::regclass,new.family_id,new.church_id) or not private.reference_belongs_to_church('public.certificates'::regclass,new.supersedes_certificate_id,new.church_id) then raise exception 'Certificate references must belong to the same church.'; end if;
 elsif tg_table_name='member_documents' then
  if not private.reference_belongs_to_church('public.members'::regclass,new.member_id,new.church_id) then raise exception 'Member document must reference a member in the same church.'; end if;
 elsif tg_table_name='family_relationships' then
  if not private.reference_belongs_to_church('public.families'::regclass,new.family_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.member_id,new.church_id) then raise exception 'Family relationships must reference records in the same church.'; end if;
 elsif tg_table_name='attendance_records' then
  if not private.reference_belongs_to_church('public.church_services'::regclass,new.service_id,new.church_id) or not private.reference_belongs_to_church('public.church_events'::regclass,new.event_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.member_id,new.church_id) then raise exception 'Attendance references must belong to the same church.'; end if;
 elsif tg_table_name='pastoral_requests' then
  if not private.reference_belongs_to_church('public.members'::regclass,new.member_id,new.church_id) then raise exception 'Pastoral request member must belong to the same church.'; end if;
  if new.assigned_pastor_user_id is not null and not exists(select 1 from public.church_members cm where cm.church_id=new.church_id and cm.user_id=new.assigned_pastor_user_id and cm.status='active') then raise exception 'Assigned pastor must be an active member of this church.'; end if;
 elsif tg_table_name='pastoral_followups' then
  if not private.reference_belongs_to_church('public.pastoral_requests'::regclass,new.request_id,new.church_id) then raise exception 'Pastoral follow-up must reference a case in the same church.'; end if;
  if new.assigned_to is not null and not exists(select 1 from public.church_members cm where cm.church_id=new.church_id and cm.user_id=new.assigned_to and cm.status='active') then raise exception 'Assigned user must be an active member of this church.'; end if;
 elsif tg_table_name='financial_accounts' then
  if not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.chart_account_id,new.church_id) then raise exception 'Cash/bank account mapping must belong to the same church.'; end if;
 elsif tg_table_name='donations' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) or not private.reference_belongs_to_church('public.financial_accounts'::regclass,new.account_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.member_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.income_account_id,new.church_id) or not private.reference_belongs_to_church('public.journal_entries'::regclass,new.journal_entry_id,new.church_id) then raise exception 'Donation references must belong to the same church.'; end if;
 elsif tg_table_name='expenses' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) or not private.reference_belongs_to_church('public.financial_accounts'::regclass,new.account_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.expense_account_id,new.church_id) or not private.reference_belongs_to_church('public.journal_entries'::regclass,new.journal_entry_id,new.church_id) then raise exception 'Expense references must belong to the same church.'; end if;
 elsif tg_table_name='journal_lines' then
  if not private.reference_belongs_to_church('public.journal_entries'::regclass,new.journal_entry_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.account_id,new.church_id) then raise exception 'Journal line references must belong to the same church.'; end if;
 elsif tg_table_name='financial_budget_lines' then
  if not private.reference_belongs_to_church('public.financial_budgets'::regclass,new.budget_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.account_id,new.church_id) then raise exception 'Budget line references must belong to the same church.'; end if;
 elsif tg_table_name='asset_maintenance' then
  if not private.reference_belongs_to_church('public.church_assets'::regclass,new.asset_id,new.church_id) then raise exception 'Maintenance record must reference an asset in the same church.'; end if;
 elsif tg_table_name='asset_depreciation_entries' then
  if not private.reference_belongs_to_church('public.church_assets'::regclass,new.asset_id,new.church_id) or not private.reference_belongs_to_church('public.journal_entries'::regclass,new.journal_entry_id,new.church_id) then raise exception 'Depreciation entry references must belong to the same church.'; end if;
 elsif tg_table_name='church_member_permissions' then
  if not private.reference_belongs_to_church('public.church_members'::regclass,new.church_member_id,new.church_id) then raise exception 'Permission assignment must reference a member of the same church.'; end if;
 elsif tg_table_name='donation_pledges' then
  if not private.reference_belongs_to_church('public.members'::regclass,new.member_id,new.church_id) then raise exception 'Donation pledge member must belong to the same church.'; end if;
 elsif tg_table_name='church_assets' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) or not private.reference_belongs_to_church('public.members'::regclass,new.assigned_to_member_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.asset_account_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.accumulated_depreciation_account_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.depreciation_expense_account_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.disposal_gain_account_id,new.church_id) or not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.disposal_loss_account_id,new.church_id) or not private.reference_belongs_to_church('public.financial_accounts'::regclass,new.disposal_cash_account_id,new.church_id) then raise exception 'Asset references must belong to the same church.'; end if;
 elsif tg_table_name='certificate_attachments' then
  if not private.reference_belongs_to_church('public.certificates'::regclass,new.certificate_id,new.church_id) or not private.reference_belongs_to_church('public.certificate_document_requirements'::regclass,new.requirement_id,new.church_id) then raise exception 'Certificate attachment references must belong to the same church.'; end if;
 elsif tg_table_name='certificate_history' then
  if not private.reference_belongs_to_church('public.certificates'::regclass,new.certificate_id,new.church_id) then raise exception 'Certificate history must reference a certificate in the same church.'; end if;
 elsif tg_table_name in ('church_services','church_events','ministries') then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) then raise exception 'Branch reference must belong to the same church.'; end if;
  if tg_table_name='ministries' then
   if not private.reference_belongs_to_church('public.members'::regclass,new.leader_member_id,new.church_id) then raise exception 'Ministry leader must belong to the same church.'; end if;
  end if;
 elsif tg_table_name='chart_of_accounts' then
  if not private.reference_belongs_to_church('public.chart_of_accounts'::regclass,new.parent_id,new.church_id) then raise exception 'Parent account must belong to the same church.'; end if;
 elsif tg_table_name='church_members' then
  if not private.reference_belongs_to_church('public.church_branches'::regclass,new.branch_id,new.church_id) then raise exception 'Member branch must belong to the same church.'; end if;
 elsif tg_table_name='notifications' then
  if not exists(select 1 from public.church_members cm where cm.church_id=new.church_id and cm.user_id=new.user_id) then raise exception 'Notification user must belong to the same church.'; end if;
 end if;
 return new;
end;
$$;
