"use client";

import { useEffect, useState } from "react";
import { X } from "@phosphor-icons/react/dist/ssr";
import { createWorkspace } from "@/lib/vault/workspace-actions";
import { Field, IconButton, Modal, PillButton, TextInput } from "./ui-kit";

export function WorkspaceCreateModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setError(null);
    setSaving(false);
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError("Hãy nhập tên workspace.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createWorkspace(clean);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} dismissable={!saving} width="max-w-md">
      <div className="flex items-center justify-between border-b border-line p-5">
        <h2 className="text-base font-semibold text-ink">Tạo workspace mới</h2>
        <IconButton onClick={onClose} disabled={saving} aria-label="Đóng">
          <X size={18} />
        </IconButton>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4 p-5">
        <Field
          label="Tên workspace"
          hint="Tên và toàn bộ mục bên trong được mã hóa bằng khóa riêng của workspace (zero-knowledge)."
        >
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Công ty, Gia đình, DevOps..."
            maxLength={80}
            autoFocus
          />
        </Field>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <PillButton
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={saving}
          >
            Hủy
          </PillButton>
          <PillButton type="submit" disabled={saving || !name.trim()}>
            {saving ? "Đang tạo..." : "Tạo workspace"}
          </PillButton>
        </div>
      </form>
    </Modal>
  );
}
