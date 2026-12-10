// Multi-field credential presets for `api_key` items (Google OAuth, X App,
// Bots, S3/R2, Payment Gateways, Standard API keys). Zero DB migration: stored
// inside client-encrypted JSON with full fallback to legacy `key`/`secret`.

export type ApiKeyPresetId =
  | "standard"
  | "oauth_client"
  | "x_app"
  | "bot_token"
  | "s3_storage"
  | "payment_gateway";

export interface ApiKeyField {
  label: string;
  envKey?: string;
  value: string;
  secret: boolean;
}

export interface ApiKeyPresetField {
  label: string;
  envKey: string;
  secret: boolean;
}

export interface ApiKeyPreset {
  id: ApiKeyPresetId;
  label: string;
  fields: ApiKeyPresetField[];
}

export const API_KEY_PRESETS: ApiKeyPreset[] = [
  {
    id: "standard",
    label: "API Key chuẩn",
    fields: [
      { label: "API Key", envKey: "API_KEY", secret: true },
      { label: "Secret / Org ID", envKey: "API_SECRET", secret: true },
      { label: "Base URL", envKey: "BASE_URL", secret: false },
    ],
  },
  {
    id: "oauth_client",
    label: "OAuth Client",
    fields: [
      { label: "Client ID", envKey: "CLIENT_ID", secret: false },
      { label: "Client Secret", envKey: "CLIENT_SECRET", secret: true },
      { label: "Redirect URI", envKey: "REDIRECT_URI", secret: false },
    ],
  },
  {
    id: "x_app",
    label: "X (Twitter) App",
    fields: [
      { label: "Consumer Key", envKey: "X_CONSUMER_KEY", secret: false },
      { label: "Consumer Key Secret", envKey: "X_CONSUMER_SECRET", secret: true },
      { label: "Bearer Token", envKey: "X_BEARER_TOKEN", secret: true },
    ],
  },
  {
    id: "bot_token",
    label: "Bot / Messaging",
    fields: [
      { label: "Bot Token", envKey: "BOT_TOKEN", secret: true },
      { label: "App / Chat ID", envKey: "APP_ID", secret: false },
      { label: "Webhook / Public Key", envKey: "WEBHOOK_SECRET", secret: true },
    ],
  },
  {
    id: "s3_storage",
    label: "S3 / Object Storage",
    fields: [
      { label: "Access Key ID", envKey: "ACCESS_KEY_ID", secret: false },
      { label: "Secret Access Key", envKey: "SECRET_ACCESS_KEY", secret: true },
      { label: "Endpoint", envKey: "S3_ENDPOINT", secret: false },
      { label: "Bucket / Region", envKey: "S3_BUCKET", secret: false },
    ],
  },
  {
    id: "payment_gateway",
    label: "Payment / Webhook",
    fields: [
      { label: "API / Public Key", envKey: "PUBLIC_KEY", secret: false },
      { label: "Secret Key", envKey: "SECRET_KEY", secret: true },
      { label: "Webhook Secret", envKey: "WEBHOOK_SECRET", secret: true },
    ],
  },
];

export const X_ACCESS_TOKEN_FIELDS: ApiKeyField[] = [
  { label: "Access Token", envKey: "X_ACCESS_TOKEN", value: "", secret: true },
  { label: "Access Token Secret", envKey: "X_ACCESS_TOKEN_SECRET", value: "", secret: true },
];

const BY_ID = new Map(API_KEY_PRESETS.map((p) => [p.id, p]));

export function findApiKeyPreset(id?: string | null): ApiKeyPreset {
  return (id && BY_ID.get(id as ApiKeyPresetId)) || API_KEY_PRESETS[0];
}

function withPrefix(envKey: string, prefix?: string): string {
  if (!prefix) return envKey;
  const clean = prefix.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (!clean || envKey.startsWith(`${clean}_`)) return envKey;
  return `${clean}_${envKey.replace(/^S3_/, "")}`;
}

/** Normalize either modern `fields[]` or legacy `{ key, secret }` into ApiKeyField[]. */
export function normalizeApiKeyFields(data: Record<string, unknown>): ApiKeyField[] {
  if (Array.isArray(data.fields) && data.fields.length > 0) {
    return data.fields
      .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
      .map((f) => ({
        label: typeof f.label === "string" && f.label.trim() ? f.label : "Key",
        envKey: typeof f.envKey === "string" && f.envKey.trim() ? f.envKey : undefined,
        value: typeof f.value === "string" ? f.value : "",
        secret: Boolean(f.secret),
      }));
  }

  const key = typeof data.key === "string" ? data.key : "";
  const secret = typeof data.secret === "string" ? data.secret : "";
  if (key || secret) {
    const legacy: ApiKeyField[] = [{ label: "Key", envKey: "API_KEY", value: key, secret: true }];
    if (secret) legacy.push({ label: "Secret", envKey: "API_SECRET", value: secret, secret: true });
    return legacy;
  }

  const preset = findApiKeyPreset(typeof data.preset === "string" ? data.preset : undefined);
  return preset.fields.map((f) => ({ ...f, value: "" }));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Switch preset while keeping any non-empty user values intact. */
export function applyPresetToFields(
  presetId: ApiKeyPresetId,
  current: ApiKeyField[],
  envPrefix?: string,
): ApiKeyField[] {
  const preset = findApiKeyPreset(presetId);
  const used = new Set<number>();

  const next: ApiKeyField[] = preset.fields.map((tpl) => {
    const targetEnv = withPrefix(tpl.envKey, envPrefix);
    const tplNorm = norm(tpl.label);
    const baseEnv = tpl.envKey.toUpperCase();
    const idx = current.findIndex((c, i) => {
      if (used.has(i) || !c.value.trim()) return false;
      const cEnv = (c.envKey ?? "").toUpperCase();
      return (
        norm(c.label) === tplNorm ||
        (cEnv && (cEnv === targetEnv || cEnv === baseEnv || cEnv.endsWith(`_${baseEnv}`)))
      );
    });
    if (idx !== -1) {
      used.add(idx);
      return { label: tpl.label, envKey: targetEnv, value: current[idx].value, secret: tpl.secret };
    }
    return { label: tpl.label, envKey: targetEnv, value: "", secret: tpl.secret };
  });

  current.forEach((c, i) => {
    if (!used.has(i) && c.value.trim()) next.push(c);
  });
  return next;
}

/** Sync legacy `key` and `secret` fields for 100% backwards compatibility. */
export function syncLegacyApiKeyColumns(fields: ApiKeyField[]): { key: string; secret: string } {
  const nonEmpty = fields.filter((f) => f.value.trim().length > 0);
  const secrets = nonEmpty.filter((f) => f.secret);
  const primary = secrets[0]?.value ?? nonEmpty[0]?.value ?? "";
  const secondary =
    secrets.length > 1 ? secrets[1].value : (nonEmpty.find((f) => f.value !== primary)?.value ?? "");
  return { key: primary, secret: secondary };
}
