begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
\ir review-fixtures.psql
select no_plan();

update private.upload_control set mode = 'active', updated_at = now() where singleton;

create temporary table s3_04v_cases (
  case_name text primary key,
  workspace_id uuid not null
) on commit drop;
insert into s3_04v_cases values
  ('claim_success', pg_temp.create_review_fixture_case()),
  ('claim_lease', pg_temp.create_review_fixture_case()),
  ('claim_paused', pg_temp.create_review_fixture_case()),
  ('claim_stale_base', pg_temp.create_review_fixture_case()),
  ('claim_stale_assignee', pg_temp.create_review_fixture_case()),
  ('claim_round', pg_temp.create_review_fixture_case()),
  ('finish_confirm', pg_temp.create_review_fixture_case()),
  ('reconcile', pg_temp.create_review_fixture_case()),
  ('reject', pg_temp.create_review_fixture_case()),
  ('pending', pg_temp.create_review_fixture_case()),
  ('finish_lease', pg_temp.create_review_fixture_case()),
  ('finish_invalid', pg_temp.create_review_fixture_case()),
  ('finish_expired', pg_temp.create_review_fixture_case()),
  ('resume_pending', pg_temp.create_review_fixture_case()),
  ('resume_confirmed', pg_temp.create_review_fixture_case()),
  ('resume_lease', pg_temp.create_review_fixture_case()),
  ('resume_stale', pg_temp.create_review_fixture_case()),
  ('resume_expired', pg_temp.create_review_fixture_case()),
  ('reassign', pg_temp.create_review_fixture_case()),
  ('grants', pg_temp.create_review_fixture_case());

create temporary table s3_04v_ctx on commit drop as
select c.case_name, f.*
from s3_04v_cases c
join pg_temp.review_fixture_case f on f.workspace_id = c.workspace_id;

create temporary table s3_04v_rounds on commit drop as
select c.case_name, c.workspace_id, c.document_id, c.version_id as base_version_id,
  c.admin_id, c.member_a_id, c.member_b_id, c.finding_a_id,
  pg_temp.create_review_round(
    c.workspace_id, 'assigned_findings', array[c.finding_a_id]
  ) as round_id
from s3_04v_ctx c;

create temporary table s3_04v_items on commit drop as
select r.case_name, i.id as item_id, i.revision, i.assignee_id
from s3_04v_rounds r
join public.correction_round_items i
  on i.round_id = r.round_id and i.finding_id = r.finding_a_id;

create temporary table s3_04v_reservations (
  scenario text primary key,
  submission_id uuid not null
) on commit drop;

do $$
declare
  v record;
begin
  for v in
    select r.case_name as scenario, r.round_id, c.member_a_id, i.item_id
    from s3_04v_rounds r
    join s3_04v_ctx c on c.case_name = r.case_name
    join s3_04v_items i on i.case_name = r.case_name
    order by r.case_name
  loop
    insert into s3_04v_reservations(scenario, submission_id)
    values (
      v.scenario,
      pg_temp.create_review_reservation(v.round_id, v.member_a_id, array[v.item_id])
    );
  end loop;
end;
$$;

create temporary table s3_04v_ctx2 on commit drop as
select r.scenario, r.submission_id, s.workspace_id, s.round_id, s.document_id,
  s.base_version_id, s.submitter_id, s.version_id,
  v.current_upload_attempt_id as attempt_id,
  si.round_item_id as item_id, ri.revision as item_revision,
  c.admin_id, c.member_a_id, c.member_b_id, c.finding_a_id,
  v.storage_path as canonical_path, a.storage_path as temporary_path,
  v.expected_sha256, v.size_bytes, v.upload_state
from s3_04v_reservations r
join public.correction_submissions s on s.id = r.submission_id
join public.document_versions v on v.id = s.version_id
join public.document_upload_attempts a on a.id = v.current_upload_attempt_id
join public.correction_submission_items si on si.submission_id = s.id
join public.correction_round_items ri on ri.id = si.round_item_id
join s3_04v_ctx c on c.case_name = r.scenario;

create function pg_temp.s3_04v_claim(p_scenario text)
returns table (
  submission_id uuid, version_id uuid, attempt_id uuid, operation_id uuid,
  temporary_path text, canonical_path text, expected_sha256 text,
  expected_size_bytes bigint, canonical_mime_type text, upload_state public.upload_state
)
language sql
set search_path = pg_temp, public
as $$
  select * from public.claim_correction_verification(
    (select x.submitter_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    (select x.workspace_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    (select x.submission_id from s3_04v_ctx2 x where x.scenario = p_scenario)
  )
$$;

create function pg_temp.s3_04v_finish(
  p_scenario text, p_operation_id uuid, p_result public.upload_state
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
    (select x.submitter_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    (select x.workspace_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    (select x.submission_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    p_operation_id,
    p_result
  )
$$;

create function pg_temp.s3_04v_resume(p_scenario text)
returns table (
  submission_id uuid, version_id uuid, attempt_id uuid, temporary_path text,
  canonical_path text, expected_sha256 text, expected_size_bytes bigint,
  canonical_mime_type text, upload_state public.upload_state
)
language sql
set search_path = pg_temp, public
as $$
  select * from public.resume_correction_upload(
    (select x.submitter_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    (select x.workspace_id from s3_04v_ctx2 x where x.scenario = p_scenario),
    (select x.submission_id from s3_04v_ctx2 x where x.scenario = p_scenario)
  )
$$;

-- 1. Claim authorization and input boundaries.
select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select admin_id from s3_04v_ctx2 where scenario = 'claim_success'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_success'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_success')
  ),
  '42501',
  null,
  'an Admin cannot claim a Member correction verification'
);
select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_b_id from s3_04v_ctx2 where scenario = 'claim_success'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_success'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_success')
  ),
  '42501',
  null,
  'a different Member cannot claim another submitter verification'
);
select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_success'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_lease'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_success')
  ),
  '42501',
  null,
  'a Member cannot claim across workspaces'
);
select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_success'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_success'),
    gen_random_uuid()
  ),
  'P0002',
  null,
  'an unknown submission is not found'
);
select throws_ok(
  'select * from public.claim_correction_verification(null::uuid, null::uuid, null::uuid)',
  '22023',
  null,
  'null claim inputs are invalid'
);

-- 2. Paused uploads reject a claim.
update private.upload_control set mode = 'paused', updated_at = now() where singleton;
select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_paused'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_paused'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_paused')
  ),
  '55000',
  null,
  'a paused upload flow rejects the claim'
);
update private.upload_control set mode = 'active', updated_at = now() where singleton;

-- 3. A successful claim returns a 120-second lease and the current target.
create temporary table s3_04v_claim_success on commit drop as
select * from pg_temp.s3_04v_claim('claim_success');

select is(
  (select count(*) from pg_attribute
    where attrelid = 's3_04v_claim_success'::regclass and attnum > 0 and not attisdropped),
  10::bigint,
  'claim_correction_verification returns ten columns'
);
select is(
  (select upload_state from s3_04v_claim_success),
  'verifying'::public.upload_state,
  'the claim moves the version to verifying'
);
select is(
  (select attempt_id from s3_04v_claim_success),
  (select attempt_id from s3_04v_ctx2 where scenario = 'claim_success'),
  'the claim returns the current attempt'
);
select is(
  (select temporary_path from s3_04v_claim_success),
  (select temporary_path from s3_04v_ctx2 where scenario = 'claim_success'),
  'the claim returns the temporary attempt path'
);
select is(
  (select canonical_path from s3_04v_claim_success),
  (select canonical_path from s3_04v_ctx2 where scenario = 'claim_success'),
  'the claim returns the canonical version path'
);
select is(
  (select canonical_mime_type from s3_04v_claim_success),
  'text/markdown',
  'the claim returns the canonical Markdown MIME type'
);
select ok(
  (select operation_id is not null from s3_04v_claim_success),
  'the claim issues a verification operation'
);
select ok(
  (select v.upload_lease_expires_at > clock_timestamp() + interval '118 seconds'
     and v.upload_lease_expires_at < clock_timestamp() + interval '121 seconds'
   from public.document_versions v
   where v.id = (select version_id from s3_04v_claim_success)),
  'the verification lease lasts about 120 seconds'
);
select is(
  (select upload_state from public.document_versions
    where id = (select version_id from s3_04v_claim_success)),
  'verifying'::public.upload_state,
  'the persisted version is verifying'
);
select is(
  (select state from public.correction_submissions
    where id = (select submission_id from s3_04v_claim_success)),
  'reserved'::public.correction_submission_state,
  'the claim does not confirm the submission'
);
select is(
  (select count(*) from private.ingestion_jobs
    where version_id = (select version_id from s3_04v_claim_success)),
  0::bigint,
  'the claim does not enqueue ingestion'
);

-- 4. A live lease rejects a second claim; an expired lease can be taken over.
create temporary table s3_04v_claim_lease_first on commit drop as
select * from pg_temp.s3_04v_claim('claim_lease');

select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_lease'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_lease'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_lease')
  ),
  '40001',
  null,
  'a live verification lease rejects a second claim'
);

set local session_replication_role = replica;
update public.document_versions
set upload_lease_expires_at = clock_timestamp() - interval '1 second'
where id = (select version_id from s3_04v_ctx2 where scenario = 'claim_lease');
set local session_replication_role = origin;

create temporary table s3_04v_claim_lease_second on commit drop as
select * from pg_temp.s3_04v_claim('claim_lease');

select ok(
  (select operation_id is distinct from
     (select operation_id from s3_04v_claim_lease_first)
   from s3_04v_claim_lease_second),
  'an expired lease is taken over with a new operation'
);
select is(
  (select upload_state from s3_04v_claim_lease_second),
  'verifying'::public.upload_state,
  'the takeover returns verifying'
);

-- 5. A changed base version rejects the claim.
set local session_replication_role = replica;
update public.document_versions
set processing_status = 'processing', version_status = null
where id = (select base_version_id from s3_04v_ctx2 where scenario = 'claim_stale_base');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_stale_base'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_stale_base'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_stale_base')
  ),
  '23514',
  null,
  'a changed base version rejects the claim'
);

-- 6. A reassigned round item rejects the claim.
set local session_replication_role = replica;
update public.correction_round_items
set assignee_id = (select member_b_id from s3_04v_ctx2 where scenario = 'claim_stale_assignee'),
    revision = revision + 1
where id = (select item_id from s3_04v_ctx2 where scenario = 'claim_stale_assignee');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_stale_assignee'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_stale_assignee'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_stale_assignee')
  ),
  '23514',
  null,
  'a reassigned round item rejects the claim'
);

-- 7. A round that is no longer collecting rejects the claim.
set local session_replication_role = replica;
update public.correction_rounds
set status = 'consolidating', revision = revision + 1
where id = (select round_id from s3_04v_ctx2 where scenario = 'claim_round');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.claim_correction_verification(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'claim_round'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'claim_round'),
    (select submission_id from s3_04v_ctx2 where scenario = 'claim_round')
  ),
  '23514',
  null,
  'a non-collecting round rejects the claim'
);

-- 8. Confirming finish commits version, submission, coverage, attempt, and audit atomically.
create temporary table s3_04v_finish_confirm_claim on commit drop as
select * from pg_temp.s3_04v_claim('finish_confirm');

create temporary table s3_04v_finish_confirm_before on commit drop as
select d.active_version_id, r.coverage_revision
from public.documents d
join public.correction_rounds r
  on r.document_id = d.id
 and r.id = (select round_id from s3_04v_ctx2 where scenario = 'finish_confirm')
where d.id = (select document_id from s3_04v_ctx2 where scenario = 'finish_confirm');

create temporary table s3_04v_finish_confirm_result on commit drop as
select * from pg_temp.s3_04v_finish(
  'finish_confirm',
  (select operation_id from s3_04v_finish_confirm_claim),
  'confirmed'
);

select is(
  (select count(*) from pg_attribute
    where attrelid = 's3_04v_finish_confirm_result'::regclass and attnum > 0 and not attisdropped),
  5::bigint,
  'finish_correction_verification returns five columns'
);
select is(
  (select submission_state from s3_04v_finish_confirm_result),
  'confirmed'::public.correction_submission_state,
  'confirmed finish confirms the submission'
);
select is(
  (select version_upload_state from s3_04v_finish_confirm_result),
  'confirmed'::public.upload_state,
  'confirmed finish confirms the version'
);
select is(
  (select round_coverage_revision from s3_04v_finish_confirm_result),
  -- default 1; +1 on confirm
  2::bigint,
  'confirmed finish advances the round coverage once'
);
select ok(
  (select s.confirmed_at = v.upload_confirmed_at
   from public.correction_submissions s
   join public.document_versions v on v.id = s.version_id
   where s.id = (select submission_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  'submission confirmed_at equals the version upload_confirmed_at'
);
select is(
  (select v.upload_operation_id from public.document_versions v
    where v.id = (select version_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  null::uuid,
  'confirmed finish clears the operation'
);
select is(
  (select v.upload_lease_expires_at from public.document_versions v
    where v.id = (select version_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  null::timestamptz,
  'confirmed finish clears the lease'
);
select is(
  (select i.current_submission_id
   from public.correction_round_items i
   where i.id = (select item_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  (select submission_id from s3_04v_ctx2 where scenario = 'finish_confirm'),
  'confirmed finish points the round item at the submission'
);
select is(
  (select i.coverage_revision
   from public.correction_round_items i
   where i.id = (select item_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  -- default 1; +1 on confirm
  2::bigint,
  'confirmed finish advances the item coverage once'
);
select is(
  (select r.coverage_revision
   from public.correction_rounds r
   where r.id = (select round_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  -- default 1; +1 on confirm
  2::bigint,
  'confirmed finish advances the round coverage once'
);
select is(
  (select count(*) from public.audit_events
   where action = 'correction_submission_confirmed'
     and entity_id = (select submission_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  1::bigint,
  'confirmed finish writes one confirmation audit event'
);
select ok(
  (select a.retired_at is not null and a.cleanup_status = 'pending'
   from public.document_upload_attempts a
   where a.id = (select attempt_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  'confirmed finish retires the attempt for cleanup'
);
select is(
  (select count(*) from private.ingestion_jobs
   where version_id = (select version_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  0::bigint,
  'confirmed finish does not enqueue ingestion'
);
select is(
  (select d.active_version_id from public.documents d
    where d.id = (select document_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  (select active_version_id from s3_04v_finish_confirm_before),
  'confirmed finish does not change the active document version'
);
select ok(
  (select v.processing_status = 'uploaded' and v.version_status is null
   from public.document_versions v
   where v.id = (select version_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  'confirmed finish leaves processing and functional status untouched'
);

create temporary table s3_04v_finish_confirm_ts on commit drop as
select v.upload_confirmed_at
from public.document_versions v
where v.id = (select version_id from s3_04v_ctx2 where scenario = 'finish_confirm');

-- 9. Replaying confirmed finish is idempotent.
create temporary table s3_04v_finish_replay on commit drop as
select * from pg_temp.s3_04v_finish(
  'finish_confirm',
  (select operation_id from s3_04v_finish_confirm_claim),
  'confirmed'
);

select is(
  (select submission_state from s3_04v_finish_replay),
  'confirmed'::public.correction_submission_state,
  'confirmed replay returns the confirmed submission'
);
select is(
  (select round_coverage_revision from s3_04v_finish_replay),
  -- default 1; +1 on confirm
  2::bigint,
  'confirmed replay does not advance round coverage again'
);
select is(
  (select count(*) from public.audit_events
   where action = 'correction_submission_confirmed'
     and entity_id = (select submission_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  1::bigint,
  'confirmed replay does not duplicate the audit event'
);
select is(
  (select i.coverage_revision
   from public.correction_round_items i
   where i.id = (select item_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  -- default 1; +1 on confirm
  2::bigint,
  'confirmed replay does not advance item coverage again'
);
select is(
  (select v.upload_confirmed_at from public.document_versions v
    where v.id = (select version_id from s3_04v_ctx2 where scenario = 'finish_confirm')),
  (select upload_confirmed_at from s3_04v_finish_confirm_ts),
  'confirmed replay preserves the original confirmation timestamp'
);

-- 10. A confirmed version with a reserved submission reconciles once.
create temporary table s3_04v_reconcile_claim on commit drop as
select * from pg_temp.s3_04v_claim('reconcile');

set local session_replication_role = replica;
update public.document_versions
set upload_state = 'confirmed',
    upload_confirmed_at = clock_timestamp(),
    upload_operation_id = null,
    upload_lease_expires_at = null
where id = (select version_id from s3_04v_ctx2 where scenario = 'reconcile');
update public.document_upload_attempts
set retired_at = clock_timestamp(), cleanup_status = 'pending'
where id = (select attempt_id from s3_04v_ctx2 where scenario = 'reconcile');
set local session_replication_role = origin;

create temporary table s3_04v_reconcile_ts on commit drop as
select v.upload_confirmed_at
from public.document_versions v
where v.id = (select version_id from s3_04v_ctx2 where scenario = 'reconcile');

create temporary table s3_04v_reconcile_result on commit drop as
select * from pg_temp.s3_04v_finish(
  'reconcile',
  (select operation_id from s3_04v_reconcile_claim),
  'confirmed'
);

select is(
  (select submission_state from s3_04v_reconcile_result),
  'confirmed'::public.correction_submission_state,
  'reconciliation confirms the reserved submission'
);
select ok(
  (select s.confirmed_at = v.upload_confirmed_at
   from public.correction_submissions s
   join public.document_versions v on v.id = s.version_id
   where s.id = (select submission_id from s3_04v_ctx2 where scenario = 'reconcile')),
  'reconciliation preserves the exact version confirmation timestamp'
);
select is(
  (select v.upload_confirmed_at from public.document_versions v
    where v.id = (select version_id from s3_04v_ctx2 where scenario = 'reconcile')),
  (select upload_confirmed_at from s3_04v_reconcile_ts),
  'reconciliation does not replace the version confirmation timestamp'
);
select is(
  (select i.coverage_revision
   from public.correction_round_items i
   where i.id = (select item_id from s3_04v_ctx2 where scenario = 'reconcile')),
  -- default 1; +1 on confirm
  2::bigint,
  'reconciliation advances item coverage once'
);
select is(
  (select r.coverage_revision
   from public.correction_rounds r
   where r.id = (select round_id from s3_04v_ctx2 where scenario = 'reconcile')),
  -- default 1; +1 on confirm
  2::bigint,
  'reconciliation advances round coverage once'
);
select is(
  (select count(*) from public.audit_events
   where action = 'correction_submission_confirmed'
     and entity_id = (select submission_id from s3_04v_ctx2 where scenario = 'reconcile')),
  1::bigint,
  'reconciliation writes one audit event'
);

-- 11. Rejected finish retires the attempt and resume creates a new one.
create temporary table s3_04v_reject_claim on commit drop as
select * from pg_temp.s3_04v_claim('reject');

create temporary table s3_04v_reject_result on commit drop as
select * from pg_temp.s3_04v_finish(
  'reject',
  (select operation_id from s3_04v_reject_claim),
  'rejected'
);

select is(
  (select version_upload_state from s3_04v_reject_result),
  'rejected'::public.upload_state,
  'rejected finish marks the version rejected'
);
select is(
  (select submission_state from s3_04v_reject_result),
  'reserved'::public.correction_submission_state,
  'rejected finish keeps the submission reserved'
);
select ok(
  (select a.retired_at is not null
   from public.document_upload_attempts a
   where a.id = (select attempt_id from s3_04v_ctx2 where scenario = 'reject')),
  'rejected finish retires the current attempt'
);
select is(
  (select count(*) from public.audit_events
   where action = 'correction_submission_confirmed'
     and entity_id = (select submission_id from s3_04v_ctx2 where scenario = 'reject')),
  0::bigint,
  'rejected finish does not audit a confirmation'
);

create temporary table s3_04v_reject_resume on commit drop as
select * from pg_temp.s3_04v_resume('reject');

select is(
  (select upload_state from s3_04v_reject_resume),
  'pending'::public.upload_state,
  'resume after rejection returns a pending upload'
);
select ok(
  (select attempt_id is distinct from
     (select attempt_id from s3_04v_ctx2 where scenario = 'reject')
   from s3_04v_reject_resume),
  'resume after rejection creates a new attempt'
);
select ok(
  (select a.retired_at is null
   from public.document_upload_attempts a
   where a.id = (select attempt_id from s3_04v_reject_resume)),
  'the resumed attempt is not retired'
);
select is(
  (select v.current_upload_attempt_id from public.document_versions v
    where v.id = (select version_id from s3_04v_ctx2 where scenario = 'reject')),
  (select attempt_id from s3_04v_reject_resume),
  'resume points the version at the new attempt'
);
select ok(
  (select v.upload_operation_id is null and v.upload_lease_expires_at is null
   from public.document_versions v
   where v.id = (select version_id from s3_04v_ctx2 where scenario = 'reject')),
  'resume clears operation and lease'
);

-- 12. Pending finish keeps the attempt and allows a fresh claim.
create temporary table s3_04v_pending_claim on commit drop as
select * from pg_temp.s3_04v_claim('pending');

create temporary table s3_04v_pending_result on commit drop as
select * from pg_temp.s3_04v_finish(
  'pending',
  (select operation_id from s3_04v_pending_claim),
  'pending'
);

select is(
  (select version_upload_state from s3_04v_pending_result),
  'pending'::public.upload_state,
  'pending finish returns the version to pending'
);
select ok(
  (select a.retired_at is null
   from public.document_upload_attempts a
   where a.id = (select attempt_id from s3_04v_ctx2 where scenario = 'pending')),
  'pending finish keeps the attempt available'
);
select ok(
  (select v.upload_operation_id is null and v.upload_lease_expires_at is null
   from public.document_versions v
   where v.id = (select version_id from s3_04v_ctx2 where scenario = 'pending')),
  'pending finish clears operation and lease'
);

create temporary table s3_04v_pending_reclaim on commit drop as
select * from pg_temp.s3_04v_claim('pending');

select is(
  (select upload_state from s3_04v_pending_reclaim),
  'verifying'::public.upload_state,
  'a pending version can be claimed again'
);
select is(
  (select attempt_id from s3_04v_pending_reclaim),
  (select attempt_id from s3_04v_ctx2 where scenario = 'pending'),
  'the retry reuses the same attempt'
);
select ok(
  (select operation_id is distinct from
     (select operation_id from s3_04v_pending_claim)
   from s3_04v_pending_reclaim),
  'the retry issues a new operation'
);

-- 13. Finish rejects stale operations, invalid results, and expired reservations.
create temporary table s3_04v_finish_lease_claim on commit drop as
select * from pg_temp.s3_04v_claim('finish_lease');

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'finish_lease'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'finish_lease'),
    (select submission_id from s3_04v_ctx2 where scenario = 'finish_lease'),
    gen_random_uuid(),
    'confirmed'
  ),
  '40001',
  null,
  'a stale operation rejects finish'
);

set local session_replication_role = replica;
update public.document_versions
set upload_lease_expires_at = clock_timestamp() - interval '1 second'
where id = (select version_id from s3_04v_ctx2 where scenario = 'finish_lease');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'finish_lease'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'finish_lease'),
    (select submission_id from s3_04v_ctx2 where scenario = 'finish_lease'),
    (select operation_id from s3_04v_finish_lease_claim),
    'confirmed'
  ),
  '40001',
  null,
  'an expired lease rejects finish'
);

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'finish_invalid'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'finish_invalid'),
    (select submission_id from s3_04v_ctx2 where scenario = 'finish_invalid'),
    gen_random_uuid(),
    'verifying'
  ),
  '22023',
  null,
  'an invalid finish result is rejected'
);

create temporary table s3_04v_finish_expired_claim on commit drop as
select * from pg_temp.s3_04v_claim('finish_expired');

set local session_replication_role = replica;
update public.correction_submissions
set expires_at = clock_timestamp() - interval '1 second'
where id = (select submission_id from s3_04v_ctx2 where scenario = 'finish_expired');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'finish_expired'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'finish_expired'),
    (select submission_id from s3_04v_ctx2 where scenario = 'finish_expired'),
    (select operation_id from s3_04v_finish_expired_claim),
    'confirmed'
  ),
  '23514',
  null,
  'an expired reservation rejects finish'
);

-- 14. Resume returns pending targets, confirmed snapshots, and rejects live leases.
create temporary table s3_04v_resume_pending on commit drop as
select * from pg_temp.s3_04v_resume('resume_pending');

select is(
  (select count(*) from pg_attribute
    where attrelid = 's3_04v_resume_pending'::regclass and attnum > 0 and not attisdropped),
  9::bigint,
  'resume_correction_upload returns nine columns'
);
select is(
  (select attempt_id from s3_04v_resume_pending),
  (select attempt_id from s3_04v_ctx2 where scenario = 'resume_pending'),
  'resume of a pending upload keeps the current attempt'
);
select is(
  (select upload_state from s3_04v_resume_pending),
  'pending'::public.upload_state,
  'resume of a pending upload returns pending'
);

create temporary table s3_04v_resume_confirmed_claim on commit drop as
select * from pg_temp.s3_04v_claim('resume_confirmed');
create temporary table s3_04v_resume_confirmed_finish on commit drop as
select * from pg_temp.s3_04v_finish(
  'resume_confirmed',
  (select operation_id from s3_04v_resume_confirmed_claim),
  'confirmed'
);
create temporary table s3_04v_resume_confirmed on commit drop as
select * from pg_temp.s3_04v_resume('resume_confirmed');

select is(
  (select upload_state from s3_04v_resume_confirmed),
  'confirmed'::public.upload_state,
  'resume of a confirmed submission returns confirmed'
);
select is(
  (select attempt_id from s3_04v_resume_confirmed),
  (select attempt_id from s3_04v_ctx2 where scenario = 'resume_confirmed'),
  'resume of a confirmed submission keeps the original attempt'
);

create temporary table s3_04v_resume_lease_claim on commit drop as
select * from pg_temp.s3_04v_claim('resume_lease');

select throws_ok(
  format(
    'select * from public.resume_correction_upload(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'resume_lease'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'resume_lease'),
    (select submission_id from s3_04v_ctx2 where scenario = 'resume_lease')
  ),
  '40001',
  null,
  'resume rejects a live verification lease'
);

-- 15. Resume rejects stale bases and expired reservations.
set local session_replication_role = replica;
update public.document_versions
set processing_status = 'processing', version_status = null
where id = (select base_version_id from s3_04v_ctx2 where scenario = 'resume_stale');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.resume_correction_upload(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'resume_stale'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'resume_stale'),
    (select submission_id from s3_04v_ctx2 where scenario = 'resume_stale')
  ),
  '23514',
  null,
  'resume rejects a changed base'
);

set local session_replication_role = replica;
update public.correction_submissions
set expires_at = clock_timestamp() - interval '1 second'
where id = (select submission_id from s3_04v_ctx2 where scenario = 'resume_expired');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.resume_correction_upload(%L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'resume_expired'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'resume_expired'),
    (select submission_id from s3_04v_ctx2 where scenario = 'resume_expired')
  ),
  '23514',
  null,
  'resume rejects an expired reservation'
);

-- 16. Reassignment between reserve and finish rejects confirmation.
create temporary table s3_04v_reassign_claim on commit drop as
select * from pg_temp.s3_04v_claim('reassign');

set local session_replication_role = replica;
update public.correction_round_items
set assignee_id = (select member_b_id from s3_04v_ctx2 where scenario = 'reassign'),
    revision = revision + 1
where id = (select item_id from s3_04v_ctx2 where scenario = 'reassign');
set local session_replication_role = origin;

select throws_ok(
  format(
    'select * from public.finish_correction_verification(%L, %L, %L, %L, %L)',
    (select member_a_id from s3_04v_ctx2 where scenario = 'reassign'),
    (select workspace_id from s3_04v_ctx2 where scenario = 'reassign'),
    (select submission_id from s3_04v_ctx2 where scenario = 'reassign'),
    (select operation_id from s3_04v_reassign_claim),
    'confirmed'
  ),
  '23514',
  null,
  'reassignment between reserve and finish rejects confirmation'
);
select ok(
  (select v.upload_state = 'verifying'
   from public.document_versions v
   where v.id = (select version_id from s3_04v_ctx2 where scenario = 'reassign')),
  'the rejected finish leaves the version verifying for recovery'
);
select is(
  (select r.coverage_revision
   from public.correction_rounds r
   where r.id = (select round_id from s3_04v_ctx2 where scenario = 'reassign')),
  -- default 1; rejection does not decrement
  1::bigint,
  'the rejected finish does not advance round coverage'
);
select is(
  (select count(*) from public.audit_events
   where action = 'correction_submission_confirmed'
     and entity_id = (select submission_id from s3_04v_ctx2 where scenario = 'reassign')),
  0::bigint,
  'the rejected finish does not write confirmation audit'
);

-- 17. Only service_role may execute the three RPCs.
select ok(
  has_function_privilege(
    'service_role',
    'public.claim_correction_verification(uuid, uuid, uuid)',
    'EXECUTE'
  ),
  'service_role can execute claim_correction_verification'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.claim_correction_verification(uuid, uuid, uuid)',
    'EXECUTE'
  ),
  'anon cannot execute claim_correction_verification'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.claim_correction_verification(uuid, uuid, uuid)',
    'EXECUTE'
  ),
  'authenticated cannot execute claim_correction_verification'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.finish_correction_verification(uuid, uuid, uuid, uuid, public.upload_state)',
    'EXECUTE'
  ),
  'service_role can execute finish_correction_verification'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.finish_correction_verification(uuid, uuid, uuid, uuid, public.upload_state)',
    'EXECUTE'
  ),
  'anon cannot execute finish_correction_verification'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.finish_correction_verification(uuid, uuid, uuid, uuid, public.upload_state)',
    'EXECUTE'
  ),
  'authenticated cannot execute finish_correction_verification'
);
select ok(
  has_function_privilege(
    'service_role',
    'public.resume_correction_upload(uuid, uuid, uuid)',
    'EXECUTE'
  ),
  'service_role can execute resume_correction_upload'
);
select ok(
  not has_function_privilege(
    'anon',
    'public.resume_correction_upload(uuid, uuid, uuid)',
    'EXECUTE'
  ),
  'anon cannot execute resume_correction_upload'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.resume_correction_upload(uuid, uuid, uuid)',
    'EXECUTE'
  ),
  'authenticated cannot execute resume_correction_upload'
);

set local role anon;
select throws_ok(
  'select * from public.claim_correction_verification(null::uuid, null::uuid, null::uuid)',
  '42501',
  null,
  'anon claim execution is denied'
);
select throws_ok(
  'select * from public.finish_correction_verification(null::uuid, null::uuid, null::uuid, null::uuid, null::public.upload_state)',
  '42501',
  null,
  'anon finish execution is denied'
);
select throws_ok(
  'select * from public.resume_correction_upload(null::uuid, null::uuid, null::uuid)',
  '42501',
  null,
  'anon resume execution is denied'
);
reset role;

set local role authenticated;
select throws_ok(
  'select * from public.claim_correction_verification(null::uuid, null::uuid, null::uuid)',
  '42501',
  null,
  'authenticated claim execution is denied'
);
select throws_ok(
  'select * from public.finish_correction_verification(null::uuid, null::uuid, null::uuid, null::uuid, null::public.upload_state)',
  '42501',
  null,
  'authenticated finish execution is denied'
);
select throws_ok(
  'select * from public.resume_correction_upload(null::uuid, null::uuid, null::uuid)',
  '42501',
  null,
  'authenticated resume execution is denied'
);
reset role;

select format(
  'select * from public.claim_correction_verification(%L, %L, %L)',
  (select member_a_id from s3_04v_ctx2 where scenario = 'grants'),
  (select workspace_id from s3_04v_ctx2 where scenario = 'grants'),
  (select submission_id from s3_04v_ctx2 where scenario = 'grants')
) as service_call \gset

set local role service_role;
select lives_ok(:'service_call', 'service_role can execute claim_correction_verification');
reset role;

select * from finish();
rollback;
