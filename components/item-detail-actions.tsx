"use client";

import {
  ArrowSquareOut, Check, Copy, Eye, EyeSlash, FileCode, Key,
  LinkSimple, ShieldCheck, TerminalWindow, Timer, User,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { normalizeApiKeyFields } from "@/lib/ui/api-key-presets";
import { normalizeSafeHttpUrl } from "@/lib/ui/dev-presets";
import { resolveLoginPlatform } from "@/lib/ui/platforms";
import { getDetailQuickActions, type QuickAction, type QuickActionKind } from "@/lib/ui/quick-actions";
import { currentCode, parseTotp } from "@/lib/ui/totp";
import { IconButton } from "./ui-kit";
import { PlatformIcon } from "./platform-icon";

function QuickIcon({ kind }: { kind: QuickActionKind }) {
  switch (kind) {
    case "username": return <User size={15} />;
    case "secret": return <Key size={15} />;
    case "totp": return <ShieldCheck size={15} />;
    case "env": return <FileCode size={15} />;
    case "db_uri": return <LinkSimple size={15} />;
    case "ssh_cmd": return <TerminalWindow size={15} />;
    case "open_url": return <ArrowSquareOut size={15} />;
    default: return <Copy size={15} />;
  }
}

export function QuickCopyBar({
  item,
  copiedField,
  remaining,
  onCopy,
}: {
  item: VaultItem;
  copiedField: string | null;
  remaining: number;
  onCopy: (key: string, value: string) => void;
}) {
  const actions = getDetailQuickActions(item);
  if (actions.length === 0) return null;

  const anyCopied = actions.some((a) => a.key === copiedField);

  function trigger(a: QuickAction) {
    if (a.kind === "totp") {
      const totp = parseTotp(a.value);
      if (!totp) return;
      onCopy(a.key, currentCode(totp, Date.now()).code);
      return;
    }
    onCopy(a.key, a.value);
  }

  return (
    <div className="border-b border-line py-3">
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((a) => {
          if (a.kind === "open_url") {
            return (
              <a
                key={a.key}
                href={a.value}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-inset"
              >
                <QuickIcon kind={a.kind} />
                {a.label}
              </a>
            );
          }
          const isCopied = copiedField === a.key;
          return (
            <button
              key={a.key}
              type="button"
              onClick={() => trigger(a)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                isCopied
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-inset text-ink hover:bg-line/70"
              }`}
            >
              {isCopied ? <Check size={14} weight="bold" /> : <QuickIcon kind={a.kind} />}
              {a.label}
            </button>
          );
        })}
      </div>
      {anyCopied && (
        <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-ink">
          <Timer size={13} /> Đã chép, tự xóa sau 0:{String(remaining).padStart(2, "0")}
        </div>
      )}
    </div>
  );
}

export function LoginUrlRow({
  item, favicon, copied, remaining, onCopy,
}: {
  item: VaultItem; favicon: boolean; copied: boolean; remaining: number; onCopy: (v: string) => void;
}) {
  const url = typeof item.data.url === "string" ? item.data.url.trim() : "";
  const platform = resolveLoginPlatform(item.data);
  if (!url && !platform) return null;

  const copyTarget = url || platform?.domains[0] || "";
  const safeHref = copyTarget ? normalizeSafeHttpUrl(copyTarget) : null;
  const showSeparateUrl =
    Boolean(url) && Boolean(platform) && (Boolean(platform?.selfHosted) || url !== platform?.domains[0]);

  return (
    <div className="border-b border-line py-3.5">
      <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Nền tảng / URL</div>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">
          <PlatformIcon platform={platform} url={url} size={18} favicon={favicon} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{platform ? platform.name : url}</div>
            {showSeparateUrl && <div className="truncate font-mono text-xs text-muted">{url}</div>}
          </div>
        </div>
        {safeHref && (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition hover:bg-inset hover:text-ink sm:h-9 sm:w-9"
            aria-label="Mở đường dẫn"
            title="Mở đường dẫn"
          >
            <ArrowSquareOut size={17} />
          </a>
        )}
        {copyTarget && (
          <IconButton onClick={() => onCopy(copyTarget)} aria-label="Sao chép">
            {copied ? <Check size={17} className="text-ink" /> : <Copy size={17} />}
          </IconButton>
        )}
      </div>
      {copied && (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-ink">
          <Timer size={13} /> Đã chép, tự xóa sau 0:{String(remaining).padStart(2, "0")}
        </div>
      )}
    </div>
  );
}

export function ApiKeyDetailRows({
  data, revealed, copiedField, remaining, onToggleReveal, onCopy,
}: {
  data: Record<string, unknown>;
  revealed: Set<string>;
  copiedField: string | null;
  remaining: number;
  onToggleReveal: (key: string) => void;
  onCopy: (key: string, value: string) => void;
}) {
  const fields = normalizeApiKeyFields(data).filter((f) => f.value.trim().length > 0);
  if (fields.length === 0) return null;

  return (
    <>
      {fields.map((f, idx) => {
        const key = `api_field:${idx}`;
        const isShown = revealed.has(key);
        const isCopied = copiedField === key;
        return (
          <div key={key} className="border-b border-line py-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">{f.label}</span>
              {f.envKey && <span className="font-mono text-[10px] text-faint">{f.envKey}</span>}
            </div>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 break-all font-mono text-sm text-ink">
                {f.secret && !isShown ? "••••••••••••" : f.value}
              </span>
              {f.secret && (
                <IconButton onClick={() => onToggleReveal(key)} aria-label="Hiện hoặc ẩn">
                  {isShown ? <EyeSlash size={17} /> : <Eye size={17} />}
                </IconButton>
              )}
              <IconButton onClick={() => onCopy(key, f.value)} aria-label="Sao chép">
                {isCopied ? <Check size={17} className="text-ink" /> : <Copy size={17} />}
              </IconButton>
            </div>
            {isCopied && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-ink">
                <Timer size={13} /> Đã chép, tự xóa sau 0:{String(remaining).padStart(2, "0")}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
