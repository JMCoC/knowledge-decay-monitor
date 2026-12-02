# S3-04 Correction Upload — Local Verification

Date: 2026-12-01 (America/Bogota)
Branch: feat/s3-04_correction_upload
Base SHA: 391d3df (origin/develop post-S3-05)
HEAD SHA: 44bdcd8 (T8; T9 acta/ticket uncommitted)

## Revision and scope

Verified the S3-04 implementation ("Carga segura e idempotente de versiones corregidas sobre documentos asignados") at the commit above.
Stack: local Supabase (postgres, storage, auth) with disposable review isolation runner.

Scope: T1a/T1b (audit enum + version allocator + sweep), T2 (reserve), T3 (claim/finish/resume), T4 (Storage RLS for Member), T6 (coverage gaps), T7 (schema/input/expiry coverage), T8 (end-to-end Storage integration).
T9.1 reran the full gate set after a clean local reset; no S3-04 test was skipped.

## Results

| Command | Result |
|---------|--------|
| `pnpm exec supabase db reset --local` | PASS (71 migrations) |
| `pnpm test:db` | PASS (52 files / 2093 tests) |
| `pnpm test:unit` | PASS (128 files / 1100 tests) |
| `pnpm test:integration` | PASS (39 files / 101 tests) |
| `pnpm test:e2e:local` | 42 passed / 3 failed (preexisting; non-blocking) |
| `pnpm check:database-types` | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS (3 preexisting warnings) |
| `pnpm build` | PASS |
| `pnpm test:fixtures` | PASS |
| `git diff --check` | PASS |

The first integration run hit one `ingestion-worker` timeout; both affected tests passed 3/3 in isolation and the full suite passed on retry.
E2E ran 45 tests total; the only failures were the three preexisting repository cases.

### S3-04-specific test counts

- pgTAP: 196 assertions across 6 files (base_smoke, reserve_smoke, verification, storage_authorization, coverage_gaps, coverage_matrix)
- Unit: 25 tests (correction-upload-store.test.ts, s3-04-finalize.test.ts)
- Integration: 3 tests (review-correction-upload.test.ts)

## Consumer handoff

- **S3-06** consumes: `reserve_correction_upload`, `finish_correction_verification(confirmed)` (submission confirmed + round.coverage_revision+1 + audit).
- **S3-05** consumes: confirmed version with `workflow_kind='correction_submission'` and `upload_state='confirmed'`. S3-05 triggers only after S3-06 creates a `correction_candidates` row.
- **S3-07** (Member reads): Storage policy `document_correction_upload_returning` scoped to `object.upload` only. No list or sign.
- **S3-10** (deferred sweep wiring): `expire_stale_correction_reservations` implemented; cron scheduling deferred to S3-10.
- S3-04 does not enqueue ingestion, process content, create candidates, consume credits, or change `documents.active_version_id`.

## Limits

- Local stack only; no remote deployment exercised. No remote project, linked migration, or shared seed was touched.
- E2E suite includes 3 preexisting failures in `repository.spec.ts:5/41/56`; `processing-retry.spec.ts:417` passed. Not attributable to S3-04.
- Integration flake in `ingestion-worker.test.ts` (concurrent fleet claims and lock budget contention) observed once; both passed 3/3 in isolation and the full suite passed on retry. No regression from S3-04.
- S3-02 known limitation: SQL-direct reassignment of a round item does not invalidate the submission (finish rejects with 23514 as defense in depth). Documented in spec §9.
- Sweep scheduling (`kdm-correction-sweep` cron) deferred to S3-10.
- Post-finish semantics: S3-04 leaves version in `uploaded`/`NULL`/`chunks=0`; S3-05 handles `ready`/`pending_approval`. Documented in spec §4.3.
