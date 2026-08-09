-- =====================================================================
-- TEAL LeadConnect — 0002_rls.sql
--
-- Enables RLS on all 14 tables, defines the helper functions, every
-- policy from docs/SCHEMA_CONTRACT.md, the submit_visitor_lead() RPC
-- and the log_audit() trigger.
--
-- Idempotent: helper functions use `create or replace`; policies are
-- dropped and recreated by name so this file can be re-run safely.
-- =====================================================================

-- =====================================================================
-- Enable RLS everywhere
-- =====================================================================
alter table public.roles           enable row level security;
alter table public.users           enable row level security;
alter table public.exhibitions     enable row level security;
alter table public.industries      enable row level security;
alter table public.products        enable row level security;
alter table public.lead_sources    enable row level security;
alter table public.lead_statuses   enable row level security;
alter table public.leads           enable row level security;
alter table public.lead_products   enable row level security;
alter table public.lead_activities enable row level security;
alter table public.follow_ups      enable row level security;
alter table public.lead_scores     enable row level security;
alter table public.settings        enable row level security;
alter table public.audit_logs      enable row level security;

-- =====================================================================
-- Helper functions
--
-- Both are STABLE SECURITY DEFINER with a locked-down search_path.
--
-- Why SECURITY DEFINER does not cause infinite policy recursion:
-- current_role_key() is called from inside RLS policies on public.users
-- (its UPDATE/INSERT/DELETE policies invoke is_admin() -> current_role_key()).
-- A SECURITY DEFINER function executes with the privileges of its OWNER
-- (the migration role, e.g. `postgres`), not the calling session, and in
-- Postgres/Supabase that owner role has BYPASSRLS. That means the
-- `select ... from public.users` inside current_role_key() runs with RLS
-- bypassed entirely — it does NOT re-enter the users table's policies (and
-- therefore does not call itself again). If this function were SECURITY
-- INVOKER instead, evaluating a users policy would run this query under
-- RLS again, which would re-invoke the very policy being evaluated ->
-- infinite recursion. SECURITY DEFINER is what breaks that cycle.
-- =====================================================================

create or replace function public.current_role_key()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.key
  from public.users u
  join public.roles r on r.id = u.role_id
  where u.id = auth.uid();
$$;

comment on function public.current_role_key() is
  'Returns the role key (admin/sales/management) of the calling user. '
  'SECURITY DEFINER so its read of public.users bypasses RLS and cannot '
  'recurse into the policies that call this function.';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.current_role_key() = 'admin';
$$;

comment on function public.is_admin() is
  'True if the calling user has the admin role. SECURITY DEFINER for the '
  'same non-recursion reason as current_role_key().';

create or replace function public.can_write_leads()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.current_role_key() in ('admin', 'sales');
$$;

comment on function public.can_write_leads() is
  'True for roles permitted to mutate lead data (admin, sales). Management '
  'is excluded here rather than only in the UI, so a management account '
  'cannot write even if it is named as a lead owner, and cannot create a '
  'lead by calling PostgREST directly.';

grant execute on function public.current_role_key() to authenticated, anon;
grant execute on function public.is_admin() to authenticated, anon;
grant execute on function public.can_write_leads() to authenticated, anon;

-- =====================================================================
-- roles — reference data
-- =====================================================================
drop policy if exists roles_select_authenticated on public.roles;
create policy roles_select_authenticated
  on public.roles for select
  to authenticated
  using (true);

drop policy if exists roles_insert_admin on public.roles;
create policy roles_insert_admin
  on public.roles for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists roles_update_admin on public.roles;
create policy roles_update_admin
  on public.roles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists roles_delete_admin on public.roles;
create policy roles_delete_admin
  on public.roles for delete
  to authenticated
  using (public.is_admin());

-- =====================================================================
-- users
-- =====================================================================
drop policy if exists users_select_authenticated on public.users;
create policy users_select_authenticated
  on public.users for select
  to authenticated
  using (true);

drop policy if exists users_update_self_or_admin on public.users;
create policy users_update_self_or_admin
  on public.users for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists users_insert_admin on public.users;
create policy users_insert_admin
  on public.users for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists users_delete_admin on public.users;
create policy users_delete_admin
  on public.users for delete
  to authenticated
  using (public.is_admin());

-- =====================================================================
-- exhibitions — reference data, plus anon SELECT for the visitor QR form
-- =====================================================================
drop policy if exists exhibitions_select_authenticated on public.exhibitions;
create policy exhibitions_select_authenticated
  on public.exhibitions for select
  to authenticated
  using (true);

drop policy if exists exhibitions_select_anon on public.exhibitions;
create policy exhibitions_select_anon
  on public.exhibitions for select
  to anon
  using (true);

drop policy if exists exhibitions_insert_admin on public.exhibitions;
create policy exhibitions_insert_admin
  on public.exhibitions for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists exhibitions_update_admin on public.exhibitions;
create policy exhibitions_update_admin
  on public.exhibitions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists exhibitions_delete_admin on public.exhibitions;
create policy exhibitions_delete_admin
  on public.exhibitions for delete
  to authenticated
  using (public.is_admin());

-- =====================================================================
-- Reference tables: industries, products, lead_sources, lead_statuses,
-- lead_scores, settings — SELECT to authenticated, write to admin only.
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array['industries', 'products', 'lead_sources', 'lead_statuses', 'lead_scores', 'settings']
  loop
    execute format('drop policy if exists %I_select_authenticated on public.%I', t, t);
    execute format(
      'create policy %I_select_authenticated on public.%I for select to authenticated using (true)',
      t, t
    );

    execute format('drop policy if exists %I_insert_admin on public.%I', t, t);
    execute format(
      'create policy %I_insert_admin on public.%I for insert to authenticated with check (public.is_admin())',
      t, t
    );

    execute format('drop policy if exists %I_update_admin on public.%I', t, t);
    execute format(
      'create policy %I_update_admin on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())',
      t, t
    );

    execute format('drop policy if exists %I_delete_admin on public.%I', t, t);
    execute format(
      'create policy %I_delete_admin on public.%I for delete to authenticated using (public.is_admin())',
      t, t
    );
  end loop;
end;
$$;

-- =====================================================================
-- leads
-- =====================================================================
drop policy if exists leads_select on public.leads;
create policy leads_select
  on public.leads for select
  to authenticated
  using (
    public.is_admin()
    or public.current_role_key() = 'management'
    or owner_id = auth.uid()
    or created_by = auth.uid()
  );

drop policy if exists leads_insert on public.leads;
-- `created_by = auth.uid()` alone would let ANY authenticated user create a
-- lead as themselves — including management, whose read-only guarantee is
-- supposed to hold at the database, not just in the UI. can_write_leads()
-- is what actually enforces it.
create policy leads_insert
  on public.leads for insert
  to authenticated
  with check (created_by = auth.uid() and public.can_write_leads());

drop policy if exists leads_update on public.leads;
-- The owner/creator branch is gated on can_write_leads() so that assigning a
-- lead to a management user does not hand them write access to it.
create policy leads_update
  on public.leads for update
  to authenticated
  using (
    public.is_admin()
    or ((owner_id = auth.uid() or created_by = auth.uid()) and public.can_write_leads())
  )
  with check (
    public.is_admin()
    or ((owner_id = auth.uid() or created_by = auth.uid()) and public.can_write_leads())
  );

drop policy if exists leads_delete on public.leads;
create policy leads_delete
  on public.leads for delete
  to authenticated
  using (public.is_admin());

-- Note: there is deliberately NO insert policy for `anon` on `leads`.
-- The visitor QR path goes through submit_visitor_lead(), a SECURITY
-- DEFINER function owned by a BYPASSRLS role, so it does not need (and
-- must not be granted) a client-facing insert policy.

-- =====================================================================
-- lead_products, lead_activities, follow_ups
--
-- These mirror the parent lead's visibility. Two different predicates
-- are used deliberately:
--   - SELECT mirrors the full `leads` SELECT predicate (admin, management,
--     owner, creator) so read visibility matches the parent lead exactly.
--   - INSERT/UPDATE/DELETE mirror only the `leads` WRITE predicate (admin,
--     owner, creator) with NO management branch, because "management is
--     read-only, enforced in the database" is a global invariant — a
--     management branch may not appear in ANY write policy, including
--     these child tables.
-- =====================================================================
do $$
declare
  t text;
begin
  foreach t in array array['lead_products', 'lead_activities', 'follow_ups']
  loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format($f$
      create policy %I_select on public.%I for select
      to authenticated
      using (
        exists (
          select 1 from public.leads l
          where l.id = %I.lead_id
            and (
              public.is_admin()
              or public.current_role_key() = 'management'
              or l.owner_id = auth.uid()
              or l.created_by = auth.uid()
            )
        )
      )
    $f$, t, t, t);

    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format($f$
      create policy %I_insert on public.%I for insert
      to authenticated
      with check (
        exists (
          select 1 from public.leads l
          where l.id = %I.lead_id
            and (
              public.is_admin()
              or ((l.owner_id = auth.uid() or l.created_by = auth.uid())
                  and public.can_write_leads())
            )
        )
      )
    $f$, t, t, t);

    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format($f$
      create policy %I_update on public.%I for update
      to authenticated
      using (
        exists (
          select 1 from public.leads l
          where l.id = %I.lead_id
            and (
              public.is_admin()
              or ((l.owner_id = auth.uid() or l.created_by = auth.uid())
                  and public.can_write_leads())
            )
        )
      )
      with check (
        exists (
          select 1 from public.leads l
          where l.id = %I.lead_id
            and (
              public.is_admin()
              or ((l.owner_id = auth.uid() or l.created_by = auth.uid())
                  and public.can_write_leads())
            )
        )
      )
    $f$, t, t, t, t);

    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format($f$
      create policy %I_delete on public.%I for delete
      to authenticated
      using (
        exists (
          select 1 from public.leads l
          where l.id = %I.lead_id
            and (
              public.is_admin()
              or ((l.owner_id = auth.uid() or l.created_by = auth.uid())
                  and public.can_write_leads())
            )
        )
      )
    $f$, t, t, t);
  end loop;
end;
$$;

-- =====================================================================
-- audit_logs — SELECT admin only, no client INSERT/UPDATE/DELETE policy.
-- Rows arrive only via log_audit(), a SECURITY DEFINER trigger owned by
-- a BYPASSRLS role, so the absence of a write policy is intentional.
-- =====================================================================
drop policy if exists audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin
  on public.audit_logs for select
  to authenticated
  using (public.is_admin());

-- =====================================================================
-- submit_visitor_lead(p_exhibition_code, p_payload)
--
-- Anonymous visitor-QR intake. SECURITY DEFINER, granted to `anon`.
-- Strictly whitelists which payload keys are read — lead_score, owner_id,
-- lead_code, priority, status and created_by are NEVER read from
-- p_payload; they are either hardcoded here or left to column defaults /
-- the assign_lead_code() trigger. Any of those keys present in the
-- client-supplied JSON are silently ignored.
-- =====================================================================
create or replace function public.submit_visitor_lead(
  p_exhibition_code text,
  p_payload jsonb
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_exhibition public.exhibitions%rowtype;
  v_lead_code  text;
  v_lead_id    uuid;
begin
  select * into v_exhibition
  from public.exhibitions
  where code = p_exhibition_code
    and is_active = true;

  if not found then
    raise exception 'submit_visitor_lead: unknown or inactive exhibition code %', p_exhibition_code
      using errcode = 'invalid_parameter_value';
  end if;

  insert into public.leads (
    exhibition_id, client_uuid,
    full_name, company_name, designation, email, mobile, country, city,
    website, linkedin_url,
    industry_id, company_type, company_size,
    requirement_types, requirement_description,
    project_name, application, estimated_quantity, expected_machine_quantity,
    expected_project_value, currency, current_supplier, existing_technology,
    target_technology, production_location, project_stage, timeline,
    is_decision_maker,
    notes, next_action, next_follow_up_date, consent,
    business_card_url, voice_note_url,
    -- Hardcoded / never read from p_payload:
    source, status, owner_id, created_by
  )
  values (
    v_exhibition.id,
    coalesce(nullif(p_payload->>'client_uuid', '')::uuid, gen_random_uuid()),
    p_payload->>'full_name',
    p_payload->>'company_name',
    p_payload->>'designation',
    p_payload->>'email',
    p_payload->>'mobile',
    p_payload->>'country',
    p_payload->>'city',
    p_payload->>'website',
    p_payload->>'linkedin_url',
    nullif(p_payload->>'industry_id', '')::uuid,
    p_payload->>'company_type',
    p_payload->>'company_size',
    coalesce(
      (select array_agg(x) from jsonb_array_elements_text(coalesce(p_payload->'requirement_types', '[]'::jsonb)) as x),
      '{}'::text[]
    ),
    p_payload->>'requirement_description',
    p_payload->>'project_name',
    p_payload->>'application',
    p_payload->>'estimated_quantity',
    nullif(p_payload->>'expected_machine_quantity', '')::integer,
    nullif(p_payload->>'expected_project_value', '')::numeric,
    coalesce(nullif(p_payload->>'currency', ''), 'INR'),
    p_payload->>'current_supplier',
    p_payload->>'existing_technology',
    p_payload->>'target_technology',
    p_payload->>'production_location',
    p_payload->>'project_stage',
    p_payload->>'timeline',
    coalesce((p_payload->>'is_decision_maker')::boolean, false),
    p_payload->>'notes',
    p_payload->>'next_action',
    nullif(p_payload->>'next_follow_up_date', '')::date,
    coalesce((p_payload->>'consent')::boolean, false),
    p_payload->>'business_card_url',
    p_payload->>'voice_note_url',
    -- forced, ignoring any client-supplied values:
    'visitor_qr',
    'new',
    null,
    null
  )
  returning id, lead_code into v_lead_id, v_lead_code;

  -- Product interest. The visitor form lets people tick the laser and
  -- automation capabilities they came to ask about, and dropping that on the
  -- floor would strip the most useful part of a self-served enquiry.
  --
  -- Ids are joined against `products` rather than trusted, so an arbitrary
  -- uuid posted to this endpoint inserts nothing. Inactive products are
  -- rejected the same way.
  insert into public.lead_products (lead_id, product_id)
  select v_lead_id, p.id
  from jsonb_array_elements_text(coalesce(p_payload->'product_ids', '[]'::jsonb)) as x
  join public.products p
    on p.id = (case when x ~ '^[0-9a-fA-F-]{36}$' then x::uuid else null end)
  where p.is_active
  on conflict (lead_id, product_id) do nothing;

  return v_lead_code;
end;
$$;

revoke all on function public.submit_visitor_lead(text, jsonb) from public;
grant execute on function public.submit_visitor_lead(text, jsonb) to anon;
grant execute on function public.submit_visitor_lead(text, jsonb) to authenticated;

-- =====================================================================
-- log_audit() — writes audit_logs for lead insert/update and
-- follow_up insert/update. SECURITY DEFINER so it can write audit_logs,
-- which has no client-facing write policy.
-- =====================================================================
create or replace function public.log_audit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor       uuid := auth.uid();
  v_actor_email text;
begin
  select email into v_actor_email from public.users where id = v_actor;

  if tg_table_name = 'leads' then

    if tg_op = 'INSERT' then
      insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
      values (
        'lead_created', 'lead', new.id, v_actor, v_actor_email,
        jsonb_build_object('lead_code', new.lead_code, 'status', new.status, 'priority', new.priority)
      );
      return new;
    end if;

    if tg_op = 'UPDATE' then
      -- Generic update record.
      insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
      values (
        'lead_updated', 'lead', new.id, v_actor, v_actor_email,
        jsonb_build_object(
          'status_changed', new.status is distinct from old.status,
          'priority_changed', new.priority is distinct from old.priority
        )
      );

      -- Status and priority changes are additionally captured distinctly,
      -- as their own audit_logs rows, per the schema contract.
      if new.status is distinct from old.status then
        insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
        values (
          'status_changed', 'lead', new.id, v_actor, v_actor_email,
          jsonb_build_object('from', old.status, 'to', new.status)
        );
      end if;

      if new.priority is distinct from old.priority then
        insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
        values (
          'priority_changed', 'lead', new.id, v_actor, v_actor_email,
          jsonb_build_object('from', old.priority, 'to', new.priority)
        );
      end if;

      return new;
    end if;

  elsif tg_table_name = 'follow_ups' then

    if tg_op = 'INSERT' then
      insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
      values (
        'follow_up_created', 'follow_up', new.id, v_actor, v_actor_email,
        jsonb_build_object('lead_id', new.lead_id, 'due_date', new.due_date, 'status', new.status)
      );
      return new;
    end if;

    if tg_op = 'UPDATE' then
      insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
      values (
        'follow_up_updated', 'follow_up', new.id, v_actor, v_actor_email,
        jsonb_build_object('from_status', old.status, 'to_status', new.status)
      );
      return new;
    end if;

  end if;

  return new;
end;
$$;

drop trigger if exists trg_leads_log_audit on public.leads;
create trigger trg_leads_log_audit
  after insert or update on public.leads
  for each row execute function public.log_audit();

drop trigger if exists trg_follow_ups_log_audit on public.follow_ups;
create trigger trg_follow_ups_log_audit
  after insert or update on public.follow_ups
  for each row execute function public.log_audit();
