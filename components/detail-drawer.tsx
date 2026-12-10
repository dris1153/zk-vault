"use client";

// Unified on-demand detail sheet: full-screen drawer on mobile, floating
// 420px right-edge slide-over sheet on desktop (zero layout reflow on Grid).

import type { VaultItem } from "@/lib/vault/items";
import type { ClipboardState } from "@/lib/ui/use-clipboard";
import { ItemDetail } from "./item-detail";

export function DetailDrawer({
  item,
  isDesktop,
  canEdit = true,
  clearSeconds,
  clipboard,
  onClose,
  onEdit,
  onDelete,
}: {
  item: VaultItem | null;
  isDesktop: boolean;
  canEdit?: boolean;
  clearSeconds: number;
  clipboard?: ClipboardState;
  onClose: () => void;
  onEdit: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => void;
}) {
  if (!item) return null;

  if (isDesktop) {
    return (
      <aside
        data-vault-sheet=""
        aria-label="Chi tiết mục"
        className="fixed inset-y-0 right-0 z-30 flex w-[420px] max-w-[92vw] flex-col border-l border-line bg-surface shadow-2xl"
      >
        <ItemDetail
          item={item}
          canEdit={canEdit}
          clearSeconds={clearSeconds}
          clipboard={clipboard}
          onClose={onClose}
          onEdit={onEdit}
          onDelete={onDelete}
          backArrow={false}
        />
      </aside>
    );
  }

  return (
    <div
      data-vault-sheet=""
      className="fixed inset-0 z-40 flex flex-col bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <ItemDetail
        item={item}
        canEdit={canEdit}
        clearSeconds={clearSeconds}
        clipboard={clipboard}
        onClose={onClose}
        onEdit={onEdit}
        onDelete={onDelete}
        backArrow
      />
    </div>
  );
}
