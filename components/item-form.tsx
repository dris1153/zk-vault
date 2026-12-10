"use client";

import type { VaultItemType } from "@/lib/types/vault";
import { FIELDS_BY_TYPE } from "@/lib/ui/item-fields";
import { parseTotpMeta } from "@/lib/ui/totp";
import { OAUTH_PROVIDERS } from "@/lib/ui/oauth-providers";
import { DEFAULT_DB_PORT } from "@/lib/ui/db-uri";
import { Field, TextInput, TextArea } from "./ui-kit";
import { PlatformPicker } from "./platform-picker";
import { TotpField } from "./totp-field";
import { EngineSelect } from "./engine-select";
import { Select } from "./select";
import { BrandIcon } from "./brand-icon";
import { ApiKeyFields } from "./api-key-fields";
import { AuthMethodToggle, SecretInput, SecretTextArea, TagsInput } from "./form-inputs";
import {
  DatabaseUriBooster,
  SshKeyFileButton,
  WalletNetworkChips,
} from "./form-boosters";

export type FormData = Record<string, unknown>;

const API_KEY_HANDLED = new Set(["service", "key", "secret"]);

export function ItemForm({
  type,
  value,
  onChange,
}: {
  type: VaultItemType;
  value: FormData;
  onChange: (v: FormData) => void;
}) {
  const set = (name: string, v: unknown) => onChange({ ...value, [name]: v });
  const hasTitle = typeof value.title === "string" && value.title.trim().length > 0;
  const dbEngine = typeof value.engine === "string" ? value.engine : "";

  const setTotp = (name: string, v: string) => {
    const next: FormData = { ...value, [name]: v };
    const meta = parseTotpMeta(v);
    if (meta) {
      const has = (k: string) =>
        typeof value[k] === "string" && (value[k] as string).trim().length > 0;
      if (!has("title") && meta.issuer) next.title = meta.issuer;
      if (type === "authenticator" && !has("account") && meta.account) {
        next.account = meta.account;
      } else if (type === "login" && !has("username") && meta.account) {
        next.username = meta.account;
      }
    }
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {type === "database" && (
        <DatabaseUriBooster value={value} onChange={onChange} />
      )}

      {FIELDS_BY_TYPE[type]
        .filter((f) => !f.visibleWhen || f.visibleWhen(value))
        .filter((f) => !(type === "api_key" && (f.name === "key" || f.name === "secret")))
        .map((f) => {
          if (type === "api_key" && API_KEY_HANDLED.has(f.name)) {
            return <ApiKeyFields key="api-key-fields" value={value} onChange={onChange} />;
          }
          const str = typeof value[f.name] === "string" ? (value[f.name] as string) : "";
          const isSshKeyFile =
            type === "ssh_key" && (f.name === "private_key" || f.name === "public_key");
          const portPlaceholder =
            f.name === "port"
              ? type === "ssh_key"
                ? "22"
                : DEFAULT_DB_PORT[dbEngine] ?? ""
              : undefined;

          return (
            <Field key={f.name} label={f.label}>
              {f.kind === "auth_method" ? (
                <AuthMethodToggle
                  value={value.auth_method === "oauth" ? "oauth" : "credential"}
                  onChange={(v) => set("auth_method", v)}
                />
              ) : f.kind === "oauth_provider" ? (
                <Select
                  value={str}
                  onChange={(v) => set(f.name, v)}
                  options={OAUTH_PROVIDERS.map((p) => ({
                    value: p.id,
                    label: p.name,
                    icon: <BrandIcon iconRef={p.icon} label={p.name} size={16} />,
                  }))}
                />
              ) : f.kind === "textarea" ? (
                <div className="flex flex-col gap-1.5">
                  <TextArea
                    value={str}
                    onChange={(e) => set(f.name, e.target.value)}
                    className={f.name === "public_key" ? "font-mono" : ""}
                  />
                  {isSshKeyFile && (
                    <SshKeyFileButton
                      label="Nhập public key từ file"
                      onLoad={(content, file) =>
                        onChange({
                          ...value,
                          [f.name]: content,
                          ...(hasTitle ? {} : { title: file.replace(/\.[^.]+$/, "") }),
                        })
                      }
                    />
                  )}
                </div>
              ) : f.kind === "secret" ? (
                <div className="flex flex-col gap-1.5">
                  {type === "ssh_key" && f.name === "private_key" ? (
                    <SecretTextArea value={str} onChange={(v) => set(f.name, v)} />
                  ) : (
                    <SecretInput
                      value={str}
                      onChange={(v) => set(f.name, v)}
                      withTools={f.name === "password" || f.name === "passphrase"}
                    />
                  )}
                  {isSshKeyFile && (
                    <SshKeyFileButton
                      label="Nhập từ file (.pem / id_ed25519)"
                      onLoad={(content, file) =>
                        onChange({
                          ...value,
                          [f.name]: content,
                          ...(hasTitle ? {} : { title: file.replace(/\.[^.]+$/, "") }),
                        })
                      }
                    />
                  )}
                </div>
              ) : f.kind === "platform" ? (
                <PlatformPicker
                  value={str}
                  platformId={typeof value.platform === "string" ? value.platform : undefined}
                  onChange={({ url, platform, suggestedTitle }) =>
                    onChange({
                      ...value,
                      url,
                      platform: platform ?? "",
                      ...(!hasTitle && suggestedTitle ? { title: suggestedTitle } : {}),
                    })
                  }
                />
              ) : f.kind === "totp" ? (
                <TotpField value={str} onChange={(v) => setTotp(f.name, v)} />
              ) : f.kind === "db_engine" ? (
                <EngineSelect
                  value={str}
                  onChange={(v) => onChange({ ...value, engine: v, scheme: "" })}
                />
              ) : f.kind === "tags" ? (
                <TagsInput
                  value={Array.isArray(value.tags) ? (value.tags as string[]) : []}
                  onChange={(v) => set("tags", v)}
                />
              ) : (
                <div>
                  <TextInput
                    value={str}
                    placeholder={portPlaceholder}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                  {type === "wallet" && f.name === "network" && (
                    <WalletNetworkChips value={value} onChange={onChange} />
                  )}
                </div>
              )}
            </Field>
          );
        })}
    </div>
  );
}
