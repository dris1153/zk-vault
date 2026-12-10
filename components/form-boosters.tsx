"use client";

import { useRef, useState } from "react";
import { LinkSimple, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { parseDatabaseUri } from "@/lib/ui/db-uri";
import { engineLabel } from "@/lib/ui/db-engines";
import {
  DEFAULT_DERIVATION_PATHS,
  WALLET_NETWORKS,
} from "@/lib/ui/dev-presets";
import { TextInput } from "./ui-kit";

const MAX_KEY_FILE_BYTES = 64 * 1024;

export function DatabaseUriBooster({
  value,
  onChange,
}: {
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const apply = () => {
    const parsed = parseDatabaseUri(raw);
    if (!parsed) {
      setFeedback("URI chưa đúng định dạng (hỗ trợ postgres://, mysql://, mongodb+srv://, redis://, mssql://).");
      return;
    }
    const hasTitle = typeof value.title === "string" && value.title.trim().length > 0;
    const suggested = [engineLabel(parsed.engine), parsed.database || parsed.host]
      .filter(Boolean)
      .join(" - ");
    onChange({
      ...value,
      ...(hasTitle ? {} : { title: suggested }),
      engine: parsed.engine,
      scheme: parsed.scheme,
      host: parsed.host,
      port: parsed.port,
      database: parsed.database,
      username: parsed.username,
      password: parsed.password,
      params: parsed.params,
    });
    setRaw("");
    setOpen(false);
    setFeedback("Đã tách thông tin kết nối từ URI.");
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen((o) => !o);
            setFeedback(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-line/70"
        >
          <LinkSimple size={14} /> Dán nhanh Connection URI
        </button>
        {feedback && <span className="text-xs text-muted">{feedback}</span>}
      </div>

      {open && (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-inset/60 p-3">
          <TextInput
            mono
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="postgres://user:pass@host:5432/dbname?sslmode=require"
            className="bg-surface text-base sm:text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full px-3 py-1 text-xs text-muted hover:text-ink"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={apply}
              className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-white hover:bg-ink/90"
            >
              Tách URI
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SshKeyFileButton({
  onLoad,
  label = "Nhập từ file",
}: {
  onLoad: (content: string, filename: string) => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setErr(null);
    if (!file) return;
    if (file.size > MAX_KEY_FILE_BYTES) {
      setErr("File khóa quá lớn (tối đa 64 KB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      if (text.includes("\0")) {
        setErr("File không phải văn bản khóa SSH hợp lệ.");
        return;
      }
      if (!text.trim()) {
        setErr("File trống, không có nội dung khóa.");
        return;
      }
      onLoad(text.trim(), file.name);
    };
    reader.onerror = () => setErr("Không đọc được file.");
    reader.readAsText(file);
  };

  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".pem,.key,.pub,.ppk,.txt,text/plain"
        onChange={handleFile}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1 rounded-full border border-line bg-inset px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-line/70"
      >
        <UploadSimple size={13} /> {label}
      </button>
      {err && <span className="text-xs text-danger">{err}</span>}
    </div>
  );
}

export function WalletNetworkChips({
  value,
  onChange,
}: {
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const active = typeof value.network === "string" ? value.network.trim().toLowerCase() : "";
  const currentPath =
    typeof value.derivation_path === "string" ? value.derivation_path.trim() : "";

  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {WALLET_NETWORKS.map((w) => {
        const selected = active === w.network.toLowerCase();
        return (
          <button
            key={w.id}
            type="button"
            onClick={() => {
              const shouldSetPath = !currentPath || DEFAULT_DERIVATION_PATHS.has(currentPath);
              onChange({
                ...value,
                network: w.network,
                ...(shouldSetPath ? { derivation_path: w.derivationPath } : {}),
              });
            }}
            className={`rounded-full px-2.5 py-1 text-xs transition ${
              selected
                ? "bg-ink font-medium text-white"
                : "border border-line bg-surface text-muted hover:bg-inset hover:text-ink"
            }`}
          >
            {w.label}
          </button>
        );
      })}
    </div>
  );
}
