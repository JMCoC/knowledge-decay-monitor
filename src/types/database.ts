export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      analyses: {
        Row: {
          analysis_deadline_at: string | null
          attempt_count: number
          attempt_deadline_at: string | null
          attempt_started_at: string | null
          checkpoint: Json | null
          command_fingerprint: string | null
          continuation_pending: boolean
          created_at: string
          error_code:
            | Database["public"]["Enums"]["analysis_failure_code"]
            | null
          estimate_id: string | null
          finished_at: string | null
          fixed_cost: number
          id: string
          idempotency_key: string
          initiator_id: string
          lease_expires_at: string | null
          model_used: string | null
          next_attempt_at: string | null
          operation_id: string | null
          output_schema_version: string
          pricing_version: string
          prompt_version: string
          provider_config: Json
          provider_used: string | null
          request_fingerprint: string
          reserved_credits: number
          retrieval_config: Json
          retry_of_analysis_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["analysis_job_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          analysis_deadline_at?: string | null
          attempt_count?: number
          attempt_deadline_at?: string | null
          attempt_started_at?: string | null
          checkpoint?: Json | null
          command_fingerprint?: string | null
          continuation_pending?: boolean
          created_at?: string
          error_code?:
            | Database["public"]["Enums"]["analysis_failure_code"]
            | null
          estimate_id?: string | null
          finished_at?: string | null
          fixed_cost: number
          id?: string
          idempotency_key: string
          initiator_id: string
          lease_expires_at?: string | null
          model_used?: string | null
          next_attempt_at?: string | null
          operation_id?: string | null
          output_schema_version: string
          pricing_version: string
          prompt_version: string
          provider_config: Json
          provider_used?: string | null
          request_fingerprint: string
          reserved_credits: number
          retrieval_config: Json
          retry_of_analysis_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["analysis_job_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          analysis_deadline_at?: string | null
          attempt_count?: number
          attempt_deadline_at?: string | null
          attempt_started_at?: string | null
          checkpoint?: Json | null
          command_fingerprint?: string | null
          continuation_pending?: boolean
          created_at?: string
          error_code?:
            | Database["public"]["Enums"]["analysis_failure_code"]
            | null
          estimate_id?: string | null
          finished_at?: string | null
          fixed_cost?: number
          id?: string
          idempotency_key?: string
          initiator_id?: string
          lease_expires_at?: string | null
          model_used?: string | null
          next_attempt_at?: string | null
          operation_id?: string | null
          output_schema_version?: string
          pricing_version?: string
          prompt_version?: string
          provider_config?: Json
          provider_used?: string | null
          request_fingerprint?: string
          reserved_credits?: number
          retrieval_config?: Json
          retry_of_analysis_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["analysis_job_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analyses_estimate_owner_fkey"
            columns: ["estimate_id", "workspace_id", "initiator_id"]
            isOneToOne: false
            referencedRelation: "analysis_estimates"
            referencedColumns: ["id", "workspace_id", "initiator_id"]
          },
          {
            foreignKeyName: "analyses_initiator_id_workspace_id_fkey"
            columns: ["initiator_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analyses_retry_of_analysis_id_workspace_id_fkey"
            columns: ["retry_of_analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analyses_retry_of_analysis_id_workspace_id_fkey"
            columns: ["retry_of_analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analyses_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      analysis_documents: {
        Row: {
          analysis_id: string
          document_id: string
          role: Database["public"]["Enums"]["analysis_scope_role"]
          version_id: string
          workspace_id: string
        }
        Insert: {
          analysis_id: string
          document_id: string
          role: Database["public"]["Enums"]["analysis_scope_role"]
          version_id: string
          workspace_id: string
        }
        Update: {
          analysis_id?: string
          document_id?: string
          role?: Database["public"]["Enums"]["analysis_scope_role"]
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analysis_documents_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analysis_documents_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analysis_documents_version_id_document_id_workspace_id_fkey"
            columns: ["version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      analysis_estimates: {
        Row: {
          candidate_pair_count: number
          chunk_count: number
          comparison_version_ids: string[]
          created_at: string
          execution_manifest: Json | null
          expires_at: string
          fingerprint_version: string | null
          fixed_cost: number
          id: string
          initiator_id: string
          pricing_version: string
          request_fingerprint: string
          retrieval_config: Json
          source_version_ids: string[]
          workspace_id: string
        }
        Insert: {
          candidate_pair_count: number
          chunk_count: number
          comparison_version_ids: string[]
          created_at?: string
          execution_manifest?: Json | null
          expires_at: string
          fingerprint_version?: string | null
          fixed_cost: number
          id?: string
          initiator_id: string
          pricing_version: string
          request_fingerprint: string
          retrieval_config: Json
          source_version_ids: string[]
          workspace_id: string
        }
        Update: {
          candidate_pair_count?: number
          chunk_count?: number
          comparison_version_ids?: string[]
          created_at?: string
          execution_manifest?: Json | null
          expires_at?: string
          fingerprint_version?: string | null
          fixed_cost?: number
          id?: string
          initiator_id?: string
          pricing_version?: string
          request_fingerprint?: string
          retrieval_config?: Json
          source_version_ids?: string[]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analysis_estimates_initiator_id_workspace_id_fkey"
            columns: ["initiator_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analysis_estimates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: Database["public"]["Enums"]["review_audit_action"]
          actor_id: string
          entity_id: string
          entity_type: Database["public"]["Enums"]["review_audit_entity_type"]
          id: string
          metadata: Json
          occurred_at: string
          workspace_id: string
        }
        Insert: {
          action: Database["public"]["Enums"]["review_audit_action"]
          actor_id: string
          entity_id: string
          entity_type: Database["public"]["Enums"]["review_audit_entity_type"]
          id: string
          metadata?: Json
          occurred_at?: string
          workspace_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["review_audit_action"]
          actor_id?: string
          entity_id?: string
          entity_type?: Database["public"]["Enums"]["review_audit_entity_type"]
          id?: string
          metadata?: Json
          occurred_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_actor_id_workspace_id_fkey"
            columns: ["actor_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "audit_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      correction_approval_contributions: {
        Row: {
          approval_id: string
          approved_at: string
          contributor_id: string
          document_id: string
          own_item_count: number
          workspace_id: string
        }
        Insert: {
          approval_id: string
          approved_at?: string
          contributor_id: string
          document_id: string
          own_item_count: number
          workspace_id: string
        }
        Update: {
          approval_id?: string
          approved_at?: string
          contributor_id?: string
          document_id?: string
          own_item_count?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_approval_contribut_approval_id_document_id_work_fkey"
            columns: ["approval_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_candidate_decisions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_approval_contributi_contributor_id_workspace_id_fkey"
            columns: ["contributor_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_approval_contributions_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_approval_contributions_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "eligible_analysis_documents"
            referencedColumns: ["document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_approval_contributions_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "repository_documents"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      correction_candidate_decisions: {
        Row: {
          actor_id: string
          candidate_id: string
          created_at: string
          document_id: string
          id: string
          outcome: Database["public"]["Enums"]["correction_decision_outcome"]
          private_reason: string | null
          retention: string | null
          round_id: string
          workspace_id: string
        }
        Insert: {
          actor_id: string
          candidate_id: string
          created_at?: string
          document_id: string
          id?: string
          outcome: Database["public"]["Enums"]["correction_decision_outcome"]
          private_reason?: string | null
          retention?: string | null
          round_id: string
          workspace_id: string
        }
        Update: {
          actor_id?: string
          candidate_id?: string
          created_at?: string
          document_id?: string
          id?: string
          outcome?: Database["public"]["Enums"]["correction_decision_outcome"]
          private_reason?: string | null
          retention?: string | null
          round_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_candidate_decision_candidate_id_round_id_docume_fkey"
            columns: ["candidate_id", "round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_candidates"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidate_decisions_actor_id_workspace_id_fkey"
            columns: ["actor_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      correction_candidate_items: {
        Row: {
          candidate_id: string
          created_at: string
          document_id: string
          item_revision: number
          round_id: string
          round_item_id: string
          submission_id: string
          workspace_id: string
        }
        Insert: {
          candidate_id: string
          created_at?: string
          document_id: string
          item_revision: number
          round_id: string
          round_item_id: string
          submission_id: string
          workspace_id: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          document_id?: string
          item_revision?: number
          round_id?: string
          round_item_id?: string
          submission_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_candidate_items_candidate_id_round_id_document__fkey"
            columns: ["candidate_id", "round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_candidates"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidate_items_round_item_id_round_id_document_fkey"
            columns: [
              "round_item_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_round_items"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidate_items_submission_id_round_item_id_rou_fkey"
            columns: [
              "submission_id",
              "round_item_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_submission_items"
            referencedColumns: [
              "submission_id",
              "round_item_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
          },
        ]
      }
      correction_candidates: {
        Row: {
          base_version_id: string
          coverage_revision: number
          created_at: string
          document_id: string
          id: string
          idempotency_key: string
          revision: number
          round_id: string
          selected_by: string
          selection_kind: Database["public"]["Enums"]["correction_selection_kind"]
          source_submission_id: string | null
          status: Database["public"]["Enums"]["correction_candidate_status"]
          updated_at: string
          version_id: string
          workspace_id: string
        }
        Insert: {
          base_version_id: string
          coverage_revision?: number
          created_at?: string
          document_id: string
          id?: string
          idempotency_key: string
          revision?: number
          round_id: string
          selected_by: string
          selection_kind: Database["public"]["Enums"]["correction_selection_kind"]
          source_submission_id?: string | null
          status?: Database["public"]["Enums"]["correction_candidate_status"]
          updated_at?: string
          version_id: string
          workspace_id: string
        }
        Update: {
          base_version_id?: string
          coverage_revision?: number
          created_at?: string
          document_id?: string
          id?: string
          idempotency_key?: string
          revision?: number
          round_id?: string
          selected_by?: string
          selection_kind?: Database["public"]["Enums"]["correction_selection_kind"]
          source_submission_id?: string | null
          status?: Database["public"]["Enums"]["correction_candidate_status"]
          updated_at?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_candidates_base_version_id_document_id_workspac_fkey"
            columns: ["base_version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidates_round_id_document_id_workspace_id_fkey"
            columns: ["round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_rounds"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidates_selected_by_workspace_id_fkey"
            columns: ["selected_by", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidates_source_submission_id_round_id_docume_fkey"
            columns: [
              "source_submission_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_submissions"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_candidates_version_id_document_id_workspace_id_fkey"
            columns: ["version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      correction_return_items: {
        Row: {
          created_at: string
          document_id: string
          previous_submission_id: string
          reason: string
          recipient_id: string
          return_id: string
          round_id: string
          round_item_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          document_id: string
          previous_submission_id: string
          reason: string
          recipient_id: string
          return_id: string
          round_id: string
          round_item_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          document_id?: string
          previous_submission_id?: string
          reason?: string
          recipient_id?: string
          return_id?: string
          round_id?: string
          round_item_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_return_items_previous_submission_id_round_id_do_fkey"
            columns: [
              "previous_submission_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_submissions"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_return_items_recipient_id_workspace_id_fkey"
            columns: ["recipient_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_return_items_return_id_round_id_document_id_wor_fkey"
            columns: ["return_id", "round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_returns"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_return_items_round_item_id_round_id_document_id_fkey"
            columns: [
              "round_item_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_round_items"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
        ]
      }
      correction_returns: {
        Row: {
          actor_id: string
          candidate_id: string | null
          created_at: string
          document_id: string
          id: string
          idempotency_key: string
          round_id: string
          workspace_id: string
        }
        Insert: {
          actor_id: string
          candidate_id?: string | null
          created_at?: string
          document_id: string
          id?: string
          idempotency_key: string
          round_id: string
          workspace_id: string
        }
        Update: {
          actor_id?: string
          candidate_id?: string | null
          created_at?: string
          document_id?: string
          id?: string
          idempotency_key?: string
          round_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_returns_actor_id_workspace_id_fkey"
            columns: ["actor_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_returns_candidate_id_round_id_document_id_works_fkey"
            columns: ["candidate_id", "round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_candidates"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_returns_round_id_document_id_workspace_id_fkey"
            columns: ["round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_rounds"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      correction_round_items: {
        Row: {
          assignee_id: string | null
          coverage_revision: number
          created_at: string
          current_submission_id: string | null
          document_id: string
          finding_id: string
          id: string
          initial_assignee_id: string | null
          opened_assignee_id: string | null
          revision: number
          round_id: string
          workspace_id: string
        }
        Insert: {
          assignee_id?: string | null
          coverage_revision?: number
          created_at?: string
          current_submission_id?: string | null
          document_id: string
          finding_id: string
          id?: string
          initial_assignee_id?: string | null
          opened_assignee_id?: string | null
          revision?: number
          round_id: string
          workspace_id: string
        }
        Update: {
          assignee_id?: string | null
          coverage_revision?: number
          created_at?: string
          current_submission_id?: string | null
          document_id?: string
          finding_id?: string
          id?: string
          initial_assignee_id?: string | null
          opened_assignee_id?: string | null
          revision?: number
          round_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_round_items_assignee_id_workspace_id_fkey"
            columns: ["assignee_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_round_items_current_submission_fk"
            columns: [
              "current_submission_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_submissions"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_round_items_finding_id_workspace_id_fkey"
            columns: ["finding_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_findings"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_round_items_finding_id_workspace_id_fkey"
            columns: ["finding_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "findings"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_round_items_initial_assignee_id_workspace_id_fkey"
            columns: ["initial_assignee_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_round_items_opened_assignee_workspace_fkey"
            columns: ["opened_assignee_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_round_items_round_id_document_id_workspace_id_fkey"
            columns: ["round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_rounds"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      correction_rounds: {
        Row: {
          active_candidate_id: string | null
          base_version_id: string
          coverage_revision: number
          created_at: string
          created_by: string
          document_id: string
          id: string
          mode: Database["public"]["Enums"]["correction_round_mode"]
          opened_at: string | null
          revision: number
          status: Database["public"]["Enums"]["correction_round_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          active_candidate_id?: string | null
          base_version_id: string
          coverage_revision?: number
          created_at?: string
          created_by: string
          document_id: string
          id?: string
          mode: Database["public"]["Enums"]["correction_round_mode"]
          opened_at?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["correction_round_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          active_candidate_id?: string | null
          base_version_id?: string
          coverage_revision?: number
          created_at?: string
          created_by?: string
          document_id?: string
          id?: string
          mode?: Database["public"]["Enums"]["correction_round_mode"]
          opened_at?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["correction_round_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_rounds_active_candidate_fk"
            columns: [
              "active_candidate_id",
              "id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_candidates"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_rounds_base_version_id_document_id_workspace_id_fkey"
            columns: ["base_version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_rounds_created_by_workspace_id_fkey"
            columns: ["created_by", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_rounds_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_rounds_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "eligible_analysis_documents"
            referencedColumns: ["document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_rounds_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "repository_documents"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_rounds_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      correction_submission_items: {
        Row: {
          assignee_at_submit_id: string
          created_at: string
          document_id: string
          expected_revision: number
          round_id: string
          round_item_id: string
          submission_id: string
          workspace_id: string
        }
        Insert: {
          assignee_at_submit_id: string
          created_at?: string
          document_id: string
          expected_revision: number
          round_id: string
          round_item_id: string
          submission_id: string
          workspace_id: string
        }
        Update: {
          assignee_at_submit_id?: string
          created_at?: string
          document_id?: string
          expected_revision?: number
          round_id?: string
          round_item_id?: string
          submission_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_submission_items_assignee_at_submit_id_workspac_fkey"
            columns: ["assignee_at_submit_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_submission_items_round_item_id_round_id_documen_fkey"
            columns: [
              "round_item_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_round_items"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_submission_items_submission_id_round_id_documen_fkey"
            columns: [
              "submission_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_submissions"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
        ]
      }
      correction_submissions: {
        Row: {
          base_version_id: string
          confirmed_at: string | null
          created_at: string
          document_id: string
          expires_at: string
          id: string
          idempotency_key: string
          previous_submission_id: string | null
          request_fingerprint: string
          reserved_at: string
          round_id: string
          state: Database["public"]["Enums"]["correction_submission_state"]
          submitter_id: string
          version_id: string
          workspace_id: string
        }
        Insert: {
          base_version_id: string
          confirmed_at?: string | null
          created_at?: string
          document_id: string
          expires_at?: string
          id?: string
          idempotency_key: string
          previous_submission_id?: string | null
          request_fingerprint: string
          reserved_at?: string
          round_id: string
          state?: Database["public"]["Enums"]["correction_submission_state"]
          submitter_id: string
          version_id: string
          workspace_id: string
        }
        Update: {
          base_version_id?: string
          confirmed_at?: string | null
          created_at?: string
          document_id?: string
          expires_at?: string
          id?: string
          idempotency_key?: string
          previous_submission_id?: string | null
          request_fingerprint?: string
          reserved_at?: string
          round_id?: string
          state?: Database["public"]["Enums"]["correction_submission_state"]
          submitter_id?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "correction_submissions_base_version_id_document_id_workspa_fkey"
            columns: ["base_version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_submissions_previous_submission_id_round_id_doc_fkey"
            columns: [
              "previous_submission_id",
              "round_id",
              "document_id",
              "workspace_id",
            ]
            isOneToOne: false
            referencedRelation: "correction_submissions"
            referencedColumns: ["id", "round_id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_submissions_round_id_document_id_workspace_id_fkey"
            columns: ["round_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "correction_rounds"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_submissions_submitter_id_workspace_id_fkey"
            columns: ["submitter_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "correction_submissions_version_id_document_id_workspace_id_fkey"
            columns: ["version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      credit_ledger: {
        Row: {
          amount: number
          analysis_id: string | null
          created_at: string
          event_type: Database["public"]["Enums"]["credit_event_type"]
          id: string
          workspace_id: string
        }
        Insert: {
          amount: number
          analysis_id?: string | null
          created_at?: string
          event_type: Database["public"]["Enums"]["credit_event_type"]
          id?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          analysis_id?: string | null
          created_at?: string
          event_type?: Database["public"]["Enums"]["credit_event_type"]
          id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "credit_ledger_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "credit_ledger_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      document_chunks: {
        Row: {
          chunk_index: number
          created_at: string
          embedding: string
          id: string
          page_number: number | null
          section_heading: string | null
          text_content: string
          version_id: string
          workspace_id: string
        }
        Insert: {
          chunk_index: number
          created_at?: string
          embedding: string
          id?: string
          page_number?: number | null
          section_heading?: string | null
          text_content: string
          version_id: string
          workspace_id: string
        }
        Update: {
          chunk_index?: number
          created_at?: string
          embedding?: string
          id?: string
          page_number?: number | null
          section_heading?: string | null
          text_content?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_chunks_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      document_upload_attempts: {
        Row: {
          cleanup_checked_at: string | null
          cleanup_status: Database["public"]["Enums"]["upload_cleanup_status"]
          created_at: string
          id: string
          retired_at: string | null
          storage_path: string
          version_id: string
          workspace_id: string
        }
        Insert: {
          cleanup_checked_at?: string | null
          cleanup_status?: Database["public"]["Enums"]["upload_cleanup_status"]
          created_at?: string
          id: string
          retired_at?: string | null
          storage_path: string
          version_id: string
          workspace_id: string
        }
        Update: {
          cleanup_checked_at?: string | null
          cleanup_status?: Database["public"]["Enums"]["upload_cleanup_status"]
          created_at?: string
          id?: string
          retired_at?: string | null
          storage_path?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_upload_attempts_version_id_workspace_id_fkey"
            columns: ["version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      document_versions: {
        Row: {
          analysis_status: Database["public"]["Enums"]["analysis_status"]
          created_at: string
          current_upload_attempt_id: string | null
          document_id: string
          expected_sha256: string | null
          hash_source: Database["public"]["Enums"]["upload_hash_source"] | null
          id: string
          idempotency_key: string | null
          processing_lease_expires_at: string | null
          processing_operation_id: string | null
          processing_queued: boolean
          processing_started_at: string | null
          processing_status: Database["public"]["Enums"]["processing_status"]
          reference_set_at: string | null
          reference_set_by: string | null
          request_fingerprint: string | null
          size_bytes: number | null
          storage_path: string
          updated_at: string
          upload_confirmed_at: string | null
          upload_initiator_id: string | null
          upload_lease_expires_at: string | null
          upload_operation_id: string | null
          upload_state: Database["public"]["Enums"]["upload_state"] | null
          version_number: number
          version_status: Database["public"]["Enums"]["version_status"] | null
          workflow_kind: string
          workspace_id: string
        }
        Insert: {
          analysis_status?: Database["public"]["Enums"]["analysis_status"]
          created_at?: string
          current_upload_attempt_id?: string | null
          document_id: string
          expected_sha256?: string | null
          hash_source?: Database["public"]["Enums"]["upload_hash_source"] | null
          id?: string
          idempotency_key?: string | null
          processing_lease_expires_at?: string | null
          processing_operation_id?: string | null
          processing_queued?: boolean
          processing_started_at?: string | null
          processing_status?: Database["public"]["Enums"]["processing_status"]
          reference_set_at?: string | null
          reference_set_by?: string | null
          request_fingerprint?: string | null
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          upload_confirmed_at?: string | null
          upload_initiator_id?: string | null
          upload_lease_expires_at?: string | null
          upload_operation_id?: string | null
          upload_state?: Database["public"]["Enums"]["upload_state"] | null
          version_number: number
          version_status?: Database["public"]["Enums"]["version_status"] | null
          workflow_kind?: string
          workspace_id?: string
        }
        Update: {
          analysis_status?: Database["public"]["Enums"]["analysis_status"]
          created_at?: string
          current_upload_attempt_id?: string | null
          document_id?: string
          expected_sha256?: string | null
          hash_source?: Database["public"]["Enums"]["upload_hash_source"] | null
          id?: string
          idempotency_key?: string | null
          processing_lease_expires_at?: string | null
          processing_operation_id?: string | null
          processing_queued?: boolean
          processing_started_at?: string | null
          processing_status?: Database["public"]["Enums"]["processing_status"]
          reference_set_at?: string | null
          reference_set_by?: string | null
          request_fingerprint?: string | null
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          upload_confirmed_at?: string | null
          upload_initiator_id?: string | null
          upload_lease_expires_at?: string | null
          upload_operation_id?: string | null
          upload_state?: Database["public"]["Enums"]["upload_state"] | null
          version_number?: number
          version_status?: Database["public"]["Enums"]["version_status"] | null
          workflow_kind?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_versions_current_upload_attempt_fk"
            columns: ["current_upload_attempt_id", "id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_upload_attempts"
            referencedColumns: ["id", "version_id", "workspace_id"]
          },
          {
            foreignKeyName: "document_versions_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "document_versions_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "eligible_analysis_documents"
            referencedColumns: ["document_id", "workspace_id"]
          },
          {
            foreignKeyName: "document_versions_document_id_workspace_id_fkey"
            columns: ["document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "repository_documents"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "document_versions_reference_set_by_workspace_fk"
            columns: ["reference_set_by", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "document_versions_upload_initiator_workspace_fk"
            columns: ["upload_initiator_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      documents: {
        Row: {
          active_version_id: string | null
          category: Database["public"]["Enums"]["document_category"]
          created_at: string
          id: string
          name: string
          owner_id: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          active_version_id?: string | null
          category: Database["public"]["Enums"]["document_category"]
          created_at?: string
          id?: string
          name: string
          owner_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Update: {
          active_version_id?: string | null
          category?: Database["public"]["Enums"]["document_category"]
          created_at?: string
          id?: string
          name?: string
          owner_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_active_version_fk"
            columns: ["active_version_id", "id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_owner_id_workspace_id_fkey"
            columns: ["owner_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      finding_evidence: {
        Row: {
          analysis_id: string
          chunk_id: string
          document_id: string
          finding_id: string
          id: string
          page_number: number | null
          section: string | null
          section_heading: string | null
          snapshot: string
          version_id: string
          workspace_id: string
        }
        Insert: {
          analysis_id: string
          chunk_id: string
          document_id: string
          finding_id: string
          id?: string
          page_number?: number | null
          section?: string | null
          section_heading?: string | null
          snapshot: string
          version_id: string
          workspace_id: string
        }
        Update: {
          analysis_id?: string
          chunk_id?: string
          document_id?: string
          finding_id?: string
          id?: string
          page_number?: number | null
          section?: string | null
          section_heading?: string | null
          snapshot?: string
          version_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "finding_evidence_chunk_id_version_id_workspace_id_fkey"
            columns: ["chunk_id", "version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_chunks"
            referencedColumns: ["id", "version_id", "workspace_id"]
          },
          {
            foreignKeyName: "finding_evidence_finding_id_analysis_id_workspace_id_fkey"
            columns: ["finding_id", "analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_findings"
            referencedColumns: ["id", "analysis_id", "workspace_id"]
          },
          {
            foreignKeyName: "finding_evidence_finding_id_analysis_id_workspace_id_fkey"
            columns: ["finding_id", "analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "findings"
            referencedColumns: ["id", "analysis_id", "workspace_id"]
          },
          {
            foreignKeyName: "finding_evidence_version_id_document_id_workspace_id_fkey"
            columns: ["version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      findings: {
        Row: {
          analysis_id: string
          assignee_id: string | null
          confidence: number
          created_at: string
          explanation: string
          fingerprint: string
          id: string
          review_revision: number
          severity_current: Database["public"]["Enums"]["finding_severity"]
          severity_original: Database["public"]["Enums"]["finding_severity"]
          status: Database["public"]["Enums"]["finding_status"]
          type: Database["public"]["Enums"]["finding_type"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          analysis_id: string
          assignee_id?: string | null
          confidence: number
          created_at?: string
          explanation: string
          fingerprint: string
          id?: string
          review_revision?: number
          severity_current: Database["public"]["Enums"]["finding_severity"]
          severity_original: Database["public"]["Enums"]["finding_severity"]
          status?: Database["public"]["Enums"]["finding_status"]
          type: Database["public"]["Enums"]["finding_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          analysis_id?: string
          assignee_id?: string | null
          confidence?: number
          created_at?: string
          explanation?: string
          fingerprint?: string
          id?: string
          review_revision?: number
          severity_current?: Database["public"]["Enums"]["finding_severity"]
          severity_original?: Database["public"]["Enums"]["finding_severity"]
          status?: Database["public"]["Enums"]["finding_status"]
          type?: Database["public"]["Enums"]["finding_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "findings_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "findings_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "findings_assignee_id_workspace_id_fkey"
            columns: ["assignee_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      notification_events: {
        Row: {
          analysis_id: string | null
          attempt_count: number
          created_at: string
          error_code: string | null
          id: string
          lease_expires_at: string | null
          next_attempt_at: string | null
          operation_id: string | null
          recipient_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          type: Database["public"]["Enums"]["notification_type"] | null
          workflow_event_id: string | null
          workflow_type:
            | Database["public"]["Enums"]["workflow_notification_type"]
            | null
          workspace_id: string
        }
        Insert: {
          analysis_id?: string | null
          attempt_count?: number
          created_at?: string
          error_code?: string | null
          id?: string
          lease_expires_at?: string | null
          next_attempt_at?: string | null
          operation_id?: string | null
          recipient_id: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          type?: Database["public"]["Enums"]["notification_type"] | null
          workflow_event_id?: string | null
          workflow_type?:
            | Database["public"]["Enums"]["workflow_notification_type"]
            | null
          workspace_id: string
        }
        Update: {
          analysis_id?: string | null
          attempt_count?: number
          created_at?: string
          error_code?: string | null
          id?: string
          lease_expires_at?: string | null
          next_attempt_at?: string | null
          operation_id?: string | null
          recipient_id?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          type?: Database["public"]["Enums"]["notification_type"] | null
          workflow_event_id?: string | null
          workflow_type?:
            | Database["public"]["Enums"]["workflow_notification_type"]
            | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "notification_events_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "notification_events_recipient_id_workspace_id_fkey"
            columns: ["recipient_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "notification_events_workflow_event_workspace_fkey"
            columns: ["workflow_event_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "audit_events"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["workspace_role"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      analysis_finding_evidence: {
        Row: {
          analysis_id: string | null
          chunk_id: string | null
          document_id: string | null
          finding_id: string | null
          id: string | null
          page_number: number | null
          section: string | null
          section_heading: string | null
          snapshot: string | null
          version_id: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finding_evidence_chunk_id_version_id_workspace_id_fkey"
            columns: ["chunk_id", "version_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_chunks"
            referencedColumns: ["id", "version_id", "workspace_id"]
          },
          {
            foreignKeyName: "finding_evidence_finding_id_analysis_id_workspace_id_fkey"
            columns: ["finding_id", "analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_findings"
            referencedColumns: ["id", "analysis_id", "workspace_id"]
          },
          {
            foreignKeyName: "finding_evidence_finding_id_analysis_id_workspace_id_fkey"
            columns: ["finding_id", "analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "findings"
            referencedColumns: ["id", "analysis_id", "workspace_id"]
          },
          {
            foreignKeyName: "finding_evidence_version_id_document_id_workspace_id_fkey"
            columns: ["version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      analysis_findings: {
        Row: {
          analysis_id: string | null
          assignee_full_name: string | null
          assignee_id: string | null
          created_at: string | null
          explanation: string | null
          id: string | null
          review_revision: number | null
          severity_current:
            | Database["public"]["Enums"]["finding_severity"]
            | null
          severity_original:
            | Database["public"]["Enums"]["finding_severity"]
            | null
          status: Database["public"]["Enums"]["finding_status"] | null
          type: Database["public"]["Enums"]["finding_type"] | null
          updated_at: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "findings_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "findings_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "findings_assignee_id_workspace_id_fkey"
            columns: ["assignee_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
        ]
      }
      analysis_runs: {
        Row: {
          created_at: string | null
          finished_at: string | null
          fixed_cost: number | null
          id: string | null
          initiator_full_name: string | null
          initiator_id: string | null
          public_error_code: string | null
          retry_of_analysis_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["analysis_job_status"] | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analyses_initiator_id_workspace_id_fkey"
            columns: ["initiator_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analyses_retry_of_analysis_id_workspace_id_fkey"
            columns: ["retry_of_analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analyses_retry_of_analysis_id_workspace_id_fkey"
            columns: ["retry_of_analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analyses_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      analysis_scope: {
        Row: {
          analysis_id: string | null
          document_category:
            | Database["public"]["Enums"]["document_category"]
            | null
          document_id: string | null
          document_name: string | null
          owner_full_name: string | null
          owner_id: string | null
          role: Database["public"]["Enums"]["analysis_scope_role"] | null
          version_id: string | null
          version_number: number | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analysis_documents_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analyses"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analysis_documents_analysis_id_workspace_id_fkey"
            columns: ["analysis_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "analysis_documents_version_id_document_id_workspace_id_fkey"
            columns: ["version_id", "document_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
        ]
      }
      correction_candidate_queue: {
        Row: {
          candidate_id: string | null
          candidate_revision: number | null
          candidate_status:
            | Database["public"]["Enums"]["correction_candidate_status"]
            | null
          document_id: string | null
          last_activity_at: string | null
          round_id: string | null
          round_revision: number | null
          round_status:
            | Database["public"]["Enums"]["correction_round_status"]
            | null
          selection_kind:
            | Database["public"]["Enums"]["correction_selection_kind"]
            | null
          version_id: string | null
          version_processing_status:
            | Database["public"]["Enums"]["processing_status"]
            | null
          version_version_status:
            | Database["public"]["Enums"]["version_status"]
            | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "correction_rounds_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      eligible_analysis_documents: {
        Row: {
          analysis_status: Database["public"]["Enums"]["analysis_status"] | null
          category: Database["public"]["Enums"]["document_category"] | null
          created_at: string | null
          document_id: string | null
          name: string | null
          owner_full_name: string | null
          owner_id: string | null
          owner_profile_id: string | null
          version_id: string | null
          version_number: number | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_owner_id_workspace_id_fkey"
            columns: ["owner_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      repository_documents: {
        Row: {
          active_version_id: string | null
          category: Database["public"]["Enums"]["document_category"] | null
          created_at: string | null
          id: string | null
          latest_analysis_status:
            | Database["public"]["Enums"]["analysis_status"]
            | null
          latest_processing_lease_expires_at: string | null
          latest_processing_queued: boolean | null
          latest_processing_started_at: string | null
          latest_processing_status:
            | Database["public"]["Enums"]["processing_status"]
            | null
          latest_upload_state:
            | Database["public"]["Enums"]["upload_state"]
            | null
          latest_version_id: string | null
          latest_version_number: number | null
          latest_version_status:
            | Database["public"]["Enums"]["version_status"]
            | null
          name: string | null
          owner_full_name: string | null
          owner_id: string | null
          owner_profile_id: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_active_version_fk"
            columns: ["active_version_id", "id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id", "document_id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_owner_id_workspace_id_fkey"
            columns: ["owner_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      authorize_upload_resume_reference: {
        Args: {
          p_expected_sha256: string
          p_size_bytes: number
          p_user_id: string
          p_version_id: string
        }
        Returns: {
          authorized: boolean
        }[]
      }
      bind_legacy_upload_reference: {
        Args: {
          p_expected_sha256: string
          p_size_bytes: number
          p_user_id: string
          p_version_id: string
        }
        Returns: {
          attempt_id: string
          can_open: boolean
          can_recover: boolean
          can_resume: boolean
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      bootstrap_workspace: {
        Args: { full_name: string; workspace_name: string }
        Returns: string
      }
      claim_analysis: {
        Args: { p_analysis_id?: string }
        Returns: {
          attempt_count: number
          id: string
          initiator_id: string
          lease_expires_at: string
          next_attempt_at: string
          operation_id: string
          workspace_id: string
        }[]
      }
      claim_correction_verification: {
        Args: {
          p_submission_id: string
          p_user_id: string
          p_workspace_id: string
        }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          canonical_path: string
          expected_sha256: string
          expected_size_bytes: number
          operation_id: string
          submission_id: string
          temporary_path: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      claim_ingestion_job: {
        Args: never
        Returns: {
          operation_id: string
          started_at: string
          version_id: string
          workspace_id: string
        }[]
      }
      claim_notification_alert: { Args: { p_event_id: string }; Returns: Json }
      claim_notification_event: {
        Args: { p_event_id: string }
        Returns: {
          analysis_id: string | null
          attempt_count: number
          created_at: string
          error_code: string | null
          id: string
          lease_expires_at: string | null
          next_attempt_at: string | null
          operation_id: string | null
          recipient_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          type: Database["public"]["Enums"]["notification_type"] | null
          workflow_event_id: string | null
          workflow_type:
            | Database["public"]["Enums"]["workflow_notification_type"]
            | null
          workspace_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_upload_recovery: {
        Args: { p_user_id: string; p_version_id: string }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          canonical_path: string
          expected_sha256: string
          expected_size_bytes: number
          operation_id: string
          temporary_path: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
          workspace_id: string
        }[]
      }
      claim_upload_verification: {
        Args: { p_attempt_id: string; p_user_id: string; p_version_id: string }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          canonical_path: string
          expected_sha256: string
          expected_size_bytes: number
          operation_id: string
          temporary_path: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
          workspace_id: string
        }[]
      }
      complete_analysis: {
        Args: { p_analysis_id: string; p_operation_id: string }
        Returns: undefined
      }
      configure_analysis_recovery: {
        Args: { p_enabled: boolean }
        Returns: undefined
      }
      configure_notifications_dispatch: {
        Args: { p_enabled: boolean }
        Returns: undefined
      }
      confirm_notification_alert: {
        Args: { p_event_id: string; p_operation_id: string }
        Returns: boolean
      }
      confirm_notification_sent: {
        Args: {
          p_event_id: string
          p_operation_id: string
          p_provider_message_id: string
        }
        Returns: boolean
      }
      create_analysis_estimate: {
        Args: {
          p_actor_id: string
          p_comparison_version_ids: string[]
          p_manifest: Json
          p_source_version_ids: string[]
        }
        Returns: {
          comparison_version_ids: string[]
          estimate_ref: string
          expires_at: string
          fixed_cost: number
          source_version_ids: string[]
        }[]
      }
      enqueue_ingestion_job: {
        Args: {
          p_retry?: boolean
          p_version_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      expire_stale_correction_reservations: {
        Args: { p_limit?: number }
        Returns: {
          outcome: string
          submission_id: string
        }[]
      }
      fail_analysis: {
        Args: {
          p_analysis_id: string
          p_error_code: Database["public"]["Enums"]["analysis_failure_code"]
          p_operation_id: string
          p_retryable: boolean
        }
        Returns: string
      }
      fail_ingestion_job: {
        Args: {
          p_operation_id: string
          p_retryable: boolean
          p_version_id: string
        }
        Returns: string
      }
      finalize_analysis_success: {
        Args: {
          p_analysis_id: string
          p_operation_id: string
          p_reported_findings_count: number
        }
        Returns: undefined
      }
      finish_correction_verification: {
        Args: {
          p_operation_id: string
          p_result: Database["public"]["Enums"]["upload_state"]
          p_submission_id: string
          p_user_id: string
          p_workspace_id: string
        }
        Returns: {
          round_coverage_revision: number
          submission_id: string
          submission_state: Database["public"]["Enums"]["correction_submission_state"]
          version_id: string
          version_upload_state: Database["public"]["Enums"]["upload_state"]
        }[]
      }
      finish_processing: {
        Args: { p_chunks: Json; p_operation_id: string; p_version_id: string }
        Returns: undefined
      }
      finish_upload_recovery: {
        Args: {
          p_attempt_id: string
          p_object_absent: boolean
          p_operation_id: string
          p_user_id: string
          p_version_id: string
        }
        Returns: {
          attempt_id: string
          can_open: boolean
          can_recover: boolean
          can_resume: boolean
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      finish_upload_verification: {
        Args: {
          p_attempt_id: string
          p_operation_id: string
          p_result: Database["public"]["Enums"]["upload_state"]
          p_user_id: string
          p_version_id: string
        }
        Returns: {
          attempt_id: string
          can_open: boolean
          can_recover: boolean
          can_resume: boolean
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      get_confirmed_document_path: {
        Args: { p_user_id: string; p_version_id: string }
        Returns: string
      }
      get_credit_snapshot: { Args: never; Returns: Json }
      get_document_upload_state: {
        Args: { p_user_id: string; p_version_id: string }
        Returns: {
          attempt_id: string
          can_open: boolean
          can_recover: boolean
          can_resume: boolean
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      get_notification_context: {
        Args: { p_event_id: string; p_operation_id: string }
        Returns: Json
      }
      get_upload_resume_target: {
        Args: { p_user_id: string; p_version_id: string }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          storage_path: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      heartbeat_ingestion_job: {
        Args: { p_operation_id: string; p_version_id: string }
        Returns: boolean
      }
      invalidate_review_candidate: {
        Args: {
          p_actor_id: string
          p_reason?: string
          p_round_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      list_credit_ledger: {
        Args: { p_page?: number; p_page_size?: number }
        Returns: Json
      }
      list_notification_alerts: {
        Args: { p_limit?: number }
        Returns: {
          event_id: string
        }[]
      }
      list_notification_candidates: {
        Args: { p_limit?: number }
        Returns: {
          event_id: string
          recover_expired: boolean
        }[]
      }
      mark_upload_attempt_cleanup: {
        Args: {
          p_attempt_id: string
          p_object_absent: boolean
          p_version_id: string
        }
        Returns: boolean
      }
      notifications_dispatch_enabled: { Args: never; Returns: boolean }
      persist_analysis_batch: {
        Args: {
          p_analysis_id: string
          p_checkpoint: Json
          p_expected_processed_pairs: number
          p_findings: Json
          p_has_more: boolean
          p_operation_id: string
        }
        Returns: boolean
      }
      prepare_notification_delivery: {
        Args: {
          p_event_id: string
          p_operation_id: string
          p_request_json: string
        }
        Returns: Json
      }
      read_analysis_pair_batch: {
        Args: {
          p_after_high: string
          p_after_low: string
          p_analysis_id: string
          p_limit: number
          p_operation_id: string
        }
        Returns: {
          comparison_chunk_id: string
          comparison_document_id: string
          comparison_text: string
          comparison_version_id: string
          pair_high_id: string
          pair_low_id: string
          similarity: number
          source_chunk_id: string
          source_document_id: string
          source_text: string
          source_version_id: string
        }[]
      }
      read_analysis_retrieval_summary: {
        Args: { p_analysis_id: string; p_operation_id: string }
        Returns: {
          candidate_pair_count: number
          chunk_count: number
          chunks_revision: string
          fixed_cost: number
          request_fingerprint: string
        }[]
      }
      reconcile_legacy_upload: {
        Args: {
          p_observation: string
          p_observed_sha256: string
          p_observed_size_bytes: number
          p_user_id: string
          p_version_id: string
        }
        Returns: {
          attempt_id: string
          outcome: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      record_notification_failure: {
        Args: {
          p_error_code: string
          p_event_id: string
          p_operation_id: string
          p_retry_after_seconds?: number
        }
        Returns: string
      }
      recover_notification_event: {
        Args: { p_event_id: string }
        Returns: string
      }
      renew_analysis_lease:
        | {
            Args: {
              p_analysis_id: string
              p_checkpoint: Json
              p_operation_id: string
            }
            Returns: {
              lease_expires_at: string
            }[]
          }
        | {
            Args: {
              p_analysis_id: string
              p_checkpoint: Json
              p_expected_processed_pairs: number
              p_operation_id: string
            }
            Returns: {
              lease_expires_at: string
            }[]
          }
      reserve_correction_upload: {
        Args: {
          p_base_version_id: string
          p_document_id: string
          p_expected_revisions: number[]
          p_expected_sha256: string
          p_extension: string
          p_finding_ids: string[]
          p_idempotency_key: string
          p_request_fingerprint: string
          p_round_id: string
          p_size_bytes: number
          p_user_id: string
          p_workspace_id: string
        }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          expires_at: string
          storage_path: string
          submission_id: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      reserve_document: {
        Args: {
          p_category: Database["public"]["Enums"]["document_category"]
          p_document_id: string
          p_extension: string
          p_name: string
          p_owner_id: string
          p_size_bytes: number
          p_version_id: string
        }
        Returns: string
      }
      reserve_document_upload: {
        Args: {
          p_category: Database["public"]["Enums"]["document_category"]
          p_expected_sha256: string
          p_extension: string
          p_idempotency_key: string
          p_name: string
          p_owner_id: string
          p_request_fingerprint: string
          p_size_bytes: number
          p_user_id: string
        }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          document_id: string
          storage_path: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      resume_correction_upload: {
        Args: {
          p_submission_id: string
          p_user_id: string
          p_workspace_id: string
        }
        Returns: {
          attempt_id: string
          canonical_mime_type: string
          canonical_path: string
          expected_sha256: string
          expected_size_bytes: number
          submission_id: string
          temporary_path: string
          upload_state: Database["public"]["Enums"]["upload_state"]
          version_id: string
        }[]
      }
      retrieve_candidate_pairs: {
        Args: {
          p_comparison_version_ids: string[]
          p_source_version_ids: string[]
          p_threshold: number
          p_top_k: number
          p_workspace_id: string
        }
        Returns: {
          comparison_chunk_id: string
          comparison_document_id: string
          comparison_text: string
          comparison_version_id: string
          similarity: number
          source_chunk_id: string
          source_document_id: string
          source_text: string
          source_version_id: string
        }[]
      }
      retry_analysis: {
        Args: {
          p_actor_id: string
          p_current_manifest: Json
          p_estimate_ref: string
          p_failed_analysis_id: string
          p_idempotency_key: string
        }
        Returns: {
          analysis_id: string
          retry_of_analysis_id: string
          status: Database["public"]["Enums"]["analysis_job_status"]
        }[]
      }
      retry_notification_alert: {
        Args: { p_event_id: string; p_operation_id: string }
        Returns: boolean
      }
      review_assign_finding: {
        Args: {
          p_actor_id: string
          p_assignee_id: string
          p_finding_id: string
          p_idempotency_key: string
          p_revision: number
        }
        Returns: Json
      }
      review_cancel_round: {
        Args: {
          p_actor_id: string
          p_idempotency_key: string
          p_reason: string
          p_revision: number
          p_round_id: string
        }
        Returns: Json
      }
      review_change_finding: {
        Args: {
          p_actor_id: string
          p_change: Json
          p_finding_id: string
          p_idempotency_key: string
          p_revision: number
        }
        Returns: Json
      }
      review_get_finding: {
        Args: { p_actor_id: string; p_finding_id: string }
        Returns: Json
      }
      review_get_round_draft: {
        Args: { p_actor_id: string; p_round_id: string }
        Returns: Json
      }
      review_get_round_processing_status: {
        Args: { p_actor_id: string; p_round_id: string }
        Returns: {
          candidate_id: string
          candidate_revision: number
          candidate_status: Database["public"]["Enums"]["correction_candidate_status"]
          document_id: string
          last_activity_at: string
          round_id: string
          round_revision: number
          round_status: Database["public"]["Enums"]["correction_round_status"]
          selection_kind: Database["public"]["Enums"]["correction_selection_kind"]
          version_id: string
          version_processing_status: Database["public"]["Enums"]["processing_status"]
          version_version_status: Database["public"]["Enums"]["version_status"]
          workspace_id: string
        }[]
      }
      review_list_assignees: {
        Args: { p_actor_id: string; p_page?: number; p_page_size?: number }
        Returns: Json
      }
      review_open_round: {
        Args: {
          p_actor_id: string
          p_idempotency_key: string
          p_revision: number
          p_round_id: string
        }
        Returns: Json
      }
      review_prepare_round: {
        Args: {
          p_actor_id: string
          p_document_id: string
          p_finding_ids: string[]
          p_idempotency_key: string
          p_mode: string
        }
        Returns: Json
      }
      review_update_round_draft: {
        Args: {
          p_actor_id: string
          p_finding_ids: string[]
          p_idempotency_key: string
          p_revision: number
          p_round_id: string
        }
        Returns: Json
      }
      run_analysis: {
        Args: {
          p_actor_id: string
          p_current_manifest: Json
          p_estimate_ref: string
          p_idempotency_key: string
        }
        Returns: {
          analysis_id: string
          status: Database["public"]["Enums"]["analysis_job_status"]
        }[]
      }
      yield_analysis_batch: {
        Args: {
          p_analysis_id: string
          p_checkpoint: Json
          p_expected_processed_pairs: number
          p_operation_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      analysis_failure_code:
        | "RETRIEVAL_FAILED"
        | "ESTIMATE_STALE"
        | "PROVIDER_UNAVAILABLE"
        | "INVALID_PROVIDER_OUTPUT"
        | "PERSISTENCE_FAILED"
        | "TIMEOUT"
        | "ATTEMPTS_EXHAUSTED"
        | "INTERNAL_ERROR"
      analysis_job_status: "queued" | "processing" | "completed" | "failed"
      analysis_scope_role: "source" | "comparison"
      analysis_status: "pending_reanalysis" | "analyzed"
      correction_candidate_status:
        | "reserved"
        | "selected"
        | "processing"
        | "failed"
        | "pending_approval"
        | "approved"
        | "rejected"
        | "invalidated"
      correction_decision_outcome: "approved" | "rejected" | "invalidated"
      correction_round_mode: "assigned_findings" | "administrative"
      correction_round_status:
        | "draft"
        | "collecting"
        | "consolidating"
        | "candidate_processing"
        | "candidate_failed"
        | "pending_approval"
        | "approved"
        | "cancelled"
      correction_selection_kind: "direct" | "consolidated"
      correction_submission_state:
        | "reserved"
        | "confirmed"
        | "expired"
        | "invalidated"
      credit_event_type: "Promotional" | "Reserved" | "Consumed" | "Released"
      document_category:
        | "SOP"
        | "Policy"
        | "Manual"
        | "QA Process"
        | "Security"
        | "Engineering Guideline"
        | "Other"
      finding_severity: "High" | "Medium" | "Low"
      finding_status:
        | "pending_review"
        | "confirmed"
        | "false_positive"
        | "update_planned"
        | "resolved"
      finding_type: "contradiction" | "obsolescence"
      notification_status: "pending" | "sent" | "failed"
      notification_type: "analysis_completed" | "analysis_failed"
      processing_status:
        | "uploaded"
        | "processing"
        | "ready"
        | "processing_failed"
      review_audit_action:
        | "finding_status_changed"
        | "finding_severity_changed"
        | "finding_assigned"
        | "correction_round_prepared"
        | "correction_round_opened"
        | "correction_round_cancelled"
        | "correction_submission_confirmed"
        | "correction_candidate_selected"
        | "correction_items_returned"
        | "correction_candidate_approved"
        | "correction_candidate_rejected"
        | "correction_candidate_invalidated"
        | "correction_round_draft_updated"
        | "correction_submission_expired"
      review_audit_entity_type:
        | "finding"
        | "correction_round"
        | "correction_submission"
        | "correction_candidate"
      upload_cleanup_status: "pending" | "absent" | "failed"
      upload_control_mode: "paused" | "active"
      upload_hash_source: "client_declared" | "legacy_reconciled"
      upload_state:
        | "pending"
        | "verifying"
        | "rejected"
        | "recovering"
        | "confirmed"
      version_status: "active" | "historical" | "pending_approval" | "rejected"
      workflow_notification_type:
        | "assignment"
        | "version_approved"
        | "version_rejected"
      workspace_role: "Admin" | "QA Lead" | "Member"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      analysis_failure_code: [
        "RETRIEVAL_FAILED",
        "ESTIMATE_STALE",
        "PROVIDER_UNAVAILABLE",
        "INVALID_PROVIDER_OUTPUT",
        "PERSISTENCE_FAILED",
        "TIMEOUT",
        "ATTEMPTS_EXHAUSTED",
        "INTERNAL_ERROR",
      ],
      analysis_job_status: ["queued", "processing", "completed", "failed"],
      analysis_scope_role: ["source", "comparison"],
      analysis_status: ["pending_reanalysis", "analyzed"],
      correction_candidate_status: [
        "reserved",
        "selected",
        "processing",
        "failed",
        "pending_approval",
        "approved",
        "rejected",
        "invalidated",
      ],
      correction_decision_outcome: ["approved", "rejected", "invalidated"],
      correction_round_mode: ["assigned_findings", "administrative"],
      correction_round_status: [
        "draft",
        "collecting",
        "consolidating",
        "candidate_processing",
        "candidate_failed",
        "pending_approval",
        "approved",
        "cancelled",
      ],
      correction_selection_kind: ["direct", "consolidated"],
      correction_submission_state: [
        "reserved",
        "confirmed",
        "expired",
        "invalidated",
      ],
      credit_event_type: ["Promotional", "Reserved", "Consumed", "Released"],
      document_category: [
        "SOP",
        "Policy",
        "Manual",
        "QA Process",
        "Security",
        "Engineering Guideline",
        "Other",
      ],
      finding_severity: ["High", "Medium", "Low"],
      finding_status: [
        "pending_review",
        "confirmed",
        "false_positive",
        "update_planned",
        "resolved",
      ],
      finding_type: ["contradiction", "obsolescence"],
      notification_status: ["pending", "sent", "failed"],
      notification_type: ["analysis_completed", "analysis_failed"],
      processing_status: [
        "uploaded",
        "processing",
        "ready",
        "processing_failed",
      ],
      review_audit_action: [
        "finding_status_changed",
        "finding_severity_changed",
        "finding_assigned",
        "correction_round_prepared",
        "correction_round_opened",
        "correction_round_cancelled",
        "correction_submission_confirmed",
        "correction_candidate_selected",
        "correction_items_returned",
        "correction_candidate_approved",
        "correction_candidate_rejected",
        "correction_candidate_invalidated",
        "correction_round_draft_updated",
        "correction_submission_expired",
      ],
      review_audit_entity_type: [
        "finding",
        "correction_round",
        "correction_submission",
        "correction_candidate",
      ],
      upload_cleanup_status: ["pending", "absent", "failed"],
      upload_control_mode: ["paused", "active"],
      upload_hash_source: ["client_declared", "legacy_reconciled"],
      upload_state: [
        "pending",
        "verifying",
        "rejected",
        "recovering",
        "confirmed",
      ],
      version_status: ["active", "historical", "pending_approval", "rejected"],
      workflow_notification_type: [
        "assignment",
        "version_approved",
        "version_rejected",
      ],
      workspace_role: ["Admin", "QA Lead", "Member"],
    },
  },
} as const

