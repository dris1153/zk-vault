# Mobile-Native PWA UI & UX Overhaul Brainstorm

**Date:** 2026-12-10
**Plan:** [plan.md](../../plans/261210-1548-mobile-ui-ux-overhaul/plan.md)
**Report:** [brainstorm-261210-1548-mobile-ui-ux-overhaul.md](../../plans/reports/brainstorm-261210-1548-mobile-ui-ux-overhaul.md)

## Context

Reviewed ZKVault's mobile UI and PWA UX (`< 768px`) end-to-end across layout metadata, global styles, headers, `BottomNav`, `VaultCard`/`VaultRow`, `CodeRow`, `DetailDrawer`/`ItemDetail`, `Modal`, `FilterPopover`, `AddEditModal`, and `SettingsDialog`.

## Approved Direction (Option A: Mobile-Native PWA Polish & Ergonomics)

- **PWA & iOS fundamentals:** Add `viewportFit: "cover"`, `.no-scrollbar` utility, `text-base sm:text-sm` (`16px` mobile inputs to eliminate iOS Safari auto-zoom without breaking WCAG pinch-zoom), and full `env(safe-area-inset-top/bottom)` alignment across headers, `DetailDrawer`, `BottomNav`, `Toast`, and `PwaUpdate`.
- **Bottom-sheet modals and filters:** Dock `Modal` and `FilterPopover` to the bottom on `< sm` with sticky headers/footers in `AddEditModal` and `SettingsDialog`, a 1-row mobile type selector strip, and in-flow `Select` dropdowns.
- **Uncluttered 2-tier mobile headers:** Extract `VaultHeader` and `CodesHeader` so mobile gives the clearable Search input full width while exposing `Grid | List` toggle and `Import GA` on mobile without cramping controls.
- **1-tap quick copy and readable 2FA cards:** Centralize quick actions in `lib/ui/quick-actions.ts`, surface 1-tap primary copy buttons and upward-flip overflow menus on Vault cards/rows, move `CodeRow` secondary badges onto row 2 so service titles stay readable on 360px phones, and add 1-tap quick-copy pills to `ItemDetail` for `Login`, `Wallet`, and `Database` items.
