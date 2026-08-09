-- =====================================================================
-- TEAL LeadConnect — seed_demo.sql
--
-- Obviously-synthetic demo data: 25 leads across EMS, Semiconductor,
-- Battery/EV, Automotive and Industrial Automation, with linked
-- lead_products, follow_ups (overdue / due today / upcoming) and
-- lead_activities.
--
-- Run this AFTER supabase/migrations/0003_seed_reference.sql (it needs
-- the PROD26 exhibition + industries + products + lead_statuses to
-- already exist). Safe to run before any auth users exist: owner_id /
-- created_by are resolved through a tolerant lookup (see the DO block
-- below) that yields NULL, not an error, when no matching public.users
-- row is found. No auth-user UUID is ever hardcoded.
--
-- NOT idempotent in the sense of "add more data if run twice" — leads
-- use fixed literal ids and lead_code is assigned by the
-- assign_lead_code() trigger from database.types.ts / SCHEMA_CONTRACT.md,
-- so `on conflict (id) do nothing` on the leads insert makes re-running
-- a no-op rather than a duplicate flood.
--
-- All data below is fictional: company names are prefixed
-- Demo/Sample/Test/Mock/Trial, contact names are "Demo Contact N",
-- emails are @example.com, phone numbers use the reserved
-- +91 90000 0xxxx range. No real people or companies are referenced.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Resolve exhibition + a couple of optional "seed owners" into
-- session-local settings. All tolerate zero rows (yield NULL) so this
-- script works identically before or after any auth users exist.
-- ---------------------------------------------------------------------
do $$
declare
  v_exhibition_id uuid;
  v_sales_owner   uuid;
  v_admin_owner   uuid;
begin
  select id into v_exhibition_id from public.exhibitions where code = 'PROD26';
  if v_exhibition_id is null then
    raise exception 'seed_demo.sql: exhibition PROD26 not found — run supabase/migrations/0003_seed_reference.sql first';
  end if;

  select u.id into v_sales_owner
  from public.users u
  join public.roles r on r.id = u.role_id
  where r.key = 'sales'
  order by u.created_at asc
  limit 1;

  select u.id into v_admin_owner
  from public.users u
  join public.roles r on r.id = u.role_id
  where r.key = 'admin'
  order by u.created_at asc
  limit 1;

  perform set_config('teal_demo.exhibition_id', v_exhibition_id::text, false);
  perform set_config('teal_demo.sales_owner', coalesce(v_sales_owner::text, ''), false);
  perform set_config('teal_demo.admin_owner', coalesce(v_admin_owner::text, ''), false);
end;
$$;

-- Convenience: NULLs out to nothing found, casts to uuid otherwise.
-- Referenced below as current_setting('teal_demo.sales_owner', true) etc.

-- =====================================================================
-- leads (25 rows)
-- =====================================================================
insert into public.leads (
  id, client_uuid, exhibition_id,
  full_name, company_name, designation, email, mobile, country, city,
  industry_id, company_type, company_size,
  requirement_types, requirement_description,
  project_name, application, expected_project_value, currency,
  project_stage, timeline,
  priority, priority_auto, lead_score, score_breakdown, is_decision_maker,
  status, source, owner_id,
  notes, next_action, next_follow_up_date, consent,
  created_by
) values
-- ---- EMS ----------------------------------------------------------
(
  '00000000-0000-4000-8000-000000000001', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 1', 'Demo EMS Circuits Pvt Ltd', 'Plant Head',
  'demo.contact01@example.com', '+91 90000 00001', 'India', 'Bengaluru',
  (select id from public.industries where slug = 'ems'), 'EMS', '200-1000',
  array['New Machine', 'Capacity Expansion'], 'Adding a second SMT line and needs PCB traceability marking.',
  'SMT Line 2 Traceability', 'PCB serialization / traceability marking', 4500000, 'INR',
  'RFQ Required', '< 3 Months',
  'HOT', 'HOT', 80, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5}'::jsonb, true,
  'rfq', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Sent RFQ for fiber laser marking station; awaiting technical sign-off.', 'Send Quotation', current_date - 3, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000002', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 2', 'Sample EMS Assembly Works', 'Purchase Manager',
  'demo.contact02@example.com', '+91 90000 00002', 'India', 'Chennai',
  (select id from public.industries where slug = 'ems'), 'Manufacturer', '50-200',
  array['Replacement'], 'Existing CO2 marking unit is end-of-life.',
  null, null, null, 'INR',
  'Technical Discussion', '3-6 Months',
  'WARM', 'WARM', 15, '{"project_identified":15}'::jsonb, false,
  'contacted', 'business_card', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Booth conversation only so far, needs a follow-up call.', 'Follow-up Call', current_date, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000003', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 3', 'Test Contract Manufacturing Pvt Ltd', 'VP Operations',
  'demo.contact03@example.com', '+91 90000 00003', 'India', 'Pune',
  (select id from public.industries where slug = 'ems'), 'EMS', '1000+',
  array['Production Line', 'Capacity Expansion'], 'New EMS facility, wants an integrated vision + assembly cell.',
  'New Facility Assembly Cell', 'Automated final assembly with inline inspection', 12000000, 'INR',
  'Commercial Discussion', 'Immediate',
  'HOT', 'HOT', 85, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5,"note":"commercial stage"}'::jsonb, true,
  'negotiation', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Commercial terms under discussion with procurement.', 'Management Discussion', current_date - 5, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000004', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 4', 'Mock PCB Assembly Solutions', 'Owner',
  'demo.contact04@example.com', '+91 90000 00004', 'India', 'Noida',
  (select id from public.industries where slug = 'ems'), 'OEM', '<50',
  array['Technology Evaluation'], 'Exploring laser marking as an alternative to inkjet.',
  null, null, null, 'INR',
  'Initial Discussion', 'Not Defined',
  'COLD', 'COLD', 5, '{}'::jsonb, false,
  'new', 'website', null,
  'Website enquiry, not yet contacted.', 'Send Email', current_date + 4, false,
  null
),
(
  '00000000-0000-4000-8000-000000000005', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 5', 'Trial Electronics Manufacturing Co', 'Head of Engineering',
  'demo.contact05@example.com', '+91 90000 00005', 'Germany', 'Munich',
  (select id from public.industries where slug = 'ems'), 'System Integrator', '200-1000',
  array['POC', 'New Machine'], 'Wants a proof-of-concept run on UV marking for glass-lidded components.',
  'UV Marking POC', 'Glass-lid component marking without micro-cracking', null, 'EUR',
  'POC Required', '3-6 Months',
  'WARM', 'WARM', 50, '{"project_identified":15,"poc_requirement":20,"specific_application":15}'::jsonb, true,
  'poc', 'exhibition_badge', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Sample parts requested for POC trial in Bengaluru lab.', 'Arrange POC', current_date, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
-- ---- Semiconductor --------------------------------------------------
(
  '00000000-0000-4000-8000-000000000006', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 6', 'Demo Semicon Fab Technologies', 'Director Procurement',
  'demo.contact06@example.com', '+91 90000 00006', 'Taiwan', 'Hsinchu',
  (select id from public.industries where slug = 'semiconductor'), 'Manufacturer', '1000+',
  array['New Machine'], 'Wafer-level ID marking for a new fab line.',
  'Fab Line 4 Wafer ID', 'Wafer-level laser ID marking', 30000000, 'USD',
  'Commercial Discussion', '< 3 Months',
  'HOT', 'HOT', 75, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"budget_available":5}'::jsonb, false,
  'quotation', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Formal quotation submitted, pricing under internal review.', 'Send Quotation', current_date - 1, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000007', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 7', 'Sample Wafer Systems Pvt Ltd', 'Process Engineer',
  'demo.contact07@example.com', '+91 90000 00007', 'India', 'Bengaluru',
  (select id from public.industries where slug = 'semiconductor'), 'OEM', '200-1000',
  array['Technology Evaluation'], 'Comparing UV vs fiber laser for die marking.',
  null, 'Die-level marking evaluation', null, 'INR',
  'Technical Discussion', '6-12 Months',
  'WARM', 'WARM', 30, '{"project_identified":15,"specific_application":15}'::jsonb, false,
  'technical_discussion', 'referral', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Referred by an existing customer; technical call scheduled.', 'Arrange Technical Meeting', current_date + 6, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000008', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 8', 'Test Semiconductor Packaging Ltd', 'Buyer',
  'demo.contact08@example.com', '+91 90000 00008', 'Singapore', 'Singapore',
  (select id from public.industries where slug = 'semiconductor'), 'EMS', '50-200',
  array['Other'], 'General information request, no defined requirement yet.',
  null, null, null, 'SGD',
  'Initial Discussion', 'Not Defined',
  'COLD', 'COLD', 0, '{}'::jsonb, false,
  'new', 'other', null,
  'Picked up a brochure at the booth, no conversation yet.', null, current_date + 15, false,
  null
),
(
  '00000000-0000-4000-8000-000000000009', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 9', 'Mock Chip Solutions Pvt Ltd', 'Founder',
  'demo.contact09@example.com', '+91 90000 00009', 'India', 'Hyderabad',
  (select id from public.industries where slug = 'semiconductor'), 'Startup', '<50',
  array['POC', 'New Machine'], 'Needs a POC before committing budget for FY27.',
  'Chip Marking POC', 'Fine-pitch package marking', 800000, 'INR',
  'POC Required', 'Immediate',
  'HOT', 'HOT', 65, '{"project_identified":15,"poc_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5}'::jsonb, true,
  'rfq', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Founder is the sole decision maker, moving fast.', 'Arrange POC', current_date - 2, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000010', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 10', 'Trial Semicon Devices Pvt Ltd', 'R&D Lead',
  'demo.contact10@example.com', '+91 90000 00010', 'India', 'Bengaluru',
  (select id from public.industries where slug = 'semiconductor'), 'Research / Institute', '50-200',
  array['Technology Evaluation'], 'Academic-adjacent R&D group, budget cycle next year.',
  null, null, null, 'INR',
  'Future Opportunity', '> 12 Months',
  'WARM', 'COLD', 15, '{"project_identified":15}'::jsonb, false,
  'future_opportunity', 'visitor_qr', null,
  'Self-registered at the visitor QR kiosk.', 'Send Technical Datasheet', current_date + 20, true,
  null
),
-- ---- Battery / EV -----------------------------------------------------
(
  '00000000-0000-4000-8000-000000000011', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 11', 'Demo Battery Systems Pvt Ltd', 'VP Manufacturing',
  'demo.contact11@example.com', '+91 90000 00011', 'India', 'Pune',
  (select id from public.industries where slug = 'battery-ev'), 'Manufacturer', '1000+',
  array['New Machine', 'Capacity Expansion'], 'New gigafactory line, tab welding + pack marking.',
  'Gigafactory Line 1', 'Battery tab welding and pack ID marking', 55000000, 'INR',
  'Purchase Approval', 'Immediate',
  'HOT', 'HOT', 90, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5,"poc_requirement":10}'::jsonb, true,
  'negotiation', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Final commercial approval expected this month.', 'Management Discussion', current_date - 4, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000012', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 12', 'Sample EV Components Ltd', 'Head of Sourcing',
  'demo.contact12@example.com', '+91 90000 00012', 'India', 'Chennai',
  (select id from public.industries where slug = 'battery-ev'), 'OEM', '200-1000',
  array['Production Line'], 'PO issued for a robotic welding cell.',
  'EV Motor Housing Weld Cell', 'Robotic laser welding for motor housings', 18000000, 'INR',
  'Order Expected', '< 3 Months',
  'HOT', 'HOT', 95, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5,"poc_requirement":15}'::jsonb, true,
  'won', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Order won at exhibition follow-up, PO in progress.', 'Send Company Profile', current_date + 10, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000013', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 13', 'Test Battery Pack Technologies', 'Engineering Manager',
  'demo.contact13@example.com', '+91 90000 00013', 'India', 'Gurugram',
  (select id from public.industries where slug = 'battery-ev'), 'EMS', '50-200',
  array['POC'], 'Needs to validate weld strength before committing.',
  'Pack Weld POC', 'Nickel-strip to cell tab welding trial', null, 'INR',
  'POC Required', '3-6 Months',
  'WARM', 'WARM', 35, '{"project_identified":15,"poc_requirement":20}'::jsonb, false,
  'poc', 'business_card', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Sample cells shipped to TEAL applications lab.', 'Arrange POC', current_date, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000014', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 14', 'Mock EV Powertrain Solutions', 'Procurement Executive',
  'demo.contact14@example.com', '+91 90000 00014', 'India', 'Bengaluru',
  (select id from public.industries where slug = 'battery-ev'), 'System Integrator', '200-1000',
  array['Cost Reduction'], 'Budget was reallocated, project shelved for now.',
  null, null, 2000000, 'INR',
  'Commercial Discussion', 'Not Defined',
  'COLD', 'WARM', 20, '{"project_identified":15,"budget_available":5}'::jsonb, false,
  'lost', 'website', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Lost to internal budget freeze, revisit next fiscal year.', null, null, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000015', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 15', 'Trial Energy Storage Systems', 'Co-founder',
  'demo.contact15@example.com', '+91 90000 00015', 'South Korea', 'Seoul',
  (select id from public.industries where slug = 'battery-ev'), 'Startup', '<50',
  array['New Machine'], 'Early-stage, evaluating suppliers globally.',
  null, null, null, 'USD',
  'Requirement Identified', '6-12 Months',
  'WARM', 'WARM', 25, '{"project_identified":15,"specific_application":10}'::jsonb, false,
  'contacted', 'referral', null,
  'Referred via a distributor contact, needs a proper intro call.', 'Send Company Profile', current_date + 8, false,
  null
),
-- ---- Automotive ---------------------------------------------------
(
  '00000000-0000-4000-8000-000000000016', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 16', 'Demo Auto Components Pvt Ltd', 'Plant Manager',
  'demo.contact16@example.com', '+91 90000 00016', 'India', 'Pune',
  (select id from public.industries where slug = 'automotive'), 'Manufacturer', '1000+',
  array['Replacement', 'Capacity Expansion'], 'Replacing an ageing CO2 laser welder on the exhaust line.',
  'Exhaust Line Weld Upgrade', 'Muffler seam welding replacement', 9000000, 'INR',
  'RFQ Required', '< 3 Months',
  'HOT', 'HOT', 80, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5}'::jsonb, true,
  'rfq', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'RFQ due to client procurement portal by month end.', 'Send Quotation', current_date - 6, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000017', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 17', 'Sample Automotive Electronics Ltd', 'Automation Lead',
  'demo.contact17@example.com', '+91 90000 00017', 'India', 'Chennai',
  (select id from public.industries where slug = 'automotive'), 'OEM', '200-1000',
  array['Automation Upgrade'], 'Wants vision-guided marking added to an existing line.',
  null, 'Inline vision-guided part marking', null, 'INR',
  'Technical Discussion', '3-6 Months',
  'WARM', 'WARM', 40, '{"project_identified":15,"specific_application":15,"timeline_under_3_months":0}'::jsonb, false,
  'technical_discussion', 'exhibition_badge', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Technical team to visit their Chennai plant next month.', 'Arrange Technical Meeting', current_date, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000018', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 18', 'Test Auto Parts Manufacturing Co', 'Admin Executive',
  'demo.contact18@example.com', '+91 90000 00018', 'India', 'Aurangabad',
  (select id from public.industries where slug = 'automotive'), 'EMS', '50-200',
  array['Other'], 'Picked up literature only, no clear requirement.',
  null, null, null, 'INR',
  'Initial Discussion', 'Not Defined',
  'COLD', 'COLD', 0, '{}'::jsonb, false,
  'new', 'other', null,
  'No qualification conversation yet.', null, current_date + 25, false,
  null
),
(
  '00000000-0000-4000-8000-000000000019', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 19', 'Mock Automotive Systems Pvt Ltd', 'Director',
  'demo.contact19@example.com', '+91 90000 00019', 'India', 'Pune',
  (select id from public.industries where slug = 'automotive'), 'System Integrator', '200-1000',
  array['Production Line', 'New Machine'], 'Turnkey robotic welding + marking cell for a Tier-1 program.',
  'Tier-1 Welding Cell', 'Robotic laser welding with automated marking', 21000000, 'INR',
  'Commercial Discussion', 'Immediate',
  'HOT', 'HOT', 85, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5,"poc_requirement":5}'::jsonb, true,
  'quotation', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Revised quotation sent after scope change.', 'Send Quotation', current_date - 8, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000020', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 20', 'Trial Auto Sensors Technologies', 'Quality Head',
  'demo.contact20@example.com', '+91 90000 00020', 'India', 'Bengaluru',
  (select id from public.industries where slug = 'automotive'), 'Startup', '<50',
  array['POC'], 'Wants to validate marking legibility for a new sensor housing.',
  'Sensor Housing POC', 'Legibility test on textured plastic housing', null, 'INR',
  'POC Required', '6-12 Months',
  'WARM', 'WARM', 35, '{"project_identified":15,"poc_requirement":20}'::jsonb, false,
  'poc', 'visitor_qr', null,
  'Registered via visitor QR, POC samples pending.', 'Arrange POC', current_date + 12, true,
  null
),
-- ---- Industrial Automation -----------------------------------------
(
  '00000000-0000-4000-8000-000000000021', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 21', 'Demo Industrial Automation Pvt Ltd', 'General Manager',
  'demo.contact21@example.com', '+91 90000 00021', 'India', 'Bengaluru',
  (select id from public.industries where slug = 'industrial-automation'), 'System Integrator', '200-1000',
  array['Automation Upgrade', 'New Machine'], 'Retrofitting a manual station with a robotic cell.',
  'Station 7 Retrofit', 'Robotic pick-and-place with vision QC', 7500000, 'INR',
  'Purchase Approval', 'Immediate',
  'HOT', 'HOT', 90, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5,"poc_requirement":10}'::jsonb, true,
  'negotiation', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Awaiting management sign-off on final commercial terms.', 'Management Discussion', current_date - 7, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000022', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 22', 'Sample Robotics Systems Ltd', 'COO',
  'demo.contact22@example.com', '+91 90000 00022', 'India', 'Chennai',
  (select id from public.industries where slug = 'industrial-automation'), 'Manufacturer', '1000+',
  array['New Machine'], 'PO confirmed for a special purpose testing machine.',
  'SPM Test Cell', 'Special purpose automated test rig', 16000000, 'INR',
  'Order Expected', '< 3 Months',
  'HOT', 'HOT', 92, '{"project_identified":15,"specific_application":15,"rfq_requirement":20,"timeline_under_3_months":15,"decision_maker":10,"budget_available":5,"poc_requirement":12}'::jsonb, true,
  'won', 'booth_staff', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Order won, kickoff meeting scheduled.', 'Send Company Profile', current_date + 5, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000023', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 23', 'Test Factory Automation Solutions', 'Operations Head',
  'demo.contact23@example.com', '+91 90000 00023', 'India', 'Coimbatore',
  (select id from public.industries where slug = 'industrial-automation'), 'OEM', '50-200',
  array['Capacity Expansion'], 'Second shift capacity needs a precision automation cell.',
  'Precision Cell Expansion', null, 3200000, 'INR',
  'RFQ Required', '3-6 Months',
  'WARM', 'WARM', 55, '{"project_identified":15,"rfq_requirement":20,"budget_available":5,"specific_application":15}'::jsonb, false,
  'rfq', 'business_card', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'RFQ being prepared by the applications team.', 'Send Quotation', current_date, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000024', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 24', 'Mock Process Automation Pvt Ltd', 'Purchase Officer',
  'demo.contact24@example.com', '+91 90000 00024', 'India', 'Ahmedabad',
  (select id from public.industries where slug = 'industrial-automation'), 'Distributor', '200-1000',
  array['Other'], 'Project cancelled after internal restructuring.',
  null, null, null, 'INR',
  'Initial Discussion', 'Not Defined',
  'COLD', 'COLD', 5, '{"project_identified":5}'::jsonb, false,
  'lost', 'website', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid,
  'Marked lost — internal restructuring cancelled the project.', null, null, true,
  nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
),
(
  '00000000-0000-4000-8000-000000000025', gen_random_uuid(),
  nullif(current_setting('teal_demo.exhibition_id', true), '')::uuid,
  'Demo Contact 25', 'Trial Machine Vision Systems', 'Technical Director',
  'demo.contact25@example.com', '+91 90000 00025', 'India', 'Pune',
  (select id from public.industries where slug = 'industrial-automation'), 'Startup', '<50',
  array['Technology Evaluation'], 'Watching the space, budget cycle starts next year.',
  null, null, null, 'INR',
  'Future Opportunity', '> 12 Months',
  'WARM', 'COLD', 15, '{"project_identified":15}'::jsonb, false,
  'future_opportunity', 'referral', null,
  'Keep warm — revisit closer to their next budget cycle.', 'Send Technical Datasheet', current_date + 30, true,
  null
)
on conflict (id) do nothing;

-- =====================================================================
-- lead_products — links each demo lead to 1-2 relevant products
-- =====================================================================
insert into public.lead_products (lead_id, product_id)
select v.lead_id, p.id
from (values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'fiber-laser-marking'),
  ('00000000-0000-4000-8000-000000000001'::uuid, 'testing-automation'),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'co2-laser-pcb-marking'),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'vision-inspection'),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'assembly-automation'),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'pcb-laser-marking'),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'uv-laser-marking'),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'testing-automation'),
  ('00000000-0000-4000-8000-000000000006'::uuid, 'semiconductor-laser-applications'),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'uv-laser-marking'),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'custom-laser-application'),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'semiconductor-laser-applications'),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'testing-automation'),
  ('00000000-0000-4000-8000-000000000010'::uuid, 'uv-laser-marking'),
  ('00000000-0000-4000-8000-000000000011'::uuid, 'battery-laser-applications'),
  ('00000000-0000-4000-8000-000000000011'::uuid, 'laser-welding'),
  ('00000000-0000-4000-8000-000000000012'::uuid, 'laser-welding'),
  ('00000000-0000-4000-8000-000000000012'::uuid, 'robotic-automation'),
  ('00000000-0000-4000-8000-000000000013'::uuid, 'battery-laser-applications'),
  ('00000000-0000-4000-8000-000000000014'::uuid, 'robotic-automation'),
  ('00000000-0000-4000-8000-000000000015'::uuid, 'battery-laser-applications'),
  ('00000000-0000-4000-8000-000000000016'::uuid, 'laser-welding'),
  ('00000000-0000-4000-8000-000000000016'::uuid, 'robotic-automation'),
  ('00000000-0000-4000-8000-000000000017'::uuid, 'laser-marking'),
  ('00000000-0000-4000-8000-000000000017'::uuid, 'vision-inspection'),
  ('00000000-0000-4000-8000-000000000018'::uuid, 'special-purpose-machines'),
  ('00000000-0000-4000-8000-000000000019'::uuid, 'robotic-automation'),
  ('00000000-0000-4000-8000-000000000019'::uuid, 'laser-welding'),
  ('00000000-0000-4000-8000-000000000020'::uuid, 'vision-inspection'),
  ('00000000-0000-4000-8000-000000000021'::uuid, 'robotic-automation'),
  ('00000000-0000-4000-8000-000000000021'::uuid, 'precision-automation'),
  ('00000000-0000-4000-8000-000000000022'::uuid, 'robotic-automation'),
  ('00000000-0000-4000-8000-000000000022'::uuid, 'special-purpose-machines'),
  ('00000000-0000-4000-8000-000000000023'::uuid, 'precision-automation'),
  ('00000000-0000-4000-8000-000000000024'::uuid, 'custom-automation'),
  ('00000000-0000-4000-8000-000000000025'::uuid, 'vision-inspection'),
  ('00000000-0000-4000-8000-000000000025'::uuid, 'testing-automation')
) as v(lead_id, product_slug)
join public.products p on p.slug = v.product_slug
on conflict (lead_id, product_id) do nothing;

-- =====================================================================
-- follow_ups — a spread of overdue / due-today / upcoming, plus a few
-- resolved ones to exercise every FollowUpStatus value.
-- =====================================================================
insert into public.follow_ups (lead_id, due_date, owner_id, action, notes, status, outcome_notes, completed_at, created_by)
values
  -- overdue
  ('00000000-0000-4000-8000-000000000001', current_date - 3, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Quotation', 'Chase technical sign-off before resending.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000003', current_date - 5, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Management Discussion', 'Escalate commercial terms internally.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000006', current_date - 1, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Quotation', 'Confirm pricing review status.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000009', current_date - 2, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Arrange POC', 'Lock a POC date with the founder.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000011', current_date - 4, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Management Discussion', 'Confirm final approval timeline.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000016', current_date - 6, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Quotation', 'RFQ portal deadline approaching.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000019', current_date - 8, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Quotation', 'Confirm revised quotation was received.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000021', current_date - 7, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Management Discussion', 'Push for sign-off before month end.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),

  -- due today
  ('00000000-0000-4000-8000-000000000002', current_date, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Follow-up Call', 'Qualify requirement in more detail.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000005', current_date, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Arrange POC', 'Confirm sample shipment tracking.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000013', current_date, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Arrange POC', 'Confirm lab slot for the weld trial.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000017', current_date, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Arrange Technical Meeting', 'Confirm plant visit logistics.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000023', current_date, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Quotation', 'RFQ draft ready for internal review.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),

  -- upcoming
  ('00000000-0000-4000-8000-000000000004', current_date + 4, null, 'Send Email', 'Send laser marking overview deck.', 'pending', null, null, null),
  ('00000000-0000-4000-8000-000000000007', current_date + 6, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Arrange Technical Meeting', 'Coordinate with applications engineer.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000010', current_date + 20, null, 'Send Technical Datasheet', 'Share datasheet ahead of next budget cycle.', 'pending', null, null, null),
  ('00000000-0000-4000-8000-000000000015', current_date + 8, null, 'Send Company Profile', 'Formal introduction email.', 'pending', null, null, null),
  ('00000000-0000-4000-8000-000000000020', current_date + 12, null, 'Arrange POC', 'Ship legibility test samples.', 'pending', null, null, null),
  ('00000000-0000-4000-8000-000000000022', current_date + 5, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Company Profile', 'Kickoff meeting prep.', 'pending', null, null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000025', current_date + 30, null, 'Send Technical Datasheet', 'Revisit closer to next budget cycle.', 'pending', null, null, null),

  -- resolved, to exercise the remaining FollowUpStatus values
  ('00000000-0000-4000-8000-000000000012', current_date - 2, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Send Company Profile', 'Sent as part of order confirmation.', 'completed', 'Profile sent, PO process underway.', now() - interval '2 days', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000014', current_date - 10, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Follow-up Call', 'Checked in after the budget freeze.', 'not_interested', 'Budget frozen for this fiscal year; revisit later.', now() - interval '10 days', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000024', current_date - 12, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid, 'Follow-up Call', 'Attempted contact after restructuring news.', 'no_response', 'No response after three attempts.', now() - interval '12 days', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000008', current_date - 1, null, 'Send Email', 'Initial outreach rescheduled.', 'rescheduled', 'Contact asked to follow up next quarter.', now() - interval '1 days', null);

-- =====================================================================
-- lead_activities — a 'lead_created' entry for every demo lead, plus a
-- few extra entries to show other activity types in the timeline.
-- =====================================================================
insert into public.lead_activities (lead_id, type, title, description, actor_id)
select l.id, 'lead_created', 'Lead captured at Productronica 2026',
       'Captured via ' || l.source || ' during exhibition hours.',
       nullif(current_setting('teal_demo.sales_owner', true), '')::uuid
from public.leads l
where l.id in (
  '00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004',
  '00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006',
  '00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000008',
  '00000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012',
  '00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000014',
  '00000000-0000-4000-8000-000000000015','00000000-0000-4000-8000-000000000016',
  '00000000-0000-4000-8000-000000000017','00000000-0000-4000-8000-000000000018',
  '00000000-0000-4000-8000-000000000019','00000000-0000-4000-8000-000000000020',
  '00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000022',
  '00000000-0000-4000-8000-000000000023','00000000-0000-4000-8000-000000000024',
  '00000000-0000-4000-8000-000000000025'
);

insert into public.lead_activities (lead_id, type, title, description, actor_id) values
  ('00000000-0000-4000-8000-000000000001', 'status_changed', 'Status moved to RFQ', 'from contacted to rfq', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000003', 'priority_changed', 'Priority raised to HOT', 'from WARM to HOT after commercial discussion began', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000012', 'status_changed', 'Marked as Won', 'PO confirmed by customer procurement', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000012', 'follow_up_completed', 'Company profile follow-up completed', 'Sent as part of order confirmation', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000014', 'status_changed', 'Marked as Lost', 'Internal budget freeze at customer', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000022', 'status_changed', 'Marked as Won', 'SPM test cell PO confirmed', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000024', 'status_changed', 'Marked as Lost', 'Customer restructuring cancelled the project', nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000009', 'note_added', 'Founder confirmed as sole decision maker', null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000019', 'note_added', 'Scope revised, quotation reissued', null, nullif(current_setting('teal_demo.sales_owner', true), '')::uuid),
  ('00000000-0000-4000-8000-000000000010', 'lead_exported', 'Exported to weekly pipeline report', null, nullif(current_setting('teal_demo.admin_owner', true), '')::uuid);
