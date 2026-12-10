# Cloud Mail & Self-Hosted Email Platforms Implementation

**Date:** 2026-12-10
**Plan:** [plan.md](../../plans/261210-1303-cloud-mail-and-email-platforms/plan.md)
**Branch:** `dev`

## Summary

Added a dedicated `Email` (`"mail"`) category to the Login `PlatformPicker` featuring self-hosted `Cloud Mail` (bundling the MIT-licensed `maillab/cloud-mail` PWA icon locally at `public/brand/cloud-mail.png`), `Mailcow`, `Roundcube`, and `Poste.io`, alongside `Gmail`, `Proton Mail`, and `Zoho Mail`. Hardened platform title and URL resolution against false positives from broad aliases, email addresses in titles or bare URLs, NFD Unicode diacritics, and subdomain precedence.

## Key Changes

- **Local brand assets (`public/brand/cloud-mail.png`, `lib/ui/custom-brand-icons.tsx`):** Saved the verified 4.5 KB 192x192 `maillab/cloud-mail` PNG locally (`CSP img-src 'self'`, zero external requests) and added inline SVG badges for `MailcowIcon`, `RoundcubeIcon`, `PosteIcon`, `ProtonMailIcon`, and `ZohoMailIcon`.
- **Mail platform registry (`lib/ui/platforms-mail.ts`, `lib/ui/platforms-extra.ts`):** Extended `PlatformCategory` with `"mail"` and `Platform` with `aliases?: string[]`, then defined the 7 email platforms in `MAIL_PLATFORMS` with `selfHosted: true` and `urlPlaceholder` for self-hosted deployments.
- **Hardened platform matching (`lib/ui/platforms.ts`):** Replaced lookbehind regex matching with NFC-normalized contiguous token-subsequence matching (`TITLE_PHRASES`), stripped embedded email addresses from titles before tokenization, blocked bare `user@host` email strings in `domainOf`, chose the longest matching subdomain suffix in `findPlatform` (`sub.mail.google.com` -> `gmail`), and skipped dot-qualified platform IDs like `poste` (`Poste.io`) from bare single-token matching.
- **Picker UX & docs (`components/platform-picker.tsx`, `app/docs/tinh-nang/page.tsx`):** Added `aliases` and `urlPlaceholder` search matching in `PlatformPicker`, preserved self-hosted platform logos when editing legacy URLs to custom domains, kept every modified source file under 200 lines, and updated `/docs/tinh-nang`.

## Verification

- `pnpm guard`: passed (zero plaintext/Supabase violations).
- `pnpm typecheck`: passed (`tsc --noEmit`).
- `pnpm test`: passed (9 test files, 65/65 tests including `lib/ui/__tests__/platforms-mail.test.ts`).
- `pnpm build`: passed (Next.js 15.5.19 production build + Serwist `/sw.js`, 13/13 static pages).
