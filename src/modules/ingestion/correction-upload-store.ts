import "server-only";

import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import type {
  ActionErrorCode,
  ActionResult,
  UploadSnapshot,
  UploadState,
  UploadTarget,
} from "@/types/contracts";
import { canonicalMimeFor, type AllowedExtension } from "./validation";
import { removeStorageObject } from "./storage";
import { UploadVerificationError, verifyAndPromote, type VerificationClaim } from "./verification";

export interface CorrectionFindingInput {
  findingId: string;
  expectedRevision: bigint;
}

export interface CorrectionFingerprintInput {
  roundId: string;
  documentId: string;
  baseVersionId: string;
  findings: CorrectionFindingInput[];
  extension: AllowedExtension;
  sizeBytes: number;
  sha256: string;
}

export interface ReserveCorrectionUploadInput extends CorrectionFingerprintInput {
  actor: { userId: string; workspaceId: string };
  idempotencyKey: string;
}

export interface ReservedCorrectionUpload {
  submissionId: string;
  versionId: string;
  attemptId: string;
  storagePath: string;
  canonicalMimeType: string;
  uploadState: string;
  expiresAt: string;
}

export interface CorrectionVerificationClaim extends VerificationClaim {
  submissionId: string;
}

export interface CorrectionVerificationSnapshot {
  submissionId: string;
  submissionState: "reserved" | "confirmed" | "expired" | "invalidated";
  versionId: string;
  versionUploadState: UploadState;
  roundCoverageRevision: number | null;
}

export interface FinalizeCorrectionUploadInput {
  actor: { userId: string; workspaceId: string };
  submissionId: string;
  versionId: string;
  attemptId: string;
}

export interface ResumeCorrectionUploadInput {
  actor: { userId: string; workspaceId: string };
  submissionId: string;
}

const SQLSTATE_TO_ACTION_CODE: Record<string, ActionErrorCode> = {
  "22023": "INVALID_INPUT",
  "23503": "INVALID_INPUT",
  "23505": "CONFLICT",
  "23514": "CONFLICT",
  "40001": "CONFLICT",
  "42501": "FORBIDDEN",
  "55000": "CONFLICT",
  "55P03": "CONFLICT",
  "40P01": "CONFLICT",
  P0001: "CONFLICT",
  P0002: "NOT_FOUND",
};

const MESSAGES: Partial<Record<ActionErrorCode, string>> = {
  FORBIDDEN: "You don't have permission to submit corrections.",
  INVALID_INPUT: "Some correction details are invalid.",
  NOT_FOUND: "This correction item is unavailable.",
  CONFLICT: "This correction changed. Refresh and try again.",
  INTERNAL_ERROR: "We couldn't start the correction upload.",
};

function failure(code: ActionErrorCode): Extract<ActionResult<never>, { ok: false }> {
  return {
    ok: false,
    error: {
      code,
      message: MESSAGES[code] ?? "We couldn't start the correction upload.",
    },
  };
}

function sqlstateFrom(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export function actionCodeForCorrectionSqlstate(sqlstate: string | undefined): ActionErrorCode {
  if (!sqlstate) return "INTERNAL_ERROR";
  return SQLSTATE_TO_ACTION_CODE[sqlstate] ?? "INTERNAL_ERROR";
}

export async function computeCorrectionFingerprint(
  input: CorrectionFingerprintInput,
): Promise<string> {
  const findings = [...input.findings].sort((left, right) =>
    left.findingId < right.findingId ? -1 : left.findingId > right.findingId ? 1 : 0,
  );
  const normalized = [
    1,
    input.roundId,
    input.documentId,
    input.baseVersionId,
    ...findings.flatMap((finding) => [
      finding.findingId,
      finding.expectedRevision.toString(),
    ]),
    input.extension,
    canonicalMimeFor(input.extension),
    input.sizeBytes,
    input.sha256,
  ];
  return createHash("sha256").update(JSON.stringify(normalized), "utf8").digest("hex");
}

export async function reserveCorrectionUpload(
  input: ReserveCorrectionUploadInput,
): Promise<ActionResult<ReservedCorrectionUpload>> {
  const requestFingerprint = await computeCorrectionFingerprint(input);
  const { data, error } = await createServiceClient().rpc("reserve_correction_upload", {
    p_user_id: input.actor.userId,
    p_workspace_id: input.actor.workspaceId,
    p_idempotency_key: input.idempotencyKey,
    p_request_fingerprint: requestFingerprint,
    p_round_id: input.roundId,
    p_document_id: input.documentId,
    p_finding_ids: input.findings.map((finding) => finding.findingId),
    p_expected_revisions: input.findings.map((finding) => Number(finding.expectedRevision)),
    p_base_version_id: input.baseVersionId,
    p_extension: input.extension,
    p_size_bytes: input.sizeBytes,
    p_expected_sha256: input.sha256,
  });

  if (error) return failure(actionCodeForCorrectionSqlstate(sqlstateFrom(error)));
  const row = data?.[0];
  if (!row) return failure("INTERNAL_ERROR");

  return {
    ok: true,
    data: {
      submissionId: row.submission_id,
      versionId: row.version_id,
      attemptId: row.attempt_id,
      storagePath: row.storage_path,
      canonicalMimeType: row.canonical_mime_type,
      uploadState: row.upload_state,
      expiresAt: row.expires_at,
    },
  };
}

export async function claimCorrectionVerification(input: {
  actor: { userId: string; workspaceId: string };
  submissionId: string;
}): Promise<ActionResult<CorrectionVerificationClaim>> {
  const { data, error } = await createServiceClient().rpc("claim_correction_verification", {
    p_user_id: input.actor.userId,
    p_workspace_id: input.actor.workspaceId,
    p_submission_id: input.submissionId,
  });

  if (error) return failure(actionCodeForCorrectionSqlstate(sqlstateFrom(error)));
  const row = data?.[0];
  if (!row) return failure("NOT_FOUND");

  return {
    ok: true,
    data: {
      submissionId: row.submission_id,
      versionId: row.version_id,
      attemptId: row.attempt_id,
      operationId: row.operation_id,
      workspaceId: input.actor.workspaceId,
      temporaryPath: row.temporary_path,
      canonicalPath: row.canonical_path,
      expectedSha256: row.expected_sha256,
      expectedSizeBytes: row.expected_size_bytes,
      canonicalMimeType: row.canonical_mime_type,
      uploadState: row.upload_state,
    },
  };
}

async function finishCorrectionVerification(
  actor: { userId: string; workspaceId: string },
  claim: CorrectionVerificationClaim,
  result: "confirmed" | "rejected" | "pending",
): Promise<ActionResult<CorrectionVerificationSnapshot>> {
  if (!claim.operationId) return failure("CONFLICT");

  const { data, error } = await createServiceClient().rpc("finish_correction_verification", {
    p_user_id: actor.userId,
    p_workspace_id: actor.workspaceId,
    p_submission_id: claim.submissionId,
    p_operation_id: claim.operationId,
    p_result: result,
  });

  if (error) return failure(actionCodeForCorrectionSqlstate(sqlstateFrom(error)));
  const row = data?.[0];
  if (!row) return failure("NOT_FOUND");

  return {
    ok: true,
    data: {
      submissionId: row.submission_id,
      submissionState: row.submission_state,
      versionId: row.version_id,
      versionUploadState: row.version_upload_state,
      roundCoverageRevision: row.round_coverage_revision,
    },
  };
}

export async function finalizeCorrectionUpload(
  input: FinalizeCorrectionUploadInput,
): Promise<ActionResult<CorrectionVerificationSnapshot>> {
  const claimed = await claimCorrectionVerification(input);
  if (!claimed.ok) return claimed;

  const claim = claimed.data;
  if (claim.versionId !== input.versionId || claim.attemptId !== input.attemptId) {
    return failure("CONFLICT");
  }

  if (claim.uploadState === "confirmed") {
    return {
      ok: true,
      data: {
        submissionId: claim.submissionId,
        submissionState: "confirmed",
        versionId: claim.versionId,
        versionUploadState: "confirmed",
        roundCoverageRevision: null,
      },
    };
  }

  const verification = await verifyAndPromote({
    versionId: claim.versionId,
    attemptId: claim.attemptId,
    operationId: claim.operationId,
    workspaceId: claim.workspaceId,
    temporaryPath: claim.temporaryPath,
    canonicalPath: claim.canonicalPath,
    expectedSha256: claim.expectedSha256,
    expectedSizeBytes: claim.expectedSizeBytes,
    canonicalMimeType: claim.canonicalMimeType,
    uploadState: claim.uploadState,
  });
  const finished = await finishCorrectionVerification(input.actor, claim, verification.state);
  if (!finished.ok) return finished;
  if (verification.error) throw new UploadVerificationError(verification.error);

  if (finished.data.versionUploadState === "confirmed") {
    let objectAbsent = false;
    try {
      objectAbsent = await removeStorageObject(claim.temporaryPath);
    } catch {
      objectAbsent = false;
    }
    try {
      await createServiceClient().rpc("mark_upload_attempt_cleanup", {
        p_version_id: claim.versionId,
        p_attempt_id: claim.attemptId,
        p_object_absent: objectAbsent,
      });
    } catch {
      // Confirmation remains valid; maintenance can safely retry the retired path.
    }
  }

  return finished;
}

export async function resumeCorrectionUpload(
  input: ResumeCorrectionUploadInput,
): Promise<ActionResult<UploadTarget | UploadSnapshot>> {
  const { data, error } = await createServiceClient().rpc("resume_correction_upload", {
    p_user_id: input.actor.userId,
    p_workspace_id: input.actor.workspaceId,
    p_submission_id: input.submissionId,
  });

  if (error) return failure(actionCodeForCorrectionSqlstate(sqlstateFrom(error)));
  const row = data?.[0];
  if (!row) return failure("NOT_FOUND");

  if (row.upload_state === "pending") {
    return {
      ok: true,
      data: {
        versionId: row.version_id,
        attemptId: row.attempt_id,
        storagePath: row.temporary_path,
        canonicalMimeType: row.canonical_mime_type,
      },
    };
  }

  return {
    ok: true,
    data: {
      versionId: row.version_id,
      uploadState: row.upload_state,
      attemptId: row.attempt_id,
      canOpen: row.upload_state === "confirmed",
      canResume: false,
      canRecover: false,
    },
  };
}
