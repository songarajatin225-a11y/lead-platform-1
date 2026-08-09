-- =====================================================================
-- TEAL LeadConnect — 0003_seed_reference.sql
--
-- Reference / lookup data only (no demo leads — those live in
-- supabase/seed_demo.sql and must be run separately).
--
-- Source of the exact names below:
--   - roles: RoleKey union in src/lib/database.types.ts
--   - industries / LASER + AUTOMATION products: src/lib/constants.ts
--     (INDUSTRIES, LASER_PRODUCTS, AUTOMATION_PRODUCTS) — this file is
--     part of the app source, read (not edited) to source the exact
--     master lists since neither database.types.ts nor
--     SCHEMA_CONTRACT.md itself enumerates industry/product names.
--   - lead_sources / lead_statuses: LeadSourceSlug / LeadStatusSlug
--     unions in database.types.ts, cross-checked against
--     src/lib/constants.ts LEAD_SOURCES / LEAD_STATUSES (name labels
--     match exactly).
--   - lead_scores: scoring table in docs/SCHEMA_CONTRACT.md.
--
-- All inserts are `on conflict do nothing` — safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- roles
-- ---------------------------------------------------------------------
insert into public.roles (key, name, description) values
  ('admin',      'Admin',      'Full access: manages users, reference data and all leads.'),
  ('sales',      'Sales',      'Captures and manages leads they own or created.'),
  ('management', 'Management', 'Read-only visibility across all leads and reporting.')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- industries  (src/lib/constants.ts INDUSTRIES, in display order)
-- ---------------------------------------------------------------------
insert into public.industries (name, slug, sort_order, is_active) values
  ('EMS',                    'ems',                    10,  true),
  ('Semiconductor',          'semiconductor',          20,  true),
  ('Electronics',            'electronics',            30,  true),
  ('Battery / EV',           'battery-ev',             40,  true),
  ('Solar',                  'solar',                  50,  true),
  ('Automotive',              'automotive',             60,  true),
  ('Aerospace',               'aerospace',              70,  true),
  ('Medical',                 'medical',                80,  true),
  ('Consumer Electronics',    'consumer-electronics',   90,  true),
  ('Industrial Automation',   'industrial-automation', 100,  true),
  ('Other',                   'other',                 110,  true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- products — LASER (11 items, src/lib/constants.ts LASER_PRODUCTS)
-- ---------------------------------------------------------------------
insert into public.products (name, slug, category, sort_order, is_active) values
  ('Laser Marking',                     'laser-marking',                     'LASER', 10,  true),
  ('Laser Welding',                     'laser-welding',                     'LASER', 20,  true),
  ('Laser Cutting',                     'laser-cutting',                     'LASER', 30,  true),
  ('PCB Laser Marking',                 'pcb-laser-marking',                 'LASER', 40,  true),
  ('CO₂ Laser PCB Marking',             'co2-laser-pcb-marking',             'LASER', 50,  true),
  ('UV Laser Marking',                  'uv-laser-marking',                  'LASER', 60,  true),
  ('Fiber Laser Marking',               'fiber-laser-marking',               'LASER', 70,  true),
  ('3D Laser Marking',                  '3d-laser-marking',                  'LASER', 80,  true),
  ('Battery Laser Applications',        'battery-laser-applications',        'LASER', 90,  true),
  ('Semiconductor Laser Applications',  'semiconductor-laser-applications',  'LASER', 100, true),
  ('Custom Laser Application',          'custom-laser-application',          'LASER', 110, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- products — AUTOMATION (7 items, src/lib/constants.ts AUTOMATION_PRODUCTS)
-- ---------------------------------------------------------------------
insert into public.products (name, slug, category, sort_order, is_active) values
  ('Vision Inspection',        'vision-inspection',        'AUTOMATION', 210, true),
  ('Robotic Automation',       'robotic-automation',       'AUTOMATION', 220, true),
  ('Precision Automation',     'precision-automation',     'AUTOMATION', 230, true),
  ('Special Purpose Machines', 'special-purpose-machines', 'AUTOMATION', 240, true),
  ('Assembly Automation',      'assembly-automation',      'AUTOMATION', 250, true),
  ('Testing Automation',       'testing-automation',       'AUTOMATION', 260, true),
  ('Custom Automation',        'custom-automation',        'AUTOMATION', 270, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- lead_sources  (LeadSourceSlug union, all 7 values)
-- ---------------------------------------------------------------------
insert into public.lead_sources (name, slug, sort_order, is_active) values
  ('Booth Staff',       'booth_staff',      10, true),
  ('Visitor QR',        'visitor_qr',       20, true),
  ('Business Card',     'business_card',    30, true),
  ('Exhibition Badge',  'exhibition_badge', 40, true),
  ('Website',           'website',          50, true),
  ('Referral',          'referral',         60, true),
  ('Other',             'other',            70, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- lead_statuses  (LeadStatusSlug union, all 10 values, funnel order)
-- ---------------------------------------------------------------------
insert into public.lead_statuses (name, slug, sort_order, is_won, is_lost, is_active) values
  ('New',                  'new',                   10,  false, false, true),
  ('Contacted',            'contacted',             20,  false, false, true),
  ('Technical Discussion', 'technical_discussion',  30,  false, false, true),
  ('POC',                  'poc',                   40,  false, false, true),
  ('RFQ',                  'rfq',                   50,  false, false, true),
  ('Quotation',            'quotation',             60,  false, false, true),
  ('Negotiation',          'negotiation',           70,  false, false, true),
  ('Won',                  'won',                   80,  true,  false, true),
  ('Lost',                 'lost',                  90,  false, true,  true),
  ('Future Opportunity',   'future_opportunity',   100,  false, false, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------
-- lead_scores  (docs/SCHEMA_CONTRACT.md scoring table — totals 100)
-- ---------------------------------------------------------------------
insert into public.lead_scores (key, label, points, is_active, sort_order) values
  ('project_identified',      'Project identified',                15, true, 10),
  ('specific_application',    'Specific application',              15, true, 20),
  ('poc_requirement',         'POC requirement',                   20, true, 30),
  ('rfq_requirement',         'RFQ requirement',                   20, true, 40),
  ('timeline_under_3_months', 'Timeline < 3 months',               15, true, 50),
  ('decision_maker',          'Decision maker',                    10, true, 60),
  ('budget_available',        'Budget / project value available',   5, true, 70)
on conflict (key) do nothing;
-- 15+15+20+20+15+10+5 = 100, matching "Total 100" in docs/SCHEMA_CONTRACT.md.

-- ---------------------------------------------------------------------
-- default settings (admin-editable app configuration)
--
-- The contract asks for "default settings rows" without enumerating
-- keys beyond the 0-100 score clamp. These keys are a reasonable
-- inferred minimum, not literally specified — see final report.
-- ---------------------------------------------------------------------
insert into public.settings (key, value, description) values
  ('app.name',              '"TEAL LeadConnect"'::jsonb,   'Display name used across the app.'),
  ('app.default_currency',  '"INR"'::jsonb,                 'Default currency code for expected_project_value.'),
  ('scoring.min_score',     '0'::jsonb,                     'Lower clamp applied to leads.lead_score.'),
  ('scoring.max_score',     '100'::jsonb,                   'Upper clamp applied to leads.lead_score.'),
  ('leads.default_priority','"WARM"'::jsonb,                'Priority assigned to a lead when none is set explicitly.'),
  (
    'consent.text',
    '"I agree to be contacted by TEAL regarding the products, services and solutions discussed during the exhibition."'::jsonb,
    'Consent checkbox copy shown on the capture form.'
  )
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- exhibitions — one seed exhibition
-- ---------------------------------------------------------------------
insert into public.exhibitions (name, code, city, is_active) values
  ('Productronica 2026', 'PROD26', 'Bengaluru', true)
on conflict (code) do nothing;
