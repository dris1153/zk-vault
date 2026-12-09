"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "@phosphor-icons/react/dist/ssr";
import type { WorkspaceMemberWire, WorkspaceRole } from "@/lib/types/workspace";
import { listWorkspaceMembers } from "@/lib/api/workspaces";
import { getVaultEmail } from "@/lib/vault/identity";
import { useSession } from "@/lib/vault/session";
import { changeMemberRole, declineOrLeaveWorkspace, deleteWorkspace, renameWorkspace } from "@/lib/vault/workspace-actions";
import { removeMemberWithRotation, rotateWorkspaceKey } from "@/lib/vault/workspace-rotation";
import { useWorkspaces } from "@/lib/vault/workspaces-store";
import { IconButton, Modal, PillButton, TextInput } from "./ui-kit";
import { WorkspaceInviteForm } from "./workspace-invite-form";
import { WorkspaceMemberRow } from "./workspace-member-row";
import { WorkspaceMembersFooter } from "./workspace-members-footer";
import { ROLE_LABEL } from "./workspace-switcher";

export function WorkspaceMembersModal({ workspaceId, onClose }: { workspaceId: string | null; onClose: () => void }) {
  const ws = useWorkspaces((s) => (workspaceId ? (s.workspaces.find((w) => w.id === workspaceId) ?? null) : null));
  const myUserId = useSession((s) => s.userId);
  const sessionEmail = useSession((s) => s.email);
  const myEmail = (sessionEmail ?? getVaultEmail() ?? "").trim().toLowerCase();

  const [members, setMembers] = useState<WorkspaceMemberWire[]>([]);
  const [loading, setLoading] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const loadList = useCallback(async (id: string) => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await listWorkspaceMembers(id);
      if (seq === loadSeqRef.current) setMembers(res.members);
    } catch (err) {
      if (seq === loadSeqRef.current) setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!workspaceId || !ws) return;
    setNameInput(ws.name);
    setConfirmKickId(null);
    setError(null);
    void loadList(workspaceId);
  }, [workspaceId, ws?.id, loadList]);

  if (!workspaceId || !ws) return null;
  const isOwner = ws.role === "owner";
  const busy = Boolean(busyAction);
  const activeOwnerCount = members.filter((m) => m.status === "active" && m.role === "owner").length;
  const soleActiveOwner = isOwner && activeOwnerCount <= 1;

  async function run(key: string, fn: () => Promise<void>) {
    setBusyAction(key);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <Modal open onClose={onClose} dismissable={!busy} width="max-w-lg">
      <div className="flex items-center justify-between border-b border-line p-5">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-ink">{ws.name}</h2>
          <p className="text-xs text-muted">
            Khóa phiên bản v{ws.keyVersion} - Vai trò của bạn: {ROLE_LABEL[ws.role]}
          </p>
        </div>
        <IconButton onClick={onClose} disabled={busy} aria-label="Đóng">
          <X size={18} />
        </IconButton>
      </div>

      <div className="flex flex-col gap-4 p-5">
        {isOwner && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!nameInput.trim() || nameInput.trim() === ws.name) return;
              void run("rename", () => renameWorkspace(ws.id, nameInput));
            }}
            className="flex gap-2"
          >
            <TextInput value={nameInput} onChange={(e) => setNameInput(e.target.value)} maxLength={80} disabled={busy} aria-label="Tên workspace" />
            <PillButton type="submit" variant="ghost" disabled={busy || !nameInput.trim() || nameInput.trim() === ws.name}>
              {busyAction === "rename" ? "Đang lưu..." : "Đổi tên"}
            </PillButton>
          </form>
        )}

        {isOwner && (
          <WorkspaceInviteForm workspaceId={ws.id} disabled={busy} onInvited={(m) => setMembers((prev) => [...prev, m])} />
        )}

        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Thành viên ({members.length})</div>
          {loading ? (
            <p className="py-4 text-center text-sm text-muted">Đang tải...</p>
          ) : (
            <div className="divide-y divide-line rounded-xl border border-line bg-canvas">
              {members.map((m) => (
                <WorkspaceMemberRow
                  key={m.userId}
                  member={m}
                  isSelf={myUserId ? m.userId === myUserId : m.email.trim().toLowerCase() === myEmail}
                  isOwner={isOwner}
                  busy={busy}
                  confirmKick={confirmKickId === m.userId}
                  kicking={busyAction === `kick:${m.userId}`}
                  onRoleChange={(role: WorkspaceRole) =>
                    void run(`role:${m.userId}`, async () => {
                      await changeMemberRole(ws.id, m.userId, role);
                      setMembers((p) => p.map((x) => (x.userId === m.userId ? { ...x, role } : x)));
                    })
                  }
                  onAskKick={() => setConfirmKickId(m.userId)}
                  onCancelKick={() => setConfirmKickId(null)}
                  onConfirmKick={() =>
                    void run(`kick:${m.userId}`, async () => {
                      await removeMemberWithRotation(ws.id, m.userId);
                      setConfirmKickId(null);
                      await loadList(ws.id);
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>

        {(busyAction?.startsWith("kick:") || busyAction === "rotate") && (
          <p className="text-xs font-medium text-accent-ink">
            Đang xoay vòng khóa workspace và mã hóa lại toàn bộ mục...
          </p>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}

        <WorkspaceMembersFooter
          key={ws.id}
          isOwner={isOwner}
          soleActiveOwner={soleActiveOwner}
          busy={busy}
          rotating={busyAction === "rotate"}
          onLeave={() => void run("leave", async () => { await declineOrLeaveWorkspace(ws.id); onClose(); })}
          onRotateKey={() => void run("rotate", async () => { await rotateWorkspaceKey(ws.id); await loadList(ws.id); })}
          onDelete={() => void run("delete", async () => { await deleteWorkspace(ws.id); onClose(); })}
        />
      </div>
    </Modal>
  );
}
