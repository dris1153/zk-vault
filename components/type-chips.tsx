"use client";

import { useEffect, useRef } from "react";
import { SquaresFour, Star } from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { countByType } from "@/lib/vault/items-store";
import { TYPE_ICON, TYPE_LABEL, TYPE_ORDER } from "@/lib/ui/icons";
import type { Category } from "@/lib/ui/item-filters";

export function TypeChips({
  items,
  category,
  onCategory,
}: {
  items: VaultItem[];
  category: Category;
  onCategory: (c: Category) => void;
}) {
  const counts = countByType(items);
  const favCount = items.filter((i) => i.favorite).length;
  const chipRefs = useRef<Map<Category, HTMLButtonElement>>(new Map());
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const el = chipRefs.current.get(category);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }
  }, [category]);

  const bindRef = (key: Category) => (el: HTMLButtonElement | null) => {
    if (el) chipRefs.current.set(key, el);
    else chipRefs.current.delete(key);
  };

  return (
    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-4 pb-2.5 pt-2 sm:px-6 sm:pb-3">
      <Chip
        chipRef={bindRef("all")}
        active={category === "all"}
        onClick={() => onCategory("all")}
        icon={<SquaresFour size={14} />}
        label="Tất cả"
        count={items.length}
      />
      <Chip
        chipRef={bindRef("favorites")}
        active={category === "favorites"}
        onClick={() => onCategory("favorites")}
        icon={<Star size={14} weight={category === "favorites" ? "fill" : "regular"} />}
        label="Yêu thích"
        count={favCount}
      />
      {TYPE_ORDER.map((t) => {
        const Icon = TYPE_ICON[t];
        return (
          <Chip
            key={t}
            chipRef={bindRef(t)}
            active={category === t}
            onClick={() => onCategory(t)}
            icon={<Icon size={14} />}
            label={TYPE_LABEL[t]}
            count={counts[t]}
          />
        );
      })}
    </div>
  );
}

function Chip({
  chipRef,
  active,
  onClick,
  icon,
  label,
  count,
}: {
  chipRef: (el: HTMLButtonElement | null) => void;
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
}) {
  return (
    <button
      ref={chipRef}
      type="button"
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition sm:py-1.5 ${
        active
          ? "bg-ink text-white shadow-button"
          : "border border-line bg-surface text-muted hover:bg-inset hover:text-ink"
      }`}
    >
      {icon}
      <span>{label}</span>
      <span className={active ? "text-white/75" : "text-muted"}>{count}</span>
    </button>
  );
}
