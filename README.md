# ZKVault - Zero-Knowledge 2FA & Credential Vault

An end-to-end encrypted vault for 2FA TOTP codes (with Google Authenticator bulk QR import), logins (credential & OAuth), crypto wallets & seed phrases, SSH keys, API keys, database credentials, and secure notes. All encryption happens in your browser; PostgreSQL only ever stores bcrypt auth hashes, hashed session tokens, and AES-256-GCM ciphertext.

Built with Next.js 15 (App Router) + self-hosted PostgreSQL (`pg`) + Tailwind CSS v4 (Campsite light theme per `DESIGN.md`).

## Security model

- **Zero-knowledge.** Your master password and DEK never leave the browser. Encryption and decryption run client-side only; `pnpm guard` fails the build if any server file (`app/api/*`, `lib/server/*`, `instrumentation.ts`, or Server Components) imports `lib/crypto` or `lib/vault`.
- **Envelope encryption.** A random 256-bit Data Encryption Key (DEK) encrypts every item (`AES-256-GCM` with random 12-byte IV). The DEK is wrapped separately by `KEK_master` (Argon2id from master password) and `KEK_recovery` (Argon2id from 24-word BIP-39 recovery key).
- **Email-derived auth salt.** The login secret is `Argon2id(master, salt = SHA-256(email))` with fixed cost (`AUTH_KDF`), hashed with `bcryptjs` on the server and backed by `HttpOnly; SameSite=Lax` DB sessions (`vault_sessions`).
- **Atomic key rotation.** Registration and master password rotation each run inside a single ACID PostgreSQL transaction (`vault_users` + `vault_config` + `vault_sessions`).
- **Multi-workspace & zero-knowledge sharing.** Keep a permanent Personal vault alongside unlimited shared workspaces. Each shared workspace uses its own random 256-bit Workspace Key (`WK`), invites registered ZKVault users via ephemeral ECDH P-256 + HKDF-SHA256 + AES-256-GCM (with owner/editor/viewer RBAC), and performs an atomic `WK` key rotation when a member is removed.
- **No "forgot password".** If you lose your master password, recover with your 24-word recovery key + your encrypted `.vault` backup (Settings -> Backup). Lose both and the data is unrecoverable by design.
- **Residual risks (honest):** A compromised host/dependency could serve malicious JS on load, and a compromised device (keylogger/malware) is out of scope. Mitigated by strict CSP (`connect-src 'self' https://api.pwnedpasswords.com`), minimal pinned deps, self-hosting, and Serwist PWA static precaching. See `docs/security-model.md`.

## Setup

1. **PostgreSQL:** Provision a PostgreSQL 13+ database and get its URI (`postgres://<user>:<password>@<host>:<port>/<db>?sslmode=require`).
2. **Env:** Copy `.env.example` to `.env.local` and set `DATABASE_URL` (server-only; optional `DATABASE_SSL_STRICT=true` if using CA-signed certs). See `db/README.md`. The vault email is entered on the lock screen at first signup/unlock, not via env.
3. **Migrations:** Pending SQL migrations in `db/migrations/` run automatically on Next.js Node server startup (`instrumentation.ts`), or manually via `pnpm db:migrate`.
4. **Optional Supabase transfer:** Set `SUPABASE_DB_URL` temporarily alongside `DATABASE_URL` and run `pnpm db:migrate:supabase --dry-run` then `pnpm db:migrate:supabase` to copy existing users (with bcrypt hashes), `vault_config`, and `vault_items` verbatim.
5. **Verify:** `pnpm verify:db` (live end-to-end check against `DATABASE_URL` with automatic cleanup).
6. **Run locally:** `pnpm install && pnpm dev` -> http://localhost:3000.
7. **Self-host with Coolify / Docker:** Build the included 3-stage `Dockerfile` (`output: "standalone"`, exposes port `3000`, bundles `db/migrations` and `public/sw.js`), set `DATABASE_URL` and `DATABASE_SSL_STRICT` as **runtime-only** environment variables (never build args), enable HTTP healthcheck `GET /api/health`, and attach an **HTTPS** domain (mandatory for Web Crypto, WebAuthn PRF biometrics, and PWA service worker).

## Scripts

| Script | Purpose |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js dev / production build (runs `guard` first) / serve |
| `pnpm test` | Unit tests (Vitest: crypto, TOTP/codes, GA migration, settings, server auth/DB) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm guard` | Fail if any server file imports `lib/crypto`/`lib/vault` or any file imports Supabase |
| `pnpm db:migrate` | Apply pending SQL migrations in `db/migrations/` |
| `pnpm db:migrate:supabase` | One-time idempotent transfer from `SUPABASE_DB_URL` to `DATABASE_URL` |
| `pnpm verify:db` | Live end-to-end smoke test against `DATABASE_URL` (auto-cleans throwaway users) |
| `pnpm db:reset` | Drop + re-apply migrations on `DATABASE_URL` (DEV ONLY - wipes vault data) |

## Architecture

```
lib/crypto/     pure, framework-agnostic crypto (Argon2id KDF, AES-GCM, envelope, BIP-39 recovery)
lib/types/      neutral shared row & wire types (zero crypto imports)
lib/server/     server-only PostgreSQL pool, SSL parser, bcrypt/session auth, advisory-locked migrations
app/api/        thin zero-knowledge Route Handlers (auth, config, atomic rotations, ciphertext CRUD)
lib/api/        browser-only fetch client calling same-origin /api/*
lib/vault/      in-RAM session DEK, unlock/lock, CRUD, Fuse.js search, WebAuthn PRF biometric, health, export/import
lib/ui/         2FA codes engine, GA protobuf migration decoder, TOTP, registries, filters, clipboard & clock hooks
components/     lock screen, 2FA-first codes screen, master-detail vault screen, modals, pickers, settings
app/            App Router shell, PWA manifest/SW, and in-app Vietnamese /docs
db/             vanilla PostgreSQL migrations + setup guide
scripts/        db-migrate, db-migrate-from-supabase, verify-db, db-reset, zero-knowledge guard
```

Design system: `DESIGN.md` (Campsite light theme). Canonical Vietnamese user & self-host guide: the in-app **`/docs`** route.
