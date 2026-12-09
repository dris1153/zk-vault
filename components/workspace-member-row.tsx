"use client";

import type {
  WorkspaceMemberWire,
  WorkspaceRole,
} from "@/lib/types/workspace";
import { Tag } from "./ui-kit";
import { ROLE_LABEL } from "./workspace-switcher";

export function WorkspaceMemberRow({
  member,
  isSelf,
  isOwner,
  busy,
  confirmKick,
  kicking,
  onRoleChange,
  onAskKick,
  onCancelKick,
  onConfirmKick,
}: {
  member: WorkspaceMemberWire;
  isSelf: boolean;
  isOwner: boolean;
  busy: boolean;
  confirmKick: boolean;
  kicking: boolean;
  onRoleChange: (role: WorkspaceRole) => void;
  onAskKick: () => void;
  onCancelKick: () => void;
  onConfirmKick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
          <span className="truncate">{member.email}</span>
          {isSelf && <span className="text-xs text-muted">(Bạn)</span>}
          {member.status === "pending" && <Tag>Đang chờ</Tag>}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isOwner && !isSelf ? (
          <select
            value={member.role}
            disabled={busy}
            onChange={(e) => onRoleChange(e.target.value as WorkspaceRole)}
            aria-label={`Vai trò của ${member.email}`}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-ink"
          >
            <option value="owner">Owner</option>
            <option value="editor">Editor</option>
            <option value="viewer">Chỉ xem</option>
          </select>
        ) : (
          <span className="rounded-full bg-inset px-2.5 py-0.5 text-xs text-ink-2">
            {ROLE_LABEL[member.role]}
          </span>
        )}

        {isOwner &&
          !isSelf &&
          (confirmKick ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={onCancelKick}
                className="text-xs text-muted hover:text-ink"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onConfirmKick}
                className="rounded-full bg-danger/10 px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/15"
              >
                {kicking ? "Đang xoay khóa..." : "Xóa & xoay khóa"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onAskKick}
              className="rounded-full px-2 py-1 text-xs text-danger hover:bg-danger/10"
            >
              Xóa
            </button>
          ))}
      </div>
    </div>
  );
}
