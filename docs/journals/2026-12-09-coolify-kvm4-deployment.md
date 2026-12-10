# 2026-12-09 - Self-Hosted KVM4 Coolify Deployment Complete

## Summary

Completed end-to-end self-hosted Docker deployment of ZKVault on KVM4 Coolify (`v4.7.10`) at `https://credential-vault.88os.ai`, tracking branch `main` from `dris1153/zk-vault` and connected internally over the `coolify` Docker network to `shared-postgres`.

## What Was Delivered

- **Docker Standalone & Healthcheck (Phase 1):** Added `NEXT_OUTPUT_STANDALONE=true` gated `output: "standalone"` and dev-only `sharp` NFT tracing exclusion in `next.config.ts`, coalesced readiness endpoint `GET /api/health` (`app/api/health/route.ts`) running `ensureMigrated()` + `SELECT 1`, `query_timeout` + `keepAlive` in `lib/server/db-config.ts`, 3-stage `node:22-alpine` `Dockerfile` (root-owned read-only code/SW/migrations with non-root `nextjs` UID 1001 and `curl` for Coolify HTTP checks), hardened `.dockerignore`, and updated `app/docs/trien-khai/page.tsx` and `README.md` to drop Vercel in favor of Coolify/Docker self-hosting.
- **Git Release to `main` (Phase 2):** Committed deployment files on `dev` (`8a2228f`), pushed `origin/dev`, and merged `dev -> main` remotely via GitHub PR #4 (`4e77e69`) while keeping the local workspace untouched on `dev`.
- **KVM4 Coolify Provisioning & Live Verification (Phase 3):** Created Coolify project `zk-vault` (`d9q0lwitqv6blsv3nuvmpht8`) and Dockerfile application `zk-vault` (`fepdfvgenoe1h4ph6p097wup`), configured HTTP `/api/health` healthcheck and runtime-only (`is_buildtime: false`) internal `DATABASE_URL` (`yxyfliwyr3osmd3heg3iyk9i:5432`) + `DATABASE_SSL_STRICT=false`, deployed commit `4e77e69` in 170s, and verified container boot in 181ms.

## Code Review Hardening Applied

- Removed `--chown=nextjs:nodejs` from static/server/SW/migration copies in `Dockerfile` so runtime user `nextjs` cannot overwrite `public/sw.js` or static JS bundles; created writable `.next/cache` only.
- Merged `builder` directly from `deps` (`FROM deps AS builder`) and copied only `db/migrations` into `runner`.
- Hardened `.dockerignore` against local key/cert/backup files (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.vault`) and local Serwist artifacts (`public/sw.js*`).
- Added in-flight promise coalescing and sanitized server-side error logging to `app/api/health/route.ts`.

## Live Production Verification

- Coolify application status: `running:healthy` (`Ready in 181ms`).
- `GET https://credential-vault.88os.ai/api/health`: HTTP `200`, `{"ok":true}`, `Cache-Control: no-store`.
- `GET https://credential-vault.88os.ai/`: HTTP `200`, `Strict-Transport-Security` and `Content-Security-Policy` headers verified.
- `GET https://credential-vault.88os.ai/sw.js`: HTTP `200` (38,613 bytes, Serwist PWA service worker live).
