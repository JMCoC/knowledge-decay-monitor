import "server-only";

import { createHash } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import type { ActionErrorCode, ActionResult } from "@/types/contracts";
import { canonicalMimeFor, type AllowedExtension } from "./validation";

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

const SQLSTATE_TO_ACTION_CODE: Record<string, ActionErrorCode> = {
  "22023": "INVALID_INPUT",
  "23503": "INVALID_INPUT",
  "23505": "CONFLICT",
  "23514": "CONFLICT",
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
