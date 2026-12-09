"use client";

import { useState } from "react";
import { ArrowsClockwise, SignOut, Trash } from "@phosphor-icons/react/dist/ssr";
import { PillButton } from "./ui-kit";

export function WorkspaceMembersFooter({
  isOwner,
  soleActiveOwner,
  busy,
  rotating,
  onLeave,
  onRotateKey,
  onDelete,
}: {
  isOwner: boolean;
  soleActiveOwner: boolean;
  busy: boolean;
  rotating: boolean;
  onLeave: () => void;
  onRotateKey: () => void;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState<"leave" | "rotate" | "delete" | null>(
    null,
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
      {confirm === "leave" ? (
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirm(null)}
            className="text-muted hover:text-ink"
          >
            Hủy
          </button>
          <PillButton
            type="button"
            variant="danger"
            disabled={busy}
            onClick={() => { setConfirm(null); onLeave(); }}
          >
            Xác nhận rời
          </PillButton>
        </div>
      ) : (
        <PillButton
          type="button"
          variant="ghost"
          disabled={busy || soleActiveOwner}
          title={
            soleActiveOwner
              ? "Cần chỉ định thêm ít nhất 1 Owner khác trước khi rời workspace."
              : undefined
          }
          onClick={() => setConfirm("leave")}
        >
          <SignOut size={15} /> Rời workspace
        </PillButton>
      )}

      {isOwner && (
        <div className="flex flex-wrap items-center gap-2">
          {confirm === "rotate" ? (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm(null)}
                className="text-muted hover:text-ink"
              >
                Hủy
              </button>
              <PillButton
                type="button"
                disabled={busy}
                onClick={() => { setConfirm(null); onRotateKey(); }}
              >
                {rotating ? "Đang xoay khóa..." : "Xác nhận xoay khóa"}
              </PillButton>
            </div>
          ) : (
            <PillButton
              type="button"
              variant="ghost"
              disabled={busy}
              title="Tạo khóa mới và mã hóa lại toàn bộ mục (dùng sau khi thành viên tự rời)"
              onClick={() => setConfirm("rotate")}
            >
              <ArrowsClockwise size={15} /> Xoay khóa
            </PillButton>
          )}

          {confirm === "delete" ? (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirm(null)}
                className="text-muted hover:text-ink"
              >
                Hủy
              </button>
              <PillButton
                type="button"
                variant="danger"
                disabled={busy}
                onClick={() => { setConfirm(null); onDelete(); }}
              >
                Xóa vĩnh viễn
              </PillButton>
            </div>
          ) : (
            <PillButton
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => setConfirm("delete")}
            >
              <Trash size={15} /> Xóa workspace
            </PillButton>
          )}
        </div>
      )}
    </div>
  );
}
