-- =====================================================================
-- TEAL LeadConnect — 0001_schema.sql
--
-- Tables, constraints, indexes and structural triggers for all 14 tables.
-- Column names/types/nullability are taken verbatim from
--   src/lib/database.types.ts   (authoritative names/types)
-- Keys / triggers / indexes are taken from
--   docs/SCHEMA_CONTRACT.md     (authoritative behaviour)
--
-- Idempotent: safe to re-run (create ... if not exists / create or replace).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- roles
-- ---------------------------------------------------------------------
-- RoleRow has no `updated_at` in database.types.ts, so none is added here.
create table if not exists public.roles (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique
              check (key in ('admin', 'sales', 'management')),
  name        text not null,
  description text,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- users
-- users.id is NOT independently generated: it mirrors auth.users(id).
-- ---------------------------------------------------------------------
create table if not exists public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null unique,
  full_name   text not null,
  role_id     uuid not null references public.roles (id) on delete restrict,
  phone       text,
  designation text,
  owner_type  text
              check (owner_type in (
                'Salesperson', 'Product Manager', 'Application Engineer',
                'Business Development', 'Management'
              )),
  qr_token    text unique,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- exhibitions
-- ---------------------------------------------------------------------
create table if not exists public.exhibitions (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  code       text not null unique,
  city       text,
  venue      text,
  start_date date,
  end_date   date,
  is_active  boolean not null default true,
  -- Per-exhibition sequence counter driving assign_lead_code().
  lead_seq   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.users (id) on delete set null,
  updated_by uuid references public.users (id) on delete set null
);

-- ---------------------------------------------------------------------
-- industries
-- IndustryRow carries no timestamp columns in database.types.ts — none
-- added here. See final report for the discrepancy vs. the contract
-- doc's blanket "all tables carry created_at" note.
-- ---------------------------------------------------------------------
create table if not exists public.industries (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text not null unique,
  sort_order integer not null default 0,
  is_active  boolean not null default true
);

-- ---------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  category    text not null check (category in ('LASER', 'AUTOMATION')),
  description text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true
);

-- ---------------------------------------------------------------------
-- lead_sources
-- ---------------------------------------------------------------------
create table if not exists public.lead_sources (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text not null unique
             check (slug in (
               'booth_staff', 'visitor_qr', 'business_card', 'exhibition_badge',
               'website', 'referral', 'other'
             )),
  sort_order integer not null default 0,
  is_active  boolean not null default true
);

-- ---------------------------------------------------------------------
-- lead_statuses
-- ---------------------------------------------------------------------
create table if not exists public.lead_statuses (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text not null unique
             check (slug in (
               'new', 'contacted', 'technical_discussion', 'poc', 'rfq',
               'quotation', 'negotiation', 'won', 'lost', 'future_opportunity'
             )),
  sort_order integer not null default 0,
  is_won     boolean not null default false,
  is_lost    boolean not null default false,
  is_active  boolean not null default true
);

-- ---------------------------------------------------------------------
-- leads
-- ---------------------------------------------------------------------
create table if not exists public.leads (
  id            uuid primary key default gen_random_uuid(),
  -- Assigned by assign_lead_code() BEFORE INSERT — never supplied by client.
  lead_code     text not null unique,
  -- Offline idempotency key generated on-device at capture time.
  client_uuid   uuid not null unique,
  exhibition_id uuid not null references public.exhibitions (id) on delete restrict,

  /* contact */
  full_name     text not null,
  company_name  text not null,
  designation   text,
  email         text,
  mobile        text,
  country       text,
  city          text,
  website       text,
  linkedin_url  text,

  /* company */
  industry_id   uuid references public.industries (id) on delete set null,
  company_type  text
                check (company_type in (
                  'OEM', 'EMS', 'System Integrator', 'Distributor', 'Manufacturer',
                  'Research / Institute', 'Startup', 'Other'
                )),
  company_size  text
                check (company_size in ('<50', '50-200', '200-1000', '1000+')),

  /* requirement */
  requirement_types       text[] not null default '{}'::text[]
                           check (requirement_types <@ ARRAY[
                             'New Machine', 'Replacement', 'Capacity Expansion',
                             'Automation Upgrade', 'POC', 'Prototype', 'Production Line',
                             'Process Development', 'Technology Evaluation',
                             'Cost Reduction', 'Other'
                           ]::text[]),
  requirement_description text,

  /* project */
  project_name              text,
  application                text,
  estimated_quantity         text,
  expected_machine_quantity  integer,
  expected_project_value     numeric,
  currency                   text not null default 'INR',
  current_supplier           text,
  existing_technology        text,
  target_technology          text,
  production_location        text,
  project_stage text
                check (project_stage in (
                  'Initial Discussion', 'Requirement Identified', 'Technical Discussion',
                  'POC Required', 'RFQ Required', 'Commercial Discussion',
                  'Purchase Approval', 'Order Expected', 'Future Opportunity'
                )),
  timeline      text
                check (timeline in (
                  'Immediate', '< 3 Months', '3-6 Months', '6-12 Months',
                  '> 12 Months', 'Not Defined'
                )),

  /* qualification */
  priority         text not null default 'WARM'
                    check (priority in ('HOT', 'WARM', 'COLD')),
  priority_auto    text
                    check (priority_auto in ('HOT', 'WARM', 'COLD')),
  lead_score       integer not null default 0
                    check (lead_score >= 0 and lead_score <= 100),
  score_breakdown  jsonb not null default '{}'::jsonb,
  is_decision_maker boolean not null default false,

  /* pipeline */
  status    text not null default 'new'
            check (status in (
              'new', 'contacted', 'technical_discussion', 'poc', 'rfq',
              'quotation', 'negotiation', 'won', 'lost', 'future_opportunity'
            )),
  source    text not null
            check (source in (
              'booth_staff', 'visitor_qr', 'business_card', 'exhibition_badge',
              'website', 'referral', 'other'
            )),
  owner_id  uuid references public.users (id) on delete set null,

  /* engagement */
  notes                text,
  next_action          text
                       check (next_action in (
                         'Send Company Profile', 'Send Technical Datasheet',
                         'Arrange Technical Meeting', 'Arrange POC', 'Send Quotation',
                         'Schedule Plant Visit', 'Management Discussion',
                         'Follow-up Call', 'Send Email'
                       )),
  next_follow_up_date date,
  consent              boolean not null default false,
  business_card_url    text,
  voice_note_url       text,

  captured_at timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references public.users (id) on delete set null,
  updated_by  uuid references public.users (id) on delete set null
);

-- ---------------------------------------------------------------------
-- lead_products
-- ---------------------------------------------------------------------
create table if not exists public.lead_products (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (lead_id, product_id)
);

-- ---------------------------------------------------------------------
-- lead_activities
-- ---------------------------------------------------------------------
create table if not exists public.lead_activities (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references public.leads (id) on delete cascade,
  type        text not null
              check (type in (
                'lead_created', 'lead_updated', 'lead_assigned', 'status_changed',
                'priority_changed', 'note_added', 'follow_up_created',
                'follow_up_completed', 'lead_exported', 'lead_synced'
              )),
  title       text not null,
  description text,
  metadata    jsonb not null default '{}'::jsonb,
  actor_id    uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- follow_ups
-- NOTE: `action` is typed `NextAction | string` in database.types.ts — the
-- `| string` widening means the app intentionally allows free-text actions
-- alongside the canonical list, so no CHECK constraint is applied here.
-- ---------------------------------------------------------------------
create table if not exists public.follow_ups (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid not null references public.leads (id) on delete cascade,
  due_date       date not null,
  owner_id       uuid references public.users (id) on delete set null,
  action         text not null,
  notes          text,
  status         text not null default 'pending'
                 check (status in (
                   'pending', 'completed', 'rescheduled', 'no_response', 'not_interested'
                 )),
  outcome_notes  text,
  completed_at   timestamptz,
  created_by     uuid references public.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- lead_scores  (LeadScoreRuleRow — admin-editable scoring rules)
-- ---------------------------------------------------------------------
create table if not exists public.lead_scores (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  label      text not null,
  points     integer not null,
  is_active  boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- settings
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid references public.users (id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- audit_logs
-- ---------------------------------------------------------------------
create table if not exists public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  actor_id    uuid references public.users (id) on delete set null,
  actor_email text,
  changes     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- Indexes — exactly as listed in docs/SCHEMA_CONTRACT.md
-- =====================================================================

create index if not exists idx_leads_exhibition_id      on public.leads (exhibition_id);
create index if not exists idx_leads_owner_id            on public.leads (owner_id);
create index if not exists idx_leads_created_by          on public.leads (created_by);
create index if not exists idx_leads_priority             on public.leads (priority);
create index if not exists idx_leads_status               on public.leads (status);
create index if not exists idx_leads_industry_id          on public.leads (industry_id);
create index if not exists idx_leads_created_at_desc      on public.leads (created_at desc);
create index if not exists idx_leads_next_follow_up_date  on public.leads (next_follow_up_date);
-- unique(lead_code) / unique(client_uuid) already enforced by the column
-- `unique` constraints above; contract also asks for them explicitly as
-- indexes, which the unique constraints already create — no duplicate
-- index added.

-- Full-text search across full_name / company_name / email / mobile / lead_code.
-- 'simple' config is used deliberately (no stemming) since these are names,
-- emails, phone numbers and codes, not prose — and to_tsvector(regconfig, text)
-- is IMMUTABLE, which a functional GIN index requires.
create index if not exists idx_leads_search on public.leads
  using gin (
    to_tsvector(
      'simple',
      coalesce(full_name, '') || ' ' ||
      coalesce(company_name, '') || ' ' ||
      coalesce(email, '') || ' ' ||
      coalesce(mobile, '') || ' ' ||
      coalesce(lead_code, '')
    )
  );

-- lead_products: unique(lead_id, product_id) already created above.
create index if not exists idx_lead_products_product_id on public.lead_products (product_id);

create index if not exists idx_follow_ups_lead_id  on public.follow_ups (lead_id);
create index if not exists idx_follow_ups_owner_id on public.follow_ups (owner_id);
create index if not exists idx_follow_ups_due_date on public.follow_ups (due_date);
create index if not exists idx_follow_ups_status   on public.follow_ups (status);

create index if not exists idx_lead_activities_lead_id_created_at
  on public.lead_activities (lead_id, created_at desc);

create index if not exists idx_audit_logs_entity
  on public.audit_logs (entity_type, entity_id);
create index if not exists idx_audit_logs_created_at_desc
  on public.audit_logs (created_at desc);

-- =====================================================================
-- set_updated_at() — shared BEFORE UPDATE trigger for mutable tables
-- =====================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_users_set_updated_at on public.users;
create trigger trg_users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_exhibitions_set_updated_at on public.exhibitions;
create trigger trg_exhibitions_set_updated_at
  before update on public.exhibitions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_leads_set_updated_at on public.leads;
create trigger trg_leads_set_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

drop trigger if exists trg_follow_ups_set_updated_at on public.follow_ups;
create trigger trg_follow_ups_set_updated_at
  before update on public.follow_ups
  for each row execute function public.set_updated_at();

drop trigger if exists trg_lead_scores_set_updated_at on public.lead_scores;
create trigger trg_lead_scores_set_updated_at
  before update on public.lead_scores
  for each row execute function public.set_updated_at();

drop trigger if exists trg_settings_set_updated_at on public.settings;
create trigger trg_settings_set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

-- =====================================================================
-- assign_lead_code() — atomic per-exhibition sequential numbering
--
-- TEAL-<exhibition.code>-00001, e.g. TEAL-PROD26-00001.
-- The UPDATE below takes a row lock on the exhibitions row for the
-- duration of the transaction, so concurrent inserts (booth capture,
-- offline sync replay, visitor QR) against the same exhibition are
-- serialized and numbering is gap-free and never collides.
-- =====================================================================
create or replace function public.assign_lead_code()
returns trigger
language plpgsql
-- SECURITY DEFINER is required, not incidental.
--
-- The counter lives on `exhibitions`, which only admins may UPDATE. Running
-- this trigger as the calling user means a salesperson's INSERT bumps zero
-- rows, `not found` fires, and lead capture fails for exactly the role that
-- does all of the capturing. Definer rights let the counter advance for any
-- caller while the INSERT into `leads` itself stays governed by that user's
-- own policies.
--
-- search_path is pinned so the elevated body cannot be redirected to a
-- same-named table in an attacker-controlled schema.
security definer
set search_path = public, pg_temp
as $$
declare
  v_seq  integer;
  v_code text;
begin
  update public.exhibitions
     set lead_seq = lead_seq + 1
   where id = new.exhibition_id
  returning lead_seq, code into v_seq, v_code;

  if not found then
    raise exception 'assign_lead_code: unknown exhibition_id %', new.exhibition_id
      using errcode = 'foreign_key_violation';
  end if;

  new.lead_code := 'TEAL-' || v_code || '-' || lpad(v_seq::text, 5, '0');
  return new;
end;
$$;

drop trigger if exists trg_leads_assign_lead_code on public.leads;
create trigger trg_leads_assign_lead_code
  before insert on public.leads
  for each row execute function public.assign_lead_code();
