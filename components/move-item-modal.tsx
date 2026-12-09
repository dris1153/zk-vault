"use client";

import { useEffect, useState } from "react";
import {
  ArrowsLeftRight,
  CopySimple,
  User,
  UsersThree,
  X,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { ApiHttpError } from "@/lib/api/http";
import { copyItemToScope, moveItemToScope } from "@/lib/vault/item-actions";
import { refreshWorkspacesAndItems } from "@/lib/vault/workspace-loader";
import {
  useWorkspaces,
  type WorkspaceScope,
} from "@/lib/vault/workspaces-store";
import { IconButton, Modal, PillButton } from "./ui-kit";

export function MoveItemModal({
  item,
  onClose,
}: {
  item: VaultItem | null;
  onClose: () => void;
}) {
  const workspaces = useWorkspaces((s) => s.workspaces);
  const [mode, setMode] = useState<"move" | "copy">("move");
  const [target, setTarget] = useState<WorkspaceScope | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentScope: WorkspaceScope = item?.workspaceId ?? "personal";
  const targets: { id: WorkspaceScope; label: string; isPersonal: boolean }[] = [];
  if (currentScope !== "personal") {
    targets.push({ id: "personal", label: "Cá nhân", isPersonal: true });
  }
  for (const ws of workspaces) {
    if (
      ws.id !== currentScope &&
      (ws.role === "owner" || ws.role === "editor")
    ) {
      targets.push({ id: ws.id, label: ws.name, isPersonal: false });
    }
  }

  useEffect(() => {
    if (!item) return;
    setMode("move");
    setTarget(targets[0]?.id ?? null);
    setSaving(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, item?.workspaceId]);

  if (!item) return null;

  async function submit() {
    if (!item || !target) return;
    setSaving(true);
    setError(null);
    try {
      if (mode === "move") {
        await moveItemToScope(item, target);
      } else {
        await copyItemToScope(item, target);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 409) {
        void refreshWorkspacesAndItems().catch(() => {});
      }
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} dismissable={!saving} width="max-w-md">
      <div className="flex items-center justify-between border-b border-line p-5">
        <h2 className="truncate text-base font-semibold text-ink">
          Chuyển hoặc sao chép mục
        </h2>
        <IconButton onClick={onClose} disabled={saving} aria-label="Đóng">
          <X size={18} />
        </IconButton>
      </div>

      <div className="flex flex-col gap-4 p-5">
        <div className="grid grid-cols-2 gap-2 rounded-full bg-inset p-1">
          <button
            type="button"
            onClick={() => setMode("move")}
            className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-sm font-medium transition ${
              mode === "move"
                ? "bg-surface text-ink shadow-row"
                : "text-muted hover:text-ink"
            }`}
          >
            <ArrowsLeftRight size={15} /> Di chuyển
          </button>
          <button
            type="button"
            onClick={() => setMode("copy")}
            className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-sm font-medium transition ${
              mode === "copy"
                ? "bg-surface text-ink shadow-row"
                : "text-muted hover:text-ink"
            }`}
          >
            <CopySimple size={15} /> Sao chép
          </button>
        </div>

        <p className="text-xs text-muted">
          Dữ liệu của{" "}
          <strong className="text-ink">
            {(item.data.title as string) || "Không tiêu đề"}
          </strong>{" "}
          sẽ được mã hóa lại bằng khóa của kho đích trên trình duyệt.
        </p>

        {targets.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">
            Không có kho đích nào bạn có quyền chỉnh sửa.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {targets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTarget(t.id)}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition ${
                  target === t.id
                    ? "border-ink bg-inset text-ink"
                    : "border-line bg-surface text-ink-2 hover:bg-inset/60"
                }`}
              >
                {t.isPersonal ? <User size={16} /> : <UsersThree size={16} />}
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <PillButton variant="ghost" onClick={onClose} disabled={saving}>
            Hủy
          </PillButton>
          <PillButton
            onClick={() => void submit()}
            disabled={saving || !target}
          >
            {saving
              ? "Đang mã hóa..."
              : mode === "move"
                ? "Di chuyển"
                : "Sao chép"}
          </PillButton>
        </div>
      </div>
    </Modal>
  );
}
