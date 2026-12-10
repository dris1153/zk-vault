"use client";

// Responsive Vault header: uncluttered 2-row layout on mobile (< md) with a
// full-width clearable search bar, and a single-row Campsite bar on desktop.

import type { ReactNode, RefObject } from "react";
import {
  MagnifyingGlass,
  Plus,
  LockKey,
  SquaresFour,
  Rows,
  X,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultSettings } from "@/lib/vault/settings";
import { IconButton, PillButton } from "./ui-kit";
import { WorkspaceSwitcher } from "./workspace-switcher";

export function VaultHeader({
  query,
  onQuery,
  searchRef,
  vaultView,
  onVaultView,
  canEdit,
  onAdd,
  onLock,
  filterSlot,
}: {
  query: string;
  onQuery: (v: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  vaultView: VaultSettings["vaultView"];
  onVaultView: (v: VaultSettings["vaultView"]) => void;
  canEdit: boolean;
  onAdd: () => void;
  onLock: () => void;
  filterSlot: ReactNode;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-canvas px-3.5 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:gap-2 sm:px-6 md:h-[calc(4rem+env(safe-area-inset-top))] md:flex-nowrap md:gap-3 md:pb-0 md:pt-[env(safe-area-inset-top)]">
      <WorkspaceSwitcher compact className="order-1 min-w-0 shrink md:hidden" />

      <div className="order-5 flex w-full items-center gap-2 md:order-1 md:w-auto md:max-w-2xl md:flex-1 md:gap-3">
        <div className="relative min-w-0 flex-1 md:max-w-xl">
          <MagnifyingGlass
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Tìm trong vault..."
            autoComplete="off"
            data-1p-ignore=""
            data-lpignore="true"
            data-bwignore=""
            data-form-type="other"
            className="w-full rounded-full border border-transparent bg-inset py-2 pl-9 pr-9 text-base text-ink transition placeholder:text-faint focus:border-ink/30 focus:bg-surface sm:pr-16 sm:text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQuery("")}
              aria-label="Xóa tìm kiếm"
              className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-line/70 hover:text-ink"
            >
              <X size={14} weight="bold" />
            </button>
          ) : (
            <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-surface px-1.5 py-px text-[11px] text-muted sm:block">
              Ctrl K
            </span>
          )}
        </div>
        {filterSlot}
      </div>

      <div
        className="order-2 ml-auto inline-flex shrink-0 items-center rounded-full bg-inset p-0.5 md:order-2 md:ml-0"
        role="group"
        aria-label="Chế độ hiển thị"
      >
        <button
          type="button"
          onClick={() => onVaultView("grid")}
          aria-label="Xem dạng lưới"
          title="Xem dạng lưới"
          aria-pressed={vaultView === "grid"}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition sm:h-7 sm:w-7 ${
            vaultView === "grid"
              ? "bg-surface text-ink shadow-row"
              : "text-muted hover:text-ink"
          }`}
        >
          <SquaresFour size={15} />
        </button>
        <button
          type="button"
          onClick={() => onVaultView("list")}
          aria-label="Xem dạng danh sách"
          title="Xem dạng danh sách"
          aria-pressed={vaultView === "list"}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition sm:h-7 sm:w-7 ${
            vaultView === "list"
              ? "bg-surface text-ink shadow-row"
              : "text-muted hover:text-ink"
          }`}
        >
          <Rows size={15} />
        </button>
      </div>

      {canEdit ? (
        <PillButton onClick={onAdd} className="order-3 shrink-0 gap-1 px-3 py-1.5 sm:gap-2 sm:px-4 sm:py-2 md:order-4 md:ml-auto">
          <Plus size={16} />
          <span className="hidden sm:inline">Thêm mục</span>
          <span className="sm:hidden">Thêm</span>
        </PillButton>
      ) : (
        <span className="order-3 shrink-0 rounded-full bg-inset px-2.5 py-1 text-xs font-medium text-muted md:order-4 md:ml-auto">
          Chỉ xem
        </span>
      )}

      <IconButton
        onClick={onLock}
        title="Khóa ngay"
        aria-label="Khóa ngay"
        className="order-4 md:hidden"
      >
        <LockKey size={18} />
      </IconButton>
    </header>
  );
}
