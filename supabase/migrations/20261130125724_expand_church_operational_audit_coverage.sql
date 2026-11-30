create or replace function private.write_church_audit_log()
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
begin
  if coalesce(current_setting('app.church_backup_restore',true),'off')='on' then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    v_before := to_jsonb(old);
    v_church_id := (v_before->>'church_id')::uuid;
    v_record_id := (v_before->>'id')::uuid;
  elsif tg_op = 'UPDATE' then
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
    v_church_id := (v_after->>'church_id')::uuid;
    v_record_id := (v_after->>'id')::uuid;
  else
    v_after := to_jsonb(new);
    v_church_id := (v_after->>'church_id')::uuid;
    v_record_id := (v_after->>'id')::uuid;
  end if;

  if v_church_id is not null then
    insert into public.audit_logs(church_id,actor_user_id,action,table_name,record_id,before_data,after_data)
    values(v_church_id,auth.uid(),lower(tg_op),tg_table_name,v_record_id,v_before,v_after);
  end if;

  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;

revoke all on function private.write_church_audit_log() from public, anon, authenticated;

do $$
declare
  v_table text;
  v_tables text[] := array[
    'chart_of_accounts','journal_entries','journal_lines','financial_budgets','financial_budget_lines',
    'donation_pledges','donation_pledge_allocations','bank_reconciliation_items',
    'inventory_items','inventory_transactions','donation_types',
    'asset_maintenance','asset_depreciation_entries'
  ];
begin
  foreach v_table in array v_tables loop
    execute format('drop trigger if exists audit_%I on public.%I',v_table,v_table);
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute function private.write_church_audit_log()',v_table,v_table);
  end loop;
end;
$$;
