"use client";

import { useEffect, useState } from "react";
import { X, ArrowLeft, ArrowsLeftRight, PencilSimple, Trash, Star } from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { toggleFavorite } from "@/lib/vault/item-actions";
import { refreshWorkspacesAndItems } from "@/lib/vault/workspace-loader";
import { useWorkspaces } from "@/lib/vault/workspaces-store";
import { useWorkspaceUi } from "@/lib/vault/workspace-ui-store";
import { TYPE_LABEL } from "@/lib/ui/icons";
import { FIELDS_BY_TYPE } from "@/lib/ui/item-fields";
import { useClipboard, type ClipboardState } from "@/lib/ui/use-clipboard";
import { useSettings } from "@/lib/vault/settings-store";
import { IconButton, Tag } from "./ui-kit";
import { TotpDisplay } from "./totp-display";
import { ItemAvatar } from "./item-avatar";
import { DetailRow } from "./item-detail-rows";
import { ApiKeyDetailRows, LoginUrlRow, QuickCopyBar } from "./item-detail-actions";

export function ItemDetail({
  item,
  canEdit = true,
  clearSeconds,
  clipboard,
  onClose,
  onEdit,
  onDelete,
  backArrow = false,
}: {
  item: VaultItem;
  canEdit?: boolean;
  clearSeconds: number;
  clipboard?: ClipboardState;
  onClose: () => void;
  onEdit: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
  backArrow?: boolean;
}) {
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const localClipboard = useClipboard(clearSeconds);
  const activeClip = clipboard ?? localClipboard;
  const prefix = `${item.id}:`;
  const copy = (field: string, value: string) => activeClip.copy(`${prefix}${field}`, value);
  const copiedField = activeClip.copiedField?.startsWith(prefix)
    ? activeClip.copiedField.slice(prefix.length)
    : null;
  const remaining = activeClip.remaining;
  const favicon = useSettings((s) => s.settings.fetchFavicons);
  const workspaces = useWorkspaces((s) => s.workspaces);
  const openMove = useWorkspaceUi((s) => s.openMove);

  const canMoveToOther =
    canEdit &&
    (item.workspaceId !== null || workspaces.some((w) => w.role === "owner" || w.role === "editor"));

  useEffect(() => {
    setRevealed(new Set());
    setConfirming(false);
  }, [item.id, item.updatedAt]);

  const tags = (item.data.tags as string[] | undefined) ?? [];
  const toggle = (name: string) =>
    setRevealed((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface">
      <div className="flex items-start gap-2 border-b border-line px-4 py-3.5 sm:gap-3 sm:p-5">
        {backArrow && (
          <IconButton onClick={onClose} aria-label="Quay lại" className="-ml-2">
            <ArrowLeft size={19} />
          </IconButton>
        )}
        <ItemAvatar item={item} favicon={favicon} boxSize={40} iconSize={20} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[17px] font-semibold text-ink">
            {(item.data.title as string) ?? "Không tiêu đề"}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span>{TYPE_LABEL[item.type]}</span>
            {tags.map((t) => <Tag key={t}>#{t}</Tag>)}
          </div>
        </div>
        {canEdit && (
          <IconButton
            onClick={() => void toggleFavorite(item).catch(() => void refreshWorkspacesAndItems().catch(() => {}))}
            aria-label={item.favorite ? "Bỏ yêu thích" : "Yêu thích"}
            title={item.favorite ? "Bỏ yêu thích" : "Yêu thích"}
          >
            <Star size={18} weight={item.favorite ? "fill" : "regular"} className={item.favorite ? "text-accent" : ""} />
          </IconButton>
        )}
        {canMoveToOther && (
          <IconButton onClick={() => openMove(item)} aria-label="Chuyển hoặc sao chép sang kho khác" title="Chuyển hoặc sao chép sang kho khác">
            <ArrowsLeftRight size={18} />
          </IconButton>
        )}
        {canEdit && (
          <IconButton onClick={() => onEdit(item)} aria-label="Sửa" title="Sửa">
            <PencilSimple size={18} />
          </IconButton>
        )}
        {!backArrow && (
          <IconButton onClick={onClose} aria-label="Đóng" title="Đóng">
            <X size={18} />
          </IconButton>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-5 sm:px-5">
        <QuickCopyBar item={item} copiedField={copiedField} remaining={remaining} onCopy={copy} />

        {FIELDS_BY_TYPE[item.type]
          .filter(
            (f) =>
              f.name !== "title" &&
              f.name !== "tags" &&
              f.kind !== "auth_method" &&
              !(item.type === "api_key" && (f.name === "key" || f.name === "secret")) &&
              (!f.visibleWhen || f.visibleWhen(item.data)),
          )
          .map((f) => {
            if (item.type === "login" && f.name === "url") {
              return <LoginUrlRow key="url" item={item} favicon={favicon} copied={copiedField === "url"} remaining={remaining} onCopy={(v) => copy("url", v)} />;
            }
            if (f.kind === "totp") {
              return <TotpDisplay key={f.name} secret={typeof item.data[f.name] === "string" ? (item.data[f.name] as string) : ""} onCopy={(code) => copy(f.name, code)} />;
            }
            if (item.type === "api_key" && f.name === "service") {
              return (
                <div key="api_key_block">
                  <DetailRow field={f} value={item.data[f.name]} revealed={revealed.has(f.name)} onReveal={() => toggle(f.name)} onCopy={(v) => copy(f.name, v)} copied={copiedField === f.name} remaining={remaining} />
                  <ApiKeyDetailRows data={item.data} revealed={revealed} copiedField={copiedField} remaining={remaining} onToggleReveal={toggle} onCopy={copy} />
                </div>
              );
            }
            return <DetailRow key={f.name} field={f} value={item.data[f.name]} revealed={revealed.has(f.name)} onReveal={() => toggle(f.name)} onCopy={(v) => copy(f.name, v)} copied={copiedField === f.name} remaining={remaining} />;
          })}
      </div>

      <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted sm:px-5 sm:py-3.5">
        <span>Cập nhật {new Date(item.updatedAt).toLocaleDateString("vi-VN")}</span>
        {!canEdit ? (
          <span className="rounded-full bg-inset px-2.5 py-0.5 text-xs text-muted">Chỉ xem</span>
        ) : confirming ? (
          <span className="flex items-center gap-2">
            <button type="button" className="text-muted hover:text-ink" onClick={() => setConfirming(false)}>Hủy</button>
            <button type="button" className="font-medium text-danger" onClick={() => onDelete(item)}>Xác nhận xóa</button>
          </span>
        ) : (
          <button type="button" className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-danger hover:bg-danger/10" onClick={() => setConfirming(true)}>
            <Trash size={15} /> Xóa
          </button>
        )}
      </div>
    </div>
  );
}
