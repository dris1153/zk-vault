"use client";

import { useState } from "react";
import { Check, UsersThree, X } from "@phosphor-icons/react/dist/ssr";
import {
  acceptInvite,
  declineOrLeaveWorkspace,
} from "@/lib/vault/workspace-actions";
import { useWorkspaces, type PendingInvite } from "@/lib/vault/workspaces-store";
import { IconButton, Modal, PillButton, Tag } from "./ui-kit";
import { ROLE_LABEL } from "./workspace-switcher";

export function WorkspaceInvitesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pendingInvites = useWorkspaces((s) => s.pendingInvites);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept(invite: PendingInvite) {
    setBusyId(invite.workspaceId);
    setError(null);
    try {
      await acceptInvite(invite);
      if (useWorkspaces.getState().pendingInvites.length === 0) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecline(workspaceId: string) {
    setBusyId(workspaceId);
    setError(null);
    try {
      await declineOrLeaveWorkspace(workspaceId);
      if (useWorkspaces.getState().pendingInvites.length === 0) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} dismissable={!busyId} width="max-w-md">
      <div className="flex items-center justify-between border-b border-line p-5">
        <h2 className="text-base font-semibold text-ink">
          Lời mời tham gia workspace
        </h2>
        <IconButton onClick={onClose} disabled={Boolean(busyId)} aria-label="Đóng">
          <X size={18} />
        </IconButton>
      </div>

      <div className="flex flex-col gap-3 p-5">
        {error && <p className="text-sm text-danger">{error}</p>}

        {pendingInvites.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            Bạn không có lời mời nào đang chờ.
          </p>
        ) : (
          pendingInvites.map((inv) => {
            const busy = busyId === inv.workspaceId;
            return (
              <div
                key={inv.workspaceId}
                className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-2 shadow-row">
                    <UsersThree size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-ink">
                        {inv.name}
                      </span>
                      <Tag>{ROLE_LABEL[inv.role]}</Tag>
                    </div>
                    {inv.invitedByEmail && (
                      <p className="mt-0.5 truncate text-xs text-muted">
                        Mời bởi {inv.invitedByEmail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <PillButton
                    type="button"
                    variant="ghost"
                    disabled={Boolean(busyId)}
                    onClick={() => void handleDecline(inv.workspaceId)}
                  >
                    Từ chối
                  </PillButton>
                  <PillButton
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={() => void handleAccept(inv)}
                  >
                    <Check size={15} />
                    {busy ? "Đang xử lý..." : "Chấp nhận"}
                  </PillButton>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
