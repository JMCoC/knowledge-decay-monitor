begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
\ir review-fixtures.psql
select no_plan();

update private.upload_control set mode = 'active', updated_at = now() where singleton;

create temporary table s3_04m_cases (
  case_name text primary key,
  workspace_id uuid not null
) on commit drop;
insert into s3_04m_cases values
  ('evidence', pg_temp.create_review_fixture_case()),
  ('hash', pg_temp.create_review_fixture_case()),
  ('size', pg_temp.create_review_fixture_case()),
  ('sweep', pg_temp.create_review_fixture_case()),
  ('resume', pg_temp.create_review_fixture_case());

create temporary table s3_04m_ctx on commit drop as
select c.case_name, f.*
from s3_04m_cases c
join pg_temp.review_fixture_case f on f.workspace_id = c.workspace_id;

create temporary table s3_04m_rounds on commit drop as
select c.case_name, c.workspace_id, c.document_id, c.version_id as base_version_id,
  c.admin_id, c.member_a_id, c.member_b_id, c.finding_a_id,
  pg_temp.create_review_round(
    c.workspace_id, 'assigned_findings', array[c.finding_a_id]
  ) as round_id
from s3_04m_ctx c;

create temporary table s3_04m_items on commit drop as
select r.case_name, i.id as item_id, i.revision, i.assignee_id
from s3_04m_rounds r
join public.correction_round_items i
  on i.round_id = r.round_id and i.finding_id = r.finding_a_id;

-- TEST 1: finding without evidence on the target document.
delete from public.finding_evidence
where finding_id = (select finding_a_id from s3_04m_ctx where case_name = 'evidence')
  and document_id = (select document_id from s3_04m_ctx where case_name = 'evidence');

select throws_ok(
  format(
    'select * from public.reserve_correction_upload(%L, %L, %L, %L, %L, %L, %L::uuid[], %L::bigint[], %L, %L, %s, %L)',
    (select member_a_id from s3_04m_ctx where case_name = 'evidence'),
    (select workspace_id from s3_04m_ctx where case_name = 'evidence'),
    'evidence-missing',
    repeat('b', 64),
    (select round_id from s3_04m_rounds where case_name = 'evidence'),
    (select document_id from s3_04m_ctx where case_name = 'evidence'),
    (select array[finding_a_id] from s3_04m_ctx where case_name = 'evidence'),
    (select array[revision] from s3_04m_items where case_name = 'evidence'),
    (select base_version_id from s3_04m_rounds where case_name = 'evidence'),
    'md',
    123,
    repeat('a', 64)
  ),
  '23514',
  null,
  'a finding without evidence on the document rejects the reserve'
);

-- TEST 2: invalid sha256 format.
select throws_ok(
  format(
    'select * from public.reserve_correction_upload(%L, %L, %L, %L, %L, %L, %L::uuid[], %L::bigint[], %L, %L, %s, %L)',
    (select member_a_id from s3_04m_ctx where case_name = 'hash'),
    (select workspace_id from s3_04m_ctx where case_name = 'hash'),
    'invalid-hash',
    repeat('b', 64),
    (select round_id from s3_04m_rounds where case_name = 'hash'),
    (select document_id from s3_04m_ctx where case_name = 'hash'),
    (select array[finding_a_id] from s3_04m_ctx where case_name = 'hash'),
    (select array[revision] from s3_04m_items where case_name = 'hash'),
    (select base_version_id from s3_04m_rounds where case_name = 'hash'),
    'md',
    123,
    'not-a-hex-string'
  ),
  '22023',
  null,
  'an invalid sha256 format rejects the reserve with invalid input'
);

-- TEST 3: zero file size.
select throws_ok(
  format(
    'select * from public.reserve_correction_upload(%L, %L, %L, %L, %L, %L, %L::uuid[], %L::bigint[], %L, %L, %s, %L)',
    (select member_a_id from s3_04m_ctx where case_name = 'size'),
    (select workspace_id from s3_04m_ctx where case_name = 'size'),
    'zero-size',
    repeat('b', 64),
    (select round_id from s3_04m_rounds where case_name = 'size'),
    (select document_id from s3_04m_ctx where case_name = 'size'),
    (select array[finding_a_id] from s3_04m_ctx where case_name = 'size'),
    (select array[revision] from s3_04m_items where case_name = 'size'),
    (select base_version_id from s3_04m_rounds where case_name = 'size'),
    'md',
    0,
    repeat('a', 64)
  ),
  '22023',
  null,
  'a zero file size rejects the reserve with invalid input'
);

-- TEST 4: sweep p_limit outside 1..1000.
select throws_ok(
  'select * from public.expire_stale_correction_reservations(0)',
  '22023',
  null,
  'the sweep rejects p_limit = 0'
);
select throws_ok(
  'select * from public.expire_stale_correction_reservations(-1)',
  '22023',
  null,
  'the sweep rejects p_limit = -1'
);
select throws_ok(
  'select * from public.expire_stale_correction_reservations(1001)',
  '22023',
  null,
  'the sweep rejects p_limit = 1001'
);

-- TEST 5: sweep idempotency and audit deduplication.
create temporary table s3_04m_sweep_reservation on commit drop as
select pg_temp.create_review_reservation(
  r.round_id, r.member_a_id, array[i.item_id]
) as submission_id
from s3_04m_rounds r
join s3_04m_items i using (case_name)
where r.case_name = 'sweep';

set local session_replication_role = replica;
update public.correction_submissions
set expires_at = now() - interval '1 second'
where id = (select submission_id from s3_04m_sweep_reservation);
set local session_replication_role = origin;

create temporary table s3_04m_sweep_first on commit drop as
select * from public.expire_stale_correction_reservations(100);

select is(
  (select outcome from s3_04m_sweep_first
    where submission_id = (select submission_id from s3_04m_sweep_reservation)),
  'expired',
  'the first sweep expires the reserved submission'
);
select is(
  (select count(*) from public.audit_events
    where action = 'correction_submission_expired'
      and entity_id = (select submission_id from s3_04m_sweep_reservation)),
  1::bigint,
  'the first sweep writes exactly one expiration audit event'
);

create temporary table s3_04m_sweep_second on commit drop as
select * from public.expire_stale_correction_reservations(100);

select is(
  (select count(*) from s3_04m_sweep_second),
  0::bigint,
  'the second sweep returns no rows'
);
select is(
  (select count(*) from public.audit_events
    where action = 'correction_submission_expired'
      and entity_id = (select submission_id from s3_04m_sweep_reservation)),
  1::bigint,
  'the second sweep does not duplicate the expiration audit event'
);

-- TEST 6: resume with a retired attempt creates a new attempt.
create temporary table s3_04m_resume_reservation on commit drop as
select pg_temp.create_review_reservation(
  r.round_id, r.member_a_id, array[i.item_id]
) as submission_id
from s3_04m_rounds r
join s3_04m_items i using (case_name)
where r.case_name = 'resume';

create temporary table s3_04m_resume_before on commit drop as
select g.submission_id, s.version_id, v.current_upload_attempt_id as attempt_id
from s3_04m_resume_reservation g
join public.correction_submissions s on s.id = g.submission_id
join public.document_versions v on v.id = s.version_id;

update public.document_upload_attempts
set retired_at = now(), cleanup_status = 'pending'
where id = (select attempt_id from s3_04m_resume_before);

create temporary table s3_04m_resume_result on commit drop as
select * from public.resume_correction_upload(
  (select member_a_id from s3_04m_ctx where case_name = 'resume'),
  (select workspace_id from s3_04m_ctx where case_name = 'resume'),
  (select submission_id from s3_04m_resume_before)
);

select ok(
  (select r.attempt_id is distinct from b.attempt_id
   from s3_04m_resume_result r
   cross join s3_04m_resume_before b),
  'resume with a retired attempt returns a new attempt'
);
select ok(
  (select a.retired_at is null and a.cleanup_status = 'pending'
   from public.document_upload_attempts a
   where a.id = (select attempt_id from s3_04m_resume_result)),
  'the new attempt is active and pending cleanup'
);
select ok(
  (select a.storage_path like '%/attempts/' || a.id::text || '/original.md'
   from public.document_upload_attempts a
   where a.id = (select attempt_id from s3_04m_resume_result)),
  'the new attempt uses the attempts/<new_id>/original.<ext> path'
);
select is(
  (select v.current_upload_attempt_id from public.document_versions v
    where v.id = (select version_id from s3_04m_resume_before)),
  (select attempt_id from s3_04m_resume_result),
  'the version points at the new attempt'
);
select is(
  (select v.upload_state from public.document_versions v
    where v.id = (select version_id from s3_04m_resume_before)),
  'pending'::public.upload_state,
  'resume keeps the version upload state pending'
);

select * from finish();
rollback;
