"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowsClockwise, CaretUpDown, Check, EnvelopeSimple, GearSix, Plus, User, UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import type { WorkspaceRole } from "@/lib/types/workspace";
import { refreshWorkspacesAndItems } from "@/lib/vault/workspace-loader";
import { useWorkspaces } from "@/lib/vault/workspaces-store";
import { useWorkspaceUi } from "@/lib/vault/workspace-ui-store";

export const ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Chỉ xem",
};

export function WorkspaceSwitcher({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const workspaces = useWorkspaces((s) => s.workspaces);
  const pendingInvites = useWorkspaces((s) => s.pendingInvites);
  const activeScope = useWorkspaces((s) => s.activeScope);
  const setActiveScope = useWorkspaces((s) => s.setActiveScope);
  const openCreate = useWorkspaceUi((s) => s.openCreate);
  const openInvites = useWorkspaceUi((s) => s.openInvites);
  const openMembers = useWorkspaceUi((s) => s.openMembers);

  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      await refreshWorkspacesAndItems();
    } catch {
      // Ignore transient refresh errors; current state remains usable.
    } finally {
      setSyncing(false);
    }
  }

  const activeWs =
    activeScope === "personal"
      ? null
      : (workspaces.find((w) => w.id === activeScope) ?? null);
  const activeLabel = activeWs ? activeWs.name : "Cá nhân";

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Chuyển đổi workspace"
        className={
          compact
            ? "relative flex max-w-[116px] items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1.5 text-xs font-medium text-ink transition hover:bg-inset sm:max-w-[140px] sm:px-2.5"
            : "flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-2.5 py-2 text-left text-sm transition hover:bg-inset/70"
        }
      >
        <span
          className={`flex shrink-0 items-center justify-center rounded-lg bg-inset text-ink-2 ${compact ? "h-5 w-5" : "h-7 w-7"}`}
        >
          {activeWs ? <UsersThree size={compact ? 13 : 15} /> : <User size={compact ? 13 : 15} />}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{activeLabel}</span>
        {pendingInvites.length > 0 && (
          <span className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-accent-wash px-1 text-[10px] font-semibold text-accent-ink">
            {pendingInvites.length}
          </span>
        )}
        <CaretUpDown size={14} className="shrink-0 text-muted" />
      </button>

      {open && (
        <div
          className={`absolute top-full z-40 mt-1.5 w-64 rounded-xl border border-line bg-surface p-1.5 shadow-card ${compact ? "left-0" : "left-0 right-0 w-auto min-w-[228px]"}`}
        >
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
              Kho mật khẩu
            </span>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              title="Đồng bộ workspace và lời mời"
              aria-label="Đồng bộ workspace"
              className="flex h-6 w-6 items-center justify-center rounded-full text-muted transition hover:bg-inset hover:text-ink disabled:opacity-50"
            >
              <ArrowsClockwise size={13} className={syncing ? "animate-spin" : ""} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => { setActiveScope("personal"); setOpen(false); }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-ink transition hover:bg-inset"
          >
            <User size={16} className="shrink-0 text-muted" />
            <span className="flex-1 truncate font-medium">Cá nhân</span>
            {activeScope === "personal" && <Check size={15} weight="bold" className="shrink-0 text-ink" />}
          </button>

          {workspaces.length > 0 && (
            <>
              <div className="mt-1 px-2 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
                Workspace chung
              </div>
              <div className="max-h-56 space-y-0.5 overflow-y-auto">
                {workspaces.map((ws) => {
                  const isActive = activeScope === ws.id;
                  return (
                    <div
                      key={ws.id}
                      className={`flex items-center gap-1 rounded-lg pr-1 transition ${isActive ? "bg-inset/80" : "hover:bg-inset"}`}
                    >
                      <button
                        type="button"
                        onClick={() => { setActiveScope(ws.id); setOpen(false); }}
                        className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left"
                      >
                        <UsersThree size={16} className="shrink-0 text-muted" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-ink">{ws.name}</div>
                          <div className="text-[11px] text-muted">
                            {ROLE_LABEL[ws.role]} - {ws.memberCount} thành viên
                          </div>
                        </div>
                        {isActive && <Check size={15} weight="bold" className="shrink-0 text-ink" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOpen(false); openMembers(ws.id); }}
                        title="Quản lý thành viên"
                        aria-label={`Quản lý ${ws.name}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
                      >
                        <GearSix size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="my-1.5 h-px bg-line" />

          {pendingInvites.length > 0 && (
            <button
              type="button"
              onClick={() => { setOpen(false); openInvites(); }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-accent-ink transition hover:bg-accent-wash/60"
            >
              <EnvelopeSimple size={16} className="shrink-0" />
              <span className="flex-1 truncate">Lời mời đang chờ</span>
              <span className="rounded-full bg-accent-wash px-1.5 py-0.5 text-xs font-semibold">
                {pendingInvites.length}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => { setOpen(false); openCreate(); }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-ink-2 transition hover:bg-inset hover:text-ink"
          >
            <Plus size={16} className="shrink-0" />
            <span>Tạo workspace mới</span>
          </button>
        </div>
      )}
    </div>
  );
}
