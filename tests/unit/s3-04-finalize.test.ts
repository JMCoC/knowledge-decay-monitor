import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  verifyAndPromote: vi.fn(),
  removeStorageObject: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("@/modules/ingestion/verification", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/ingestion/verification")>();
  return { ...actual, verifyAndPromote: mocks.verifyAndPromote };
});
vi.mock("@/modules/ingestion/storage", () => ({
  removeStorageObject: mocks.removeStorageObject,
}));

import { UploadVerificationError } from "@/modules/ingestion/verification";
import {
  claimCorrectionVerification,
  finalizeCorrectionUpload,
  resumeCorrectionUpload,
} from "@/modules/ingestion/correction-upload-store";

const workspaceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const userId = "10000000-0000-4000-8000-000000000001";
const documentId = "20000000-0000-4000-8000-000000000001";
const versionId = "30000000-0000-4000-8000-000000000002";
const submissionId = "70000000-0000-4000-8000-000000000001";
const attemptId = "50000000-0000-4000-8000-000000000001";
const operationId = "80000000-0000-4000-8000-000000000001";
const temporaryPath = `${workspaceId}/${documentId}/${versionId}/attempts/${attemptId}/original.md`;
const canonicalPath = `${workspaceId}/${documentId}/${versionId}/original.md`;

const claimRow = {
  submission_id: submissionId,
  version_id: versionId,
  attempt_id: attemptId,
  operation_id: operationId,
  temporary_path: temporaryPath,
  canonical_path: canonicalPath,
  expected_sha256: "a".repeat(64),
  expected_size_bytes: 123,
  canonical_mime_type: "text/markdown",
  upload_state: "verifying" as const,
};

const confirmedClaimRow = {
  ...claimRow,
  operation_id: null,
  upload_state: "confirmed" as const,
};

const finishRow = {
  submission_id: submissionId,
  submission_state: "confirmed" as const,
  version_id: versionId,
  version_upload_state: "confirmed" as const,
  round_coverage_revision: 2,
};

const resumeRow = {
  submission_id: submissionId,
  version_id: versionId,
  attempt_id: attemptId,
  temporary_path: temporaryPath,
  canonical_path: canonicalPath,
  expected_sha256: "a".repeat(64),
  expected_size_bytes: 123,
  canonical_mime_type: "text/markdown",
  upload_state: "pending" as const,
};

function rpcResult(name: string) {
  switch (name) {
    case "claim_correction_verification":
      return { data: [claimRow], error: null };
    case "finish_correction_verification":
      return { data: [finishRow], error: null };
    case "resume_correction_upload":
      return { data: [resumeRow], error: null };
    case "mark_upload_attempt_cleanup":
      return { data: true, error: null };
    default:
      throw new Error(`Unexpected RPC: ${name}`);
  }
}

describe("claimCorrectionVerification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps the claim row and carries the actor workspace", async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(rpcResult(name)));

    const result = await claimCorrectionVerification({
      actor: { userId, workspaceId },
      submissionId,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        submissionId,
        versionId,
        attemptId,
        operationId,
        workspaceId,
        temporaryPath,
        canonicalPath,
        expectedSha256: "a".repeat(64),
        expectedSizeBytes: 123,
        canonicalMimeType: "text/markdown",
        uploadState: "verifying",
      },
    });
    expect(mocks.rpc).toHaveBeenCalledWith("claim_correction_verification", {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_submission_id: submissionId,
    });
  });

  it("maps a missing claim to NOT_FOUND", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });

    await expect(
      claimCorrectionVerification({ actor: { userId, workspaceId }, submissionId }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});

describe("finalizeCorrectionUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("orchestrates claim, verification, finish, and cleanup", async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(rpcResult(name)));
    mocks.verifyAndPromote.mockResolvedValue({ state: "confirmed" });
    mocks.removeStorageObject.mockResolvedValue(true);

    const result = await finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        submissionId,
        submissionState: "confirmed",
        versionId,
        versionUploadState: "confirmed",
        roundCoverageRevision: 2,
      },
    });
    expect(mocks.verifyAndPromote).toHaveBeenCalledWith({
      versionId,
      attemptId,
      operationId,
      workspaceId,
      temporaryPath,
      canonicalPath,
      expectedSha256: "a".repeat(64),
      expectedSizeBytes: 123,
      canonicalMimeType: "text/markdown",
      uploadState: "verifying",
    });
    expect(mocks.rpc).toHaveBeenCalledWith("finish_correction_verification", {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_submission_id: submissionId,
      p_operation_id: operationId,
      p_result: "confirmed",
    });
    expect(mocks.removeStorageObject).toHaveBeenCalledWith(temporaryPath);
    expect(mocks.rpc).toHaveBeenCalledWith("mark_upload_attempt_cleanup", {
      p_version_id: versionId,
      p_attempt_id: attemptId,
      p_object_absent: true,
    });
  });

  it("rejects a claim that does not match the requested version or attempt", async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(rpcResult(name)));

    const result = await finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId: "50000000-0000-4000-8000-000000000099",
    });

    expect(result).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect(mocks.verifyAndPromote).not.toHaveBeenCalled();
  });

  it("finishes rejected without deleting or marking cleanup", async () => {
    mocks.rpc.mockImplementation((name: string) => {
      if (name === "finish_correction_verification") {
        return Promise.resolve({
          data: [{
            ...finishRow,
            submission_state: "reserved",
            version_upload_state: "rejected",
            round_coverage_revision: 1,
          }],
          error: null,
        });
      }
      return Promise.resolve(rpcResult(name));
    });
    mocks.verifyAndPromote.mockResolvedValue({ state: "rejected" });

    const result = await finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId,
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        submissionState: "reserved",
        versionUploadState: "rejected",
        roundCoverageRevision: 1,
      },
    });
    expect(mocks.removeStorageObject).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      "mark_upload_attempt_cleanup",
      expect.anything(),
    );
  });

  it("finishes pending and then surfaces the verification error", async () => {
    mocks.rpc.mockImplementation((name: string) => {
      if (name === "finish_correction_verification") {
        return Promise.resolve({
          data: [{
            ...finishRow,
            submission_state: "reserved",
            version_upload_state: "pending",
            round_coverage_revision: 1,
          }],
          error: null,
        });
      }
      return Promise.resolve(rpcResult(name));
    });
    mocks.verifyAndPromote.mockResolvedValue({ state: "pending", error: "INTERNAL_ERROR" });

    await expect(finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId,
    })).rejects.toBeInstanceOf(UploadVerificationError);

    expect(mocks.rpc).toHaveBeenCalledWith("finish_correction_verification", {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_submission_id: submissionId,
      p_operation_id: operationId,
      p_result: "pending",
    });
    expect(mocks.removeStorageObject).not.toHaveBeenCalled();
  });

  it("keeps the confirmation when temporary cleanup fails", async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(rpcResult(name)));
    mocks.verifyAndPromote.mockResolvedValue({ state: "confirmed" });
    mocks.removeStorageObject.mockRejectedValue(new Error("storage unavailable"));

    const result = await finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId,
    });

    expect(result).toMatchObject({ ok: true, data: { submissionState: "confirmed" } });
    expect(mocks.rpc).toHaveBeenCalledWith("mark_upload_attempt_cleanup", {
      p_version_id: versionId,
      p_attempt_id: attemptId,
      p_object_absent: false,
    });
  });

  it("returns the confirmed replay without verifying or finishing again", async () => {
    mocks.rpc.mockImplementation((name: string) => {
      if (name === "claim_correction_verification") {
        return Promise.resolve({ data: [confirmedClaimRow], error: null });
      }
      return Promise.resolve(rpcResult(name));
    });

    const result = await finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId,
    });

    expect(result).toEqual({
      ok: true,
      data: {
        submissionId,
        submissionState: "confirmed",
        versionId,
        versionUploadState: "confirmed",
        roundCoverageRevision: null,
      },
    });
    expect(mocks.verifyAndPromote).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      "finish_correction_verification",
      expect.anything(),
    );
  });

  it("maps a stale finish lease to CONFLICT", async () => {
    mocks.rpc.mockImplementation((name: string) => {
      if (name === "finish_correction_verification") {
        return Promise.resolve({ data: null, error: { code: "40001" } });
      }
      return Promise.resolve(rpcResult(name));
    });
    mocks.verifyAndPromote.mockResolvedValue({ state: "confirmed" });

    const result = await finalizeCorrectionUpload({
      actor: { userId, workspaceId },
      submissionId,
      versionId,
      attemptId,
    });

    expect(result).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect(mocks.removeStorageObject).not.toHaveBeenCalled();
  });
});

describe("resumeCorrectionUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the current transfer target while pending", async () => {
    mocks.rpc.mockImplementation((name: string) => Promise.resolve(rpcResult(name)));

    await expect(
      resumeCorrectionUpload({ actor: { userId, workspaceId }, submissionId }),
    ).resolves.toEqual({
      ok: true,
      data: {
        versionId,
        attemptId,
        storagePath: temporaryPath,
        canonicalMimeType: "text/markdown",
      },
    });
    expect(mocks.rpc).toHaveBeenCalledWith("resume_correction_upload", {
      p_user_id: userId,
      p_workspace_id: workspaceId,
      p_submission_id: submissionId,
    });
  });

  it("returns a confirmed snapshot without a transfer target", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [{ ...resumeRow, upload_state: "confirmed" }],
      error: null,
    });

    await expect(
      resumeCorrectionUpload({ actor: { userId, workspaceId }, submissionId }),
    ).resolves.toEqual({
      ok: true,
      data: {
        versionId,
        uploadState: "confirmed",
        attemptId,
        canOpen: true,
        canResume: false,
        canRecover: false,
      },
    });
  });

  it("maps an expired reservation to CONFLICT", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "23514" } });

    await expect(
      resumeCorrectionUpload({ actor: { userId, workspaceId }, submissionId }),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
  });
});
