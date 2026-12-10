"use client";

import { useEffect, useRef, useState } from "react";
import { Star, X } from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import type { VaultItemType } from "@/lib/types/vault";
import { ApiHttpError } from "@/lib/api/http";
import { addItem, editItem } from "@/lib/vault/item-actions";
import { refreshWorkspacesAndItems } from "@/lib/vault/workspace-loader";
import { getScopeKey, useWorkspaces } from "@/lib/vault/workspaces-store";
import { TYPE_ICON, TYPE_LABEL, TYPE_ORDER } from "@/lib/ui/icons";
import {
  normalizeApiKeyFields,
  syncLegacyApiKeyColumns,
} from "@/lib/ui/api-key-presets";
import { Modal, PillButton, IconButton, Tag } from "./ui-kit";
import { ItemForm, type FormData } from "./item-form";

export function AddEditModal({
  open,
  onClose,
  dek,
  editing,
  presetType = "login",
  presetData,
  presetFavorite = false,
}: {
  open: boolean;
  onClose: () => void;
  dek: CryptoKey;
  editing: VaultItem | null;
  presetType?: VaultItemType;
  presetData?: FormData;
  presetFavorite?: boolean;
}) {
  const activeScope = useWorkspaces((s) => s.activeScope);
  const workspaces = useWorkspaces((s) => s.workspaces);
  const [type, setType] = useState<VaultItemType>(presetType);
  const [data, setData] = useState<FormData>({ tags: [] });
  const [favorite, setFavorite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const typeChipRefs = useRef<Map<VaultItemType, HTMLButtonElement>>(new Map());

  // Always encrypt an edited item with its OWN workspace key, never activeScope.
  const targetScope = editing ? (editing.workspaceId ?? "personal") : activeScope;
  const targetLabel =
    targetScope === "personal"
      ? "Cá nhân"
      : (workspaces.find((w) => w.id === targetScope)?.name ?? "Workspace");

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setType(editing.type);
      setData(editing.data);
      setFavorite(editing.favorite);
    } else {
      setType(presetType);
      setData(presetData ? { tags: [], ...presetData } : { tags: [] });
      setFavorite(Boolean(presetFavorite));
    }
  }, [open, editing, presetType, presetData, presetFavorite]);

  useEffect(() => {
    if (!open || editing) return;
    const el = typeChipRefs.current.get(type);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ inline: "center", block: "nearest" });
    }
  }, [open, editing, type]);

  function switchType(nextType: VaultItemType) {
    if (nextType === type) return;
    setError(null);
    setType(nextType);
    setData((prev) => ({
      ...(typeof prev.title === "string" && prev.title ? { title: prev.title } : {}),
      ...(typeof prev.notes === "string" && prev.notes ? { notes: prev.notes } : {}),
      tags: Array.isArray(prev.tags) ? prev.tags : [],
    }));
  }

  async function save() {
    setError(null);
    setSaving(true);
    try {
      const { key, workspaceId, keyVersion } = getScopeKey(targetScope, dek);
      const payload: FormData =
        type === "api_key"
          ? (() => {
              const fields = normalizeApiKeyFields(data)
                .filter((f) => f.label.trim() || f.value.trim())
                .map((f) => ({ ...f, label: f.label.trim() || "Key" }));
              return { ...data, fields, ...syncLegacyApiKeyColumns(fields) };
            })()
          : data;
      if (editing) {
        await editItem(key, editing.id, type, payload, favorite, keyVersion);
      } else {
        await addItem(key, type, payload, favorite, workspaceId, keyVersion);
      }
      onClose();
    } catch (err) {
      if (err && typeof err === "object" && "issues" in err && Array.isArray((err as { issues: unknown[] }).issues)) {
        const first = (err as { issues: { message?: string }[] }).issues[0];
        setError(first?.message ?? "Dữ liệu không hợp lệ.");
      } else {
        if (err instanceof ApiHttpError && err.status === 409) {
          void refreshWorkspacesAndItems().catch(() => {});
        }
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} dismissable={!saving} flushBottom>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-3.5 sm:p-5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-base font-semibold">
            {editing ? "Sửa mục" : "Thêm mục mới"}
          </h2>
          {workspaces.length > 0 && <Tag>{targetLabel}</Tag>}
        </div>
        <IconButton onClick={onClose} disabled={saving} aria-label="Đóng">
          <X size={18} />
        </IconButton>
      </div>

      <div className="px-4 py-4 sm:p-5">
        {!editing && (
          <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-5 sm:flex-wrap sm:gap-2 sm:px-0">
            {TYPE_ORDER.map((t) => {
              const Icon = TYPE_ICON[t];
              const active = type === t;
              return (
                <button
                  key={t}
                  ref={(el) => {
                    if (el) typeChipRefs.current.set(t, el);
                    else typeChipRefs.current.delete(t);
                  }}
                  type="button"
                  onClick={() => switchType(t)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-ink text-white shadow-button"
                      : "border border-line bg-surface text-muted hover:bg-inset hover:text-ink"
                  }`}
                >
                  <Icon size={15} />
                  {TYPE_LABEL[t]}
                </button>
              );
            })}
          </div>
        )}

        <ItemForm type={type} value={data} onChange={setData} />

        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </div>

      <div className="sticky bottom-0 z-10 flex items-center justify-between border-t border-line bg-surface/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:px-5 sm:py-4 sm:pb-4">
        <button
          type="button"
          onClick={() => setFavorite((f) => !f)}
          className={`flex items-center gap-1.5 py-1 text-sm transition ${
            favorite ? "font-medium text-accent-ink" : "text-muted hover:text-ink"
          }`}
        >
          <Star size={16} weight={favorite ? "fill" : "regular"} />
          Yêu thích
        </button>
        <div className="flex gap-2">
          <PillButton variant="ghost" onClick={onClose} disabled={saving}>
            Hủy
          </PillButton>
          <PillButton onClick={save} disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu"}
          </PillButton>
        </div>
      </div>
    </Modal>
  );
}
