"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  DotsThreeVertical,
  PushPin,
  PencilSimple,
  ArrowSquareOut,
  Trash,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import type { CodeEntry } from "@/lib/ui/codes";
import {
  parseTotp,
  currentCode,
  nextCode,
  formatCode,
} from "@/lib/ui/totp";
import {
  findPlatform,
  findPlatformInTitle,
  resolveLoginPlatform,
} from "@/lib/ui/platforms";
import { PlatformIcon } from "./platform-icon";
import { IconButton } from "./ui-kit";

export function CountdownRing({
  remaining,
  period,
  expiring,
}: {
  remaining: number;
  period: number;
  expiring?: boolean;
}) {
  const r = 9;
  const circ = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, remaining / period));
  return (
    <span className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth="2"
        />
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          stroke={expiring ? "var(--color-danger)" : "var(--color-ink)"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - frac)}
          transform="rotate(-90 12 12)"
        />
      </svg>
      <span
        className={`absolute font-mono text-[9px] tabular-nums ${
          expiring ? "font-semibold text-danger" : "text-muted"
        }`}
      >
        {remaining}
      </span>
    </span>
  );
}

export function CodeRow({
  entry,
  now,
  hideCodes,
  copied,
  selected = false,
  favicon,
  canEdit = true,
  showWorkspaceBadge = false,
  rowRef,
  onCopy,
  onTogglePin,
  onEdit,
  onDelete,
  onOpenDetail,
}: {
  entry: CodeEntry;
  now: number;
  hideCodes: boolean;
  copied: boolean;
  selected?: boolean;
  favicon: boolean;
  canEdit?: boolean;
  showWorkspaceBadge?: boolean;
  rowRef?: (el: HTMLDivElement | null) => void;
  onCopy: (entry: CodeEntry, code: string) => void;
  onTogglePin: (item: VaultItem) => void;
  onEdit: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
  onOpenDetail?: (item: VaultItem) => void;
}) {
  const totp = useMemo(() => parseTotp(entry.secret), [entry.secret]);
  const [revealed, setRevealed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Auto re-hide in privacy mode after 10 seconds.
  useEffect(() => {
    if (!revealed) return;
    const t = window.setTimeout(() => setRevealed(false), 10_000);
    return () => window.clearTimeout(t);
  }, [revealed]);

  // Reset reveal if privacy mode is turned off.
  useEffect(() => {
    if (!hideCodes) setRevealed(false);
  }, [hideCodes]);

  // Close row menu on outside pointerdown or Escape (capture stops parent handlers).
  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [menuOpen]);

  const state = totp ? currentCode(totp, now) : null;
  const expiring = state ? state.secondsRemaining <= 5 : false;
  const next = totp && expiring ? nextCode(totp, now) : null;
  const masked = hideCodes && !revealed;
  const explicitNone =
    entry.source === "login" &&
    typeof entry.item.data.platform === "string" &&
    entry.item.data.platform.trim().toLowerCase() === "none";
  const platform = explicitNone
    ? null
    : entry.source === "login"
      ? (resolveLoginPlatform(entry.item.data) ??
        findPlatform(entry.issuer) ??
        findPlatformInTitle(entry.issuer))
      : (findPlatform(entry.issuer) ?? findPlatformInTitle(entry.issuer));

  function handlePrimaryClick() {
    if (!totp || !state) {
      if (canEdit) onEdit(entry.item);
      return;
    }
    if (masked) {
      setRevealed(true);
      return;
    }
    onCopy(entry, state.code);
  }

  const hasMenu = canEdit || (entry.source === "login" && Boolean(onOpenDetail));

  return (
    <div
      ref={rowRef}
      className={`relative flex items-center gap-1.5 rounded-xl bg-surface p-3 shadow-card transition sm:p-3.5 ${
        selected ? "ring-2 ring-ink" : "hover:bg-inset/50"
      }`}
    >
      <button
        type="button"
        onClick={handlePrimaryClick}
        aria-label={
          !totp
            ? `Sửa ${entry.issuer} - secret không hợp lệ`
            : masked
              ? `Hiện mã ${entry.issuer}`
              : `Copy mã ${entry.issuer}`
        }
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-inset">
          {/* Never pass non-URL issuer as url to prevent favicon host leakage. */}
          <PlatformIcon
            platform={platform}
            url={entry.url}
            fallbackLabel={entry.issuer}
            size={18}
            favicon={favicon}
          />
        </span>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[14.5px] font-semibold text-ink">
              {entry.issuer}
            </span>
            {entry.pinned && (
              <PushPin
                size={13}
                weight="fill"
                className="shrink-0 text-accent-ink"
                aria-label="Đã ghim"
              />
            )}
          </div>
          {(entry.account || entry.source === "login" || showWorkspaceBadge) && (
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden">
              {entry.account && (
                <span className="min-w-0 truncate text-[12.5px] text-muted sm:text-[13px]">
                  {entry.account}
                </span>
              )}
              {entry.source === "login" && (
                <span className="shrink-0 rounded-full bg-inset px-1.5 py-0.5 text-[10px] font-medium text-ink-2">
                  Đăng nhập
                </span>
              )}
              {showWorkspaceBadge && (
                <span className="max-w-[96px] shrink-0 truncate rounded-full bg-accent-wash px-1.5 py-0.5 text-[10px] font-medium text-accent-ink">
                  {entry.workspaceName ?? "Cá nhân"}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!state ? (
            <span className="text-xs font-medium text-danger">
              Secret không hợp lệ
            </span>
          ) : (
            <div className="text-right">
              <div
                className={`font-mono text-[20px] font-semibold leading-tight tracking-[0.03em] tabular-nums sm:text-[22px] ${
                  masked
                    ? "select-none text-muted"
                    : expiring
                      ? "text-danger"
                      : "text-ink"
                }`}
              >
                {masked ? "••• •••" : formatCode(state.code)}
              </div>
              {masked ? (
                <div className="text-[11px] text-muted">Chạm để hiện</div>
              ) : expiring && next ? (
                <div className="font-mono text-[11px] font-medium text-danger tabular-nums">
                  Tiếp theo: {formatCode(next)}
                </div>
              ) : null}
            </div>
          )}

          {state &&
            (copied ? (
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                <Check size={13} weight="bold" />
              </span>
            ) : (
              <CountdownRing
                remaining={state.secondsRemaining}
                period={state.period}
                expiring={expiring}
              />
            ))}
        </div>
      </button>

      {hasMenu && (
        <div className="relative shrink-0" ref={menuRef}>
          <IconButton
            type="button"
            onClick={() => {
              if (!menuOpen) {
                const rect = menuRef.current?.getBoundingClientRect();
                setOpenUp(Boolean(rect && window.innerHeight - rect.bottom < 220));
              }
              setMenuOpen((o) => !o);
              setConfirmDelete(false);
            }}
            aria-label={`Tùy chọn cho ${entry.issuer}`}
            aria-expanded={menuOpen}
          >
            <DotsThreeVertical size={18} weight="bold" />
          </IconButton>

          {menuOpen && (
            <div
              className={`absolute right-0 z-20 w-48 rounded-xl border border-line bg-surface p-1.5 shadow-card ${
                openUp ? "bottom-full mb-1.5" : "top-10"
              }`}
            >
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onTogglePin(entry.item);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink hover:bg-inset"
                  >
                    <PushPin size={15} weight={entry.pinned ? "fill" : "regular"} />
                    {entry.pinned ? "Bỏ ghim" : "Ghim lên đầu"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(entry.item);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink hover:bg-inset"
                  >
                    <PencilSimple size={15} />
                    Chỉnh sửa
                  </button>
                </>
              )}
              {entry.source === "login" && onOpenDetail && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDetail(entry.item);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink hover:bg-inset"
                >
                  <ArrowSquareOut size={15} />
                  Mở chi tiết đăng nhập
                </button>
              )}
              {canEdit && (
                <>
                  <div className="my-1 h-px bg-line" />
                  {confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDelete(false);
                        onDelete(entry.item);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg bg-danger/10 px-2.5 py-2 text-left text-sm font-medium text-danger hover:bg-danger/15"
                    >
                      <Trash size={15} />
                      Xác nhận xóa?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-danger hover:bg-danger/10"
                    >
                      <Trash size={15} />
                      Xóa
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
