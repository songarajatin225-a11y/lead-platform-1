-- ============================================================================
-- 0005_export_audit.sql — record lead exports in the audit trail
--
-- `audit_logs` deliberately has no client INSERT policy: rows must arrive only
-- through trusted code, so the trail cannot be forged or back-dated. Triggers
-- cover created/updated/assigned/status/priority/follow-up events, but an
-- export is not a table mutation — no trigger can observe it.
--
-- This SECURITY DEFINER function is the one sanctioned way for the application
-- to append an export event. It writes the actor from auth.uid() rather than
-- from anything the caller supplies, so a client cannot attribute its export
-- to somebody else.
-- ============================================================================

create or replace function public.log_export_audit(
  p_rows   integer,
  p_format text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
begin
  if auth.uid() is null then
    raise exception 'log_export_audit: no authenticated user';
  end if;

  -- Defensive bounds: these values are written verbatim into the trail.
  if p_format not in ('xlsx', 'csv') then
    raise exception 'log_export_audit: unsupported format %', p_format;
  end if;

  select email into v_email from public.users where id = auth.uid();

  insert into public.audit_logs (action, entity_type, entity_id, actor_id, actor_email, changes)
  values (
    'lead_exported',
    'leads',
    null,
    auth.uid(),
    v_email,
    jsonb_build_object('rows', greatest(p_rows, 0), 'format', p_format)
  );
end;
$$;

comment on function public.log_export_audit(integer, text) is
  'Appends a lead_exported entry to audit_logs. SECURITY DEFINER because '
  'audit_logs intentionally has no client INSERT policy; the actor is taken '
  'from auth.uid(), never from the caller.';

-- Management can export, so it needs execute here even though it may not
-- write lead data. Anon must never reach this.
grant execute on function public.log_export_audit(integer, text) to authenticated;
revoke execute on function public.log_export_audit(integer, text) from anon;
