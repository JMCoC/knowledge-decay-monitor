begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
\ir review-fixtures.psql
select no_plan();

update private.upload_control set mode = 'active', updated_at = now() where singleton;

create temp table s3_04s_cases (
  case_name text primary key,
  workspace_id uuid not null
) on commit drop;
insert into s3_04s_cases values
  ('allow', pg_temp.create_review_fixture_case()),
  ('other_submitter', pg_temp.create_review_fixture_case()),
  ('expired', pg_temp.create_review_fixture_case()),
  ('not_pending', pg_temp.create_review_fixture_case()),
  ('live_candidate', pg_temp.create_review_fixture_case()),
  ('retired', pg_temp.create_review_fixture_case()),
  ('returning', pg_temp.create_review_fixture_case()),
  ('cross_member', pg_temp.create_review_fixture_case()),
  ('paused', pg_temp.create_review_fixture_case()),
  ('anon', pg_temp.create_review_fixture_case()),
  ('admin', pg_temp.create_review_fixture_case()),
  ('prefix', pg_temp.create_review_fixture_case()),
  ('round_status', pg_temp.create_review_fixture_case()),
  ('s1', pg_temp.create_review_fixture_case());

create temp table s3_04s_rounds on commit drop as
select c.case_name, f.*,
  pg_temp.create_review_round(
    c.workspace_id,
    'assigned_findings',
    case when c.case_name = 'cross_member'
      then array[f.finding_b_id] else array[f.finding_a_id] end
  ) as round_id
from s3_04s_cases c
join pg_temp.review_fixture_case f on f.workspace_id = c.workspace_id
where c.case_name not in ('live_candidate', 's1');

create temp table s3_04s_items on commit drop as
select r.case_name, i.id as item_id
from s3_04s_rounds r
join public.correction_round_items i
  on i.round_id = r.round_id
 and i.finding_id = case when r.case_name = 'cross_member'
   then r.finding_b_id else r.finding_a_id end;

create temp table s3_04s_reservations on commit drop as
select r.case_name,
  pg_temp.create_review_reservation(
    r.round_id,
    case when r.case_name = 'cross_member' then r.member_b_id else r.member_a_id end,
    array[i.item_id],
    r.case_name = 'expired'
  ) as submission_id
from s3_04s_rounds r
join s3_04s_items i using (case_name);

create temp table s3_04s_ctx on commit drop as
select r.case_name, r.workspace_id, r.document_id, r.admin_id, r.member_a_id,
  r.member_b_id, r.round_id, s.id as submission_id, s.submitter_id,
  v.id as version_id, v.current_upload_attempt_id as attempt_id,
  a.storage_path, v.upload_state, s.state, s.expires_at
from s3_04s_reservations res
join s3_04s_rounds r using (case_name)
join public.correction_submissions s on s.id = res.submission_id
join public.document_versions v on v.id = s.version_id
join public.document_upload_attempts a on a.id = v.current_upload_attempt_id;

update public.document_versions
set upload_state = 'rejected'
where id = (select version_id from s3_04s_ctx where case_name = 'not_pending');

update public.document_upload_attempts
set retired_at = now()
where id = (select attempt_id from s3_04s_ctx where case_name = 'retired');

update public.correction_rounds
set status = 'cancelled', revision = revision + 1
where id = (select round_id from s3_04s_ctx where case_name = 'round_status');

set local session_replication_role = replica;
update public.correction_submissions
set expires_at = now() - interval '1 second'
where id = (select submission_id from s3_04s_ctx where case_name = 'expired');
set local session_replication_role = origin;

insert into storage.objects(bucket_id, name)
select 'documents', storage_path
from s3_04s_ctx
where case_name in ('returning', 'cross_member');

create temp table s3_04s_live_round on commit drop as
select pg_temp.create_review_round(
  c.workspace_id, 'assigned_findings', array[f.finding_a_id]
) as round_id, f.*
from s3_04s_cases c
join pg_temp.review_fixture_case f on f.workspace_id = c.workspace_id
where c.case_name = 'live_candidate';

create temp table s3_04s_live_item on commit drop as
select r.round_id, i.id as item_id
from s3_04s_live_round r
join public.correction_round_items i
  on i.round_id = r.round_id and i.finding_id = r.finding_a_id;

select pg_temp.create_review_submission(r.round_id, r.member_a_id, array[i.item_id])
from s3_04s_live_round r, s3_04s_live_item i;
select pg_temp.create_review_reservation(r.round_id, r.member_a_id, array[i.item_id])
from s3_04s_live_round r, s3_04s_live_item i;

update public.correction_rounds
set status = 'consolidating', revision = revision + 1
where id = (select round_id from s3_04s_live_round);

select pg_temp.create_consolidated_candidate(round_id, admin_id, true)
from s3_04s_live_round;

update public.correction_rounds
set status = 'collecting', revision = revision + 1
where id = (select round_id from s3_04s_live_round);

create temp table s3_04s_live_ctx on commit drop as
select r.member_a_id, a.storage_path
from s3_04s_live_round r
join public.correction_submissions s
  on s.round_id = r.round_id and s.state = 'reserved'
join public.document_versions v on v.id = s.version_id
join public.document_upload_attempts a on a.id = v.current_upload_attempt_id;

create function pg_temp.s3_04s_create_initial_upload(
  p_workspace_id uuid,
  p_document_id uuid,
  p_actor_id uuid
) returns text
language plpgsql
set search_path = public
as $$
declare
  v_version_id uuid := gen_random_uuid();
  v_attempt_id uuid := gen_random_uuid();
  v_number integer;
  v_canonical_path text;
  v_attempt_path text;
begin
  select coalesce(max(version_number), 0) + 1 into v_number
  from public.document_versions
  where document_id = p_document_id and workspace_id = p_workspace_id;
  v_canonical_path := p_workspace_id::text || '/' || p_document_id::text || '/'
    || v_version_id::text || '/original.md';
  insert into public.document_versions(
    id, workspace_id, document_id, version_number, storage_path,
    processing_status, version_status, size_bytes, workflow_kind,
    upload_state, expected_sha256, hash_source, upload_initiator_id,
    idempotency_key, request_fingerprint, current_upload_attempt_id,
    reference_set_at, reference_set_by
  ) values (
    v_version_id, p_workspace_id, p_document_id, v_number, v_canonical_path,
    'uploaded', null, 1, 'initial',
    'pending', repeat('a', 64), 'client_declared', p_actor_id,
    gen_random_uuid(), repeat('b', 64), v_attempt_id,
    now(), p_actor_id
  );
  perform private.insert_upload_attempt(
    p_workspace_id, p_document_id, v_version_id, v_attempt_id
  );
  select storage_path into strict v_attempt_path
  from public.document_upload_attempts where id = v_attempt_id;
  return v_attempt_path;
end;
$$;

create temp table s3_04s_s1 on commit drop as
select f.admin_id, f.workspace_id,
  pg_temp.s3_04s_create_initial_upload(
    f.workspace_id, f.document_id, f.admin_id
  ) as storage_path
from s3_04s_cases c
join pg_temp.review_fixture_case f on f.workspace_id = c.workspace_id
where c.case_name = 's1';

create temp table s3_04s_qa on commit drop as
select gen_random_uuid() as qa_id, workspace_id
from s3_04s_ctx where case_name = 'admin';
insert into auth.users(id, email, aud, role)
select qa_id, 'qa-' || qa_id::text || '@example.test', 'authenticated', 'authenticated'
from s3_04s_qa;
insert into public.profiles(id, workspace_id, role, full_name, email)
select qa_id, workspace_id, 'QA Lead', 'Synthetic QA Lead',
  'qa-' || qa_id::text || '@example.test'
from s3_04s_qa;

create function pg_temp.s3_04s_insert_denied(
  p_user_id uuid,
  p_storage_path text
) returns boolean
language plpgsql
set search_path = public
as $$
begin
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user_id::text, 'role', 'authenticated')::text,
    true
  );
  begin
    insert into storage.objects(bucket_id, name)
    values ('documents', p_storage_path);
    return false;
  exception when insufficient_privilege then
    return true;
  end;
end;
$$;

grant select on s3_04s_ctx, s3_04s_live_ctx, s3_04s_s1, s3_04s_qa
  to authenticated, anon;
grant execute on function pg_temp.s3_04s_insert_denied(uuid, text)
  to authenticated;

set local role authenticated;

-- 1. Member can insert into their own reserved correction attempt.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'allow')::text,
  'role', 'authenticated')::text, true);
select lives_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'allow')
  ),
  'Member can upload to their own reserved correction attempt'
);

-- 2. A different Member cannot insert into that attempt.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_b_id from s3_04s_ctx where case_name = 'other_submitter')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'other_submitter')
  ),
  '42501', null,
  'A different Member cannot upload to another submitter attempt'
);

-- 3. An expired reservation is rejected.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'expired')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'expired')
  ),
  '42501', null,
  'An expired correction reservation cannot upload'
);

-- 4. A version that is no longer pending is rejected.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'not_pending')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'not_pending')
  ),
  '42501', null,
  'A correction attempt whose version is not pending cannot upload'
);

-- 5. A live candidate blocks new correction uploads.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_live_ctx)::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_live_ctx)
  ),
  '42501', null,
  'A live candidate blocks a new correction upload'
);

-- 6. A retired attempt is rejected.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'retired')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'retired')
  ),
  '42501', null,
  'A retired correction attempt cannot upload'
);

-- 7. Upload RETURNING is allowed for the current attempt.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'returning')::text,
  'role', 'authenticated')::text, true);
select set_config('storage.operation', 'object.upload', true);
select is(
  (select count(*) from storage.objects
    where bucket_id = 'documents'
      and name = (select storage_path from s3_04s_ctx where case_name = 'returning')),
  1::bigint,
  'Upload RETURNING can read the current correction attempt'
);

-- 8. Listing or signing the same attempt is denied.
select set_config('storage.operation', 'object.list', true);
select is(
  (select count(*) from storage.objects
    where bucket_id = 'documents'
      and name = (select storage_path from s3_04s_ctx where case_name = 'returning')),
  0::bigint,
  'Correction upload SELECT is limited to object.upload'
);

-- 9. Member A cannot read Member B's attempt.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'cross_member')::text,
  'role', 'authenticated')::text, true);
select set_config('storage.operation', 'object.upload', true);
select is(
  (select count(*) from storage.objects
    where bucket_id = 'documents'
      and name = (select storage_path from s3_04s_ctx where case_name = 'cross_member')),
  0::bigint,
  'Member A cannot read Member B correction attempt'
);

-- 10. Paused uploads reject correction inserts.
reset role;
update private.upload_control set mode = 'paused', updated_at = now() where singleton;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'paused')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'paused')
  ),
  '42501', null,
  'Paused uploads reject correction inserts'
);
reset role;
update private.upload_control set mode = 'active', updated_at = now() where singleton;

-- 11. Anonymous callers cannot insert.
set local role anon;
select set_config('request.jwt.claims', '{}', true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'anon')
  ),
  '42501', null,
  'Anonymous callers cannot insert correction uploads'
);
reset role;
set local role authenticated;

-- 12. Admin and QA Lead cannot use the correction attempt path.
select ok(
  pg_temp.s3_04s_insert_denied(
    (select admin_id from s3_04s_ctx where case_name = 'admin'),
    (select storage_path from s3_04s_ctx where case_name = 'admin')
  )
  and pg_temp.s3_04s_insert_denied(
    (select qa_id from s3_04s_qa),
    (select storage_path from s3_04s_ctx where case_name = 'admin')
  ),
  'Admin and QA Lead cannot upload to a Member correction attempt'
);

-- 13. A path that merely shares the prefix is denied.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'prefix')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path || '.bak' from s3_04s_ctx where case_name = 'prefix')
  ),
  '42501', null,
  'A prefix-only path does not authorize a correction upload'
);

-- 14. S1 Admin upload remains allowed.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select admin_id from s3_04s_s1)::text,
  'role', 'authenticated')::text, true);
select lives_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_s1)
  ),
  'S1 Admin upload remains allowed'
);

-- 15. A round that is not collecting rejects the upload.
select set_config('request.jwt.claims', json_build_object(
  'sub', (select member_a_id from s3_04s_ctx where case_name = 'round_status')::text,
  'role', 'authenticated')::text, true);
select throws_ok(
  format(
    'insert into storage.objects(bucket_id, name) values (%L, %L)',
    'documents',
    (select storage_path from s3_04s_ctx where case_name = 'round_status')
  ),
  '42501', null,
  'A correction round that is not collecting rejects uploads'
);

select * from finish();
rollback;
