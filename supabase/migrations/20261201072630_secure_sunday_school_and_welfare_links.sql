-- Enforce tenant ownership of every linked record and keep sensitive case notes
-- out of general audit snapshots.
create or replace function private.validate_church_module_relations()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v jsonb:=to_jsonb(new); v_id uuid; v_church uuid:= (v->>'church_id')::uuid;
begin
 if nullif(v->>'branch_id','') is not null and not exists(select 1 from public.church_branches b where b.id=(v->>'branch_id')::uuid and b.church_id=v_church) then
  raise exception 'The selected branch does not belong to this church.';
 end if;
 if nullif(v->>'member_id','') is not null and not exists(select 1 from public.members m where m.id=(v->>'member_id')::uuid and m.church_id=v_church) then
  raise exception 'The selected member does not belong to this church.';
 end if;
 if nullif(v->>'teacher_member_id','') is not null and not exists(select 1 from public.members m where m.id=(v->>'teacher_member_id')::uuid and m.church_id=v_church) then
  raise exception 'The selected teacher does not belong to this church.';
 end if;
 if nullif(v->>'class_id','') is not null and not exists(select 1 from public.sunday_school_classes c where c.id=(v->>'class_id')::uuid and c.church_id=v_church) then
  raise exception 'The selected class does not belong to this church.';
 end if;
 if nullif(v->>'student_id','') is not null and not exists(select 1 from public.sunday_school_students s where s.id=(v->>'student_id')::uuid and s.church_id=v_church) then
  raise exception 'The selected student does not belong to this church.';
 end if;
 if nullif(v->>'session_id','') is not null and not exists(select 1 from public.sunday_school_sessions s where s.id=(v->>'session_id')::uuid and s.church_id=v_church) then
  raise exception 'The selected session does not belong to this church.';
 end if;
 if nullif(v->>'beneficiary_id','') is not null and not exists(select 1 from public.welfare_beneficiaries b where b.id=(v->>'beneficiary_id')::uuid and b.church_id=v_church) then
  raise exception 'The selected beneficiary does not belong to this church.';
 end if;
 if nullif(v->>'assistance_id','') is not null and not exists(select 1 from public.welfare_assistance a where a.id=(v->>'assistance_id')::uuid and a.church_id=v_church) then
  raise exception 'The selected assistance record does not belong to this church.';
 end if;
 return new;
end;
$$;
revoke all on function private.validate_church_module_relations() from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['sunday_school_classes','sunday_school_students','sunday_school_student_safety','sunday_school_sessions','sunday_school_attendance','welfare_beneficiaries','welfare_assistance','welfare_fund_transactions'] loop
  execute format('drop trigger if exists %I on public.%I','validate_'||t||'_relations',t);
  execute format('create trigger %I before insert or update on public.%I for each row execute function private.validate_church_module_relations()','validate_'||t||'_relations',t);
 end loop;
end $$;

create or replace function private.write_sensitive_church_audit_log()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_before jsonb; v_after jsonb; v_church uuid; v_id uuid;
begin
 if coalesce(current_setting('app.church_backup_restore',true),'off')='on' then
  if tg_op='DELETE' then return old; else return new; end if;
 end if;
 if tg_op='DELETE' then v_before:=to_jsonb(old); else v_after:=to_jsonb(new); end if;
 if tg_op='UPDATE' then v_before:=to_jsonb(old); end if;
 v_church:=coalesce((v_after->>'church_id')::uuid,(v_before->>'church_id')::uuid);
 v_id:=coalesce((v_after->>'id')::uuid,(v_before->>'id')::uuid);
 if tg_table_name='sunday_school_student_safety' then
  if v_before is not null then v_before:=v_before-'allergies_or_medical_notes'-'emergency_contact'-'guardian_phone'-'pickup_authorized_people'-'guardian_name'-'safety_notes'; end if;
  if v_after is not null then v_after:=v_after-'allergies_or_medical_notes'-'emergency_contact'-'guardian_phone'-'pickup_authorized_people'-'guardian_name'-'safety_notes'; end if;
 elsif tg_table_name='welfare_beneficiaries' then
  if v_before is not null then v_before:=v_before-'confidential_notes'-'assessment_notes'-'contact_number'-'address'-'deceased_spouse_name'-'date_of_widowhood'-'income_band'-'housing_status'-'deceased_spouse_name'-'date_of_widowhood'-'income_band'-'housing_status'; end if;
  if v_after is not null then v_after:=v_after-'confidential_notes'-'assessment_notes'-'contact_number'-'address'-'deceased_spouse_name'-'date_of_widowhood'-'income_band'-'housing_status'; end if;
 end if;
 if v_church is not null then
  insert into public.audit_logs(church_id,actor_user_id,action,table_name,record_id,before_data,after_data)
  values(v_church,auth.uid(),lower(tg_op),tg_table_name,v_id,v_before,v_after);
 end if;
 if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function private.write_sensitive_church_audit_log() from public,anon,authenticated;
drop trigger if exists audit_sunday_school_students on public.sunday_school_students;
create trigger audit_sunday_school_students after insert or update or delete on public.sunday_school_students for each row execute function private.write_sensitive_church_audit_log();
drop trigger if exists audit_welfare_beneficiaries on public.welfare_beneficiaries;
create trigger audit_welfare_beneficiaries after insert or update or delete on public.welfare_beneficiaries for each row execute function private.write_sensitive_church_audit_log();

drop trigger if exists audit_sunday_school_student_safety on public.sunday_school_student_safety;
create trigger audit_sunday_school_student_safety after insert or update or delete on public.sunday_school_student_safety for each row execute function private.write_sensitive_church_audit_log();
