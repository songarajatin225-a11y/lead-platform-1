/**
 * TEAL LeadConnect — canonical database contract.
 *
 * This file is the single source of truth for table and column names.
 * The SQL migrations in `supabase/migrations/` MUST match these names exactly.
 * Regenerating with `supabase gen types typescript` should produce an
 * equivalent shape; if it does not, the migration has drifted from the app.
 */

export type Json = string | number | boolean | null | { [k: string]: Json | undefined } | Json[];

/* ------------------------------------------------------------------ */
/* Domain unions                                                       */
/* ------------------------------------------------------------------ */

export type RoleKey = 'admin' | 'sales' | 'management';

export type OwnerType =
  | 'Salesperson'
  | 'Product Manager'
  | 'Application Engineer'
  | 'Business Development'
  | 'Management';

export type Priority = 'HOT' | 'WARM' | 'COLD';

export type ProductCategory = 'LASER' | 'AUTOMATION';

export type CompanyType =
  | 'OEM'
  | 'EMS'
  | 'System Integrator'
  | 'Distributor'
  | 'Manufacturer'
  | 'Research / Institute'
  | 'Startup'
  | 'Other';

export type CompanySize = '<50' | '50-200' | '200-1000' | '1000+';

export type ProjectStage =
  | 'Initial Discussion'
  | 'Requirement Identified'
  | 'Technical Discussion'
  | 'POC Required'
  | 'RFQ Required'
  | 'Commercial Discussion'
  | 'Purchase Approval'
  | 'Order Expected'
  | 'Future Opportunity';

export type Timeline =
  | 'Immediate'
  | '< 3 Months'
  | '3-6 Months'
  | '6-12 Months'
  | '> 12 Months'
  | 'Not Defined';

export type LeadStatusSlug =
  | 'new'
  | 'contacted'
  | 'technical_discussion'
  | 'poc'
  | 'rfq'
  | 'quotation'
  | 'negotiation'
  | 'won'
  | 'lost'
  | 'future_opportunity';

export type LeadSourceSlug =
  | 'booth_staff'
  | 'visitor_qr'
  | 'business_card'
  | 'exhibition_badge'
  | 'website'
  | 'referral'
  | 'other';

export type RequirementType =
  | 'New Machine'
  | 'Replacement'
  | 'Capacity Expansion'
  | 'Automation Upgrade'
  | 'POC'
  | 'Prototype'
  | 'Production Line'
  | 'Process Development'
  | 'Technology Evaluation'
  | 'Cost Reduction'
  | 'Other';

export type NextAction =
  | 'Send Company Profile'
  | 'Send Technical Datasheet'
  | 'Arrange Technical Meeting'
  | 'Arrange POC'
  | 'Send Quotation'
  | 'Schedule Plant Visit'
  | 'Management Discussion'
  | 'Follow-up Call'
  | 'Send Email';

export type FollowUpStatus =
  | 'pending'
  | 'completed'
  | 'rescheduled'
  | 'no_response'
  | 'not_interested';

export type ActivityType =
  | 'lead_created'
  | 'lead_updated'
  | 'lead_assigned'
  | 'status_changed'
  | 'priority_changed'
  | 'note_added'
  | 'follow_up_created'
  | 'follow_up_completed'
  | 'lead_exported'
  | 'lead_synced';

/* ------------------------------------------------------------------ */
/* Row shapes                                                          */
/* ------------------------------------------------------------------ */

export type RoleRow = {
  id: string;
  key: RoleKey;
  name: string;
  description: string | null;
  created_at: string;
}

export type UserRow = {
  id: string; // = auth.users.id
  email: string;
  full_name: string;
  role_id: string;
  phone: string | null;
  designation: string | null;
  owner_type: OwnerType | null;
  qr_token: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type ExhibitionRow = {
  id: string;
  name: string;
  code: string; // e.g. PROD26 -> TEAL-PROD26-00001
  city: string | null;
  venue: string | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  lead_seq: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export type IndustryRow = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
}

export type ProductRow = {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export type LeadSourceRow = {
  id: string;
  name: string;
  slug: LeadSourceSlug;
  sort_order: number;
  is_active: boolean;
}

export type LeadStatusRow = {
  id: string;
  name: string;
  slug: LeadStatusSlug;
  sort_order: number;
  is_won: boolean;
  is_lost: boolean;
  is_active: boolean;
}

export type LeadRow = {
  id: string;
  lead_code: string; // TEAL-PROD26-00001, assigned by trigger
  client_uuid: string; // offline idempotency key (unique)
  exhibition_id: string;

  /* contact */
  full_name: string;
  company_name: string;
  designation: string | null;
  email: string | null;
  mobile: string | null;
  country: string | null;
  city: string | null;
  website: string | null;
  linkedin_url: string | null;

  /* company */
  industry_id: string | null;
  company_type: CompanyType | null;
  company_size: CompanySize | null;

  /* requirement */
  requirement_types: RequirementType[];
  requirement_description: string | null;

  /* project */
  project_name: string | null;
  application: string | null;
  estimated_quantity: string | null;
  expected_machine_quantity: number | null;
  expected_project_value: number | null;
  currency: string;
  current_supplier: string | null;
  existing_technology: string | null;
  target_technology: string | null;
  production_location: string | null;
  project_stage: ProjectStage | null;
  timeline: Timeline | null;

  /* qualification */
  priority: Priority;
  priority_auto: Priority | null;
  lead_score: number;
  score_breakdown: Json;
  is_decision_maker: boolean;

  /* pipeline */
  status: LeadStatusSlug;
  source: LeadSourceSlug;
  owner_id: string | null;

  /* engagement */
  notes: string | null;
  next_action: NextAction | null;
  next_follow_up_date: string | null;
  consent: boolean;
  business_card_url: string | null;
  voice_note_url: string | null;

  captured_at: string;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export type LeadProductRow = {
  id: string;
  lead_id: string;
  product_id: string;
  created_at: string;
}

export type LeadActivityRow = {
  id: string;
  lead_id: string;
  type: ActivityType;
  title: string;
  description: string | null;
  metadata: Json;
  actor_id: string | null;
  created_at: string;
}

export type FollowUpRow = {
  id: string;
  lead_id: string;
  due_date: string;
  owner_id: string | null;
  action: NextAction | string;
  notes: string | null;
  status: FollowUpStatus;
  outcome_notes: string | null;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Configurable scoring rules (admin-editable). */
export type LeadScoreRuleRow = {
  id: string;
  key: string; // machine key, see SCORING_KEYS
  label: string;
  points: number;
  is_active: boolean;
  sort_order: number;
  updated_at: string;
}

export type SettingRow = {
  key: string;
  value: Json;
  description: string | null;
  updated_by: string | null;
  updated_at: string;
}

export type AuditLogRow = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_id: string | null;
  actor_email: string | null;
  changes: Json;
  created_at: string;
}

/* ------------------------------------------------------------------ */
/* Supabase client generic                                             */
/* ------------------------------------------------------------------ */

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

/**
 * Declared as a `type`, not an `interface`, on purpose: supabase-js constrains
 * the schema to `Record<string, GenericTable>`, and only type aliases of object
 * literals get an implicit index signature. As an interface this silently fails
 * the constraint, the schema resolves to `any`, and every row and insert
 * argument collapses to `never`.
 */
export type Database = {
  public: {
    Tables: {
      roles: Table<RoleRow>;
      users: Table<UserRow>;
      exhibitions: Table<ExhibitionRow>;
      industries: Table<IndustryRow>;
      products: Table<ProductRow>;
      lead_sources: Table<LeadSourceRow>;
      lead_statuses: Table<LeadStatusRow>;
      leads: Table<LeadRow, LeadInsert>;
      lead_products: Table<LeadProductRow>;
      lead_activities: Table<LeadActivityRow>;
      follow_ups: Table<FollowUpRow>;
      lead_scores: Table<LeadScoreRuleRow>;
      settings: Table<SettingRow>;
      audit_logs: Table<AuditLogRow>;
    };
    // `{ [_ in never]: never }` is the shape the Supabase CLI emits for an
    // empty group. `Record<string, never>` looks equivalent but makes every
    // key resolve, so supabase-js infers `never` for table rows and every
    // insert/update argument becomes untypeable.
    Views: { [_ in never]: never };
    Functions: {
      /** Anonymous visitor QR submission. SECURITY DEFINER. */
      submit_visitor_lead: {
        Args: { p_exhibition_code: string; p_payload: Json };
        Returns: string; // lead_code
      };
      /** Current user's role key, used by RLS policies and the app. */
      current_role_key: { Args: Record<string, never>; Returns: RoleKey | null };
      /** Appends a lead_exported entry to audit_logs. SECURITY DEFINER. */
      log_export_audit: { Args: { p_rows: number; p_format: string }; Returns: void };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

/**
 * What the client sends when creating a lead.
 * `lead_code` is intentionally absent — assigned server-side by trigger so
 * that online and offline-sync inserts get identical, gap-free numbering.
 */
export type LeadInsert = Omit<
  LeadRow,
  'id' | 'lead_code' | 'created_at' | 'updated_at'
> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};
