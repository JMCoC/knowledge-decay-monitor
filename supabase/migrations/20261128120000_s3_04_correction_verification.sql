-- S3-04 T3: claim, finish, and resume correction upload verification.
-- Verification never processes content, changes active versions, creates
-- candidates, enqueues ingestion, or consumes analysis credits.

create or replace function public.claim_correction_verification(
  p_user_id uuid,
  p_workspace_id uuid,
  p_submission_id uuid
) returns table (
  submission_id uuid,
  version_id uuid,
  attempt_id uuid,
  operation_id uuid,
  temporary_path text,
  canonical_path text,
  expected_sha256 text,
  expected_size_bytes bigint,
  canonical_mime_type text,
  upload_state public.upload_state
)
language plpgsql
security definer
set search_path = ''
set row_security = off
set lock_timeout = '1s'
set statement_timeout = '8s'
as $$
declare
  v_actor record;
  v_submission public.correction_submissions%rowtype;
  v_version public.document_versions%rowtype;
  v_attempt public.document_upload_attempts%rowtype;
  v_round public.correction_rounds%rowtype;
  v_document public.documents%rowtype;
  v_base public.document_versions%rowtype;
  v_item record;
  v_operation_id uuid;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_canonical_mime text;
begin
  if p_user_id is null or p_workspace_id is null or p_submission_id is null then
    raise exception 'Invalid correction verification claim' using errcode = '22023';
  end if;

  select p.workspace_id, p.role into v_actor
  from public.profiles p
  where p.id = p_user_id
  for share;
  if not found
     or v_actor.workspace_id is distinct from p_workspace_id
     or v_actor.role <> 'Member' then
    raise exception 'Correction verification requires a Member in the workspace' using errcode = '42501';
  end if;

  if not private.uploads_enabled() then
    raise exception 'Upload flow is paused' using errcode = '55000';
  end if;

  select s.* into v_submission
  from public.correction_submissions s
  where s.id = p_submission_id
  for update;
  if not found then
    raise exception 'Correction submission not found' using errcode = 'P0002';
  end if;
  if v_submission.workspace_id is distinct from p_workspace_id
     or v_submission.submitter_id is distinct from p_user_id then
    raise exception 'Correction verification belongs to another Member or workspace' using errcode = '42501';
  end if;

  select v.* into v_version
  from public.document_versions v
  where v.id = v_submission.version_id and v.workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'Correction version not found' using errcode = 'P0002';
  end if;

  if v_submission.state = 'confirmed' and v_version.upload_state = 'confirmed' then
    select a.* into v_attempt
    from public.document_upload_attempts a
    where a.id = v_version.current_upload_attempt_id
      and a.version_id = v_version.id
      and a.workspace_id = p_workspace_id;
    if not found then
      raise exception 'Correction upload target is unavailable' using errcode = 'P0002';
    end if;
    v_canonical_mime := case
      when v_attempt.storage_path like '%.pdf' then 'application/pdf'
      when v_attempt.storage_path like '%.docx'
        then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      else 'text/markdown'
    end;
    return query
      select v_submission.id, v_version.id, v_version.current_upload_attempt_id,
        null::uuid, v_attempt.storage_path, v_version.storage_path,
        v_version.expected_sha256, v_version.size_bytes, v_canonical_mime,
        v_version.upload_state;
    return;
  end if;

  if v_submission.state <> 'reserved' then
    raise exception 'Correction submission is not reserved' using errcode = '23514';
  end if;
  if v_submission.expires_at <= v_now then
    raise exception 'Correction reservation expired' using errcode = '23514';
  end if;
  if v_version.workflow_kind <> 'correction_submission'
     or v_version.processing_status <> 'uploaded'
     or v_version.version_status is not null
     or v_version.upload_state not in ('pending', 'verifying')
     or v_version.current_upload_attempt_id is null then
    raise exception 'Correction version cannot be verified' using errcode = '23514';
  end if;
  if v_version.upload_state = 'verifying'
     and v_version.upload_lease_expires_at > v_now then
    raise exception 'Correction verification lease is active' using errcode = '40001';
  end if;

  select r.* into v_round
  from public.correction_rounds r
  where r.id = v_submission.round_id and r.workspace_id = p_workspace_id
  for share;
  if not found
     or v_round.mode <> 'assigned_findings'
     or v_round.status <> 'collecting'
     or v_round.document_id is distinct from v_submission.document_id
     or v_round.base_version_id is distinct from v_submission.base_version_id then
    raise exception 'Correction round is not collecting this submission' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.correction_candidates c
    where c.round_id = v_round.id and c.workspace_id = p_workspace_id
      and c.status in ('reserved', 'selected', 'processing', 'failed', 'pending_approval')
  ) then
    raise exception 'Correction round has a live candidate' using errcode = '23514';
  end if;

  select d.* into v_document
  from public.documents d
  where d.id = v_submission.document_id and d.workspace_id = p_workspace_id
  for share;
  if not found
     or v_document.active_version_id is distinct from v_submission.base_version_id then
    raise exception 'Correction base is no longer the active version' using errcode = '23514';
  end if;

  select b.* into v_base
  from public.document_versions b
  where b.id = v_submission.base_version_id
    and b.document_id = v_submission.document_id
    and b.workspace_id = p_workspace_id
  for share;
  if not found
     or v_base.processing_status <> 'ready'
     or v_base.version_status <> 'active' then
    raise exception 'Correction base is not the active ready version' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.correction_submission_items si
    where si.submission_id = v_submission.id
  ) then
    raise exception 'Correction submission has no covered items' using errcode = '23514';
  end if;

  for v_item in
    select si.round_item_id, si.expected_revision, ri.assignee_id,
      ri.revision, ri.finding_id, f.status
    from public.correction_submission_items si
    join public.correction_round_items ri
      on ri.id = si.round_item_id
     and ri.round_id = si.round_id
     and ri.document_id = si.document_id
     and ri.workspace_id = si.workspace_id
    join public.findings f
      on f.id = ri.finding_id and f.workspace_id = ri.workspace_id
    where si.submission_id = v_submission.id
    order by si.round_item_id
  loop
    if v_item.assignee_id is distinct from p_user_id
       or v_item.revision is distinct from v_item.expected_revision
       or v_item.status not in ('confirmed', 'update_planned') then
      raise exception 'Correction submission assignment or revision is stale' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.finding_evidence e
      where e.finding_id = v_item.finding_id
        and e.document_id = v_submission.document_id
        and e.workspace_id = p_workspace_id
    ) then
      raise exception 'Correction finding has no evidence on the document' using errcode = '23514';
    end if;
  end loop;

  select a.* into v_attempt
  from public.document_upload_attempts a
  where a.id = v_version.current_upload_attempt_id
    and a.version_id = v_version.id
    and a.workspace_id = p_workspace_id;
  if not found or v_attempt.retired_at is not null then
    raise exception 'Correction upload attempt is no longer current' using errcode = '40001';
  end if;

  v_operation_id := pg_catalog.gen_random_uuid();
  update public.document_versions v
  set upload_state = 'verifying',
      upload_operation_id = v_operation_id,
      upload_lease_expires_at = v_now + interval '120 seconds',
      upload_confirmed_at = null
  where v.id = v_version.id and v.workspace_id = p_workspace_id;

  v_canonical_mime := case
    when v_attempt.storage_path like '%.pdf' then 'application/pdf'
    when v_attempt.storage_path like '%.docx'
      then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    else 'text/markdown'
  end;

  return query
    select v_submission.id, v_version.id, v_version.current_upload_attempt_id,
      v_operation_id, v_attempt.storage_path, v_version.storage_path,
      v_version.expected_sha256, v_version.size_bytes, v_canonical_mime,
      'verifying'::public.upload_state;
end;
$$;

create or replace function public.finish_correction_verification(
  p_user_id uuid,
  p_workspace_id uuid,
  p_submission_id uuid,
  p_operation_id uuid,
  p_result public.upload_state
) returns table (
  submission_id uuid,
  submission_state public.correction_submission_state,
  version_id uuid,
  version_upload_state public.upload_state,
  round_coverage_revision bigint
)
language plpgsql
security definer
set search_path = ''
set row_security = off
set lock_timeout = '1s'
set statement_timeout = '8s'
as $$
declare
  v_actor record;
  v_submission public.correction_submissions%rowtype;
  v_version public.document_versions%rowtype;
  v_round public.correction_rounds%rowtype;
  v_document public.documents%rowtype;
  v_base public.document_versions%rowtype;
  v_item record;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_confirmed_at timestamptz;
  v_updated_items integer := 0;
  v_round_coverage bigint;
begin
  if p_user_id is null or p_workspace_id is null or p_submission_id is null
     or p_operation_id is null
     or p_result is null or p_result not in ('confirmed', 'rejected', 'pending') then
    raise exception 'Invalid correction verification result' using errcode = '22023';
  end if;

  select p.workspace_id, p.role into v_actor
  from public.profiles p
  where p.id = p_user_id
  for share;
  if not found
     or v_actor.workspace_id is distinct from p_workspace_id
     or v_actor.role <> 'Member' then
    raise exception 'Correction verification requires a Member in the workspace' using errcode = '42501';
  end if;

  select s.* into v_submission
  from public.correction_submissions s
  where s.id = p_submission_id
  for update;
  if not found then
    raise exception 'Correction submission not found' using errcode = 'P0002';
  end if;
  if v_submission.workspace_id is distinct from p_workspace_id
     or v_submission.submitter_id is distinct from p_user_id then
    raise exception 'Correction verification belongs to another Member or workspace' using errcode = '42501';
  end if;

  select v.* into v_version
  from public.document_versions v
  where v.id = v_submission.version_id and v.workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'Correction version not found' using errcode = 'P0002';
  end if;

  select r.* into v_round
  from public.correction_rounds r
  where r.id = v_submission.round_id and r.workspace_id = p_workspace_id
  for share;
  if not found then
    raise exception 'Correction round not found' using errcode = '23514';
  end if;

  if v_submission.state = 'confirmed' then
    if p_result = 'confirmed' and v_version.upload_state = 'confirmed' then
      return query
        select v_submission.id, v_submission.state, v_version.id,
          v_version.upload_state, v_round.coverage_revision;
      return;
    end if;
    raise exception 'Correction submission is not awaiting verification' using errcode = '23514';
  end if;
  if v_submission.state <> 'reserved' then
    raise exception 'Correction submission is not reserved' using errcode = '23514';
  end if;
  if v_submission.expires_at <= v_now then
    raise exception 'Correction reservation expired' using errcode = '23514';
  end if;

  if p_result = 'confirmed' then
    select d.* into v_document
    from public.documents d
    where d.id = v_submission.document_id and d.workspace_id = p_workspace_id
    for share;
    if not found
       or v_document.active_version_id is distinct from v_submission.base_version_id then
      raise exception 'Correction base is no longer the active version' using errcode = '23514';
    end if;

    select b.* into v_base
    from public.document_versions b
    where b.id = v_submission.base_version_id
      and b.document_id = v_submission.document_id
      and b.workspace_id = p_workspace_id
    for share;
    if not found
       or v_base.processing_status <> 'ready'
       or v_base.version_status <> 'active' then
      raise exception 'Correction base is not the active ready version' using errcode = '23514';
    end if;

    if v_round.mode <> 'assigned_findings'
       or v_round.status <> 'collecting'
       or v_round.document_id is distinct from v_submission.document_id
       or v_round.base_version_id is distinct from v_submission.base_version_id then
      raise exception 'Correction round is not collecting this submission' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.correction_candidates c
      where c.round_id = v_round.id and c.workspace_id = p_workspace_id
        and c.status in ('reserved', 'selected', 'processing', 'failed', 'pending_approval')
    ) then
      raise exception 'Correction round has a live candidate' using errcode = '23514';
    end if;

    if not exists (
      select 1 from public.correction_submission_items si
      where si.submission_id = v_submission.id
    ) then
      raise exception 'Correction submission has no covered items' using errcode = '23514';
    end if;

    for v_item in
      select si.round_item_id, si.expected_revision, ri.assignee_id,
        ri.revision, ri.finding_id, f.status
      from public.correction_submission_items si
      join public.correction_round_items ri
        on ri.id = si.round_item_id
       and ri.round_id = si.round_id
       and ri.document_id = si.document_id
       and ri.workspace_id = si.workspace_id
      join public.findings f
        on f.id = ri.finding_id and f.workspace_id = ri.workspace_id
      where si.submission_id = v_submission.id
      order by si.round_item_id
    loop
      if v_item.assignee_id is distinct from p_user_id
         or v_item.revision is distinct from v_item.expected_revision
         or v_item.status not in ('confirmed', 'update_planned') then
        raise exception 'Correction submission assignment or revision is stale' using errcode = '23514';
      end if;
      if not exists (
        select 1 from public.finding_evidence e
        where e.finding_id = v_item.finding_id
          and e.document_id = v_submission.document_id
          and e.workspace_id = p_workspace_id
      ) then
        raise exception 'Correction finding has no evidence on the document' using errcode = '23514';
      end if;
    end loop;

    if v_version.upload_state = 'confirmed' then
      if v_version.upload_confirmed_at is null then
        raise exception 'Confirmed correction version has no confirmation time' using errcode = '23514';
      end if;
      v_confirmed_at := v_version.upload_confirmed_at;
    else
      if v_version.upload_state <> 'verifying'
         or v_version.upload_operation_id is distinct from p_operation_id
         or v_version.upload_lease_expires_at is null
         or v_version.upload_lease_expires_at <= v_now then
        raise exception 'Correction verification lease is stale' using errcode = '40001';
      end if;
      v_confirmed_at := v_now;
      update public.document_versions v
      set upload_state = 'confirmed',
          upload_confirmed_at = v_confirmed_at,
          upload_operation_id = null,
          upload_lease_expires_at = null
      where v.id = v_version.id and v.workspace_id = p_workspace_id;
    end if;

    update public.document_upload_attempts a
    set retired_at = coalesce(a.retired_at, v_now), cleanup_status = 'pending'
    where a.id = v_version.current_upload_attempt_id
      and a.version_id = v_version.id
      and a.workspace_id = p_workspace_id;

    update public.correction_submissions s
    set state = 'confirmed', confirmed_at = v_confirmed_at
    where s.id = v_submission.id;

    update public.correction_round_items i
    set current_submission_id = v_submission.id,
        coverage_revision = i.coverage_revision + 1
    where i.id in (
      select si.round_item_id
      from public.correction_submission_items si
      where si.submission_id = v_submission.id
    )
      and (i.current_submission_id is null
        or i.current_submission_id is distinct from v_submission.id);
    get diagnostics v_updated_items = row_count;

    if v_updated_items > 0 then
      update public.correction_rounds r
      set coverage_revision = r.coverage_revision + 1
      where r.id = v_round.id
      returning r.coverage_revision into v_round_coverage;
    else
      select r.coverage_revision into v_round_coverage
      from public.correction_rounds r
      where r.id = v_round.id;
    end if;

    perform private.append_review_audit(
      p_user_id,
      'correction_submission_confirmed',
      'correction_submission',
      v_submission.id,
      pg_catalog.jsonb_build_object('roundId', v_round.id, 'submissionId', v_submission.id),
      pg_catalog.gen_random_uuid()
    );
  elsif p_result = 'rejected' then
    if v_version.upload_state <> 'verifying'
       or v_version.upload_operation_id is distinct from p_operation_id
       or v_version.upload_lease_expires_at is null
       or v_version.upload_lease_expires_at <= v_now then
      raise exception 'Correction verification lease is stale' using errcode = '40001';
    end if;

    update public.document_versions v
    set upload_state = 'rejected',
        upload_confirmed_at = null,
        upload_operation_id = null,
        upload_lease_expires_at = null
    where v.id = v_version.id and v.workspace_id = p_workspace_id;

    update public.document_upload_attempts a
    set retired_at = coalesce(a.retired_at, v_now), cleanup_status = 'pending'
    where a.id = v_version.current_upload_attempt_id
      and a.version_id = v_version.id
      and a.workspace_id = p_workspace_id;

    select r.coverage_revision into v_round_coverage
    from public.correction_rounds r
    where r.id = v_round.id;
  else
    if v_version.upload_state <> 'verifying'
       or v_version.upload_operation_id is distinct from p_operation_id
       or v_version.upload_lease_expires_at is null
       or v_version.upload_lease_expires_at <= v_now then
      raise exception 'Correction verification lease is stale' using errcode = '40001';
    end if;

    update public.document_versions v
    set upload_state = 'pending',
        upload_confirmed_at = null,
        upload_operation_id = null,
        upload_lease_expires_at = null
    where v.id = v_version.id and v.workspace_id = p_workspace_id;

    select r.coverage_revision into v_round_coverage
    from public.correction_rounds r
    where r.id = v_round.id;
  end if;

  return query
    select s.id, s.state, v.id, v.upload_state, v_round_coverage
    from public.correction_submissions s
    join public.document_versions v on v.id = s.version_id
    where s.id = v_submission.id;
end;
$$;

create or replace function public.resume_correction_upload(
  p_user_id uuid,
  p_workspace_id uuid,
  p_submission_id uuid
) returns table (
  submission_id uuid,
  version_id uuid,
  attempt_id uuid,
  temporary_path text,
  canonical_path text,
  expected_sha256 text,
  expected_size_bytes bigint,
  canonical_mime_type text,
  upload_state public.upload_state
)
language plpgsql
security definer
set search_path = ''
set row_security = off
set lock_timeout = '1s'
set statement_timeout = '8s'
as $$
declare
  v_actor record;
  v_submission public.correction_submissions%rowtype;
  v_version public.document_versions%rowtype;
  v_round public.correction_rounds%rowtype;
  v_document public.documents%rowtype;
  v_base public.document_versions%rowtype;
  v_attempt public.document_upload_attempts%rowtype;
  v_item record;
  v_new_attempt_id uuid;
  v_new_attempt_path text;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_canonical_mime text;
begin
  if p_user_id is null or p_workspace_id is null or p_submission_id is null then
    raise exception 'Invalid correction upload resume' using errcode = '22023';
  end if;

  select p.workspace_id, p.role into v_actor
  from public.profiles p
  where p.id = p_user_id
  for share;
  if not found
     or v_actor.workspace_id is distinct from p_workspace_id
     or v_actor.role <> 'Member' then
    raise exception 'Correction upload resume requires a Member in the workspace' using errcode = '42501';
  end if;

  if not private.uploads_enabled() then
    raise exception 'Upload flow is paused' using errcode = '55000';
  end if;

  select s.* into v_submission
  from public.correction_submissions s
  where s.id = p_submission_id
  for update;
  if not found then
    raise exception 'Correction submission not found' using errcode = 'P0002';
  end if;
  if v_submission.workspace_id is distinct from p_workspace_id
     or v_submission.submitter_id is distinct from p_user_id then
    raise exception 'Correction upload belongs to another Member or workspace' using errcode = '42501';
  end if;
  if v_submission.state not in ('reserved', 'confirmed') then
    raise exception 'Correction submission cannot be resumed' using errcode = '23514';
  end if;
  if v_submission.state = 'reserved' and v_submission.expires_at <= v_now then
    raise exception 'Correction reservation expired' using errcode = '23514';
  end if;

  select v.* into v_version
  from public.document_versions v
  where v.id = v_submission.version_id and v.workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'Correction version not found' using errcode = 'P0002';
  end if;

  if v_submission.state = 'confirmed' then
    if v_version.upload_state <> 'confirmed' then
      raise exception 'Confirmed submission has no confirmed version' using errcode = '23514';
    end if;
    select a.* into v_attempt
    from public.document_upload_attempts a
    where a.id = v_version.current_upload_attempt_id
      and a.version_id = v_version.id
      and a.workspace_id = p_workspace_id;
    if not found then
      raise exception 'Correction upload target is unavailable' using errcode = 'P0002';
    end if;
    v_canonical_mime := case
      when v_attempt.storage_path like '%.pdf' then 'application/pdf'
      when v_attempt.storage_path like '%.docx'
        then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      else 'text/markdown'
    end;
    return query
      select v_submission.id, v_version.id, v_version.current_upload_attempt_id,
        v_attempt.storage_path, v_version.storage_path, v_version.expected_sha256,
        v_version.size_bytes, v_canonical_mime, v_version.upload_state;
    return;
  end if;

  if v_version.upload_state = 'verifying'
     and v_version.upload_lease_expires_at > v_now then
    raise exception 'Correction verification lease is active' using errcode = '40001';
  end if;

  select r.* into v_round
  from public.correction_rounds r
  where r.id = v_submission.round_id and r.workspace_id = p_workspace_id
  for share;
  if not found
     or v_round.mode <> 'assigned_findings'
     or v_round.status <> 'collecting'
     or v_round.document_id is distinct from v_submission.document_id
     or v_round.base_version_id is distinct from v_submission.base_version_id then
    raise exception 'Correction round is not collecting this submission' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.correction_candidates c
    where c.round_id = v_round.id and c.workspace_id = p_workspace_id
      and c.status in ('reserved', 'selected', 'processing', 'failed', 'pending_approval')
  ) then
    raise exception 'Correction round has a live candidate' using errcode = '23514';
  end if;

  select d.* into v_document
  from public.documents d
  where d.id = v_submission.document_id and d.workspace_id = p_workspace_id
  for share;
  if not found
     or v_document.active_version_id is distinct from v_submission.base_version_id then
    raise exception 'Correction base is no longer the active version' using errcode = '23514';
  end if;

  select b.* into v_base
  from public.document_versions b
  where b.id = v_submission.base_version_id
    and b.document_id = v_submission.document_id
    and b.workspace_id = p_workspace_id
  for share;
  if not found
     or v_base.processing_status <> 'ready'
     or v_base.version_status <> 'active' then
    raise exception 'Correction base is not the active ready version' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.correction_submission_items si
    where si.submission_id = v_submission.id
  ) then
    raise exception 'Correction submission has no covered items' using errcode = '23514';
  end if;

  for v_item in
    select si.round_item_id, si.expected_revision, ri.assignee_id,
      ri.revision, ri.finding_id, f.status
    from public.correction_submission_items si
    join public.correction_round_items ri
      on ri.id = si.round_item_id
     and ri.round_id = si.round_id
     and ri.document_id = si.document_id
     and ri.workspace_id = si.workspace_id
    join public.findings f
      on f.id = ri.finding_id and f.workspace_id = ri.workspace_id
    where si.submission_id = v_submission.id
    order by si.round_item_id
  loop
    if v_item.assignee_id is distinct from p_user_id
       or v_item.revision is distinct from v_item.expected_revision
       or v_item.status not in ('confirmed', 'update_planned') then
      raise exception 'Correction submission assignment or revision is stale' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.finding_evidence e
      where e.finding_id = v_item.finding_id
        and e.document_id = v_submission.document_id
        and e.workspace_id = p_workspace_id
    ) then
      raise exception 'Correction finding has no evidence on the document' using errcode = '23514';
    end if;
  end loop;

  select a.* into v_attempt
  from public.document_upload_attempts a
  where a.id = v_version.current_upload_attempt_id
    and a.version_id = v_version.id
    and a.workspace_id = p_workspace_id;

  if v_version.upload_state = 'pending'
     and found and v_attempt.retired_at is null then
    v_canonical_mime := case
      when v_attempt.storage_path like '%.pdf' then 'application/pdf'
      when v_attempt.storage_path like '%.docx'
        then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      else 'text/markdown'
    end;
    return query
      select v_submission.id, v_version.id, v_version.current_upload_attempt_id,
        v_attempt.storage_path, v_version.storage_path, v_version.expected_sha256,
        v_version.size_bytes, v_canonical_mime, v_version.upload_state;
    return;
  end if;

  if v_version.current_upload_attempt_id is not null then
    update public.document_upload_attempts a
    set retired_at = coalesce(a.retired_at, v_now), cleanup_status = 'pending'
    where a.id = v_version.current_upload_attempt_id
      and a.version_id = v_version.id
      and a.workspace_id = p_workspace_id;
  end if;

  v_new_attempt_id := pg_catalog.gen_random_uuid();
  v_new_attempt_path := private.insert_upload_attempt(
    p_workspace_id, v_submission.document_id, v_version.id, v_new_attempt_id
  );

  update public.document_versions v
  set current_upload_attempt_id = v_new_attempt_id,
      upload_state = 'pending',
      upload_confirmed_at = null,
      upload_operation_id = null,
      upload_lease_expires_at = null
  where v.id = v_version.id and v.workspace_id = p_workspace_id;

  v_canonical_mime := case
    when v_new_attempt_path like '%.pdf' then 'application/pdf'
    when v_new_attempt_path like '%.docx'
      then 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    else 'text/markdown'
  end;

  return query
    select v_submission.id, v_version.id, v_new_attempt_id,
      v_new_attempt_path, v_version.storage_path, v_version.expected_sha256,
      v_version.size_bytes, v_canonical_mime, 'pending'::public.upload_state;
end;
$$;

revoke all on function public.claim_correction_verification(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.claim_correction_verification(uuid, uuid, uuid)
  to service_role;

revoke all on function public.finish_correction_verification(
  uuid, uuid, uuid, uuid, public.upload_state
) from public, anon, authenticated, service_role;
grant execute on function public.finish_correction_verification(
  uuid, uuid, uuid, uuid, public.upload_state
) to service_role;

revoke all on function public.resume_correction_upload(uuid, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.resume_correction_upload(uuid, uuid, uuid)
  to service_role;

comment on function public.claim_correction_verification(uuid, uuid, uuid) is
  'S3-04 T3: claims a correction verification lease (120s) for a reserved submission.';
comment on function public.finish_correction_verification(
  uuid, uuid, uuid, uuid, public.upload_state
) is
  'S3-04 T3: finishes a correction verification. confirmed -> submission confirmed + round coverage+1 + audit.';
comment on function public.resume_correction_upload(uuid, uuid, uuid) is
  'S3-04 T3: resumes a correction upload after rejection or lease expiration. Creates new attempt without probing Storage.';
