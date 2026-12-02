create table if not exists public.family_documents (
 id uuid primary key default gen_random_uuid(),
 church_id uuid not null references public.churches(id) on delete cascade,
 family_id uuid not null references public.families(id) on delete cascade,
 document_type text not null check(document_type in ('identity','birth_record','hospital_birth_record','other')),
 file_name text not null,
 storage_path text not null unique,
 mime_type text,
 file_size_bytes bigint,
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
alter table public.family_documents enable row level security;
create policy family_documents_select on public.family_documents for select to authenticated using(private.has_church_permission(church_id,'families','view'));
create policy family_documents_insert on public.family_documents for insert to authenticated with check(private.has_church_permission(church_id,'families','create'));
create policy family_documents_update on public.family_documents for update to authenticated using(private.has_church_permission(church_id,'families','edit')) with check(private.has_church_permission(church_id,'families','edit'));
create policy family_documents_delete on public.family_documents for delete to authenticated using(private.has_church_permission(church_id,'families','edit'));
create or replace function private.can_access_private_church_document(p_name text,p_action text)
returns boolean language plpgsql stable security definer set search_path=''
as $$
declare v_parts text[];v_church uuid;v_record uuid;v_branch uuid;v_module text;v_permission text;
begin
 v_parts:=storage.foldername(p_name);
 if coalesce(array_length(v_parts,1),0)<2 then return false; end if;
 begin v_church:=v_parts[1]::uuid; exception when others then return false; end;
 if v_parts[2]='certificates' then
  if coalesce(array_length(v_parts,1),0)<3 then return false; end if;
  begin v_record:=v_parts[3]::uuid; exception when others then return false; end;
  select branch_id into v_branch from public.certificates where id=v_record and church_id=v_church;
  if not found then return false; end if; v_module:='certificate_documents';
 elsif v_parts[2]='templates' then
  if coalesce(array_length(v_parts,1),0)<3 then return false; end if;
  begin v_record:=v_parts[3]::uuid; exception when others then return false; end;
  if not exists(select 1 from public.certificate_templates where id=v_record and church_id=v_church) then return false; end if;
  v_branch:=null;v_module:='certificates';
 elsif coalesce(array_length(v_parts,1),0)>=3 and v_parts[3]='member-documents' then
  begin v_record:=v_parts[2]::uuid; exception when others then return false; end;
  select branch_id into v_branch from public.members where id=v_record and church_id=v_church;
  if not found then return false; end if; v_module:='members';
 elsif coalesce(array_length(v_parts,1),0)>=3 and v_parts[3]='family-documents' then
  begin v_record:=v_parts[2]::uuid; exception when others then return false; end;
  select branch_id into v_branch from public.families where id=v_record and church_id=v_church;
  if not found then return false; end if; v_module:='families';
 else return false;
 end if;
 if not private.has_church_branch_access(v_church,v_branch) then return false; end if;
 v_permission:=case when p_action='view' then 'view' when p_action='create' then 'create' else 'edit' end;
 return private.has_church_permission(v_church,v_module,v_permission);
end;
$$;
