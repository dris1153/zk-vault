"use client";

import { useEffect, useRef, useState } from "react";
import {
  User, Key, ShieldCheck, DotsThreeVertical, Copy, LinkSimple, TerminalWindow,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import {
  getCardQuickActions,
  type CardQuickActions,
  type QuickAction,
  type QuickActionKind,
} from "@/lib/ui/quick-actions";
import { currentCode, parseTotp } from "@/lib/ui/totp";
import { IconButton } from "./ui-kit";

function ActionIcon({ kind, size = 15 }: { kind: QuickActionKind; size?: number }) {
  switch (kind) {
    case "username": return <User size={size} />;
    case "secret": return <Key size={size} />;
    case "totp": return <ShieldCheck size={size} />;
    case "db_uri": return <LinkSimple size={size} />;
    case "ssh_cmd": return <TerminalWindow size={size} />;
    default: return <Copy size={size} />;
  }
}

export function VaultItemQuickActions({
  item,
  selected,
  overlay = false,
  actions,
  onCopyField,
}: {
  item: VaultItem;
  selected: boolean;
  overlay?: boolean;
  actions?: CardQuickActions;
  onCopyField: (label: string, value: string) => void;
}) {
  const title = (item.data.title as string) ?? "Không tiêu đề";
  const { all, primary, secondary } = actions ?? getCardQuickActions(item);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); setMenuOpen(false); }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [menuOpen]);

  if (!primary) return null;

  function trigger(action: QuickAction) {
    if (action.kind === "totp") {
      const totp = parseTotp(action.value);
      if (!totp) return;
      onCopyField(action.copyLabel, currentCode(totp, Date.now()).code);
      return;
    }
    onCopyField(action.copyLabel, action.value);
  }

  function toggleMenu() {
    if (!menuOpen) {
      const rect = menuRef.current?.getBoundingClientRect();
      setOpenUp(Boolean(rect && window.innerHeight - rect.bottom < 220));
    }
    setMenuOpen((o) => !o);
  }

  const desktopClass = overlay
    ? `absolute right-2 top-2 z-10 hidden items-center gap-0.5 rounded-full border border-line bg-surface/95 px-1 py-0.5 shadow-row backdrop-blur-xs transition sm:flex ${
        selected
          ? "opacity-100"
          : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      }`
    : `hidden shrink-0 items-center gap-0.5 transition sm:flex ${
        selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
      }`;

  return (
    <>
      <div className={desktopClass}>
        {all.map((a) => (
          <IconButton
            key={a.key}
            type="button"
            size={overlay ? "sm" : "md"}
            onClick={() => trigger(a)}
            title={a.label}
            aria-label={`${a.label} của ${title}`}
          >
            <ActionIcon kind={a.kind} size={15} />
          </IconButton>
        ))}
      </div>

      <div
        className={
          overlay
            ? "absolute right-1.5 top-2 flex items-center gap-0.5 sm:hidden"
            : "relative flex shrink-0 items-center gap-0.5 sm:hidden"
        }
        ref={menuRef}
      >
        <IconButton
          type="button"
          onClick={() => trigger(primary)}
          title={primary.label}
          aria-label={`${primary.label} của ${title}`}
          className="bg-inset/70 text-ink"
        >
          <ActionIcon kind={primary.kind} size={16} />
        </IconButton>

        {secondary.length > 0 && (
          <div className="relative">
            <IconButton
              type="button"
              onClick={toggleMenu}
              aria-label={`Tùy chọn copy khác cho ${title}`}
              aria-expanded={menuOpen}
            >
              <DotsThreeVertical size={18} weight="bold" />
            </IconButton>

            {menuOpen && (
              <div
                className={`absolute right-0 z-20 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-card ${
                  openUp ? "bottom-full mb-1.5" : "top-10"
                }`}
              >
                {secondary.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => { setMenuOpen(false); trigger(a); }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-sm text-ink hover:bg-inset"
                  >
                    <ActionIcon kind={a.kind} size={15} />
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
