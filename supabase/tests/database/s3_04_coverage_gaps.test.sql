begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
\ir review-fixtures.psql
select no_plan();

update private.upload_control set mode = 'active', updated_at = now() where singleton;

create temporary table s3_04g_cases (
  case_name text primary key,
  workspace_id uuid not null
) on commit drop;
insert into s3_04g_cases values
  ('reassign_between_reserves', pg_temp.create_review_fixture_case()),
  ('base_between_reserves', pg_temp.create_review_fixture_case()),
  ('base_between_finish', pg_temp.create_review_fixture_case()),
  ('reassign_between_finish', pg_temp.create_review_fixture_case()),
  ('resume_pending_twice', pg_temp.create_review_fixture_case());

create temporary table s3_04g_ctx on commit drop as
select c.case_name, f.*
from s3_04g_cases c
join pg_temp.review_fixture_case f on f.workspace_id = c.workspace_id;

create temporary table s3_04g_rounds on commit drop as
select c.case_name, c.workspace_id, c.document_id, c.version_id as base_version_id,
  c.admin_id, c.member_a_id, c.member_b_id, c.finding_a_id,
  pg_temp.create_review_round(
    c.workspace_id, 'assigned_findings', array[c.finding_a_id]
  ) as round_id
from s3_04g_ctx c;

create temporary table s3_04g_items on commit drop as
select r.case_name, i.id as item_id, i.revision, i.assignee_id
from s3_04g_rounds r
join public.correction_round_items i
  on i.round_id = r.round_id and i.finding_id = r.finding_a_id;

create temporary table s3_04g_initial (
  case_name text primary key,
  submission_id uuid not null
) on commit drop;
insert into s3_04g_initial(case_name, submission_id)
select r.case_name,
  pg_temp.create_review_reservation(r.round_id, r.member_a_id, array[i.item_id])
from s3_04g_rounds r
join s3_04g_items i using (case_name);

create temporary table s3_04g_ctx2 on commit drop as
select g.case_name, g.submission_id, s.workspace_id, s.round_id, s.document_id,
  s.base_version_id, s.submitter_id, s.version_id,
  v.current_upload_attempt_id as attempt_id,
  si.round_item_id as item_id, ri.revision as item_revision,
  c.admin_id, c.member_a_id, c.member_b_id, c.finding_a_id,
  v.upload_state, v.storage_path as canonical_path,
  a.storage_path as temporary_path, v.expected_sha256, v.size_bytes
from s3_04g_initial g
join s3_04g_ctx c on c.case_name = g.case_name
join public.correction_submissions s on s.id = g.submission_id
join public.document_versions v on v.id = s.version_id
join public.document_upload_attempts a on a.id = v.current_upload_attempt_id
join public.correction_submission_items si on si.submission_id = s.id
join public.correction_round_items ri on ri.id = si.round_item_id;

create function pg_temp.s3_04g_claim(p_case text)
returns table (
  submission_id uuid, version_id uuid, attempt_id uuid, operation_id uuid,
  temporary_path text, canonical_path text, expected_sha256 text,
  expected_size_bytes bigint, canonical_mime_type text, upload_state public.upload_state
)
language sql
set search_path = pg_temp, public
as $$
  select * from public.claim_correction_verification(
    (select x.submitter_id from s3_04g_ctx2 x where x.case_name = p_case),
    (select x.workspace_id from s3_04g_ctx2 x where x.case_name = p_case),
    (select x.submission_id from s3_04g_ctx2 x where x.case_name = p_case)
  )
$$;

create function pg_temp.s3_04g_finish(
  p_case text, p_operation_id uuid, p_result public.upload_state
)
returns table (
  submission_id uuid, submission_state public.correction_submission_state,
  version_id uuid, version_upload_state public.upload_state,
  round_coverage_revision bigint
)
language sql
set search_path = pg_temp, public
as $$
  select * from public.finish_correction_verification(
    (select x.submitter_id from s3_04g_ctx2 x where x.case_name = p_case),
    (select x.workspace_id from s3_04g_ctx2 x where x.case_name = p_case),
    (select x.submission_id from s3_04g_ctx2 x where x.case_name = p_case),
    p_operation_id,
    p_result
  )
$$;

create function pg_temp.s3_04g_resume(p_case text)
returns table (
  submission_id uuid, version_id uuid, attempt_id uuid, temporary_path text,
  canonical_path text, expected_sha256 text, expected_size_bytes bigint,
  canonical_mime_type text, upload_state public.upload_state
)
language sql
set search_path = pg_temp, public
as $$
  select * from public.resume_correction_upload(
    (select x.submitter_id from s3_04g_ctx2 x where x.case_name = p_case),
    (select x.workspace_id from s3_04g_ctx2 x where x.case_name = p_case),
    (select x.submission_id from s3_04g_ctx2 x where x.case_name = p_case)
  )
$$;

-- 1. Reassignment between two reservations rejects the second reserve.
set local session_replication_role = replica;
update public.correction_round_items
set assignee_id = (select member_b_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    revision = revision + 1
where id = (select item_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.reserve_correction_upload(%L, %L, %L, %L, %L, %L, %L::uuid[], %L::bigint[], %L, %L, %s, %L)',
    (select member_a_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    (select workspace_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    'reassign-second-reserve',
    repeat('e', 64),
    (select round_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    (select document_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    (select array[finding_a_id] from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    (select array[revision] from public.correction_round_items
      where id = (select item_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves')),
    (select base_version_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves'),
    'md',
    123,
    repeat('a', 64)
  ),
  '42501',
  null,
  'reassignment between two reserves rejects the second reserve'
);
select is(
  (select state from public.correction_submissions
    where id = (select submission_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves')),
  'reserved'::public.correction_submission_state,
  'the rejected second reserve leaves the original submission reserved'
);
select is(
  (select count(*) from public.correction_submissions
    where round_id = (select round_id from s3_04g_ctx2 where case_name = 'reassign_between_reserves')),
  1::bigint,
  'the rejected second reserve creates no submission'
);

-- 2. A changed active base between two reservations rejects the second reserve.
create temporary table s3_04g_base_reserve_version on commit drop as
select pg_temp.create_review_upload_version(
  (select workspace_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
  (select document_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
  (select admin_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
  'correction_candidate'
) as version_id;

set local session_replication_role = replica;
update public.document_versions
set version_status = 'historical'
where id = (select base_version_id from s3_04g_ctx2 where case_name = 'base_between_reserves');
update public.document_versions
set processing_status = 'ready', version_status = 'active'
where id = (select version_id from s3_04g_base_reserve_version);
update public.documents
set active_version_id = (select version_id from s3_04g_base_reserve_version)
where id = (select document_id from s3_04g_ctx2 where case_name = 'base_between_reserves');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.reserve_correction_upload(%L, %L, %L, %L, %L, %L, %L::uuid[], %L::bigint[], %L, %L, %s, %L)',
    (select member_a_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    (select workspace_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    'base-second-reserve',
    repeat('f', 64),
    (select round_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    (select document_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    (select array[finding_a_id] from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    (select array[item_revision] from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    (select base_version_id from s3_04g_ctx2 where case_name = 'base_between_reserves'),
    'md',
    123,
    repeat('a', 64)
  ),
  '23514',
  null,
  'a changed active base between two reserves rejects the second reserve'
);
select is(
  (select state from public.correction_submissions
    where id = (select submission_id from s3_04g_ctx2 where case_name = 'base_between_reserves')),
  'reserved'::public.correction_submission_state,
  'the rejected second reserve leaves the original submission reserved'
);

-- 3. A changed active base between reserve and finish rejects confirmation.
create temporary table s3_04g_base_finish_claim on commit drop as
select * from pg_temp.s3_04g_claim('base_between_finish');

create temporary table s3_04g_base_finish_version on commit drop as
select pg_temp.create_review_upload_version(
  (select workspace_id from s3_04g_ctx2 where case_name = 'base_between_finish'),
  (select document_id from s3_04g_ctx2 where case_name = 'base_between_finish'),
  (select admin_id from s3_04g_ctx2 where case_name = 'base_between_finish'),
  'correction_candidate'
) as version_id;

set local session_replication_role = replica;
update public.document_versions
set version_status = 'historical'
where id = (select base_version_id from s3_04g_ctx2 where case_name = 'base_between_finish');
update public.document_versions
set processing_status = 'ready', version_status = 'active'
where id = (select version_id from s3_04g_base_finish_version);
update public.documents
set active_version_id = (select version_id from s3_04g_base_finish_version)
where id = (select document_id from s3_04g_ctx2 where case_name = 'base_between_finish');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04g_ctx2 where case_name = 'base_between_finish'),
    (select workspace_id from s3_04g_ctx2 where case_name = 'base_between_finish'),
    (select submission_id from s3_04g_ctx2 where case_name = 'base_between_finish'),
    (select operation_id from s3_04g_base_finish_claim),
    'confirmed'
  ),
  '23514',
  null,
  'a changed active base between reserve and finish rejects confirmation'
);
select is(
  (select upload_state from public.document_versions
    where id = (select version_id from s3_04g_ctx2 where case_name = 'base_between_finish')),
  'verifying'::public.upload_state,
  'the rejected finish leaves the version verifying'
);
select is(
  (select state from public.correction_submissions
    where id = (select submission_id from s3_04g_ctx2 where case_name = 'base_between_finish')),
  'reserved'::public.correction_submission_state,
  'the rejected finish leaves the submission reserved'
);

-- 4. Reassignment between reserve and finish invalidates the submission.
create temporary table s3_04g_reassign_claim on commit drop as
select * from pg_temp.s3_04g_claim('reassign_between_finish');

set local session_replication_role = replica;
update public.correction_round_items
set assignee_id = (select member_b_id from s3_04g_ctx2 where case_name = 'reassign_between_finish'),
    revision = revision + 1
where id = (select item_id from s3_04g_ctx2 where case_name = 'reassign_between_finish');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04g_ctx2 where case_name = 'reassign_between_finish'),
    (select workspace_id from s3_04g_ctx2 where case_name = 'reassign_between_finish'),
    (select submission_id from s3_04g_ctx2 where case_name = 'reassign_between_finish'),
    (select operation_id from s3_04g_reassign_claim),
    'confirmed'
  ),
  '23514',
  null,
  'reassignment between reserve and finish rejects confirmation'
);
select is(
  (select upload_state from public.document_versions
    where id = (select version_id from s3_04g_ctx2 where case_name = 'reassign_between_finish')),
  'verifying'::public.upload_state,
  'the rejected finish leaves the reassigned version verifying'
);
select todo_start('S3-02 does not invalidate submissions on direct round-item reassignment');
select is(
  (select state from public.correction_submissions
    where id = (select submission_id from s3_04g_ctx2 where case_name = 'reassign_between_finish')),
  'invalidated'::public.correction_submission_state,
  'reassignment between reserve and finish invalidates the submission'
);
select todo_end();
select ok(
  (select state <> 'confirmed' from public.correction_submissions
    where id = (select submission_id from s3_04g_ctx2 where case_name = 'reassign_between_finish')),
  'the stale reassignment never yields a confirmed submission'
);

-- 5. Resume on a pending submission is idempotent.
create temporary table s3_04g_resume_first on commit drop as
select * from pg_temp.s3_04g_resume('resume_pending_twice');
create temporary table s3_04g_resume_second on commit drop as
select * from pg_temp.s3_04g_resume('resume_pending_twice');

select is(
  (select attempt_id from s3_04g_resume_second),
  (select attempt_id from s3_04g_resume_first),
  'two pending resumes return the same attempt'
);
select is(
  (select attempt_id from s3_04g_resume_first),
  (select attempt_id from s3_04g_ctx2 where case_name = 'resume_pending_twice'),
  'pending resume keeps the current attempt'
);
select is(
  (select count(*) from public.document_upload_attempts
    where version_id = (select version_id from s3_04g_ctx2 where case_name = 'resume_pending_twice')),
  1::bigint,
  'two pending resumes create no additional attempt'
);
select is(
  (select state from public.correction_submissions
    where id = (select submission_id from s3_04g_ctx2 where case_name = 'resume_pending_twice')),
  'reserved'::public.correction_submission_state,
  'two pending resumes leave the submission reserved'
);
select is(
  (select upload_state from s3_04g_resume_second),
  'pending'::public.upload_state,
  'two pending resumes return pending'
);

select * from finish();
rollback;
