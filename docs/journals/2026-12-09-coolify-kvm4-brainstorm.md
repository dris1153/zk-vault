# 2026-12-09 - Self-Hosted KVM4 Coolify Deployment Brainstorm

Brainstorm + plan only, no deployment code written yet. The user wants to drop Vercel deployment and self-host ZKVault on the KVM4 Coolify server (`v4.7.10`) at `https://credential-vault.88os.ai`, tracking branch `main` from `dris1153/zk-vault`.

## Infrastructure Findings & Decisions

- **Live DNS verified:** `credential-vault.88os.ai` already resolves to KVM4 (`A` record, TTL 300), enabling immediate Let's Encrypt HTTPS issuance via Coolify's Traefik proxy (mandatory for `window.crypto.subtle`, WebAuthn PRF `rpId`, Serwist PWA `/sw.js`, and `Secure` cookies).
- **Multi-stage `Dockerfile` + Next.js `output: "standalone"`:** Selected over full `node_modules` and Nixpacks to keep the runtime image ~170 MB / ~80 MB RAM on the shared KVM4 VPS, pin `pnpm@11.5.1` deterministically in build stages, and run as non-root `nextjs:nodejs` (UID 1001).
- **Explicit `db/` copy in runner stage:** `lib/server/migrate.ts` reads `db/migrations/*.sql` via `fs.readdirSync` at startup (`instrumentation.ts`), which Next.js standalone file tracing skips; `Dockerfile` must explicitly copy `/app/db` into the runner image.
- **Healthcheck + zero-downtime rolling deploy:** Add lightweight `GET /api/health` (`ensureMigrated()` + `SELECT 1`, zero crypto imports) and wire Coolify's HTTP healthcheck to `/api/health` so Traefik only switches traffic after pending SQL migrations succeed.
- **Internal Docker PostgreSQL bridge:** `shared-postgres` (`yxyfliwyr3osmd3heg3iyk9i`, `postgres:18-alpine`) runs on the same KVM4 `coolify` Docker network; ZKVault will connect internally via `yxyfliwyr3osmd3heg3iyk9i:5432?sslmode=require` with runtime-only Coolify env vars (`is_buildtime: false, is_runtime: true`) so `DATABASE_URL` never enters Docker build layers.
- **Branch release without local branch switching:** Stay on local `dev`, push `origin/dev`, and merge `dev -> main` remotely via GitHub PR (`gh pr create` + `gh pr merge`, matching PR #2 and PR #3).

## Next

Implementation plan saved at `plans/261209-2333-coolify-kvm4-deployment/plan.md` (3 phases: Docker standalone + `/api/health` + docs, remote `dev -> main` PR release, and KVM4 Coolify provisioning + live HTTPS verification). Brainstorm report at `plans/reports/brainstorm-261209-2333-coolify-kvm4-deployment.md`.
