# 2026-12-09 - Migrate from Supabase to self-hosted PostgreSQL brainstorm

Brainstorm + plan only, no code yet. The user wants to remove all Supabase runtime and infrastructure dependencies (`@supabase/supabase-js`, GoTrue Auth, PostgREST, `auth.uid()` RLS, `NEXT_PUBLIC_SUPABASE_*`) and run ZKVault directly against a self-hosted PostgreSQL server configured via `DATABASE_URL=postgres://<db-user>:<db-password>@<host>:5432/<db-name>?sslmode=require`.

## Decisions

- Use raw `pg` Pool + thin Next.js App Router Route Handlers (`app/api/*`) as a zero-knowledge ciphertext gateway (rejected Drizzle + Better Auth per YAGNI and rejected Server Actions + stateless JWT to keep HTTP status codes explicit and avoid extra secret env vars).
- Replace Supabase Auth with `public.vault_users` and `public.vault_sessions` backed by `HttpOnly; SameSite=Lax` cookies storing SHA-256 hashes of 32-byte random tokens (`DATABASE_URL` is the only required runtime env var; `lock()` also fires background session revocation).
- Hash and verify `authSecret` with pure-JS `bcryptjs` (cost 10) so `$2a$10$...` password hashes copied directly from Supabase `auth.users.encrypted_password` keep working without password resets or re-encryption.
- Combine registration (`vault_users` + `vault_config` + `vault_sessions`) and master password rotation (`auth_hash` + `jsonb_set` `saltMaster` + `wrapped_dek_master` + sibling session revocation) into single ACID PostgreSQL transactions, eliminating orphan users and the legacy two-service rollback probing in `lib/vault/change-master.ts`.
- Keep open multi-user email registration and fix the cross-user global UUID primary-key collision on `.vault` import (`POST /api/vault/items/import` remaps UUIDs owned by another user while staying idempotent for same-user re-imports).
- Strip `sslmode` before passing `connectionString` to `pg.Pool` so `pg-connection-string` v2 does not override `?sslmode=require` into `verify-full` on self-signed IP certs (default `rejectUnauthorized: false` for `require`/`prefer`, opt-in strict CA via `DATABASE_SSL_STRICT=true`).
- Run idempotent SQL migrations from `db/migrations/*.sql` with `pg_advisory_lock(84729104)` both automatically on Node boot (`instrumentation.ts`) and via CLI (`pnpm db:migrate`).
- Skip synthetic demo seeding; provide `pnpm db:migrate:supabase` (`scripts/db-migrate-from-supabase.ts`, with `--dry-run`) to transfer real `auth.users`, `vault_config`, and `vault_items` directly from `SUPABASE_DB_URL` to `DATABASE_URL` inside one transaction.
- Strengthen `pnpm guard` to cover `lib/server/`, `instrumentation.ts`, Server Components under `app/`, and forbid re-introducing `@supabase/supabase-js` or `@/lib/supabase`. Keep `"Supabase"` brand icons in `lib/ui/db-engines.ts` and `lib/ui/services.ts` untouched.

## Next

Plan at `plans/261209-1013-postgres-migration/` (5 phases: database schema & migration engine, server auth & ciphertext API routes, client API adapter & Supabase removal, Supabase data transfer scripts & guard, tests & docs overhaul). Brainstorm report at `plans/reports/brainstorm-261209-1013-postgres-migration.md`. Note `plans/` is gitignored.
