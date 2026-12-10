"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Funnel, Star, ShieldCheck, Hash } from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import type { VaultItemType } from "@/lib/types/vault";
import {
  FACET_BY_TYPE, facetOptions, SORT_OPTIONS, showsFavFilter, shows2FAFilter,
  type Category, type SortKey,
} from "@/lib/ui/item-filters";
import { PLATFORMS } from "@/lib/ui/platforms";
import { Select } from "./select";
import { PlatformIcon } from "./platform-icon";
import { EngineIcon } from "./engine-icon";
import { ServiceIcon } from "./service-icon";
import { CheckboxBox } from "./ui-kit";

function facetIcon(category: Category, value: string): ReactNode {
  if (category === "login") {
    const p = PLATFORMS.find((x) => x.name === value) ?? null;
    return <PlatformIcon platform={p} url={value} favicon={false} size={16} />;
  }
  if (category === "database") return <EngineIcon engine={value} size={16} />;
  if (category === "api_key") return <ServiceIcon service={value} size={16} />;
  return undefined;
}

export function FilterPopover({
  category, categoryItems, allTags, facet, onFacet, sort, onSort,
  favOnly, onFavOnly, twoFAOnly, onTwoFAOnly, tags, onToggleTag, tagMode, onTagMode, onClearAll,
}: {
  category: Category; categoryItems: VaultItem[]; allTags: string[];
  facet: string; onFacet: (v: string) => void;
  sort: SortKey; onSort: (v: SortKey) => void;
  favOnly: boolean; onFavOnly: (v: boolean) => void;
  twoFAOnly: boolean; onTwoFAOnly: (v: boolean) => void;
  tags: string[]; onToggleTag: (t: string) => void;
  tagMode: "any" | "all"; onTagMode: (m: "any" | "all") => void;
  onClearAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); setOpen(false); }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const typeFacet =
    category !== "all" && category !== "favorites" ? FACET_BY_TYPE[category as VaultItemType] : undefined;
  const options = typeFacet ? facetOptions(typeFacet, categoryItems) : [];

  const activeCount =
    (facet ? 1 : 0) +
    (sort !== "updated" ? 1 : 0) +
    (favOnly && showsFavFilter(category) ? 1 : 0) +
    (twoFAOnly && shows2FAFilter(category) ? 1 : 0) +
    tags.length;

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Sắp xếp và lọc"
        className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition sm:h-auto sm:px-3.5 sm:py-2 ${
          activeCount > 0 || open
            ? "border-ink bg-inset text-ink"
            : "border-line bg-surface text-muted hover:bg-inset hover:text-ink"
        }`}
      >
        <Funnel size={16} />
        <span className="hidden sm:inline">Lọc</span>
        {activeCount > 0 && (
          <span className="rounded-full bg-ink px-1.5 text-[11px] font-semibold text-white">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div aria-hidden className="fixed inset-0 z-40 bg-black/25 sm:hidden" onClick={() => setOpen(false)} />
          <div role="dialog" aria-label="Sắp xếp và lọc" className="fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl sm:absolute sm:inset-auto sm:right-0 sm:top-12 sm:z-40 sm:max-h-none sm:w-80 sm:overflow-visible sm:rounded-xl sm:border sm:pb-4 sm:shadow-card">
            <div aria-hidden className="mx-auto mb-3 h-1 w-9 rounded-full bg-line sm:hidden" />
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                Sắp xếp &amp; lọc
              </span>
              <div className="flex items-center gap-3">
                {activeCount > 0 && (
                  <button type="button" onClick={onClearAll} className="text-xs font-medium text-ink hover:underline">
                    Xóa lọc
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-white sm:hidden">
                  Xong
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              <div>
                <div className="mb-1 text-xs font-medium text-muted">Sắp xếp</div>
                <Select value={sort} onChange={onSort} options={SORT_OPTIONS} />
              </div>

              {typeFacet && options.length > 0 && (
                <div>
                  <div className="mb-1 text-xs font-medium text-muted">{typeFacet.label}</div>
                  <Select
                    value={facet}
                    onChange={onFacet}
                    options={[
                      { value: "", label: `Tất cả ${typeFacet.label.toLowerCase()}` },
                      ...options.map((o) => ({ value: o, label: typeFacet.optionLabel(o), icon: facetIcon(category, o) })),
                    ]}
                  />
                </div>
              )}

              {(showsFavFilter(category) || shows2FAFilter(category)) && (
                <div className="flex flex-wrap gap-1.5">
                  {showsFavFilter(category) && (
                    <button
                      type="button"
                      onClick={() => onFavOnly(!favOnly)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition sm:py-1.5 ${
                        favOnly ? "border-ink bg-ink text-white" : "border-line bg-surface text-muted hover:bg-inset hover:text-ink"
                      }`}
                    >
                      <Star size={13} weight={favOnly ? "fill" : "regular"} /> Yêu thích
                    </button>
                  )}
                  {shows2FAFilter(category) && (
                    <button
                      type="button"
                      onClick={() => onTwoFAOnly(!twoFAOnly)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition sm:py-1.5 ${
                        twoFAOnly ? "border-ink bg-ink text-white" : "border-line bg-surface text-muted hover:bg-inset hover:text-ink"
                      }`}
                    >
                      <ShieldCheck size={13} /> Có 2FA
                    </button>
                  )}
                </div>
              )}

              {allTags.length > 0 && (
                <div className="border-t border-line pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-muted">Tags</span>
                    <div className="flex overflow-hidden rounded-full border border-line bg-inset text-[10px]">
                      <button type="button" onClick={() => onTagMode("any")} className={`px-2 py-0.5 transition ${tagMode === "any" ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>
                        Bất kỳ
                      </button>
                      <button type="button" onClick={() => onTagMode("all")} className={`px-2 py-0.5 transition ${tagMode === "all" ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"}`}>
                        Tất cả
                      </button>
                    </div>
                  </div>
                  <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                    {allTags.map((t) => {
                      const on = tags.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => onToggleTag(t)}
                          className={`flex items-center justify-between rounded-lg px-2 py-2 text-xs transition sm:py-1.5 ${
                            on ? "bg-inset font-medium text-ink" : "text-muted hover:bg-inset/70 hover:text-ink"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate"><Hash size={12} /> {t}</span>
                          <CheckboxBox checked={on} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
