# 2026-12-09 - Multi-workspace and zero-knowledge member invites brainstorm

Brainstorm + plan only, no code yet. The user wants each ZKVault account to own and join multiple workspaces and invite other registered users into shared workspaces while preserving client-side zero-knowledge encryption.

## Decisions

- Keep a permanent private `"Cá nhân"` personal vault (`vault_items.workspace_id IS NULL`, encrypted directly with personal `DEK`) for 100% backwards compatibility with existing items and `.vault` backups, plus unlimited additional shared workspaces (`workspace_id = <uuid>`), each encrypted with its own random 256-bit `Workspace Key (WK)`.
- Encrypt workspace metadata (`{ name }`) with `WK` (`workspaces.encrypted_meta`) so PostgreSQL never stores plaintext workspace or project names.
- Use native Web Crypto `ECDH P-256` + `HKDF-SHA256` (info bound to `workspaceId`) + `AES-256-GCM` for zero-knowledge in-app email invites with zero new npm dependencies and zero SMTP requirements (rejected `RSA-OAEP-2048` due to key size/mobile speed and `@noble/curves` X25519 to avoid extra supply-chain deps).
- Store `vault_users.public_key` (65-byte raw base64) and `vault_config.encrypted_private_key` (PKCS#8 encrypted by personal `DEK`); legacy accounts transparently generate and persist their sharing keypair once on first unlock (`POST /api/vault/keypair`, guarded by `WHERE public_key IS NULL`).
- Enforce 3-role RBAC (`owner`, `editor`, `viewer`) in both UI and server API routes, with `>= 1 active owner` protection and an explicit `pending -> active` invite acceptance flow that re-wraps `WK` under the invitee's personal `DEK`.
- Automatically rotate `WK` (`key_version + 1`) inside one `FOR UPDATE` SQL transaction whenever an `owner` removes an active member, re-encrypting workspace metadata and items and re-wrapping `WK_new` to all remaining members' public keys (teammates silently upgrade their wrap back to `dek` on next unlock).
- Add a Campsite Workspace Switcher in desktop Sidebar and mobile header, plus a `Kho hiện tại | Tất cả` toggle with workspace badges on `Mã 2FA` (`CodesScreen`) and atomic cross-workspace `Move` / `Copy` item actions.

## Next

Plan at `plans/261209-2022-multi-workspace-and-invites/` (5 phases: sharing crypto & schema, workspace/invite API routes, client domain & key lifecycle, Campsite workspace UI & RBAC, tests & docs). Brainstorm report at `plans/reports/brainstorm-261209-2022-multi-workspace-and-invites.md`. Note `plans/` is gitignored.
