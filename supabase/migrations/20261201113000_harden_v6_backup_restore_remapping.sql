-- Harden version 6 backup restore for a new church workspace.
-- Newly created churches contain seeded chart/financial accounts; only those exact defaults
-- are considered an empty restore target. All tenant-owned UUIDs are remapped per target church.

create or replace function private.remap_church_backup_uuid(p_source_id uuid,p_target_church_id uuid)
returns uuid
language sql
immutable
strict
set search_path = ''
as $function$
  select (
    substr(h,1,8)||'-'||substr(h,9,4)||'-'||substr(h,13,4)||'-'||substr(h,17,4)||'-'||substr(h,21,12)
  )::uuid
  from (select md5(p_target_church_id::text||':'||p_source_id::text) as h) digest;
$function$;

create or replace function private.remap_church_backup_row(
  p_row jsonb,
  p_source_church text,
  p_target_church text
)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v_pair record;
  v_path text;
begin
  if p_row ? 'church_id' then
    if p_row->>'church_id' is distinct from p_source_church then
      raise exception 'Backup row belongs to a different church workspace.';
    end if;
    p_row := jsonb_set(p_row, '{church_id}', to_jsonb(p_target_church), true);
  end if;

  for v_pair in select key,value from jsonb_each(p_row) loop
    if v_pair.key='church_id' or v_pair.key in (
      'user_id','actor_user_id','applicant_user_id','assigned_pastor_user_id',
      'created_by','updated_by','approved_by','checked_in_by','requested_by',
      'matched_by','uploaded_by','reviewed_by','performed_by','issued_by',
      'posted_by','verified_by','allocated_by','paid_by','assigned_to',
      'owner_user_id','sender_user_id','recipient_user_id','assigned_user_id',
      'resolved_by','reconciled_by','received_by'
    ) then
      continue;
    end if;

    if v_pair.key ilike '%path%' and jsonb_typeof(v_pair.value)='string' then
      v_path:=v_pair.value #>> '{}';
      if v_path<>'' then
        if v_path ~ '(^|/)(\\.|\\.\\.)(/|$)' then
          raise exception 'Backup contains an unsafe storage path.';
        end if;
        if left(v_path,length(p_source_church)+1)<>p_source_church||'/' then
          raise exception 'Backup contains a storage path outside the source church workspace.';
        end if;
        p_row:=jsonb_set(p_row,array[v_pair.key],to_jsonb(p_target_church||substr(v_path,length(p_source_church)+1)),false);
      end if;
    elsif jsonb_typeof(v_pair.value)='string'
      and (v_pair.value #>> '{}') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      p_row:=jsonb_set(
        p_row,
        array[v_pair.key],
        to_jsonb(private.remap_church_backup_uuid((v_pair.value #>> '{}')::uuid,p_target_church::uuid)),
        false
      );
    end if;
  end loop;
  return p_row;
end;
$function$;

create or replace function private.assert_church_backup_seed_accounts(p_target_church_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare v_count bigint;
begin
  select count(*) into v_count
    from public.chart_of_accounts
   where church_id=p_target_church_id;
  if v_count<>16 or exists(
    select 1
      from public.chart_of_accounts a
     where a.church_id=p_target_church_id
       and not (
         (a.account_code='1000' and a.account_name='Cash on Hand' and a.account_type='asset' and a.is_active)
         or (a.account_code='1010' and a.account_name='Bank Accounts' and a.account_type='asset' and a.is_active)
         or (a.account_code='1100' and a.account_name='Accounts Receivable' and a.account_type='asset' and a.is_active)
         or (a.account_code='1500' and a.account_name='Property & Equipment' and a.account_type='asset' and a.is_active)
         or (a.account_code='1590' and a.account_name='Accumulated Depreciation' and a.account_type='asset' and a.is_active)
         or (a.account_code='2000' and a.account_name='Accounts Payable' and a.account_type='liability' and a.is_active)
         or (a.account_code='3000' and a.account_name='Church Funds / Equity' and a.account_type='equity' and a.is_active)
         or (a.account_code='4000' and a.account_name='Tithes & Offerings' and a.account_type='income' and a.is_active)
         or (a.account_code='4100' and a.account_name='General Donations' and a.account_type='income' and a.is_active)
         or (a.account_code='4200' and a.account_name='Other Income' and a.account_type='income' and a.is_active)
         or (a.account_code='5000' and a.account_name='Salaries & Staff Costs' and a.account_type='expense' and a.is_active)
         or (a.account_code='5100' and a.account_name='Utilities' and a.account_type='expense' and a.is_active)
         or (a.account_code='5200' and a.account_name='Repairs & Maintenance' and a.account_type='expense' and a.is_active)
         or (a.account_code='5300' and a.account_name='Ministry & Outreach' and a.account_type='expense' and a.is_active)
         or (a.account_code='5400' and a.account_name='Depreciation Expense' and a.account_type='expense' and a.is_active)
         or (a.account_code='5500' and a.account_name='Other Expenses' and a.account_type='expense' and a.is_active)
       )
  ) then
    raise exception 'The target workspace contains custom chart-of-accounts records; create a fresh empty church before restoring.';
  end if;

  select count(*) into v_count
    from public.financial_accounts
   where church_id=p_target_church_id;
  if v_count<>1 or exists(
    select 1
      from public.financial_accounts fa
     where fa.church_id=p_target_church_id
       and not (
         fa.name='Cash on Hand'
         and fa.account_type='cash'
         and fa.currency_code=(select c.currency_code from public.churches c where c.id=p_target_church_id)
         and fa.opening_balance=0
         and fa.is_active
         and fa.chart_account_id=(select a.id from public.chart_of_accounts a where a.church_id=p_target_church_id and a.account_code='1000')
       )
  ) then
    raise exception 'The target workspace contains custom financial accounts; create a fresh empty church before restoring.';
  end if;
  return true;
end;
$function$;

revoke all on function private.remap_church_backup_uuid(uuid,uuid) from public,anon,authenticated;
revoke all on function private.remap_church_backup_row(jsonb,text,text) from public,anon,authenticated;
revoke all on function private.assert_church_backup_seed_accounts(uuid) from public,anon,authenticated;

create or replace function private.assert_church_backup_target_empty_impl(p_target_church_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_table text;
  v_order text[]:=array[
    'church_branches','church_members','church_member_permissions','certificate_sequences',
    'chart_of_accounts','members','families','family_relationships','member_documents',
    'certificate_templates','certificate_document_requirements','certificates','certificate_attachments','certificate_history',
    'church_services','ministries','ministry_members','church_events','attendance_records',
    'sunday_school_classes','sunday_school_students','sunday_school_student_safety','sunday_school_sessions','sunday_school_attendance',
    'pastoral_requests','pastoral_followups','welfare_beneficiaries','welfare_assistance','welfare_fund_transactions',
    'financial_accounts','financial_budgets','financial_budget_lines','journal_entries','journal_lines',
    'donations','donation_types','expenses','donation_pledges','donation_pledge_allocations',
    'bank_reconciliation_items','church_assets','asset_maintenance','asset_depreciation_entries',
    'inventory_items','inventory_transactions','audit_exports','notifications','audit_logs'
  ];
  v_baseline text[]:=array['church_branches','church_members','chart_of_accounts','certificate_document_requirements','audit_logs','financial_accounts'];
  v_count bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to restore a church backup.';
  end if;
  if not exists(
    select 1 from public.church_members cm
     where cm.church_id=p_target_church_id and cm.user_id=auth.uid()
       and cm.status='active' and cm.role='owner'
  ) then
    raise exception 'Only the active owner of the target church can restore a backup.';
  end if;
  if (select count(*) from public.church_members cm where cm.church_id=p_target_church_id)<>1
     or (select count(*) from public.church_branches b where b.church_id=p_target_church_id)<>1 then
    raise exception 'The target workspace must be newly created and contain only its initial owner and head-office branch.';
  end if;
  perform private.assert_church_backup_seed_accounts(p_target_church_id);
  foreach v_table in array v_order loop
    if v_table=any(v_baseline) then continue; end if;
    execute format('select count(*) from public.%I where church_id=$1',v_table)
      into v_count using p_target_church_id;
    if v_count>0 then
      raise exception 'The target workspace is not empty. Table % already contains records.',v_table;
    end if;
  end loop;
  if exists(
    select 1 from storage.objects o
     where o.bucket_id in ('church-private-documents','church-branding')
       and (storage.foldername(o.name))[1]=p_target_church_id::text
  ) then
    raise exception 'The target workspace storage folder is not empty. Create a new empty workspace before restoring.';
  end if;
  return true;
end;
$function$;

do $patch$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('private.restore_church_backup_impl(uuid,jsonb)'::regprocedure)
    into v_definition;

  v_old:=$old$v_baseline text[]:=array['church_branches','church_members','chart_of_accounts','certificate_document_requirements','audit_logs'];$old$;
  v_new:=$new$v_baseline text[]:=array['church_branches','church_members','chart_of_accounts','certificate_document_requirements','audit_logs','financial_accounts'];$new$;
  if position(v_old in v_definition)=0 then raise exception 'Backup restore baseline patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  v_old:=$old$  delete from public.chart_of_accounts where church_id=p_target_church_id;$old$;
  v_new:=$new$  delete from public.financial_accounts where church_id=p_target_church_id;
  delete from public.chart_of_accounts where church_id=p_target_church_id;$new$;
  if position(v_old in v_definition)=0 then raise exception 'Backup restore account cleanup patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  v_old:=$old$      update public.families f set family_head_member_id=x.family_head_member_id
        from jsonb_to_recordset(p_snapshot->'tables'->'families') as x(id uuid,family_head_member_id uuid)
       where f.id=x.id and f.church_id=p_target_church_id;$old$;
  v_new:=$new$      update public.families f set family_head_member_id=private.remap_church_backup_uuid(x.family_head_member_id,p_target_church_id)
        from jsonb_to_recordset(p_snapshot->'tables'->'families') as x(id uuid,family_head_member_id uuid)
       where f.id=private.remap_church_backup_uuid(x.id,p_target_church_id) and f.church_id=p_target_church_id;$new$;
  if position(v_old in v_definition)=0 then raise exception 'Family head remapping patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  v_old:=$old$      update public.members m set family_id=x.family_id
        from jsonb_to_recordset(p_snapshot->'tables'->'members') as x(id uuid,family_id uuid)
       where m.id=x.id and m.church_id=p_target_church_id;$old$;
  v_new:=$new$      update public.members m set family_id=private.remap_church_backup_uuid(x.family_id,p_target_church_id)
        from jsonb_to_recordset(p_snapshot->'tables'->'members') as x(id uuid,family_id uuid)
       where m.id=private.remap_church_backup_uuid(x.id,p_target_church_id) and m.church_id=p_target_church_id;$new$;
  if position(v_old in v_definition)=0 then raise exception 'Member family remapping patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  v_old:=$old$      update public.chart_of_accounts a set parent_id=x.parent_id
        from jsonb_to_recordset(p_snapshot->'tables'->'chart_of_accounts') as x(id uuid,parent_id uuid)
       where a.id=x.id and a.church_id=p_target_church_id;$old$;
  v_new:=$new$      update public.chart_of_accounts a set parent_id=private.remap_church_backup_uuid(x.parent_id,p_target_church_id)
        from jsonb_to_recordset(p_snapshot->'tables'->'chart_of_accounts') as x(id uuid,parent_id uuid)
       where a.id=private.remap_church_backup_uuid(x.id,p_target_church_id) and a.church_id=p_target_church_id;$new$;
  if position(v_old in v_definition)=0 then raise exception 'Chart account parent remapping patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  v_old:=$old$      update public.certificates c set supersedes_certificate_id=x.supersedes_certificate_id
        from jsonb_to_recordset(p_snapshot->'tables'->'certificates') as x(id uuid,supersedes_certificate_id uuid)
       where c.id=x.id and c.church_id=p_target_church_id;$old$;
  v_new:=$new$      update public.certificates c set supersedes_certificate_id=private.remap_church_backup_uuid(x.supersedes_certificate_id,p_target_church_id)
        from jsonb_to_recordset(p_snapshot->'tables'->'certificates') as x(id uuid,supersedes_certificate_id uuid)
       where c.id=private.remap_church_backup_uuid(x.id,p_target_church_id) and c.church_id=p_target_church_id;$new$;
  if position(v_old in v_definition)=0 then raise exception 'Certificate supersedes remapping patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  v_old:=$old$  foreach v_table in array v_order loop
    if v_table=any(v_baseline) then continue; end if;$old$;
  v_new:=$new$  perform private.assert_church_backup_seed_accounts(p_target_church_id);
  foreach v_table in array v_order loop
    if v_table=any(v_baseline) then continue; end if;$new$;
  if position(v_old in v_definition)=0 then raise exception 'Restore seed-account validation patch point was not found.'; end if;
  v_definition:=replace(v_definition,v_old,v_new);

  execute v_definition;
end;
$patch$;

revoke all on function private.assert_church_backup_target_empty_impl(uuid) from public,anon,authenticated;
