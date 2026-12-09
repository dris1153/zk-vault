# Security Model

## Goal

Zero-knowledge personal credential vault: the server (Next.js API gateway + self-hosted PostgreSQL) stores only bcrypt auth hashes, hashed session tokens, and ciphertext, and never has access to plaintext or any key material.

## Key hierarchy (envelope encryption)

```
Master Password
 |- Argon2id(salt = SHA-256(email), AUTH_KDF)  -> authSecret  -> POST /api/auth/* (bcrypt hashed in DB)
 |- Argon2id(saltMaster [random, in DB])       -> KEK_master  -> unwraps the DEK

Recovery Key (24-word BIP39)
 |- Argon2id(saltRecovery [random, in DB])     -> KEK_recovery -> unwraps the DEK

DEK (random 256-bit, RAM only when unlocked)
 |- AES-256-GCM(KEK_master)   -> wrapped_dek_master    (stored)
 |- AES-256-GCM(KEK_recovery) -> wrapped_dek_recovery  (stored)
 |- AES-256-GCM(DEK, iv)      -> each item's encrypted_data
```

- **Argon2id** params: 64 MiB, 3 iterations, p=1, 32-byte output (KEK). The auth derivation uses a fixed cost (`AUTH_KDF`) and an email-derived salt so login needs no prior DB read (avoids a read-config-before-auth circular dependency).
- **AES-256-GCM** with a fresh random 12-byte IV per encryption; the auth tag rejects any tampering or wrong key.
- **DEK** lives only in browser RAM while unlocked; wiped on lock/auto-lock. Raw key bytes are `fill(0)`-scrubbed after each wrap/unwrap (best-effort). When `lockOnHiddenAfterMs` is > 0 (default 60s), switching tabs or apps keeps the DEK in RAM for that grace window so users can paste 2FA codes without re-unlocking; users requiring zero grace window can set it to `0` (Immediate).

## Data stored in PostgreSQL

- `vault_users`: `id`, canonical lowercase `email`, and `auth_hash` (cost-10 bcrypt hash of the 44-char base64 `authSecret`, compatible with migrated Supabase GoTrue `$2a$10$...` hashes).
- `vault_sessions`: `token_hash` (SHA-256 hex of a random 32-byte token stored in an `HttpOnly; SameSite=Lax` cookie), `user_id`, and `expires_at`. Locking the vault wipes RAM and revokes the server session.
- `vault_config` (1 row/user): `version`, `kdf_params` (costs + `saltMaster` + `saltRecovery`), `wrapped_dek_master`, `wrapped_dek_recovery`. All non-secret or ciphertext. **No saltAuth** (email-derived).
- `vault_items`: `type` + `favorite` (plaintext, for category counts/filters/pinning), `encrypted_data` + `iv` (ciphertext). Note that `type = 'authenticator'` reveals how many standalone 2FA items exist (same plaintext level as other item types), while issuers, accounts, and TOTP seeds remain encrypted inside `encrypted_data`. Everything sensitive is inside the ciphertext.
- **Server isolation & guardrails:** Every API query scopes strictly to `WHERE user_id = $sessionUserId` from the verified `HttpOnly` cookie, sets `Cache-Control: no-store`, and enforces same-origin `Origin` checks on mutating requests. `pnpm guard` fails builds if any server file (`lib/server/*`, `app/api/*`, `instrumentation.ts`, `"use server"`, or Server Component) imports `lib/crypto` or `lib/vault`.

## Recovery (Option A)

`changeMaster` never touches the recovery wrap, so the 24-word recovery key is a permanent escape hatch. To recover after a lost master password:

1. Create a new vault (new master) on any device.
2. Settings -> Backup -> Import your `.vault` file, unlocking it with the recovery key. Items are decrypted from the file and re-encrypted under the new vault's DEK.

Export bundles are ciphertext only (no DEK, no plaintext, no authSecret). Import is atomic on decrypt (a wrong key/corrupt item aborts before any write) and idempotent on write for same-user retries while remapping UUIDs owned by another user on shared multi-user deployments.

## Change-master safety

Because `vault_users` and `vault_config` live in the same PostgreSQL database, `POST /api/vault/change-master` verifies `currentAuthSecret`, updates `auth_hash`, merges `saltMaster` atomically via `jsonb_set`, updates `wrapped_dek_master`, and revokes sibling sessions inside a **single ACID SQL transaction**. There is no partial-brick window between auth and config updates.

## Multi-workspace & zero-knowledge member sharing

Personal vault items (`vault_items.workspace_id IS NULL`) stay encrypted directly under the user's personal `DEK`. Each shared workspace (`workspaces` table) generates an independent random 256-bit AES-GCM **Workspace Key (`WK`)** that encrypts both `workspaces.encrypted_meta` (workspace name) and every `vault_items` row belonging to that workspace.

- **Per-account ECDH P-256 keypair:** On registration (or lazy first unlock for legacy accounts via `POST /api/vault/keypair`), each user generates an ECDH P-256 keypair. The SPKI public key is stored on `vault_users.public_key` (with a `XXXX-XXXX-XX` SHA-256 fingerprint shown before inviting), while the PKCS8 private key is encrypted under the user's personal `DEK` in `vault_config.encrypted_private_key` and imported into RAM with `extractable: false`.
- **Zero-knowledge invites:** Inviting a registered teammate generates a fresh ephemeral ECDH P-256 keypair, runs ECDH against the recipient's public key, derives a 256-bit wrapping key via `HKDF-SHA256` with domain-separated `info = "zkvault-ws-key-v1:" + workspaceId`, and wraps `WK` with AES-256-GCM (`wrap_mode = 'ecdh'`). On acceptance (`POST /api/workspaces/[id]/accept`), the recipient unwraps `WK`, re-wraps it under their own `DEK` (`wrap_mode = 'dek'`), and activates membership.
- **Server-enforced RBAC & key-version guards:** Every workspace API route verifies active membership and role (`owner`, `editor`, `viewer`) on the server, protects against removing/demoting the last active `owner`, and serializes workspace item writes with `FOR SHARE` + `keyVersion` checks against concurrent key rotations.
- **Atomic key rotation on revocation:** Removing a member (`DELETE /api/workspaces/[id]/members/[userId]`) locks the workspace `FOR UPDATE`, generates `WK_new`, re-encrypts `encrypted_meta` and every workspace item client-side, re-wraps `WK_new` for all remaining members (`dek` wrap for caller, `ecdh` wrap for teammates), verifies exact remaining-member and item-id sets, increments `key_version`, and commits atomically. Remaining teammates transparently upgrade their post-rotation `ecdh` wrap back to `dek` on next unlock (`PATCH /api/workspaces/[id]/my-wrap`).

## Threats in scope vs out of scope

In scope (mitigated): PostgreSQL DB breach, backup leak, network interception, or server-side database dump - all yield only bcrypt auth hashes, hashed session tokens, and AES-256-GCM ciphertext.

Out of scope (cannot be solved by this architecture):

- **Compromised device** (keylogger/malware) captures the master password at entry.
- **Web supply-chain**: a compromised host/dependency could serve malicious JS that exfiltrates the DEK at runtime. Mitigated by strict CSP (`connect-src 'self' https://api.pwnedpasswords.com`), pinned/minimal deps, self-hosting, and the PWA service worker (precaches the build, so the code is pinned locally rather than re-fetched each load). A nonce-based CSP (removing `script-src 'unsafe-inline'`) was evaluated and intentionally NOT pursued: it conflicts with static prerendering (nonces need per-request rendering) and the residual is already mitigated for a self-hosted personal app by the above. The `'unsafe-inline'` for `script-src` is an accepted residual.
- **Lost master password AND lost recovery key/backup** = unrecoverable by design.
