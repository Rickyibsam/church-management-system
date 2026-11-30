CREATE OR REPLACE FUNCTION private.initialize_platform_backup_schedule()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
begin
 insert into public.platform_backup_schedules(church_id,is_enabled,frequency,run_time,timezone,retention_count,next_run_at)
 values(new.id,true,'weekly','02:00',coalesce(new.timezone,'Asia/Karachi'),7,now()+interval '1 minute')
 on conflict(church_id) do nothing;
 return new;
end;
$function$
;
drop trigger if exists initialize_platform_backup_schedule_after_church_insert on public.churches;
create trigger initialize_platform_backup_schedule_after_church_insert
after insert on public.churches
for each row execute function private.initialize_platform_backup_schedule();
