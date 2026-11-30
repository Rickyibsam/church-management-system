CREATE OR REPLACE FUNCTION public.platform_export_church_backup(p_church_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t record; table_rows jsonb; payload jsonb; caller_role text;
begin
 caller_role := coalesce(current_setting('request.jwt.claim.role', true), auth.jwt()->>'role', '');
 if caller_role <> 'service_role' then raise exception 'Service role required'; end if;
 select jsonb_build_object('format_version',1,'generated_at',now(),'church_id',c.id,'church',to_jsonb(c),'tables','{}'::jsonb,'profiles','[]'::jsonb)
 into payload from public.churches c where c.id=p_church_id;
 if payload is null then raise exception 'Church not found'; end if;
 for t in
  select distinct col.table_name from information_schema.columns col
  join information_schema.tables tab on tab.table_schema=col.table_schema and tab.table_name=col.table_name and tab.table_type='BASE TABLE'
  where col.table_schema='public' and col.column_name='church_id' and col.table_name not like 'platform_%'
  order by col.table_name
 loop
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x where x.church_id=$1',t.table_name)
  into table_rows using p_church_id;
  payload:=jsonb_set(payload,array['tables',t.table_name],coalesce(table_rows,'[]'::jsonb),true);
 end loop;
 select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) into table_rows
 from public.profiles p where p.id in(select cm.user_id from public.church_members cm where cm.church_id=p_church_id);
 payload:=jsonb_set(payload,'{profiles}',coalesce(table_rows,'[]'::jsonb),true);
 return payload;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.platform_restore_church_backup(p_church_id uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare t text; restored integer:=0; tables_done integer:=0; missing_users integer; rows_count integer;
 table_order text[]:=array[
  'church_branches','church_members','church_login_accounts','church_member_permissions',
  'certificate_document_requirements','certificate_templates','chart_of_accounts','financial_accounts',
  'families','members','family_relationships','church_assets','asset_maintenance','church_events','church_services',
  'attendance_records','ministries','ministry_members','certificates','certificate_history','certificate_attachments',
  'certificate_sequences','journal_entries','journal_lines','donations','donation_pledges','donation_pledge_allocations',
  'expenses','financial_budgets','financial_budget_lines','inventory_items','inventory_transactions',
  'asset_depreciation_entries','bank_reconciliation_items','member_documents','notifications',
  'pastoral_requests','pastoral_followups','audit_logs','audit_exports'
 ];
begin
 if coalesce(current_setting('request.jwt.claim.role',true),auth.jwt()->>'role','')<>'service_role' then raise exception 'Service role required'; end if;
 if p_payload->>'church_id' is distinct from p_church_id::text or p_payload->'church'->>'id' is distinct from p_church_id::text then
  raise exception 'Backup does not match the selected church';
 end if;
 select count(*) into missing_users from jsonb_array_elements(coalesce(p_payload->'profiles','[]'::jsonb)) as e(value)
 where not exists(select 1 from auth.users u where u.id=(value->>'id')::uuid);
 if missing_users>0 then raise exception 'Some authentication users are missing. Recreate those accounts before restoring church records.'; end if;

 insert into public.churches(id,legal_name,display_name,country_code,currency_code,timezone,preferred_language,logo_path,header_text,footer_text,address,email,phone,website,created_at,updated_at,church_code)
 select id,legal_name,display_name,country_code,currency_code,timezone,preferred_language,logo_path,header_text,footer_text,address,email,phone,website,created_at,updated_at,church_code
 from jsonb_populate_record(null::public.churches,p_payload->'church')
 on conflict(id) do update set legal_name=excluded.legal_name,display_name=excluded.display_name,country_code=excluded.country_code,
 currency_code=excluded.currency_code,timezone=excluded.timezone,preferred_language=excluded.preferred_language,
 logo_path=excluded.logo_path,header_text=excluded.header_text,footer_text=excluded.footer_text,address=excluded.address,
 email=excluded.email,phone=excluded.phone,website=excluded.website,updated_at=excluded.updated_at,church_code=excluded.church_code;

 insert into public.profiles(id,display_name,phone,preferred_language,created_at,updated_at)
 select id,display_name,phone,preferred_language,created_at,updated_at
 from jsonb_populate_recordset(null::public.profiles,coalesce(p_payload->'profiles','[]'::jsonb))
 on conflict(id) do update set display_name=excluded.display_name,phone=excluded.phone,preferred_language=excluded.preferred_language,updated_at=excluded.updated_at;

 foreach t in array table_order loop
  if p_payload->'tables' ? t then
   if t='families' then rows_count:=private.restore_church_backup_table(t,p_payload->'tables'->t,p_church_id,array['family_head_member_id']);
   elsif t='chart_of_accounts' then rows_count:=private.restore_church_backup_table(t,p_payload->'tables'->t,p_church_id,array['parent_id']);
   elsif t='certificates' then rows_count:=private.restore_church_backup_table(t,p_payload->'tables'->t,p_church_id,array['supersedes_certificate_id']);
   else rows_count:=private.restore_church_backup_table(t,p_payload->'tables'->t,p_church_id,'{}'); end if;
   restored:=restored+rows_count;tables_done:=tables_done+1;
  end if;
 end loop;
 foreach t in array array['families','chart_of_accounts','certificates'] loop
  if p_payload->'tables' ? t then
   rows_count:=private.restore_church_backup_table(t,p_payload->'tables'->t,p_church_id,'{}');
   restored:=restored+rows_count;
  end if;
 end loop;
 return jsonb_build_object('church_id',p_church_id,'tables_restored',tables_done,'rows_upserted',restored,'mode','merge_restore');
end;
$function$
;
revoke all on function public.platform_export_church_backup(uuid) from public,anon,authenticated;
revoke all on function public.platform_restore_church_backup(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.platform_export_church_backup(uuid) to service_role;
grant execute on function public.platform_restore_church_backup(uuid,jsonb) to service_role;
