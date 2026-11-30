create or replace function public.post_journal_entry(p_entry_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 v_church_id uuid;
 v_status text;
 v_debit numeric(16,2);
 v_credit numeric(16,2);
 v_line_count integer;
 v_bad_accounts integer;
 v_asset_internal_post boolean := coalesce(current_setting('app.asset_accounting_post_rpc', true), 'off') = 'on';
begin
 select church_id,status into v_church_id,v_status
 from public.journal_entries where id=p_entry_id for update;
 if v_church_id is null then raise exception 'Journal entry not found.'; end if;
 if not (
   private.has_church_permission(v_church_id,'accounts','approve')
   or (v_asset_internal_post and private.has_church_permission(v_church_id,'accounts','edit'))
 ) then
   raise exception 'You are not allowed to post journal entries.';
 end if;
 if v_status<>'draft' then raise exception 'Only draft journal entries can be posted.'; end if;
 select coalesce(sum(debit),0),coalesce(sum(credit),0),count(*)
 into v_debit,v_credit,v_line_count
 from public.journal_lines where journal_entry_id=p_entry_id and church_id=v_church_id;
 if v_line_count<2 or v_debit<=0 or v_debit<>v_credit then
   raise exception 'Journal entry must contain at least two balanced debit and credit lines.';
 end if;
 select count(*) into v_bad_accounts
 from public.journal_lines jl
 left join public.chart_of_accounts coa
   on coa.id=jl.account_id and coa.church_id=v_church_id and coa.is_active
 where jl.journal_entry_id=p_entry_id and (jl.church_id<>v_church_id or coa.id is null);
 if v_bad_accounts>0 then
   raise exception 'Every journal line must reference an active account in this church.';
 end if;
 perform set_config('app.journal_post_rpc','on',true);
 update public.journal_entries
 set status='posted',posted_by=auth.uid(),posted_at=now()
 where id=p_entry_id;
 return jsonb_build_object('success',true,'entry_id',p_entry_id,'debit_total',v_debit,'credit_total',v_credit);
end;
$function$;

do $$
declare
  v_signature regprocedure;
  v_definition text;
  v_updated text;
begin
  foreach v_signature in array array[
    'public.dispose_church_asset(uuid,date,numeric,uuid)'::regprocedure,
    'public.post_asset_depreciation(uuid,date)'::regprocedure
  ] loop
    v_definition := pg_get_functiondef(v_signature);
    if position('app.asset_accounting_post_rpc' in v_definition)=0 then
      v_updated := replace(
        v_definition,
        'perform public.post_journal_entry(v_entry);',
        'perform set_config(''app.asset_accounting_post_rpc'',''on'',true); perform public.post_journal_entry(v_entry);'
      );
      if v_updated = v_definition then
        raise exception 'Could not update internal asset journal posting in %', v_signature;
      end if;
      execute v_updated;
    end if;
  end loop;
end $$;
