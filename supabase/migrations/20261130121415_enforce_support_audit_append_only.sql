create or replace function private.prevent_platform_support_audit_mutation()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  raise exception 'Support Owner audit history is append-only.';
end;
$function$;

drop trigger if exists prevent_platform_support_audit_mutation on public.platform_support_audit_logs;
create trigger prevent_platform_support_audit_mutation
before update or delete on public.platform_support_audit_logs
for each row execute function private.prevent_platform_support_audit_mutation();

revoke all on table public.platform_support_audit_logs from anon, authenticated;
revoke update, delete, truncate on table public.platform_support_audit_logs from service_role;
grant select, insert on table public.platform_support_audit_logs to service_role;
