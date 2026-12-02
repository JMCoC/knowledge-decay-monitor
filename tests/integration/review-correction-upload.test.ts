import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import {
  assertLocalSupabaseReady,
  getLocalUploadMode,
  setLocalUploadMode,
} from "../support/local-supabase";
import {
  createCorrectionUploadFixture,
  type CorrectionUploadFixture,
} from "../support/correction-upload-fixtures";

vi.mock("server-only", () => ({}));

import {
  finalizeCorrectionUpload,
  reserveCorrectionUpload,
  resumeCorrectionUpload,
} from "../../src/modules/ingestion/correction-upload-store";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sqlUuid(value: string) {
  if (!UUID_PATTERN.test(value)) throw new Error("A validated local identifier is required.");
  return `'${value}'::uuid`;
}

function validBytes() {
  return new TextEncoder().encode("# Corrected policy\n\nThe corrected policy applies immediately.\n");
}

function tamperedBytes(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes);
  copy[0] = copy[0] ^ 1;
  return copy;
}

async function uploadBytes(
  client: SupabaseClient<Database>,
  path: string,
  bytes: Uint8Array,
  contentType: string,
) {
  return client.storage.from("documents").upload(
    path,
    new Blob([new Uint8Array(bytes)], { type: contentType }),
    { contentType, upsert: false },
  );
}

async function downloadBytes(client: SupabaseClient<Database>, path: string) {
  const result = await client.storage.from("documents").download(path);
  if (result.error || !result.data) return null;
  return new Uint8Array(await result.data.arrayBuffer());
}

async function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function reserve(fixture: CorrectionUploadFixture, bytes: Uint8Array) {
  const result = await reserveCorrectionUpload({
    actor: { userId: fixture.memberAId, workspaceId: fixture.workspaceId },
    idempotencyKey: randomUUID(),
    roundId: fixture.roundId,
    documentId: fixture.documentId,
    baseVersionId: fixture.v1Id,
    findings: [{
      findingId: fixture.findingId,
      expectedRevision: BigInt(fixture.roundItemRevision),
    }],
    extension: "md",
    sizeBytes: bytes.byteLength,
    sha256: await sha256(bytes),
  });
  if (!result.ok) {
    throw new Error(`The correction reservation failed: ${result.error.code} (${result.error.message}).`);
  }
  expect(result.ok).toBe(true);
  return result.data;
}

async function dbText(fixture: CorrectionUploadFixture, query: string) {
  return (await fixture.sql.query(query)).trim();
}

async function dbCount(fixture: CorrectionUploadFixture, query: string) {
  return Number(await dbText(fixture, query));
}

async function creditSnapshot(fixture: CorrectionUploadFixture) {
  return dbText(
    fixture,
    `select count(*)::text || '|' || coalesce(sum(amount), 0)::text
     from public.credit_ledger where workspace_id = ${sqlUuid(fixture.workspaceId)};`,
  );
}

async function roundCoverage(fixture: CorrectionUploadFixture) {
  return Number(await dbText(
    fixture,
    `select coverage_revision::text from public.correction_rounds
     where id = ${sqlUuid(fixture.roundId)} and workspace_id = ${sqlUuid(fixture.workspaceId)};`,
  ));
}

async function countJobRows(fixture: CorrectionUploadFixture, versionId: string) {
  const count = await fixture.sql.query(
    `select count(*)::text from private.ingestion_jobs where version_id = ${sqlUuid(versionId)};`,
  );
  return Number(count);
}

async function countConfirmedAudit(fixture: CorrectionUploadFixture, submissionId: string) {
  const count = await fixture.sql.query(
    `select count(*)::text from public.audit_events
     where entity_type = 'correction_submission'
       and entity_id = ${sqlUuid(submissionId)}
       and action = 'correction_submission_confirmed';`,
  );
  return Number(count);
}

describe("S3-04 correction upload end-to-end", () => {
  let fixture: CorrectionUploadFixture;
  let previousUploadMode: "paused" | "active";

  beforeAll(async () => {
    await assertLocalSupabaseReady();
    previousUploadMode = getLocalUploadMode();
    setLocalUploadMode("active");
    fixture = await createCorrectionUploadFixture();
  }, 120_000);

  afterAll(async () => {
    try {
      await fixture?.cleanup();
    } finally {
      setLocalUploadMode(previousUploadMode);
    }
  }, 120_000);

  it("happy path: reserve -> upload -> finalize confirms and keeps the canonical original", async () => {
    const service = fixture.service;
    const bytes = validBytes();
    const expectedHash = await sha256(bytes);
    const creditsBefore = await creditSnapshot(fixture);
    const reservation = await reserve(fixture, bytes);

    expect(reservation.storagePath).toContain(`/attempts/${reservation.attemptId}/original.md`);
    expect(reservation.uploadState).toBe("pending");

    const unauthorizedBytes = new TextEncoder().encode("unauthorized correction upload");
    for (const actor of [fixture.memberB, fixture.admin, fixture.qa]) {
      const denied = await uploadBytes(
        actor,
        reservation.storagePath,
        unauthorizedBytes,
        reservation.canonicalMimeType,
      );
      expect(denied.error).toBeTruthy();
    }
    expect(await downloadBytes(service, reservation.storagePath)).toBeNull();

    const uploaded = await uploadBytes(
      fixture.memberA,
      reservation.storagePath,
      bytes,
      reservation.canonicalMimeType,
    );
    expect(uploaded.error).toBeNull();
    expect(uploaded.data?.path).toBe(reservation.storagePath);
    expect(await downloadBytes(service, reservation.storagePath)).toEqual(bytes);

    const coverageBefore = await roundCoverage(fixture);

    const finalized = await finalizeCorrectionUpload({
      actor: { userId: fixture.memberAId, workspaceId: fixture.workspaceId },
      submissionId: reservation.submissionId,
      versionId: reservation.versionId,
      attemptId: reservation.attemptId,
    });
    expect(finalized).toEqual({
      ok: true,
      data: {
        submissionId: reservation.submissionId,
        submissionState: "confirmed",
        versionId: reservation.versionId,
        versionUploadState: "confirmed",
        roundCoverageRevision: coverageBefore + 1,
      },
    });

    expect(await dbText(
      fixture,
      `select state::text || '|' || version_id::text || '|' || (confirmed_at is not null)::text
       from public.correction_submissions where id = ${sqlUuid(reservation.submissionId)};`,
    )).toBe(`confirmed|${reservation.versionId}|true`);

    const versionRow = await dbText(
      fixture,
      `select upload_state::text || '|' || processing_status::text || '|'
         || coalesce(version_status::text, 'NULL') || '|' || workflow_kind || '|'
         || (upload_confirmed_at = (
           select confirmed_at from public.correction_submissions
           where id = ${sqlUuid(reservation.submissionId)}
         ))::text || '|' || storage_path
       from public.document_versions where id = ${sqlUuid(reservation.versionId)};`,
    );
    const [versionState, processingState, versionStatus, workflowKind, confirmedMatch, storagePath] =
      versionRow.split("|");
    expect({ versionState, processingState, versionStatus, workflowKind, confirmedMatch }).toEqual({
      versionState: "confirmed",
      processingState: "uploaded",
      versionStatus: "NULL",
      workflowKind: "correction_submission",
      confirmedMatch: "true",
    });
    expect(storagePath).toBe(`${reservation.storagePath.split("/attempts/")[0]}/original.md`);

    expect(await dbText(
      fixture,
      `select coverage_revision::text || '|' || status::text
       from public.correction_rounds where id = ${sqlUuid(fixture.roundId)};`,
    )).toBe(`${coverageBefore + 1}|collecting`);

    expect(await dbText(
      fixture,
      `select active_version_id::text from public.documents where id = ${sqlUuid(fixture.documentId)};`,
    )).toBe(fixture.v1Id);

    expect(await dbCount(
      fixture,
      `select count(*)::text from public.document_chunks where version_id = ${sqlUuid(reservation.versionId)};`,
    )).toBe(0);
    expect(await dbCount(
      fixture,
      `select count(*)::text from public.correction_candidates where round_id = ${sqlUuid(fixture.roundId)};`,
    )).toBe(0);

    expect(await countJobRows(fixture, reservation.versionId)).toBe(0);
    expect(await countConfirmedAudit(fixture, reservation.submissionId)).toBe(1);
    expect(await creditSnapshot(fixture)).toEqual(creditsBefore);

    const canonicalPath = await dbText(
      fixture,
      `select storage_path from public.document_versions where id = ${sqlUuid(reservation.versionId)};`,
    );
    if (!canonicalPath) throw new Error("The confirmed canonical path is unavailable.");
    const canonicalBytes = await downloadBytes(service, canonicalPath);
    expect(canonicalBytes).not.toBeNull();
    expect(await sha256(canonicalBytes!)).toBe(expectedHash);
    expect(await downloadBytes(service, reservation.storagePath)).toBeNull();
  }, 120_000);

  it("rejection: invalid bytes are rejected and the submission remains reserved", async () => {
    const service = fixture.service;
    const bytes = validBytes();
    const reservation = await reserve(fixture, bytes);

    const invalid = tamperedBytes(bytes);
    const uploaded = await uploadBytes(
      fixture.memberA,
      reservation.storagePath,
      invalid,
      reservation.canonicalMimeType,
    );
    expect(uploaded.error).toBeNull();

    const coverageBefore = await roundCoverage(fixture);

    const finalized = await finalizeCorrectionUpload({
      actor: { userId: fixture.memberAId, workspaceId: fixture.workspaceId },
      submissionId: reservation.submissionId,
      versionId: reservation.versionId,
      attemptId: reservation.attemptId,
    });
    expect(finalized).toMatchObject({
      ok: true,
      data: {
        submissionState: "reserved",
        versionUploadState: "rejected",
      },
    });

    expect(await dbText(
      fixture,
      `select state::text || '|' || (confirmed_at is null)::text
       from public.correction_submissions where id = ${sqlUuid(reservation.submissionId)};`,
    )).toBe("reserved|true");

    expect(await dbText(
      fixture,
      `select upload_state::text || '|' || processing_status::text || '|'
         || coalesce(version_status::text, 'NULL')
       from public.document_versions where id = ${sqlUuid(reservation.versionId)};`,
    )).toBe("rejected|uploaded|NULL");

    expect(await roundCoverage(fixture)).toBe(coverageBefore);

    expect(await dbText(
      fixture,
      `select (retired_at is not null)::text || '|' || cleanup_status::text
       from public.document_upload_attempts where id = ${sqlUuid(reservation.attemptId)};`,
    )).toBe("true|pending");

    const canonicalPath = await dbText(
      fixture,
      `select storage_path from public.document_versions where id = ${sqlUuid(reservation.versionId)};`,
    );
    if (!canonicalPath) throw new Error("The rejected canonical path is unavailable.");
    expect(await downloadBytes(service, canonicalPath)).toBeNull();
    expect(await downloadBytes(service, reservation.storagePath)).toEqual(invalid);
    expect(await countConfirmedAudit(fixture, reservation.submissionId)).toBe(0);
  }, 120_000);

  it("resume: a rejected upload retries with a new attempt and then confirms", async () => {
    const service = fixture.service;
    const bytes = validBytes();
    const reservation = await reserve(fixture, bytes);

    const invalid = tamperedBytes(bytes);
    const rejectedUpload = await uploadBytes(
      fixture.memberA,
      reservation.storagePath,
      invalid,
      reservation.canonicalMimeType,
    );
    expect(rejectedUpload.error).toBeNull();
    const rejected = await finalizeCorrectionUpload({
      actor: { userId: fixture.memberAId, workspaceId: fixture.workspaceId },
      submissionId: reservation.submissionId,
      versionId: reservation.versionId,
      attemptId: reservation.attemptId,
    });
    expect(rejected).toMatchObject({
      ok: true,
      data: { submissionState: "reserved", versionUploadState: "rejected" },
    });

    const resumed = await resumeCorrectionUpload({
      actor: { userId: fixture.memberAId, workspaceId: fixture.workspaceId },
      submissionId: reservation.submissionId,
    });
    expect(resumed.ok).toBe(true);
    if (!resumed.ok || !("storagePath" in resumed.data)) {
      throw new Error("The rejected correction upload did not return a new upload target.");
    }
    expect(resumed.data.versionId).toBe(reservation.versionId);
    expect(resumed.data.attemptId).not.toBe(reservation.attemptId);
    expect(resumed.data.storagePath).toContain(`/attempts/${resumed.data.attemptId}/original.md`);
    expect(resumed.data.storagePath).not.toBe(reservation.storagePath);

    const retried = await uploadBytes(
      fixture.memberA,
      resumed.data.storagePath,
      bytes,
      resumed.data.canonicalMimeType,
    );
    expect(retried.error).toBeNull();

    const coverageBefore = await roundCoverage(fixture);

    const finalized = await finalizeCorrectionUpload({
      actor: { userId: fixture.memberAId, workspaceId: fixture.workspaceId },
      submissionId: reservation.submissionId,
      versionId: reservation.versionId,
      attemptId: resumed.data.attemptId,
    });
    expect(finalized).toEqual({
      ok: true,
      data: {
        submissionId: reservation.submissionId,
        submissionState: "confirmed",
        versionId: reservation.versionId,
        versionUploadState: "confirmed",
        roundCoverageRevision: coverageBefore + 1,
      },
    });

    expect(await dbText(
      fixture,
      `select state::text || '|' || (confirmed_at is not null)::text
       from public.correction_submissions where id = ${sqlUuid(reservation.submissionId)};`,
    )).toBe("confirmed|true");

    expect(await dbText(
      fixture,
      `select (retired_at is not null)::text || '|' || cleanup_status::text
       from public.document_upload_attempts where id = ${sqlUuid(reservation.attemptId)};`,
    )).toBe("true|pending");
    expect(await dbText(
      fixture,
      `select (retired_at is not null)::text || '|' || cleanup_status::text
       from public.document_upload_attempts where id = ${sqlUuid(resumed.data.attemptId)};`,
    )).toBe("true|absent");

    expect(await dbText(
      fixture,
      `select upload_state::text || '|' || processing_status::text || '|'
         || coalesce(version_status::text, 'NULL')
       from public.document_versions where id = ${sqlUuid(reservation.versionId)};`,
    )).toBe("confirmed|uploaded|NULL");

    const canonicalPath = await dbText(
      fixture,
      `select storage_path from public.document_versions where id = ${sqlUuid(reservation.versionId)};`,
    );
    if (!canonicalPath) throw new Error("The resumed canonical path is unavailable.");
    const canonicalBytes = await downloadBytes(service, canonicalPath);
    expect(canonicalBytes).not.toBeNull();
    expect(await sha256(canonicalBytes!)).toBe(await sha256(bytes));
    expect(await downloadBytes(service, resumed.data.storagePath)).toBeNull();
  }, 120_000);
});
