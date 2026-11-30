create or replace function private.guard_church_member_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_branch uuid;
begin
  if new.role is not distinct from old.role then
    return new;
  end if;

  if v_actor is null or new.user_id = v_actor then
    raise exception 'You cannot change your own church role.';
  end if;

  if new.role not in ('admin','branch_admin','pastor','accountant','secretary','ministry_leader','staff','volunteer','member') then
    raise exception 'The selected church role is not allowed.';
  end if;

  if private.has_church_role(new.church_id,array['owner']::text[]) then
    if new.role='branch_admin' and new.branch_id is null then
      raise exception 'A Branch Administrator must be assigned to a branch.';
    end if;
    return new;
  end if;

  if private.has_church_role(new.church_id,array['admin']::text[]) then
    if new.role in ('admin','branch_admin') then
      raise exception 'Only the Church Owner can assign Administrator or Branch Administrator roles.';
    end if;
    return new;
  end if;

  select cm.branch_id into v_actor_branch
  from public.church_members cm
  where cm.church_id=new.church_id and cm.user_id=v_actor and cm.status='active' and cm.role='branch_admin';

  if v_actor_branch is not null
     and old.branch_id=v_actor_branch
     and new.branch_id=v_actor_branch
     and new.role in ('secretary','ministry_leader','staff','volunteer','member') then
    return new;
  end if;

  raise exception 'You are not authorized to change this church member role.';
end;
$$;

revoke all on function private.guard_church_member_role_change() from public, anon, authenticated;

drop trigger if exists guard_church_member_role_change on public.church_members;
create trigger guard_church_member_role_change
before update of role on public.church_members
for each row execute function private.guard_church_member_role_change();
