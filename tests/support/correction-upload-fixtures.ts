import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { createAnalysisFixture, type AnalysisFixture } from "./analysis-fixtures";
import {
  assertLocalSupabaseReady,
  cleanupLocalUser,
  insertLocalProfile,
  newLocalUser,
} from "./local-supabase";
import { localSupabaseTarget } from "./local-supabase-target";
import { openLocalSqlSession, type LocalSqlSession } from "./local-sql-session";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface LocalUser {
  client: SupabaseClient<Database>;
  userId: string;
  email: string;
  password: string;
}

export interface CorrectionUploadFixtureOptions {
  findingStatus?: "confirmed" | "update_planned";
}

export interface CorrectionUploadFixture {
  workspaceId: string;
  memberAId: string;
  memberBId: string;
  adminId: string;
  qaId: string;
  documentId: string;
  v1Id: string;
  roundId: string;
  roundItemId: string;
  roundItemRevision: number;
  findingId: string;
  memberA: SupabaseClient<Database>;
  memberB: SupabaseClient<Database>;
  admin: SupabaseClient<Database>;
  qa: SupabaseClient<Database>;
  service: SupabaseClient<Database>;
  sql: LocalSqlSession;
  cleanup(): Promise<void>;
}

function requireUuid(value: string) {
  if (!UUID_PATTERN.test(value)) throw new Error("The local correction upload fixture received an invalid identifier.");
  return `'${value}'::uuid`;
}

function expandPsqlIncludes(fileName: string, visited = new Set<string>()): string {
  const fixtureRoot = resolve(process.cwd(), "supabase/tests/database");
  const filePath = resolve(fixtureRoot, fileName);
  if (!filePath.startsWith(`${fixtureRoot}${sep}`) || visited.has(filePath)) {
    throw new Error("The local correction upload SQL fixture include is outside its approved directory.");
  }
  visited.add(filePath);
  const content = readFileSync(filePath, "utf8");
  return content.replace(/^\\ir ([A-Za-z0-9_.-]+)\r?$/gm, (_match, includeName: string) =>
    expandPsqlIncludes(includeName, visited));
}

function serviceClient() {
  const target = localSupabaseTarget();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Local correction upload service test configuration is missing.");
  return createClient<Database>(target.apiUrl, key, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
}

async function storagePathsForWorkspace(sql: LocalSqlSession, workspaceId: string) {
  const output = await sql.query(
    `select storage_path from public.document_versions where workspace_id = ${requireUuid(workspaceId)}
     union
     select storage_path from public.document_upload_attempts where workspace_id = ${requireUuid(workspaceId)};`,
  );
  return [...new Set(output.split(/\r?\n/).filter((path) => path.startsWith(`${workspaceId}/`)))];
}

async function cleanupReviewRows(sql: LocalSqlSession, workspaceId: string) {
  await sql.query("begin;");
  try {
    await sql.query("set local session_replication_role = replica;");
    await sql.query(
      `update public.correction_rounds set active_candidate_id = null
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_candidate_decisions
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_candidate_items
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_candidates
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_submission_items
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_round_items
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_submissions
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.correction_rounds
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from private.ingestion_jobs
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query(
      `delete from public.audit_events
       where workspace_id = ${requireUuid(workspaceId)};`,
    );
    await sql.query("commit;");
  } catch (error) {
    await sql.query("rollback;").catch(() => undefined);
    throw error;
  }
}

export async function createCorrectionUploadFixture(
  input: CorrectionUploadFixtureOptions = {},
): Promise<CorrectionUploadFixture> {
  const findingStatus = input.findingStatus ?? "confirmed";
  if (findingStatus !== "confirmed" && findingStatus !== "update_planned") {
    throw new Error("Unsupported local correction upload finding status.");
  }

  let analysis: AnalysisFixture | undefined;
  let memberB: LocalUser | undefined;
  let service: SupabaseClient<Database> | undefined;
  let sql: LocalSqlSession | undefined;
  let workspaceId: string | undefined;
  let documentId: string | undefined;
  let v1Id: string | undefined;
  let roundId: string | undefined;
  let roundItemId: string | undefined;
  let roundItemRevision: number | undefined;
  let findingId: string | undefined;
  let disposed = false;

  const cleanup = async () => {
    if (disposed) return;
    disposed = true;
    let cleanupError: unknown;

    try {
      if (sql && service && workspaceId) {
        const paths = await storagePathsForWorkspace(sql, workspaceId);
        if (paths.length > 0) {
          const removal = await service.storage.from("documents").remove(paths);
          if (removal.error) cleanupError = new Error("Local correction upload storage cleanup failed.");
        }
      }
    } catch (error) {
      cleanupError = error;
    }

    try {
      if (sql && workspaceId) await cleanupReviewRows(sql, workspaceId);
    } catch (error) {
      cleanupError ??= error;
    }

    try {
      if (sql) await sql.close();
    } catch (error) {
      cleanupError ??= error;
    }

    try {
      if (analysis) await analysis.dispose();
    } catch (error) {
      cleanupError ??= error;
    }

    try {
      if (memberB) await cleanupLocalUser(memberB.userId);
    } catch (error) {
      cleanupError ??= error;
    }

    if (cleanupError) throw cleanupError;
  };

  try {
    await assertLocalSupabaseReady();
    analysis = await createAnalysisFixture({ versionCount: 1 });
    workspaceId = analysis.workspaceId;
    documentId = analysis.versions[0].documentId;
    v1Id = analysis.versions[0].versionId;
    findingId = analysis.findingId;
    service = serviceClient();

    memberB = await newLocalUser();
    insertLocalProfile({
      userId: memberB.userId,
      workspaceId,
      role: "Member",
      fullName: "Synthetic Correction Upload Member B",
      email: memberB.email,
    });

    sql = await openLocalSqlSession(
      `kdm_correction_upload_${randomUUID().replaceAll("-", "").slice(0, 24)}`,
      { queryTimeoutMs: 15_000 },
    );
    await sql.query(expandPsqlIncludes("review-fixtures.psql"));

    await sql.query(
      `update public.findings
       set status = 'confirmed', assignee_id = ${requireUuid(analysis.memberId)}
       where id = ${requireUuid(findingId)}
         and workspace_id = ${requireUuid(workspaceId)};`,
    );

    roundId = (await sql.query(
      `select pg_temp.create_review_round_for_document(
        ${requireUuid(workspaceId)}, ${requireUuid(documentId)}, ${requireUuid(analysis.adminId)},
        'assigned_findings', array[${requireUuid(findingId)}]::uuid[]
      )::text;`,
    )).trim();
    if (!UUID_PATTERN.test(roundId)) throw new Error("The local correction upload round was not created.");

    const item = (await sql.query(
      `select id::text || '|' || revision::text
       from public.correction_round_items
       where round_id = ${requireUuid(roundId)}
         and finding_id = ${requireUuid(findingId)}
         and workspace_id = ${requireUuid(workspaceId)};`,
    )).trim().split("|");
    if (item.length !== 2 || !UUID_PATTERN.test(item[0] ?? "") || !/^\d+$/.test(item[1] ?? "")) {
      throw new Error("The local correction upload round item was not created.");
    }
    roundItemId = item[0];
    roundItemRevision = Number(item[1]);

    if (findingStatus === "update_planned") {
      await sql.query(
        `update public.findings set status = 'update_planned'
         where id = ${requireUuid(findingId)} and workspace_id = ${requireUuid(workspaceId)};`,
      );
    }

    return {
      workspaceId,
      memberAId: analysis.memberId,
      memberBId: memberB.userId,
      adminId: analysis.adminId,
      qaId: analysis.qaId,
      documentId,
      v1Id,
      roundId,
      roundItemId,
      roundItemRevision,
      findingId,
      memberA: analysis.member,
      memberB: memberB.client,
      admin: analysis.admin,
      qa: analysis.qa,
      service,
      sql,
      cleanup,
    };
  } catch (error) {
    await cleanup().catch(() => undefined);
    throw error;
  }
}
