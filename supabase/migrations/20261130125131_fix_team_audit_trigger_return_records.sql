CREATE OR REPLACE FUNCTION private.audit_church_team_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_church_id uuid;
  v_record_id uuid;
  v_actor_id uuid;
  v_action text;
  v_before jsonb;
  v_after jsonb;
begin
  v_actor_id := auth.uid();
  if v_actor_id is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_table_name = 'church_members' then
    v_church_id := coalesce(new.church_id, old.church_id);
    v_record_id := coalesce(new.id, old.id);
    if tg_op = 'INSERT' then
      v_action := 'team_member_created';
      v_after := jsonb_build_object('user_id',new.user_id,'role',new.role,'status',new.status,'branch_id',new.branch_id);
    elsif tg_op = 'DELETE' then
      v_action := 'team_member_removed';
      v_before := jsonb_build_object('user_id',old.user_id,'role',old.role,'status',old.status,'branch_id',old.branch_id);
    else
      if old.role is distinct from new.role then
        v_action := 'team_member_role_changed';
      elsif old.status is distinct from new.status then
        v_action := 'team_member_status_changed';
      elsif old.branch_id is distinct from new.branch_id then
        v_action := 'team_member_branch_changed';
      else
        return new;
      end if;
      v_before := jsonb_build_object('user_id',old.user_id,'role',old.role,'status',old.status,'branch_id',old.branch_id);
      v_after := jsonb_build_object('user_id',new.user_id,'role',new.role,'status',new.status,'branch_id',new.branch_id);
    end if;
  elsif tg_table_name = 'church_member_permissions' then
    v_church_id := coalesce(new.church_id, old.church_id);
    v_record_id := coalesce(new.id, old.id);
    if tg_op = 'INSERT' then
      v_action := 'team_permission_created';
      v_after := jsonb_build_object('church_member_id',new.church_member_id,'module_key',new.module_key,'action_key',new.action_key,'allowed',new.allowed);
    elsif tg_op = 'DELETE' then
      v_action := 'team_permission_removed';
      v_before := jsonb_build_object('church_member_id',old.church_member_id,'module_key',old.module_key,'action_key',old.action_key,'allowed',old.allowed);
    else
      v_action := 'team_permission_changed';
      v_before := jsonb_build_object('church_member_id',old.church_member_id,'module_key',old.module_key,'action_key',old.action_key,'allowed',old.allowed);
      v_after := jsonb_build_object('church_member_id',new.church_member_id,'module_key',new.module_key,'action_key',new.action_key,'allowed',new.allowed);
    end if;
  else
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  insert into public.audit_logs(church_id,actor_user_id,action,table_name,record_id,before_data,after_data)
  values(v_church_id,v_actor_id,v_action,tg_table_name,v_record_id,v_before,v_after);

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$
