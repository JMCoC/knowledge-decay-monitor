begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

select ok(
  (select array_agg(e.enumlabel::text)
   from pg_type t join pg_namespace n on n.oid = t.typnamespace
   join pg_enum e on e.enumtypid = t.oid
   where n.nspname = 'public' and t.typname = 'review_audit_action') @>
  ARRAY['correction_submission_expired']::text[],
  'Audit enum contains correction_submission_expired (S3-04 T1a)'
);
select has_function(
  'private', 'allocate_document_version_number', ARRAY['uuid', 'uuid'],
  'S3-04 version allocator exists'
);
select has_function(
  'public', 'expire_stale_correction_reservations', ARRAY['integer'],
  'S3-04 reservation sweep exists'
);

select finish();
rollback;
