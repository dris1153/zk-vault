"use client";

import { useRef, useState } from "react";
import {
  Eye,
  EyeSlash,
  LockSimple,
  LockSimpleOpen,
  Plus,
  Trash,
  ClipboardText,
} from "@phosphor-icons/react/dist/ssr";
import {
  API_KEY_PRESETS,
  X_ACCESS_TOKEN_FIELDS,
  applyPresetToFields,
  normalizeApiKeyFields,
  type ApiKeyField,
  type ApiKeyPresetId,
} from "@/lib/ui/api-key-presets";
import { findServiceByName } from "@/lib/ui/services";
import { mergeEnvIntoFields, parseEnvBlock } from "@/lib/ui/env-format";
import { Field, TextArea, TextInput } from "./ui-kit";
import { ServicePicker } from "./service-picker";

function readEditableFields(value: Record<string, unknown>): ApiKeyField[] {
  if (Array.isArray(value.fields) && value.fields.length > 0) {
    return value.fields as ApiKeyField[];
  }
  return normalizeApiKeyFields(value);
}

export function ApiKeyFields({
  value,
  onChange,
}: {
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const service = typeof value.service === "string" ? value.service : "";
  const activePreset = (typeof value.preset === "string" ? value.preset : "standard") as ApiKeyPresetId;
  const fields = readEditableFields(value);

  const nextIdRef = useRef(1);
  const idsRef = useRef<string[]>([]);
  while (idsRef.current.length < fields.length) idsRef.current.push(`f${nextIdRef.current++}`);
  if (idsRef.current.length > fields.length) idsRef.current.length = fields.length;

  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [envOpen, setEnvOpen] = useState(false);
  const [envDraft, setEnvDraft] = useState("");
  const [envNote, setEnvNote] = useState<string | null>(null);

  const resetIds = (len: number) => {
    idsRef.current = Array.from({ length: len }, () => `f${nextIdRef.current++}`);
    setRevealed({});
  };

  const updateFields = (nextFields: ApiKeyField[], extra?: Record<string, unknown>) => {
    onChange({ ...value, ...extra, fields: nextFields });
  };

  const handleServiceChange = (name: string) => {
    const found = findServiceByName(name);
    const hasTitle = typeof value.title === "string" && value.title.trim().length > 0;
    const titlePatch = !hasTitle && found ? { title: found.name } : {};
    if (found?.preset) {
      const next = applyPresetToFields(found.preset, fields, found.envPrefix);
      resetIds(next.length);
      updateFields(next, { ...titlePatch, service: name, preset: found.preset });
    } else {
      onChange({ ...value, ...titlePatch, service: name });
    }
  };

  const handlePresetPick = (presetId: ApiKeyPresetId) => {
    const found = findServiceByName(service);
    const next = applyPresetToFields(presetId, fields, found?.envPrefix);
    resetIds(next.length);
    updateFields(next, { preset: presetId });
  };

  const handleApplyEnv = () => {
    const parsed = parseEnvBlock(envDraft);
    if (parsed.length === 0) {
      setEnvNote("Không tìm thấy cặp KEY=VALUE hợp lệ.");
      return;
    }
    const merged = mergeEnvIntoFields(fields, parsed);
    resetIds(merged.length);
    updateFields(merged);
    setEnvDraft("");
    setEnvOpen(false);
    setEnvNote(`Đã tách ${parsed.length} trường từ khối .env.`);
  };

  const removeAt = (idx: number) => {
    const removedId = idsRef.current[idx];
    idsRef.current = idsRef.current.filter((_, i) => i !== idx);
    setRevealed((r) => {
      const copy = { ...r };
      delete copy[removedId];
      return copy;
    });
    updateFields(fields.filter((_, i) => i !== idx));
  };

  const hasXAccess = fields.some((f) => (f.envKey ?? f.label).toLowerCase().includes("access"));

  return (
    <div className="flex flex-col gap-3.5">
      <Field label="Dịch vụ">
        <ServicePicker value={service} onChange={handleServiceChange} />
      </Field>

      <div className="flex flex-wrap items-center gap-1.5">
        {API_KEY_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => handlePresetPick(p.id)}
            className={`rounded-full px-2.5 py-1 text-xs transition ${
              activePreset === p.id ? "bg-ink font-medium text-white" : "border border-line bg-surface text-muted hover:bg-inset hover:text-ink"
            }`}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => { setEnvOpen((o) => !o); setEnvNote(null); }}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-line bg-inset px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-line/70"
        >
          <ClipboardText size={13} /> Dán khối .env
        </button>
      </div>

      {envOpen && (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-inset/60 p-3">
          <TextArea rows={4} value={envDraft} onChange={(e) => setEnvDraft(e.target.value)} placeholder={"GOOGLE_CLIENT_ID=...\nGOOGLE_CLIENT_SECRET=..."} className="bg-surface font-mono text-xs" />
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setEnvOpen(false)} className="rounded-full px-3 py-1 text-xs text-muted hover:text-ink">Đóng</button>
            <button type="button" onClick={handleApplyEnv} className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-white hover:bg-ink/90">Tách vào các ô</button>
          </div>
        </div>
      )}

      {envNote && <p className="text-xs text-muted">{envNote}</p>}

      <div className="flex flex-col gap-3">
        {fields.map((f, idx) => {
          const rowId = idsRef.current[idx];
          const isShown = Boolean(revealed[rowId]);
          return (
            <div key={rowId} className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <input
                  value={f.label}
                  onChange={(e) => updateFields(fields.map((r, i) => (i === idx ? { ...r, label: e.target.value, envKey: undefined } : r)))}
                  placeholder="Tên trường"
                  aria-label="Tên trường"
                  className="min-w-0 flex-1 bg-transparent text-[12px] font-medium tracking-[0.3px] text-muted focus:text-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => updateFields(fields.map((r, i) => (i === idx ? { ...r, secret: !r.secret } : r)))}
                  title={f.secret ? "Đang ẩn như secret (bấm để hiện thường)" : "Đang hiện thường (bấm để ẩn như secret)"}
                  aria-label={f.secret ? "Chuyển sang text thường" : "Đánh dấu là secret"}
                  className="rounded p-1 text-muted transition hover:bg-inset hover:text-ink"
                >
                  {f.secret ? <LockSimple size={14} /> : <LockSimpleOpen size={14} />}
                </button>
                {fields.length > 1 && (
                  <button type="button" onClick={() => removeAt(idx)} title="Xóa trường" aria-label="Xóa trường" className="rounded p-1 text-muted transition hover:bg-danger/10 hover:text-danger">
                    <Trash size={14} />
                  </button>
                )}
              </div>
              <div className="relative">
                <TextInput
                  mono
                  type={f.secret && !isShown ? "password" : "text"}
                  value={f.value}
                  placeholder={f.envKey ?? f.label}
                  onChange={(e) => updateFields(fields.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))}
                  className={f.secret ? "pr-10" : ""}
                />
                {f.secret && (
                  <button type="button" onClick={() => setRevealed((r) => ({ ...r, [rowId]: !r[rowId] }))} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label={isShown ? "Ẩn" : "Hiện"}>
                    {isShown ? <EyeSlash size={17} /> : <Eye size={17} />}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => updateFields([...fields, { label: "", value: "", secret: true }])} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-inset">
          <Plus size={13} /> Thêm trường
        </button>
        {activePreset === "x_app" && !hasXAccess && (
          <button type="button" onClick={() => updateFields([...fields, ...X_ACCESS_TOKEN_FIELDS])} className="inline-flex items-center gap-1 rounded-full border border-line bg-inset px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-line/70">
            <Plus size={13} /> Access Token &amp; Secret
          </button>
        )}
      </div>
    </div>
  );
}
