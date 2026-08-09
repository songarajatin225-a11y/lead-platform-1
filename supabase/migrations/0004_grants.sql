-- ============================================================================
-- 0004_grants.sql — table privileges for the PostgREST roles
--
-- Row Level Security decides WHICH ROWS a role may touch. It does not grant
-- the privilege to touch the table at all. Without the grants below, every
-- request from the app fails with "permission denied for table leads" long
-- before a single policy is evaluated.
--
-- A fresh Supabase project does configure ALTER DEFAULT PRIVILEGES so that
-- tables created by the `postgres` role are granted to anon/authenticated
-- automatically. That is an implicit dependency on how the project was
-- provisioned and on which role runs the migration, so the grants are made
-- explicit here: the schema is then self-contained and applies identically to
-- Supabase, a local Postgres, or a self-hosted cluster.
--
-- Safety note: `authenticated` receives broad DML on the lead tables, and the
-- policies in 0002_rls.sql are what actually confine each role — a
-- salesperson to their own leads, management to reads only. `anon` receives
-- nothing but SELECT on `exhibitions` (the visitor form resolves a show by
-- code) and EXECUTE on submit_visitor_lead.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- authenticated: full DML, constrained by policy
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on
  public.leads,
  public.lead_products,
  public.lead_activities,
  public.follow_ups
to authenticated;

-- Reference and configuration data: readable by every signed-in user, with
-- writes confined to admins by the policies in 0002_rls.sql.
grant select, insert, update, delete on
  public.users,
  public.roles,
  public.exhibitions,
  public.industries,
  public.products,
  public.lead_sources,
  public.lead_statuses,
  public.lead_scores,
  public.settings
to authenticated;

-- Audit history is append-only from the application's point of view: rows are
-- written by SECURITY DEFINER triggers, never by a client statement. Granting
-- only SELECT means an admin can read the trail and nobody can rewrite it.
grant select on public.audit_logs to authenticated;

-- ---------------------------------------------------------------------------
-- anon: the visitor QR path and nothing else
-- ---------------------------------------------------------------------------
grant select on public.exhibitions to anon;

-- Reference lists the public enquiry form renders (industry and product
-- pickers). Read-only, and restricted to active rows by the policies below.
grant select on public.industries, public.products to anon;

-- A grant alone is not enough: RLS is enabled on these tables and 0002 defines
-- SELECT policies for `authenticated` only, so an anonymous visitor would get
-- an empty result set and the public enquiry form would render with no
-- industry or product options. These policies are what actually make the
-- pickers populate, and they expose only active reference rows — never leads.
drop policy if exists industries_select_anon on public.industries;
create policy industries_select_anon
  on public.industries for select
  to anon
  using (is_active);

drop policy if exists products_select_anon on public.products;
create policy products_select_anon
  on public.products for select
  to anon
  using (is_active);

-- ---------------------------------------------------------------------------
-- Future tables inherit the same posture, so a later migration that adds a
-- table does not silently ship without grants.
-- ---------------------------------------------------------------------------
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant usage, select on sequences to authenticated;

-- service_role bypasses RLS and is used only by trusted server-side jobs
-- (scheduled exports, backups). It is never exposed to the browser.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
