"use client";

import { Star } from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { cardSubtitle } from "@/lib/ui/item-fields";
import { ItemAvatar } from "./item-avatar";
import { Tag } from "./ui-kit";
import { VaultItemQuickActions } from "./vault-item-quick-actions";

export function VaultRow({
  item,
  selected,
  favicon,
  itemRef,
  onSelect,
  onCopyField,
}: {
  item: VaultItem;
  selected: boolean;
  favicon: boolean;
  itemRef?: (el: HTMLDivElement | null) => void;
  onSelect: () => void;
  onCopyField: (label: string, value: string) => void;
}) {
  const title = (item.data.title as string) ?? "Không tiêu đề";
  const subtitle = cardSubtitle(item.type, item.data);
  const tags = Array.isArray(item.data.tags) ? (item.data.tags as string[]) : [];

  return (
    <div
      ref={itemRef}
      data-vault-item=""
      className={`group relative flex items-center gap-2 rounded-xl px-3.5 py-3 transition ${
        selected
          ? "bg-inset ring-1 ring-ink/15"
          : "bg-surface shadow-card hover:bg-inset/50"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <ItemAvatar item={item} favicon={favicon} boxSize={38} iconSize={19} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[15px] font-semibold text-ink">
              {title}
            </span>
            {item.favorite && (
              <Star
                size={13}
                weight="fill"
                className="shrink-0 text-accent-ink"
                aria-label="Yêu thích"
              />
            )}
          </div>
          {subtitle && (
            <div className="truncate text-xs text-muted">{subtitle}</div>
          )}
        </div>
      </button>

      {tags.length > 0 && (
        <div className="hidden shrink-0 items-center gap-1 xl:flex">
          {tags.slice(0, 2).map((t) => (
            <Tag key={t}>#{t}</Tag>
          ))}
          {tags.length > 2 && (
            <span className="text-[11px] font-medium text-muted">
              +{tags.length - 2}
            </span>
          )}
        </div>
      )}

      <VaultItemQuickActions
        item={item}
        selected={selected}
        onCopyField={onCopyField}
      />
    </div>
  );
}

export function VaultListSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-xl bg-surface p-3.5 shadow-card"
        >
          <span className="h-9.5 w-9.5 shrink-0 rounded-lg bg-inset" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3.5 w-36 rounded bg-inset" />
            <div className="h-3 w-48 rounded bg-inset" />
          </div>
        </div>
      ))}
    </div>
  );
}
