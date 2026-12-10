# 2026-12-10 - Cloud Mail & Email Platforms Brainstorm

Brainstorm + plan only, no application code or image assets written yet. The user wants a dedicated self-hosted `Cloud Mail` platform for Login items with an appropriate icon, plus popular SaaS and self-hosted webmail providers in the platform picker.

## Architectural Decisions

- **Official `maillab/cloud-mail` local icon (`public/brand/cloud-mail.png`):** Identified `maillab/cloud-mail` (MIT license, demo domain `skymail.ink` matching existing user items) as the target self-hosted Cloud Mail project; bundle its 4.5 KB PNG locally to preserve zero external requests (`CSP img-src 'self'`).
- **Dedicated `"mail"` (`"Email"`) platform category:** Group 7 email platforms in `lib/ui/platforms-mail.ts` - self-hosted `Cloud Mail`, `Mailcow`, `Roundcube`, and `Poste.io` (`selfHosted: true` with auto-focused custom domain input), plus `Gmail` (`developer-icons`), `Proton Mail`, and `Zoho Mail` (scoped to `mail.zoho.com` and `"zoho mail"`/`"zohomail"`).
- **Multi-word & single-token `aliases` without `username` inference:** Add optional `aliases?: string[]` to `Platform` so `PlatformPicker` search and `findPlatformInTitle` match `"Cloud Mail"`, `"Skymail"`, `"Webmail"`, `"Proton Mail"`, and `"Poste.io"` on Unicode word boundaries (lighting up legacy `"DrisDevA Skymail"` items automatically) while strictly avoiding `username` `@domain` inference so `@gmail.com` login emails never falsely stamp Gmail onto unrelated sites.

## Next

Implementation plan saved at `plans/261210-1303-cloud-mail-and-email-platforms/plan.md` across 2 phases (mail icons & registry, alias matching + picker search + unit tests + verification). Brainstorm report at `plans/reports/brainstorm-261210-1303-cloud-mail-and-email-platforms.md`.
