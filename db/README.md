# PostgreSQL setup

ZKVault uses a standard PostgreSQL 13+ server purely as a **ciphertext + auth-hash store**. It never receives your master password, DEK, recovery key, or plaintext items.

## 1. Configure environment

Copy `.env.example` to `.env.local` and set `DATABASE_URL` (server-only, never `NEXT_PUBLIC_`):

```env
DATABASE_URL=postgres://<db-user>:<db-password>@<host>:5432/<db-name>?sslmode=require
DATABASE_SSL_STRICT=false
```

- `?sslmode=require` (or `prefer`) encrypts the TLS connection and accepts self-signed VPS/Docker IP certificates by default.
- Set `DATABASE_SSL_STRICT=true` (or use `?sslmode=verify-full`) when your PostgreSQL server presents a CA-signed certificate matching its hostname.

## 2. Schema migrations

Pending SQL migrations in `db/migrations/` run **automatically** on Next.js Node server startup (`instrumentation.ts`, protected by `pg_advisory_lock`). You can also run them explicitly from the CLI:

```bash
pnpm db:migrate
```

## 3. One-time data transfer from old Supabase

If you already have accounts and encrypted items in an older Supabase project, temporarily set `SUPABASE_DB_URL` in `.env.local` alongside `DATABASE_URL` and run:

```bash
pnpm db:migrate:supabase --dry-run
pnpm db:migrate:supabase
```

The script copies real `auth.users` (preserving GoTrue `$2a$` bcrypt password hashes), `public.vault_config`, and `public.vault_items` inside one idempotent transaction. Existing users sign in with their exact same email, master password, and biometric unlock immediately. Remove `SUPABASE_DB_URL` from `.env.local` once transfer is verified.

## 4. Verify & dev reset

- Live end-to-end check against `DATABASE_URL` (uses throwaway `+zkverify` users and deletes them cleanly on exit): `pnpm verify:db`
- Dev-only destructive reset (drops all tables and re-applies `db/migrations/`): `pnpm db:reset -- --yes`
