"use client";

import { Star } from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { cardMeta } from "@/lib/ui/card-meta";
import { hasTotp } from "@/lib/ui/item-filters";
import { getCardQuickActions } from "@/lib/ui/quick-actions";
import { ItemAvatar } from "./item-avatar";
import { Tag } from "./ui-kit";
import { VaultItemQuickActions } from "./vault-item-quick-actions";

export function VaultCard({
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
  const meta = cardMeta(item.type, item.data);
  const tags = Array.isArray(item.data.tags) ? (item.data.tags as string[]) : [];
  const show2faBadge = item.type === "login" && hasTotp(item);
  const hasFooter = Boolean(meta.secondary || show2faBadge || tags.length > 0);
  const quickActions = getCardQuickActions(item);
  const { primary, secondary } = quickActions;
  const mobileRightPad = primary
    ? secondary.length > 0
      ? "pr-[5.5rem] sm:pr-0"
      : "pr-11 sm:pr-0"
    : "";

  return (
    <div
      ref={itemRef}
      data-vault-item=""
      className={`group relative flex min-w-0 flex-col rounded-xl bg-surface transition ${
        selected
          ? "ring-2 ring-ink shadow-card"
          : "shadow-card hover:bg-inset/50"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3.5 text-left"
      >
        <div className={`flex min-w-0 items-start gap-2.5 ${mobileRightPad}`}>
          <ItemAvatar item={item} favicon={favicon} boxSize={34} iconSize={17} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[14.5px] font-semibold leading-snug text-ink">
                {title}
              </span>
              {item.favorite && (
                <Star
                  size={12}
                  weight="fill"
                  className="shrink-0 text-accent-ink"
                  aria-label="Yêu thích"
                />
              )}
            </div>
            {meta.primary && (
              <div className="mt-0.5 truncate text-xs text-muted">
                {meta.primary}
              </div>
            )}
          </div>
        </div>

        {hasFooter && (
          <div className="flex min-w-0 items-center justify-between gap-2 border-t border-line/80 pt-2">
            <span className="min-w-0 flex-1 truncate text-[11.5px] text-muted">
              {meta.secondary}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {show2faBadge && (
                <span className="rounded-full bg-inset px-2 py-0.5 text-[10.5px] font-medium text-ink-2">
                  2FA
                </span>
              )}
              {tags.length > 0 && (
                <>
                  <Tag className="max-w-[96px] truncate px-2 py-0 text-[10.5px]">
                    #{tags[0]}
                  </Tag>
                  {tags.length > 1 && (
                    <span className="text-[10.5px] font-medium text-muted">
                      +{tags.length - 1}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </button>

      <VaultItemQuickActions
        item={item}
        selected={selected}
        overlay
        actions={quickActions}
        onCopyField={onCopyField}
      />
    </div>
  );
}

export function VaultGridSkeleton() {
  return (
    <div
      aria-hidden
      className="grid animate-pulse grid-cols-1 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(268px,1fr))]"
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-xl bg-surface p-3.5 shadow-card"
        >
          <div className="flex items-center gap-2.5">
            <span className="h-8.5 w-8.5 shrink-0 rounded-lg bg-inset" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-28 rounded bg-inset" />
              <div className="h-3 w-40 rounded bg-inset" />
            </div>
          </div>
          <div className="h-2.5 w-24 rounded bg-inset" />
        </div>
      ))}
    </div>
  );
}
