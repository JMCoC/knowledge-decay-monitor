const s1Names = new Set([
  "00001_initial_schema.sql",
  "20260930182112_reserve_document.sql",
  "20261003044516_s1_02_upload_expand.sql",
  "20261003045927_s1_02_upload_cutover.sql",
  "20261003051326_s1_02_upload_rpc_fix.sql",
  "20261003114725_s1_02_upload_conflict_fix.sql",
  "20261003124137_s1_02_upload_cleanup_marker.sql",
  "20261003130519_s1_02_upload_resume_target.sql",
  "20261003131708_s1_02_legacy_reference_provenance.sql",
  "20261003134628_s1_02_rpc_conflict_state.sql",
  "20261003143620_s1_02_legacy_reconciliation.sql",
  "20261003143823_s1_02_legacy_reconciliation_fix.sql",
  "20261003150154_s1_02_repository_projection.sql",
  "20261003214934_s1_02_upload_resume_reference_guard.sql",
  "20261006172303_finish_processing.sql",
  "20261009024630_first_vertical_processing_guard.sql",
  "20261009024913_first_vertical_repository_lease_read.sql",
  "20261009120000_durable_ingestion_jobs.sql",
  "20261009120100_durable_repository_projection.sql",
  "20261009124615_guard_legacy_processing_claims.sql",
  "20261009134833_enqueue_lock_budget.sql",
]);

const s201Names = new Set([
  "20261010192119_s2_01_analysis_tables.sql",
  "20261010193514_s2_01_analysis_integrity.sql",
  "20261010194238_s2_01_analysis_security.sql",
  "20261010195500_s2_01_finding_initial_state.sql",
]);

const s204Names = new Set([
  "20261012233545_s2_04_retrieval_estimation.sql",
]);

const s206Names = new Set([
  "20261015221607_s2_06_analysis_leases.sql",
  // S2-05's persisted analysis/worker contracts are applied with the worker
  // stage because they consume the S2-06 lease and claim primitives above.
  "20261017190000_s2_05_retrieval_snapshot.sql",
  "20261017190100_s2_05_estimate_commands.sql",
  "20261017190110_s2_05_estimate_json_validation_fix.sql",
  "20261017190120_s2_05_empty_comparison_normalization.sql",
  "20261017190130_s2_05_empty_comparison_array_fix.sql",
  "20261017190200_s2_05_run_commands.sql",
  "20261017190210_s2_05_analysis_estimate_timeouts.sql",
  "20261017205245_s2_05_worker_handoff.sql",
  "20261017230309_s2_05_analysis_recovery.sql",
  "20261018021500_s2_05_materialized_candidate_snapshots.sql",
  "20261018022500_s2_05_empty_comparison_candidate_snapshot.sql",
]);

const s203Names = new Set([
  "20261011030000_s2_03_eligible_documents_projection.sql",
]);

const s208aNames = new Set([
  "20261021164507_s2_08a_analysis_finalization.sql",
  "20261021181000_s2_08a_fix_persist_initial_checkpoint.sql",
]);

const s208bNames = new Set([
  "20261023170850_s2_08b_analysis_worker_locks.sql",
]);

const s211Names = new Set([
  "20261101190000_s2_11_notification_delivery.sql",
  "20261101190050_s2_11_notification_candidates.sql",
  "20261101190100_s2_11_notification_scheduler.sql",
]);

const s301Names = new Set([
  "20261108150000_s3_01_review_enums.sql",
  "20261108150100_s3_01_review_model.sql",
  "20261108150200_s3_01_review_integrity.sql",
  "20261108150300_s3_01_review_security.sql",
  "20261108150400_s3_01_review_audit_outbox.sql",
  "20261108150500_s3_01_approval_contribution_check.sql",
]);

const s302Names = new Set([
  "20261114150000_s3_02_review_audit_enum.sql",
  "20261114150100_s3_02_review_model.sql",
  "20261114150200_s3_02_review_coverage_guards.sql",
  "20261114150300_s3_02_review_command_support.sql",
  "20261114150400_s3_02_finding_commands.sql",
  "20261114150500_s3_02_round_commands.sql",
  "20261114150600_s3_02_findings_projection.sql",
]);

const s305Names = new Set([
  "20261116120000_s3_05_correction_processing.sql",
  "20261117120000_s3_05_candidate_lifecycle.sql",
  "20261117130000_s3_05_member_processing_read.sql",
  "20261121120000_s3_05_enqueue_lock_budget_fix.sql",
  "20261121130000_s3_05_correction_worker_reads.sql",
]);

const s3_04Names = new Set([
  "20261126110000_s3_04_audit_enum.sql",
  "20261126120000_s3_04_correction_upload.sql",
  "20261127120000_s3_04_reserve_correction_upload.sql",
  "20261128120000_s3_04_correction_verification.sql",
  "20261129120000_s3_04_correction_upload_storage.sql",
]);

const stageOrder = Object.freeze({ s1: 0, s2_01: 1, s2_02: 2, s2_03: 3, s2_04: 4, s2_06: 5, s2_08a: 6, s2_08b: 7, s2_11: 8, s3_01: 9, s3_02: 10, s3_05: 11, s3_04: 12 });

const s2_11DatabaseTestSources = new Map([
  [
    "supabase/tests/database/004_bootstrap.test.sql",
    "supabase/fixtures/upgrade/s2_11-tests/004_bootstrap.test.sql",
  ],
  [
    "supabase/tests/database/015_analysis_finding_initial_state.test.sql",
    "supabase/fixtures/upgrade/s2_11-tests/015_analysis_finding_initial_state.test.sql",
  ],
]);

/**
 * @param {string} path
 * @param {"s1" | "s2_01" | "s2_02" | "s2_03" | "s2_04" | "s2_06" | "s2_08a" | "s2_08b" | "s2_11" | "s3_01" | "s3_02" | "s3_05"} stage
 */
export function databaseTestSourceForStage(path, stage) {
  if (!Object.hasOwn(stageOrder, stage)) throw new Error("Unknown upgrade stage.");
  const normalized = path.replaceAll("\\", "/");
  if (stage === "s2_11") return s2_11DatabaseTestSources.get(normalized) ?? normalized;
  return normalized;
}

const functionStage = Object.freeze({
  "supabase/functions/embed/": "s1",
  "supabase/functions/analyze/": "s2_06",
  "supabase/functions/dispatch-notifications/": "s2_11",
});

/** @param {string} path */
export function migrationStage(path) {
  const normalized = path.replaceAll("\\", "/");
  if (!/^supabase\/migrations\/[a-z0-9_]+\.sql$/.test(normalized)) {
    throw new Error("Unexpected migration path.");
  }

  const name = normalized.slice("supabase/migrations/".length);
  if (s1Names.has(name)) return "s1";
  if (s201Names.has(name)) return "s2_01";
  if (/^\d{14}_s2_02_(credit_operations|credit_reads|workspace_promotion)\.sql$/.test(name)) {
    return "s2_02";
  }
  if (s203Names.has(name)) return "s2_03";
  if (s204Names.has(name)) return "s2_04";
  if (s206Names.has(name)) return "s2_06";
  if (s208aNames.has(name)) return "s2_08a";
  if (s208bNames.has(name)) return "s2_08b";
  if (s211Names.has(name)) return "s2_11";
  if (s301Names.has(name)) return "s3_01";
  if (s302Names.has(name)) return "s3_02";
  if (s305Names.has(name)) return "s3_05";
  if (s3_04Names.has(name)) return "s3_04";
  throw new Error("Unreviewed migration in upgrade inventory.");
}

/**
 * @param {string} path
 * @param {"s1" | "s2_01" | "s2_02" | "s2_03" | "s2_04" | "s2_06" | "s2_08a" | "s2_08b" | "s2_11" | "s3_01" | "s3_02" | "s3_05"} stage
 */
export function includeMigration(path, stage) {
  if (!Object.hasOwn(stageOrder, stage)) throw new Error("Unknown upgrade stage.");
  return stageOrder[migrationStage(path)] <= stageOrder[stage];
}

/**
 * @param {string} path
 * @param {"s1" | "s2_01" | "s2_02" | "s2_03" | "s2_04" | "s2_06" | "s2_08a" | "s2_08b" | "s2_11" | "s3_01" | "s3_02" | "s3_05"} stage
 */
export function includeFunction(path, stage) {
  if (!Object.hasOwn(stageOrder, stage)) throw new Error("Unknown upgrade stage.");
  const normalized = path.replaceAll("\\", "/");
  for (const [prefix, owner] of Object.entries(functionStage)) {
    if (normalized.startsWith(prefix)) return stageOrder[owner] <= stageOrder[stage];
  }
  throw new Error("Unreviewed function in upgrade inventory.");
}

/**
 * @param {string} config
 * @param {"s1" | "s2_01" | "s2_02" | "s2_03" | "s2_04" | "s2_06" | "s2_08a" | "s2_08b" | "s2_11" | "s3_01" | "s3_02" | "s3_05"} stage
 */
export function filterFunctionConfigForStage(config, stage) {
  if (!Object.hasOwn(stageOrder, stage)) throw new Error("Unknown upgrade stage.");
  let includeSection = true;
  return config.split(/(?<=\n)/).filter((line) => {
    const header = line.match(/^\s*\[([^\]]+)\]\s*(?:#.*)?(?:\r?\n)?$/);
    if (header) {
      const functionSection = header[1].trim().match(/^functions\.([a-z0-9_-]+)$/i);
      includeSection = !functionSection
        || includeFunction(`supabase/functions/${functionSection[1]}/index.ts`, stage);
    }
    return includeSection;
  }).join("");
}
