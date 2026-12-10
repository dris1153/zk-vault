"use client";

// Responsive 2FA header: uncluttered 2-row mobile layout exposing QR scan,
// Import GA, and full-width clearable search while keeping desktop 1-row.

import type { RefObject } from "react";
import {
  MagnifyingGlass,
  Plus,
  QrCode,
  DownloadSimple,
  LockKey,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { IconButton, PillButton } from "./ui-kit";
import { WorkspaceSwitcher } from "./workspace-switcher";

export function CodesHeader({
  query,
  onQuery,
  searchRef,
  canEdit,
  onOpenQr,
  onOpenGa,
  onAddManual,
  onLock,
}: {
  query: string;
  onQuery: (v: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  canEdit: boolean;
  onOpenQr: () => void;
  onOpenGa: () => void;
  onAddManual: () => void;
  onLock: () => void;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-canvas px-3.5 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:gap-2 sm:px-6 md:h-[calc(4rem+env(safe-area-inset-top))] md:flex-nowrap md:gap-3 md:pb-0 md:pt-[env(safe-area-inset-top)]">
      <WorkspaceSwitcher compact className="order-1 min-w-0 shrink md:hidden" />

      <h1 className="hidden shrink-0 text-[18px] font-semibold tracking-[-0.2px] text-ink md:order-1 md:block">
        Mã 2FA
      </h1>

      <div className="relative order-6 w-full md:order-2 md:ml-4 md:max-w-md md:flex-1">
        <MagnifyingGlass
          size={17}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Tìm mã 2FA..."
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

      {canEdit ? (
        <>
          <IconButton
            onClick={onOpenQr}
            title="Quét mã QR"
            aria-label="Quét mã QR"
            className="order-2 ml-auto sm:hidden"
          >
            <QrCode size={19} />
          </IconButton>
          <IconButton
            onClick={onOpenGa}
            title="Import từ Google Authenticator"
            aria-label="Import từ Google Authenticator"
            className="order-3 sm:hidden"
          >
            <DownloadSimple size={19} />
          </IconButton>
          <PillButton
            variant="ghost"
            onClick={onOpenGa}
            className="order-3 hidden shrink-0 sm:ml-auto sm:inline-flex md:order-4"
          >
            <QrCode size={16} /> Import GA
          </PillButton>
          <PillButton onClick={onAddManual} className="order-4 shrink-0 gap-1 px-3 py-1.5 sm:gap-2 sm:px-4 sm:py-2 md:order-5">
            <Plus size={16} />
            <span className="hidden sm:inline">Thêm mã</span>
            <span className="sm:hidden">Thêm</span>
          </PillButton>
        </>
      ) : (
        <span className="order-2 ml-auto shrink-0 rounded-full bg-inset px-2.5 py-1 text-xs font-medium text-muted md:order-4">
          Chỉ xem
        </span>
      )}

      <IconButton
        onClick={onLock}
        title="Khóa ngay"
        aria-label="Khóa ngay"
        className="order-5 md:hidden"
      >
        <LockKey size={18} />
      </IconButton>
    </header>
  );
}
