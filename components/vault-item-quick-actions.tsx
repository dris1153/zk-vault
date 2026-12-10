"use client";

import { useEffect, useRef, useState } from "react";
import {
  User,
  Key,
  ShieldCheck,
  DotsThreeVertical,
  Copy,
  LinkSimple,
  TerminalWindow,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { primarySecretField } from "@/lib/ui/item-fields";
import { hasTotp } from "@/lib/ui/item-filters";
import { buildDatabaseUri } from "@/lib/ui/db-uri";
import { formatSshCommand } from "@/lib/ui/dev-presets";
import { currentCode, parseTotp } from "@/lib/ui/totp";
import { IconButton } from "./ui-kit";

export function VaultItemQuickActions({
  item,
  selected,
  overlay = false,
  onCopyField,
}: {
  item: VaultItem;
  selected: boolean;
  overlay?: boolean;
  onCopyField: (label: string, value: string) => void;
}) {
  const title = (item.data.title as string) ?? "Không tiêu đề";
  const username =
    item.type === "login"
      ? typeof item.data.username === "string" && item.data.username
        ? item.data.username
        : typeof item.data.oauth_account === "string"
          ? item.data.oauth_account
          : ""
      : item.type === "database" || item.type === "ssh_key"
        ? typeof item.data.username === "string"
          ? item.data.username
          : ""
        : "";

  const primarySecret = primarySecretField(item.type, item.data);
  const withTotp = hasTotp(item);
  const dbUri = item.type === "database" ? buildDatabaseUri(item.data) : null;
  const sshCmd = item.type === "ssh_key" ? formatSshCommand(item.data) : null;

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [menuOpen]);

  const hasActions = Boolean(username || primarySecret || withTotp || dbUri || sshCmd);
  if (!hasActions) return null;

  function copyTotpNow() {
    const raw = typeof item.data.totp_secret === "string" ? item.data.totp_secret : "";
    const totp = parseTotp(raw);
    if (!totp) return;
    const { code } = currentCode(totp, Date.now());
    onCopyField("mã 2FA", code);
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

  const btnSize = overlay ? "h-7 w-7" : "";

  return (
    <>
      <div className={desktopClass}>
        {username && (
          <IconButton type="button" onClick={() => onCopyField("tài khoản", username)} title="Copy tài khoản" aria-label={`Copy tài khoản ${title}`} className={btnSize}>
            <User size={15} />
          </IconButton>
        )}
        {primarySecret && (
          <IconButton type="button" onClick={() => onCopyField(primarySecret.label, primarySecret.value)} title={`Copy ${primarySecret.label}`} aria-label={`Copy ${primarySecret.label} của ${title}`} className={btnSize}>
            <Key size={15} />
          </IconButton>
        )}
        {withTotp && (
          <IconButton type="button" onClick={copyTotpNow} title="Copy mã 2FA" aria-label={`Copy mã 2FA của ${title}`} className={btnSize}>
            <ShieldCheck size={15} />
          </IconButton>
        )}
        {dbUri && (
          <IconButton type="button" onClick={() => onCopyField("Connection URI", dbUri)} title="Copy Connection URI" aria-label={`Copy Connection URI của ${title}`} className={btnSize}>
            <LinkSimple size={15} />
          </IconButton>
        )}
        {sshCmd && (
          <IconButton type="button" onClick={() => onCopyField("lệnh SSH", sshCmd)} title="Copy lệnh SSH" aria-label={`Copy lệnh SSH của ${title}`} className={btnSize}>
            <TerminalWindow size={15} />
          </IconButton>
        )}
      </div>

      <div className={overlay ? "absolute right-1.5 top-1.5 sm:hidden" : "relative shrink-0 sm:hidden"} ref={menuRef}>
        <IconButton type="button" onClick={() => setMenuOpen((o) => !o)} aria-label={`Sao chép nhanh ${title}`} aria-expanded={menuOpen} className={overlay ? "h-8 w-8" : ""}>
          <DotsThreeVertical size={18} weight="bold" />
        </IconButton>
        {menuOpen && (
          <div className="absolute right-0 top-9 z-20 w-48 rounded-xl border border-line bg-surface p-1.5 shadow-card">
            {username && (
              <MenuBtn icon={<Copy size={14} />} label="Copy tài khoản" onClick={() => { setMenuOpen(false); onCopyField("tài khoản", username); }} />
            )}
            {primarySecret && (
              <MenuBtn icon={<Key size={14} />} label={`Copy ${primarySecret.label}`} onClick={() => { setMenuOpen(false); onCopyField(primarySecret.label, primarySecret.value); }} />
            )}
            {withTotp && (
              <MenuBtn icon={<ShieldCheck size={14} />} label="Copy mã 2FA" onClick={() => { setMenuOpen(false); copyTotpNow(); }} />
            )}
            {dbUri && (
              <MenuBtn icon={<LinkSimple size={14} />} label="Copy Connection URI" onClick={() => { setMenuOpen(false); onCopyField("Connection URI", dbUri); }} />
            )}
            {sshCmd && (
              <MenuBtn icon={<TerminalWindow size={14} />} label="Copy lệnh SSH" onClick={() => { setMenuOpen(false); onCopyField("lệnh SSH", sshCmd); }} />
            )}
          </div>
        )}
      </div>
    </>
  );
}

function MenuBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-ink hover:bg-inset">
      {icon} {label}
    </button>
  );
}
