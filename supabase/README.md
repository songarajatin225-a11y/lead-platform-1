# TEAL LeadConnect — Supabase database layer

This directory is the single source of truth for the Postgres schema behind
TEAL LeadConnect. Column names/types come from `src/lib/database.types.ts`;
behavioural details (keys, triggers, RPCs, RLS) come from
`docs/SCHEMA_CONTRACT.md`. Read those two files before changing anything here.

## Files, in apply order

| # | File | What it does |
|---|------|---------------|
| 1 | `migrations/0001_schema.sql`         | `pgcrypto` extension, all 14 tables, constraints, indexes, `set_updated_at()` / `assign_lead_code()` triggers. |
| 2 | `migrations/0002_rls.sql`            | Enables RLS on all 14 tables, `current_role_key()` / `is_admin()` helpers, every policy, `submit_visitor_lead()` RPC, `log_audit()` trigger. |
| 3 | `migrations/0003_seed_reference.sql` | Roles, industries, products, lead sources/statuses, scoring rules, default settings, the `PROD26` exhibition. Reference data only — safe for every environment, including production. |
| 4 | `migrations/0004_grants.sql`         | **Required.** Table privileges for the `anon` / `authenticated` roles, plus the anon SELECT policies for `industries` and `products`. |
| 5 | `migrations/0005_export_audit.sql`   | `log_export_audit()` — the sanctioned way for the app to append a `lead_exported` row, since `audit_logs` has no client INSERT policy. |
| — | `seed_demo.sql`                       | 25 obviously-fake demo leads + related rows. **Local/staging demos only — never run against production.** |

Do not skip `0004`. RLS decides *which rows* a role may touch; it does not
grant the privilege to touch the table at all. Without those grants every
request fails with `permission denied for table leads` before a single policy
is evaluated, and the public visitor form renders with empty industry and
product pickers. A fresh Supabase project often masks this with its own
default privileges — that is a property of how the project was provisioned,
not of this schema, so the grants are explicit here.

`0001`–`0005` are numbered migrations; `seed_demo.sql` deliberately lives
outside `migrations/` so it is never picked up by `supabase db push` /
`db reset` automatically and has to be applied as a separate, explicit step.

## Option A — Supabase CLI

```bash
# from the repo root, once, to point the CLI at your project:
supabase link --project-ref <your-project-ref>

# apply 0001 through 0005 in order:
supabase db push

# then, only for a local/staging demo environment:
psql "$(supabase db url)" -f supabase/seed_demo.sql --set=stdin=off
```

`supabase db push` applies every file under `migrations/` in filename
order and records each as applied, so re-running it is a no-op once the
three migrations are in place. It does **not** run `seed_demo.sql` — that
file is applied manually, on purpose (see above).

If you don't have a linked project yet and want a fully local stack instead:

```bash
supabase start          # spins up local Postgres + API via Docker
supabase db reset       # runs everything under migrations/ against it
psql "$(supabase db url)" -f supabase/seed_demo.sql
```

The Supabase CLI is not currently a project devDependency
(`package.json` only lists `@supabase/supabase-js` / `@supabase/ssr`, the
client libraries). Install it separately, e.g. `brew install supabase/tap/supabase`
or `npx supabase <command>`.

## Option B — SQL editor copy/paste

If you're working against a hosted Supabase project and don't have the CLI
set up:

1. Open the project's **SQL Editor** in the Supabase dashboard.
2. Paste the full contents of `migrations/0001_schema.sql`, run it.
3. Paste the full contents of `migrations/0002_rls.sql`, run it.
4. Paste the full contents of `migrations/0003_seed_reference.sql`, run it.
5. Paste the full contents of `migrations/0004_grants.sql`, run it.
6. Paste the full contents of `migrations/0005_export_audit.sql`, run it.
5. **Only for local/staging demo data**: paste and run `seed_demo.sql`.

Each file is idempotent (`create table if not exists`, `create or replace
function`, `drop policy if exists` + recreate, `on conflict do nothing`),
so re-running any of them is safe if you're not sure what already applied.
`seed_demo.sql` uses fixed lead ids with `on conflict (id) do nothing`, so
re-running it is a no-op rather than a duplicate flood — it will not,
however, retroactively add rows if you've since edited/deleted the demo
leads it created.

## Order matters

Apply strictly `0001` → `0002` → `0003` → (optionally) `seed_demo.sql`.
`0002` creates policies and RPCs that reference tables from `0001`; `0003`
seeds rows that `0002`'s reference-data policies then govern read access
to; `seed_demo.sql` requires the `PROD26` exhibition and the industries /
products / lead_statuses rows that `0003` seeds, and will raise a clear
exception naming the missing prerequisite if run out of order.

## Demo data vs. reference data

- **Reference data** (`0003_seed_reference.sql`) is real configuration —
  roles, the product catalogue, lead statuses/sources, scoring rules, the
  exhibition record. Apply it everywhere, including production.
- **Demo data** (`seed_demo.sql`) is throwaway, obviously-synthetic
  content for local development and demos: company names prefixed
  Demo/Sample/Test/Mock/Trial, `@example.com` emails, `+91 90000 0xxxx`
  phone numbers, contact names like "Demo Contact 7". It is written to
  tolerate a database with zero `auth.users` rows — every `owner_id` /
  `created_by` is resolved through a lookup that yields `NULL` rather than
  failing when no matching `public.users` row exists yet, and no
  auth-user UUID is ever hardcoded. Do not run it against production.

## Verification status

See the delivering agent's final report in the conversation history for
what was and wasn't actually executed against a real Postgres instance at
the time these files were written.
