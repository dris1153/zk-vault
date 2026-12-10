"use client";

import {
  ArrowSquareOut,
  Check,
  Copy,
  Eye,
  EyeSlash,
  LinkSimple,
  TerminalWindow,
  Timer,
  FileCode,
} from "@phosphor-icons/react/dist/ssr";
import type { VaultItem } from "@/lib/vault/items";
import { normalizeApiKeyFields } from "@/lib/ui/api-key-presets";
import { formatApiKeyAsEnv } from "@/lib/ui/env-format";
import { buildDatabaseUri } from "@/lib/ui/db-uri";
import { formatSshCommand, normalizeSafeHttpUrl } from "@/lib/ui/dev-presets";
import { resolveLoginPlatform } from "@/lib/ui/platforms";
import { IconButton } from "./ui-kit";
import { PlatformIcon } from "./platform-icon";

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
  const envText = item.type === "api_key" ? formatApiKeyAsEnv(item.data) : "";
  const dbUri = item.type === "database" ? buildDatabaseUri(item.data) : null;
  const sshCmd = item.type === "ssh_key" ? formatSshCommand(item.data) : null;

  const action = envText
    ? { key: "__env", label: "Copy dạng .env", value: envText, icon: <FileCode size={15} /> }
    : dbUri
      ? { key: "__db_uri", label: "Copy Connection URI", value: dbUri, icon: <LinkSimple size={15} /> }
      : sshCmd
        ? { key: "__ssh_cmd", label: "Copy lệnh SSH", value: sshCmd, icon: <TerminalWindow size={15} /> }
        : null;

  if (!action) return null;
  const isCopied = copiedField === action.key;

  return (
    <div className="border-b border-line py-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCopy(action.key, action.value)}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-line/70"
        >
          {isCopied ? <Check size={14} /> : action.icon}
          {action.label}
        </button>
        {isCopied && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
            <Timer size={13} /> Tự xóa sau 0:{String(remaining).padStart(2, "0")}
          </span>
        )}
      </div>
    </div>
  );
}

export function LoginUrlRow({
  item,
  favicon,
  copied,
  remaining,
  onCopy,
}: {
  item: VaultItem;
  favicon: boolean;
  copied: boolean;
  remaining: number;
  onCopy: (v: string) => void;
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
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-inset hover:text-ink"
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
  data,
  revealed,
  copiedField,
  remaining,
  onToggleReveal,
  onCopy,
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
