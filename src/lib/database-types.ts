/** Application-facing contract for the Phase 1 migration. */
type TenantRole = "corporate_admin" | "regional_manager" | "property_manager" | "employee";
type StaffRole = "super_admin" | "content_admin" | "sales_rep";
type CompanyStatus = "prospect" | "pending_activation" | "trial" | "active" | "trial_expired" | "past_due" | "suspended" | "cancelled" | "archived";
type DealStage = "lead" | "qualified" | "won" | "lost";
type JobStatus = "pending" | "sent" | "cancelled" | "failed";
type Table<Row extends Record<string, unknown>, Relations extends unknown[] = []> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: Relations;
};
type Procedure<Args, Returns = undefined> = { Args: Args; Returns: Returns };
type Company = { id: string; slug: string; name: string; timezone: string; status: CompanyStatus; trial_ends_at: string | null };
type Membership = { id: string; company_id: string; user_id: string; active: boolean };

export type Database = {
  public: {
    Tables: {
      course_categories: Table<{id:string;slug:string;name:string;created_at:string}>;
      courses: Table<{id:string;category_id:string;slug:string;created_at:string}>;
      course_versions: Table<{id:string;course_id:string;locale:string;version_number:number;title:string;description:string;regulated:boolean;jurisdictions:string[];state:string;created_by:string;created_at:string;published_at:string|null}>;
      course_modules: Table<{id:string;version_id:string;position:number;title:string}>;
      lessons: Table<{id:string;module_id:string;position:number;title:string;microlearning:boolean;minimum_duration_seconds:number;requires_trainer_interaction:boolean}>;
      course_scripts: Table<{lesson_id:string;script_text:string;source_reference:string|null}>;
      video_assets: Table<{lesson_id:string;provider_reference:string;transcript:string|null;captions_reference:string|null;download_reference:string|null;measured_duration_seconds:number|null;rights_confirmed:boolean;captions_verified:boolean;transcript_verified:boolean;ready:boolean}>;
      catalog_questions: Table<{id:string;version_id:string;lesson_id:string|null;cue_seconds:number|null;position:number;prompt:string;options:string[];correct_index:number;explanation:string}>;
      catalog_review_events: Table<{id:string;version_id:string;actor_id:string;from_state:string;to_state:string;note:string;created_at:string}>;
      companies: Table<Company>;
      profiles: Table<{id: string; display_name: string}>;
      company_settings: Table<{company_id: string; website: string | null; business_address: string | null;
        primary_contact: string | null; property_count: number | null; employee_estimate: number | null;
        operating_areas: string | null; onboarding_step: number }>;
      properties: Table<{ id: string; company_id: string; code: string; name: string; active: boolean }>;
      memberships: Table<Membership, [{
        foreignKeyName: "memberships_company_id_fkey";
        columns: ["company_id"];
        isOneToOne: false;
        referencedRelation: "companies";
        referencedColumns: ["id"];
      }]>;
      tenant_grants: Table<{ id: string; company_id: string; membership_id: string; property_id: string | null; role: TenantRole }>;
      staff_grants: Table<{ user_id: string; role: StaffRole; active: boolean }>;
      crm_accounts: Table<{ id: string; owner_id: string; name: string; contact_email: string }>;
      crm_opportunities: Table<{ id: string; account_id: string; name: string; stage: DealStage; company_id: string | null }>;
      crm_activities: Table<{ id: string; opportunity_id: string; actor_id: string; note: string; created_at: string }>;
      invitations: Table<{
        id: string; company_id: string; property_id: string | null; email: string; role: TenantRole;
        token_digest: string; issued_by: string; expires_at: string; status: "pending" | "revoked" | "accepted";
      }>;
      support_grants: Table<{
        id: string; company_id: string; staff_id: string; approver_id: string; case_reference: string;
        expires_at: string; revoked_at: string | null;
      }>;
      audit_events: Table<{
        id: number; company_id: string | null; actor_id: string | null; action: string;
        resource_id: string | null; created_at: string;
      }>;
      invitation_outbox: Table<{
        id: string; invitation_id: string; status: JobStatus; attempts: number;
        available_at: string; lease_until: string | null; created_at: string;
      }>;
    };
    Views: Record<never, never>;
    Functions: {
      catalog_staff: Procedure<Record<never,never>,boolean>;
      catalog_create_category: Procedure<{category_slug:string;category_name:string},string>;
      catalog_create_draft: Procedure<{category:string;course_slug:string;version_locale:string;version_title:string;version_description:string;is_regulated:boolean;version_jurisdictions:string[]},string>;
      catalog_update_draft: Procedure<{vid:string;version_title:string;version_description:string;is_regulated:boolean;version_jurisdictions:string[]}>;
      catalog_add_module: Procedure<{vid:string;module_position:number;module_title:string},string>;
      catalog_edit_module: Procedure<{mid:string;module_title:string}>;
      catalog_add_lesson: Procedure<{mid:string;lesson_position:number;lesson_title:string;is_microlearning:boolean;duration_seconds:number;trainer_interaction:boolean},string>;
      catalog_edit_lesson: Procedure<{lid:string;lesson_title:string;is_microlearning:boolean;duration_seconds:number;trainer_interaction:boolean}>;
      catalog_save_script: Procedure<{lid:string;body:string;source_ref:string|null}>;
      catalog_save_video: Procedure<{lid:string;provider_ref:string;transcript_text:string|null;caption_ref:string|null;download_ref:string|null;measured_duration:number|null;rights_ok:boolean;captions_ok:boolean;transcript_ok:boolean;asset_ready:boolean}>;
      catalog_save_question: Procedure<{vid:string;qid:string|null;question_position:number;question_prompt:string;question_options:string[];answer_index:number;answer_explanation:string;question_lesson:string|null;question_cue:number|null},string>;
      catalog_change_item: Procedure<{vid:string;item_kind:string;item_id:string;operation:string}>;
      catalog_transition: Procedure<{vid:string;new_state:string;decision_note:string}>;
      current_account_state: Procedure<{cid:string},CompanyStatus>;
      has_region_scope: Procedure<{cid:string},boolean>;
      invite_onboarding_manager: Procedure<{cid:string;pid:string;recipient:string;wanted:"regional_manager"|"property_manager"},string>;
      register_company: Procedure<{ company_name: string; company_slug: string }, string>;
      save_onboarding: Procedure<{cid: string; legal_name: string; web: string; address: string; contact: string; property_total: number; employee_total: number; areas: string; tz: string}>;
      onboarding_property: Procedure<{cid: string; code: string; property_name: string; property_address: string}>;
      complete_onboarding: Procedure<{cid: string}>;
      save_profile: Procedure<{profile_name: string}>;
      consume_auth_rate: Procedure<{bucket_key: string}, boolean>;
      expire_trials: Procedure<Record<never, never>,number>;
      accept_invite: Procedure<{ iid: string; signature: string }, string | null>;
      approve_support: Procedure<{ cid: string; target: string; ticket: string }, string>;
      change_member: Procedure<{ cid: string; mid: string; pid: string | null; wanted: TenantRole; operation: "grant" | "revoke" | "deactivate" }>;
      claim_invitation_jobs: Procedure<{ batch_size?: number }, { id: string; invitation_id: string; attempts: number }[]>;
      convert_opportunity: Procedure<{ oid: string; company_slug: string }, string>;
      create_opportunity: Procedure<{ account_name: string; opportunity_name: string; recipient: string }, string>;
      create_property: Procedure<{ cid: string; property_code: string; property_name: string }, string>;
      edit_property: Procedure<{ cid: string; pid: string; property_name: string; enabled: boolean }>;
      invitation_job_counts: Procedure<Record<never, never>, { status: JobStatus; total: number }[]>;
      issue_invite: Procedure<{ cid: string; pid: string; recipient: string }, string>;
      list_roster: Procedure<{ cid: string }, { id: string; user_id: string; active: boolean; email: string }[]>;
      manage_company: Procedure<{ cid: string; new_status: CompanyStatus | null; new_name: string | null; new_timezone: string | null }>;
      open_support: Procedure<{ cid: string }, boolean>;
      resend_initial_invite: Procedure<{ oid: string }, string>;
      revoke_invite: Procedure<{ cid: string; iid: string }>;
      revoke_support: Procedure<{ gid: string }>;
      staff_change: Procedure<{ target: string; wanted: StaffRole; enabled: boolean }>;
      update_opportunity: Procedure<{ oid: string; new_stage: DealStage; activity: string }>;
    };
    Enums: { staff_role: StaffRole; tenant_role: TenantRole };
    CompositeTypes: Record<never, never>;
  };
};
