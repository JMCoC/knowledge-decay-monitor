begin;

create function private.current_correction_upload_attempt_allowed(
  p_storage_path text
) returns boolean
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
declare
  v_user_id uuid := auth.uid();
  v_attempt public.document_upload_attempts%rowtype;
  v_version public.document_versions%rowtype;
  v_submission public.correction_submissions%rowtype;
  v_round public.correction_rounds%rowtype;
begin
  if v_user_id is null then
    return false;
  end if;
  if not private.uploads_enabled() then
    return false;
  end if;
  if p_storage_path is null or p_storage_path = '' then
    return false;
  end if;

  select *
  into v_attempt
  from public.document_upload_attempts
  where storage_path = p_storage_path;

  if not found then
    return false;
  end if;
  if v_attempt.retired_at is not null
     or v_attempt.cleanup_status is distinct from 'pending' then
    return false;
  end if;

  select *
  into v_version
  from public.document_versions
  where id = v_attempt.version_id
    and workspace_id = v_attempt.workspace_id
    and current_upload_attempt_id = v_attempt.id;

  if not found then
    return false;
  end if;
  if v_version.workflow_kind is distinct from 'correction_submission'
     or v_version.upload_state is distinct from 'pending' then
    return false;
  end if;

  if not exists (
    select 1
    from public.profiles
    where id = v_user_id
      and workspace_id = v_attempt.workspace_id
      and role = 'Member'
  ) then
    return false;
  end if;

  select *
  into v_submission
  from public.correction_submissions
  where version_id = v_version.id
    and workspace_id = v_attempt.workspace_id;

  if not found then
    return false;
  end if;
  if v_submission.submitter_id <> v_user_id
     or v_submission.state is distinct from 'reserved'
     or v_submission.expires_at <= now() then
    return false;
  end if;

  select *
  into v_round
  from public.correction_rounds
  where id = v_submission.round_id
    and workspace_id = v_attempt.workspace_id
    and document_id = v_version.document_id;

  if not found or v_round.status is distinct from 'collecting' then
    return false;
  end if;

  if exists (
    select 1
    from public.correction_candidates
    where round_id = v_round.id
      and status in (
        'reserved',
        'selected',
        'processing',
        'failed',
        'pending_approval'
      )
  ) then
    return false;
  end if;

  return true;
end;
$$;

create function private.correction_upload_insert_allowed(
  p_storage_path text
) returns boolean
language plpgsql
stable
security definer
set search_path = ''
set row_security = off
as $$
begin
  if p_storage_path is null or p_storage_path = '' then
    return false;
  end if;

  if exists (
    select 1
    from public.document_upload_attempts a
    join public.document_versions v on v.id = a.version_id
    where a.storage_path = p_storage_path
      and v.workflow_kind = 'correction_submission'
  ) then
    return private.current_correction_upload_attempt_allowed(p_storage_path);
  end if;

  return true;
end;
$$;

revoke all on function private.current_correction_upload_attempt_allowed(text)
  from public, anon, authenticated, service_role;
grant execute on function private.current_correction_upload_attempt_allowed(text)
  to authenticated;

revoke all on function private.correction_upload_insert_allowed(text)
  from public, anon, authenticated, service_role;
grant execute on function private.correction_upload_insert_allowed(text)
  to authenticated;

create policy document_correction_upload_insert
on storage.objects
as permissive
for insert
to authenticated
with check (
  bucket_id = 'documents'
  and private.current_correction_upload_attempt_allowed(name)
);

create policy document_correction_upload_returning
on storage.objects
as permissive
for select
to authenticated
using (
  bucket_id = 'documents'
  and storage.allow_only_operation('object.upload')
  and private.current_correction_upload_attempt_allowed(name)
);

create policy document_correction_upload_restrict
on storage.objects
as restrictive
for insert
to authenticated
with check (
  bucket_id <> 'documents'
  or private.correction_upload_insert_allowed(name)
);

commit;
