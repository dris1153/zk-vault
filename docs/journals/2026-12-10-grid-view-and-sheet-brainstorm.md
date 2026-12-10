# 2026-12-10 - Compact Grid Layout & On-Demand Right Sheet Brainstorm

Brainstorm + plan only, no application code written yet. The user wants to replace Vault's wide single-column rows and permanently reserved 400px empty right pane with a compact multi-column Grid and an on-demand right-side detail sheet that only opens when an item is clicked, plus sync the compact Grid to the `Mã 2FA` tab.

## Architectural Decisions

- **Full-width auto-fill Grid + persisted `Grid | List` toggle:** Remove the permanent 400px empty `<aside>` in `VaultScreen` and render compact `VaultCard` tiles in `grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(268px,1fr))]` (1/2/3-4+ columns) while keeping a `Grid | List` toggle persisted in `VaultSettings.vaultView` (`localStorage`, default `"grid"`).
- **Non-modal floating Right-Side Sheet:** Unify desktop and mobile item detail inside `DetailDrawer` (`fixed inset-y-0 right-0 z-30 w-[420px]` on desktop, `fixed inset-0 z-40` on mobile). Rejected full-backdrop blocking sheets (adds extra click to switch cards) and flex push panels (causes jarring Grid column reflow). Clicking another card switches in 1 click; clicking the active card again, blank canvas whitespace inside the scroll container, `X`, or `Esc` closes the sheet.
- **2-line rich card metadata with strict `secure_note` privacy:** Add `cardMeta(type, data)` showing primary identifier + domain/engine/field-count + `2FA` badge + `#tag`, with floating hover quick-copy buttons on desktop. Never preview plaintext `secure_note.content` on cards (only `"Ghi chú bảo mật"` + line count) to protect recovery phrases from shoulder-surfing.
- **Word-boundary title fallback for legacy self-hosted logos:** Add `findPlatformInTitle(title)` as the 3rd fallback in `resolveLoginPlatform` and `authenticator` avatar lookup so existing IP-based items titled `"Coolify ..."` or `"pgAdmin ..."` automatically display their SVG brand icons without re-saving, while preventing short IDs like `"x"` from false-matching words like `"Proxmox"`.
- **Responsive 2-3 column `Mã 2FA` Grid:** Widen `CodesScreen` from `max-w-3xl` to `max-w-7xl` with `grid-cols-1 md:grid-cols-2 xl:grid-cols-3` and compact `CodeRow` sizing.

## Next

Implementation plan saved at `plans/261210-1224-grid-view-and-detail-sheet/plan.md` across 3 phases (settings + title-based brand logos + card metadata helpers, Vault Grid cards + view toggle + floating right sheet, and 2FA multi-column grid + docs + verification). Brainstorm report at `plans/reports/brainstorm-261210-1224-grid-view-and-detail-sheet.md`.
