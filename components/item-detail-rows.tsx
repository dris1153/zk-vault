"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeSlash, Timer } from "@phosphor-icons/react/dist/ssr";
import type { FieldDef } from "@/lib/ui/item-fields";
import { engineLabel } from "@/lib/ui/db-engines";
import { findOAuthProvider, oauthProviderLabel } from "@/lib/ui/oauth-providers";
import { EngineIcon } from "./engine-icon";
import { BrandIcon } from "./brand-icon";
import { ServiceIcon } from "./service-icon";
import { IconButton } from "./ui-kit";

export function DetailRow({
  field,
  value,
  revealed,
  onReveal,
  onCopy,
  copied,
  remaining,
}: {
  field: FieldDef;
  value: unknown;
  revealed: boolean;
  onReveal: () => void;
  onCopy: (v: string) => void;
  copied: boolean;
  remaining: number;
}) {
  const text = typeof value === "string" ? value : "";
  const [copiedTemp, setCopiedTemp] = useState(false);
  if (!text) return null;
  const isSecret = field.kind === "secret";
  const isSeed = field.name === "seed_phrase";

  return (
    <div className="border-b border-line py-3.5">
      <div className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
        {field.label}
      </div>

      {isSeed && revealed ? (
        <SeedGrid phrase={text} />
      ) : (
        <div className="flex items-center gap-2">
          {field.kind === "db_engine" ? (
            <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">
              <EngineIcon engine={text} />
              <span className="truncate">{engineLabel(text)}</span>
            </span>
          ) : field.kind === "service" ? (
            <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">
              <ServiceIcon service={text} size={18} />
              <span className="truncate">{text}</span>
            </span>
          ) : field.kind === "oauth_provider" ? (
            <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">
              {findOAuthProvider(text) && (
                <BrandIcon iconRef={findOAuthProvider(text)!.icon} label={text} size={18} />
              )}
              <span className="truncate">{oauthProviderLabel(text)}</span>
            </span>
          ) : (
            <span
              className={`min-w-0 flex-1 break-all text-sm text-ink ${isSecret ? "font-mono" : ""} ${
                field.name === "content" ||
                field.name === "private_key" ||
                field.name === "public_key"
                  ? "whitespace-pre-wrap"
                  : ""
              }`}
            >
              {isSecret && !revealed ? "••••••••••••" : text}
            </span>
          )}
          {isSecret && (
            <IconButton onClick={onReveal} aria-label="Hiện hoặc ẩn">
              {revealed ? <EyeSlash size={17} /> : <Eye size={17} />}
            </IconButton>
          )}
          <IconButton
            onClick={() => {
              onCopy(text);
              setCopiedTemp(true);
              setTimeout(() => setCopiedTemp(false), 1500);
            }}
            aria-label="Sao chép"
          >
            {copiedTemp ? <Check size={17} className="text-ink" /> : <Copy size={17} />}
          </IconButton>
        </div>
      )}

      {copied && (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-ink">
          <Timer size={13} /> Đã chép, tự xóa sau 0:{String(remaining).padStart(2, "0")}
        </div>
      )}
    </div>
  );
}

function SeedGrid({ phrase }: { phrase: string }) {
  const words = phrase.trim().split(/\s+/);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {words.map((w, i) => (
        <span key={i} className="rounded-lg border border-line bg-inset px-2 py-1.5 font-mono text-[13px] text-ink">
          <span className="mr-1 text-muted">{String(i + 1).padStart(2, "0")}</span>
          {w}
        </span>
      ))}
    </div>
  );
}
