"use client";

import { useEffect, useState } from "react";
import { Eye, EyeSlash, ArrowsClockwise } from "@phosphor-icons/react/dist/ssr";
import { generatePassword } from "@/lib/ui/password-gen";
import { scorePassword } from "@/lib/vault/password-health";
import { TextArea, TextInput } from "./ui-kit";

export function AuthMethodToggle({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: "credential" | "oauth") => void;
}) {
  return (
    <div className="flex rounded-full bg-inset p-1">
      {([["credential", "Mật khẩu"], ["oauth", "OAuth"]] as const).map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`flex-1 rounded-full px-3 py-1.5 text-sm transition ${
            value === v ? "bg-surface font-medium text-ink shadow-row" : "text-muted hover:text-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

const STRENGTH = [
  { label: "Rất yếu", color: "bg-danger", w: "w-1/5" },
  { label: "Yếu", color: "bg-danger", w: "w-2/5" },
  { label: "Trung bình", color: "bg-accent", w: "w-3/5" },
  { label: "Khá", color: "bg-ink", w: "w-4/5" },
  { label: "Mạnh", color: "bg-success", w: "w-full" },
];

export function SecretInput({
  value,
  onChange,
  withTools,
}: {
  value: string;
  onChange: (v: string) => void;
  withTools?: boolean;
}) {
  const [show, setShow] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  useEffect(() => {
    if (!withTools || !value) {
      setScore(null);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      scorePassword(value).then((s) => { if (!cancelled) setScore(s); });
    }, 200);
    return () => { cancelled = true; clearTimeout(t); };
  }, [value, withTools]);

  return (
    <div>
      <div className="relative">
        <TextInput mono type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} className={withTools ? "pr-16" : "pr-10"} />
        {withTools && (
          <button
            type="button"
            onClick={() => { onChange(generatePassword()); setShow(true); }}
            className="absolute right-9 top-1/2 -translate-y-1/2 text-muted transition hover:text-ink"
            aria-label="Tạo mật khẩu mạnh"
            title="Tạo mật khẩu mạnh"
          >
            <ArrowsClockwise size={18} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
          aria-label={show ? "Ẩn" : "Hiện"}
        >
          {show ? <EyeSlash size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {withTools && score !== null && (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-line">
            <div className={`h-full rounded-full transition-all ${STRENGTH[score].color} ${STRENGTH[score].w}`} />
          </div>
          <span className="w-20 text-right text-xs text-muted">{STRENGTH[score].label}</span>
        </div>
      )}
    </div>
  );
}

/** Multi-line masked secret input that preserves newlines (e.g. OpenSSH / PEM keys). */
export function SecretTextArea({
  value,
  onChange,
  placeholder = "-----BEGIN OPENSSH PRIVATE KEY-----",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  const lineCount = value ? value.split(/\r?\n/).length : 0;

  return (
    <div className="relative">
      {show || !value ? (
        <TextArea
          rows={4}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="pr-10 font-mono text-base sm:text-xs"
        />
      ) : (
        <button
          type="button"
          onClick={() => setShow(true)}
          className="flex w-full items-center justify-between rounded-lg border border-transparent bg-inset px-3 py-2.5 text-left font-mono text-xs text-ink transition hover:bg-line/70"
        >
          <span>•••••••••••• ({lineCount} dòng - bấm để xem/sửa)</span>
        </button>
      )}
      {value && (
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2.5 top-2.5 text-muted hover:text-ink"
          aria-label={show ? "Ẩn" : "Hiện"}
        >
          {show ? <EyeSlash size={18} /> : <Eye size={18} />}
        </button>
      )}
    </div>
  );
}

export function TagsInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [raw, setRaw] = useState(value.join(", "));
  return (
    <TextInput
      value={raw}
      placeholder="cong-viec, ca-nhan, ..."
      onChange={(e) => {
        setRaw(e.target.value);
        onChange(e.target.value.split(",").map((t) => t.trim()).filter(Boolean));
      }}
    />
  );
}
