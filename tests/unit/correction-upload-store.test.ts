import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ rpc: mocks.rpc }),
}));

import {
  actionCodeForCorrectionSqlstate,
  computeCorrectionFingerprint,
  reserveCorrectionUpload,
  type CorrectionFingerprintInput,
} from "@/modules/ingestion/correction-upload-store";

const workspaceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const userId = "10000000-0000-4000-8000-000000000001";
const roundId = "40000000-0000-4000-8000-000000000001";
const documentId = "20000000-0000-4000-8000-000000000001";
const baseVersionId = "30000000-0000-4000-8000-000000000001";
const findingA = "60000000-0000-4000-8000-000000000001";
const findingB = "60000000-0000-4000-8000-000000000002";
const findingC = "60000000-0000-4000-8000-000000000003";

function fingerprintInput(overrides: Partial<CorrectionFingerprintInput> = {}): CorrectionFingerprintInput {
  return {
    roundId,
    documentId,
    baseVersionId,
    findings: [
      { findingId: findingB, expectedRevision: BigInt(7) },
      { findingId: findingA, expectedRevision: BigInt(3) },
    ],
    extension: "md",
    sizeBytes: 123,
    sha256: "a".repeat(64),
    ...overrides,
  };
}

const reservationRow = {
  submission_id: "70000000-0000-4000-8000-000000000001",
  version_id: "30000000-0000-4000-8000-000000000002",
  attempt_id: "50000000-0000-4000-8000-000000000001",
  storage_path: `${workspaceId}/${documentId}/30000000-0000-4000-8000-000000000002/attempts/50000000-0000-4000-8000-000000000001/original.md`,
  canonical_mime_type: "text/markdown",
  upload_state: "pending",
  expires_at: "2026-11-28T00:00:00.000Z",
};

describe("correction upload fingerprint", () => {
  it("is deterministic for the same input", async () => {
    await expect(computeCorrectionFingerprint(fingerprintInput())).resolves.toBe(
      await computeCorrectionFingerprint(fingerprintInput()),
    );
  });

  it("changes when finding ids change", async () => {
    const changed = fingerprintInput({
      findings: [
        { findingId: findingC, expectedRevision: BigInt(7) },
        { findingId: findingA, expectedRevision: BigInt(3) },
      ],
    });
    await expect(computeCorrectionFingerprint(fingerprintInput())).resolves.not.toBe(
      await computeCorrectionFingerprint(changed),
    );
  });

  it("ignores finding order because it sorts by finding id", async () => {
    const reversed = fingerprintInput({
      findings: [
        { findingId: findingA, expectedRevision: BigInt(3) },
        { findingId: findingB, expectedRevision: BigInt(7) },
      ],
    });
    await expect(computeCorrectionFingerprint(fingerprintInput())).resolves.toBe(
      await computeCorrectionFingerprint(reversed),
    );
  });

  it("changes when an expected revision changes", async () => {
    const changed = fingerprintInput({
      findings: [
        { findingId: findingB, expectedRevision: BigInt(7) },
        { findingId: findingA, expectedRevision: BigInt(4) },
      ],
    });
    await expect(computeCorrectionFingerprint(fingerprintInput())).resolves.not.toBe(
      await computeCorrectionFingerprint(changed),
    );
  });

  it("changes when the base version changes", async () => {
    const changed = fingerprintInput({ baseVersionId: "30000000-0000-4000-8000-000000000099" });
    await expect(computeCorrectionFingerprint(fingerprintInput())).resolves.not.toBe(
      await computeCorrectionFingerprint(changed),
    );
  });
});

describe("correction upload SQLSTATE mapping", () => {
  it("maps 23505 to CONFLICT", () => {
    expect(actionCodeForCorrectionSqlstate("23505")).toBe("CONFLICT");
  });

  it("maps 23514 to CONFLICT", () => {
    expect(actionCodeForCorrectionSqlstate("23514")).toBe("CONFLICT");
  });

  it("maps 42501 to FORBIDDEN", () => {
    expect(actionCodeForCorrectionSqlstate("42501")).toBe("FORBIDDEN");
  });

  it("maps P0002 to NOT_FOUND", () => {
    expect(actionCodeForCorrectionSqlstate("P0002")).toBe("NOT_FOUND");
  });

  it("maps an unknown code to INTERNAL_ERROR", () => {
    expect(actionCodeForCorrectionSqlstate("XX000")).toBe("INTERNAL_ERROR");
  });
});

describe("reserveCorrectionUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the reserved target on the happy path", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: [reservationRow], error: null });

    const result = await reserveCorrectionUpload({
      actor: { userId, workspaceId },
      idempotencyKey: "reserve-correction",
      roundId,
      documentId,
      baseVersionId,
      findings: [
        { findingId: findingA, expectedRevision: BigInt(3) },
        { findingId: findingB, expectedRevision: BigInt(7) },
      ],
      extension: "md",
      sizeBytes: 123,
      sha256: "a".repeat(64),
    });

    expect(result).toEqual({
      ok: true,
      data: {
        submissionId: reservationRow.submission_id,
        versionId: reservationRow.version_id,
        attemptId: reservationRow.attempt_id,
        storagePath: reservationRow.storage_path,
        canonicalMimeType: "text/markdown",
        uploadState: "pending",
        expiresAt: reservationRow.expires_at,
      },
    });
    expect(mocks.rpc).toHaveBeenCalledWith("reserve_correction_upload", {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_idempotency_key: "reserve-correction",
      p_request_fingerprint: await computeCorrectionFingerprint({
        roundId,
        documentId,
        baseVersionId,
        findings: [
          { findingId: findingA, expectedRevision: BigInt(3) },
          { findingId: findingB, expectedRevision: BigInt(7) },
        ],
        extension: "md",
        sizeBytes: 123,
        sha256: "a".repeat(64),
      }),
      p_round_id: roundId,
      p_document_id: documentId,
      p_finding_ids: [findingA, findingB],
      p_expected_revisions: [3, 7],
      p_base_version_id: baseVersionId,
      p_extension: "md",
      p_size_bytes: 123,
      p_expected_sha256: "a".repeat(64),
    });
  });

  it("maps an RPC 23505 error to CONFLICT", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "23505" } });

    const result = await reserveCorrectionUpload({
      actor: { userId, workspaceId },
      idempotencyKey: "reserve-correction",
      roundId,
      documentId,
      baseVersionId,
      findings: [{ findingId: findingA, expectedRevision: BigInt(3) }],
      extension: "md",
      sizeBytes: 123,
      sha256: "a".repeat(64),
    });

    expect(result).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
  });

  it("maps an RPC 42501 error to FORBIDDEN", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501" } });

    const result = await reserveCorrectionUpload({
      actor: { userId, workspaceId },
      idempotencyKey: "reserve-correction",
      roundId,
      documentId,
      baseVersionId,
      findings: [{ findingId: findingA, expectedRevision: BigInt(3) }],
      extension: "md",
      sizeBytes: 123,
      sha256: "a".repeat(64),
    });

    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });
});
