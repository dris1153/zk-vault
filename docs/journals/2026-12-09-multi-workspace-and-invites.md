# 2026-12-09: Multi-Workspace & Zero-Knowledge Member Invites

## Summary

Implemented full multi-workspace support and zero-knowledge member invites across ZKVault using native Web Crypto (`ECDH P-256` + `HKDF-SHA256` + `AES-256-GCM`) and additive PostgreSQL schema migration `db/migrations/0002_workspaces.sql`, with zero new npm dependencies and zero SMTP requirements.

## What Was Built

- **Crypto & Schema (Phase 1):** Added `lib/crypto/sharing.ts` (non-extractable in-RAM ECDH private keys, 64-bit `XXXX-XXXX-XXXX-XXXX` SHA-256 public-key fingerprints, random 256-bit `Workspace Key (WK)`, personal `DEK` key wrapping, and ephemeral ECDH + HKDF-SHA256 wrapping bound to `workspaceId`), additive DDL `db/migrations/0002_workspaces.sql` (`workspaces`, `workspace_members`, `vault_users.public_key`, `vault_config.encrypted_private_key`, `vault_items.workspace_id`), and strict neutral wire validators in `lib/types/workspace.ts` and `lib/types/vault.ts`.
- **Server API & RBAC (Phase 2):** Added `lib/server/workspaces.ts`, `lib/server/workspace-rotation.ts`, keypair backfill (`POST /api/vault/keypair`), authenticated public-key lookup (`GET /api/users/public-key`), workspace CRUD & membership routes (`app/api/workspaces/**`), manual owner key rotation (`POST /api/workspaces/[id]/rotate-key`), atomic item move (`POST /api/vault/items/[id]/move`), and workspace-scoped RBAC (`owner` / `editor` / `viewer`) across `/api/vault/items/*`.
- **Client Lifecycle & Stores (Phase 3):** Built `lib/api/workspaces.ts`, in-RAM `lib/vault/workspaces-store.ts`, `lib/vault/workspace-ui-store.ts`, `lib/vault/workspace-loader.ts`, `lib/vault/workspace-actions.ts`, and `lib/vault/workspace-rotation.ts`. Wired transparent legacy keypair backfill, workspace loading, and RAM cleanup across master unlock, biometric PRF unlock, and lock.
- **Campsite UI Integration (Phase 4):** Added `WorkspaceSwitcher` (desktop sidebar + compact mobile header + manual sync button), `WorkspaceCreateModal`, `WorkspaceInvitesModal`, `WorkspaceInviteForm`, `WorkspaceMembersModal` (`WorkspaceMemberRow` + `WorkspaceMembersFooter`), `MoveItemModal`, and `WorkspaceModals`. Added `Kho hiện tại | Tất cả` toggle with workspace badges to `CodesScreen`, strict read-only UI for `viewer`, and own public-key fingerprint display in `SettingsAccount`.
- **Tests, Live Verification & Docs (Phase 5):** Added `lib/crypto/__tests__/sharing.test.ts`, extended `lib/ui/__tests__/codes.test.ts`, added live PostgreSQL verification (`scripts/verify-workspaces.ts` invoked from `scripts/verify-db.ts`), and updated `/docs/tinh-nang`, `/docs/bao-mat`, `docs/security-model.md`, and `README.md`.

## Security Review Hardening Applied

A dedicated `code-reviewer` audit flagged critical concurrency and zero-knowledge edge cases, all resolved before sign-off:

- **Silent data-loss prevention on rotation (C1):** Rotation now sends `expectedIv` per item and locks `vault_items FOR UPDATE`, rejecting with `409` if any item changed concurrently.
- **Mandatory `keyVersion` enforcement (C2):** All shared-workspace item writes (`POST`, cipher `PATCH`, `move`, `import`) now require `keyVersion` / `targetKeyVersion` matching the current workspace key version.
- **Deadlock-free canonical lock order (C3):** Introduced `lockItemAndWorkspaces` locking involved `workspaces FOR SHARE` in ascending UUID order before locking `vault_items FOR UPDATE`, and mapped PostgreSQL `40P01`/`40001` to HTTP `409`.
- **Post-lock RAM repopulation guard (C4):** Added a monotonic `epoch` counter to `useSession` so in-flight async `loadWorkspaces` / `loadItems` resolutions are dropped if `lock()` fires mid-unlock, and cleaned up partial sessions on unlock error.
- **Oracle, rate-limit, curve, and UX hardening (H1-H7, M3-M5, L1/L3/L4):** Checked membership before `key_version` in `/accept` and `/my-wrap`; dropped `userId` from `/api/users/public-key` and added sliding-window rate limits; made `ab()` zero-copy and wrapped all key buffers in `try/finally`; validated P-256 curve points on server and enforced `wrapMode` invariants with `unnest` batch member updates; added manual `POST /api/workspaces/[id]/rotate-key` for post-leave revocation; upgraded fingerprints to 64-bit and surfaced own fingerprint in `SettingsAccount`; added `userId`-based `isSelf`, 409 auto-sync, request sequence guards, and error boundaries.

## Verification

- `pnpm guard`: PASS
- `pnpm typecheck`: PASS (0 errors)
- `pnpm test`: 7 files, 49/49 tests PASS
- `pnpm build`: PASS (Next.js 15 + Serwist SW + 21 API routes)
- `pnpm db:migrate`: applied `0002_workspaces.sql` cleanly on live PostgreSQL
- `pnpm verify:db`: 10/10 live PostgreSQL checks PASS (including ECDH invite/accept, shared decryption, and atomic `WK_1 -> WK_2` rotation on kick) with throwaway cleanup
- All 31 new `.ts`/`.tsx` files strictly `<= 200` lines with zero em-dashes/en-dashes.
