// `.env` block parser, field merger, and serializer for `api_key` items.
// Pure logic (no DOM or network calls).

import { normalizeApiKeyFields, type ApiKeyField } from "./api-key-presets";

const CREDENTIAL_URL_RE =
  /(WEBHOOK_URL|DATABASE_URL|DB_URL|POSTGRES_URL|REDIS_URL|MONGO_URI|MONGODB_URI|AMQP_URL|DSN|CONNECTION_STRING)$/i;

const PUBLIC_ENV_RE =
  /(^|_)(ID|CLIENT_ID|APP_ID|CHAT_ID|ACCOUNT_ID|MERCHANT_ID|ORG_ID|PROJECT_ID|PUBLIC_KEY|PUBLISHABLE_KEY|URL|URI|ORIGIN|ENDPOINT|BUCKET|REGION|HOST|PORT|DOMAIN|USER|USERNAME|EMAIL|NAME|ENV)$/i;

const SECRET_ENV_RE =
  /(SECRET|TOKEN|KEY|PASS|PASSWORD|PRIVATE|WEBHOOK|BEARER|SIGNING|CREDENTIAL|CERT|AUTH)/i;

const URI_WITH_CREDS_RE = /^[a-z][a-z0-9+.-]*:\/\/[^/\s@]+:[^/\s@]+@/i;

/** Convert a human label into a valid uppercase ENV_KEY. */
export function toEnvKey(label: string, prefix?: string): string {
  const base = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  const key = base || "API_KEY";
  if (!prefix) return key;
  const p = prefix.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  return p && !key.startsWith(`${p}_`) ? `${p}_${key}` : key;
}

/** Classify an ENV_KEY (and optional value) as secret (masked) vs public. */
export function inferSecretFromEnvKey(envKey: string, value = ""): boolean {
  const k = envKey.trim().toUpperCase();
  if (!k) return true;
  if (CREDENTIAL_URL_RE.test(k) || URI_WITH_CREDS_RE.test(value.trim())) return true;
  if (PUBLIC_ENV_RE.test(k)) return false;
  return SECRET_ENV_RE.test(k);
}

function humanizeEnvKey(envKey: string): string {
  return envKey
    .split("_")
    .filter(Boolean)
    .map((w) =>
      /^(ID|API|URL|URI|S3|R2|JWT|SSL|SSH|AWS|GCP|AI|DB|OAUTH)$/i.test(w)
        ? w.toUpperCase()
        : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
    )
    .join(" ");
}

function unquoteEnvValue(raw: string): string {
  const v = raw.trim();
  if (v.startsWith('"')) {
    const m = v.match(/^"((?:\\.|[^"\\])*)"(?:\s+#.*)?$/);
    if (m) {
      return m[1].replace(/\\([nr"\\])/g, (_, c: string) =>
        c === "n" ? "\n" : c === "r" ? "\r" : c,
      );
    }
  }
  if (v.startsWith("'")) {
    const m = v.match(/^'([^']*)'(?:\s+#.*)?$/);
    if (m) return m[1];
  }
  return v.replace(/\s+#.*$/, "").trim();
}

/** Parse multi-line `.env` content (`KEY=val`, `export KEY="val"`) into fields (last wins). */
export function parseEnvBlock(raw: string): ApiKeyField[] {
  const order: string[] = [];
  const byKey = new Map<string, ApiKeyField>();

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const body = trimmed.replace(/^export\s+/i, "");
    const eq = body.indexOf("=");
    if (eq <= 0) continue;
    const envKey = body.slice(0, eq).trim().toUpperCase();
    if (!/^[A-Z0-9_.-]+$/.test(envKey)) continue;
    const value = unquoteEnvValue(body.slice(eq + 1));
    if (!byKey.has(envKey)) order.push(envKey);
    byKey.set(envKey, {
      label: humanizeEnvKey(envKey),
      envKey,
      value,
      secret: inferSecretFromEnvKey(envKey, value),
    });
  }
  return order.map((k) => byKey.get(k)!);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Merge parsed `.env` entries into existing preset fields without dropping slots. */
export function mergeEnvIntoFields(
  existing: ApiKeyField[],
  parsed: ApiKeyField[],
): ApiKeyField[] {
  if (parsed.length === 0) return existing;
  const next = existing.map((f) => ({ ...f }));
  const matched = new Set<number>();

  for (const p of parsed) {
    const pKey = (p.envKey ?? toEnvKey(p.label)).toUpperCase();
    const pNorm = norm(p.label);
    const idx = next.findIndex((f, i) => {
      if (matched.has(i)) return false;
      const fKey = (f.envKey ?? toEnvKey(f.label)).toUpperCase();
      return (
        fKey === pKey ||
        pKey.endsWith(`_${fKey}`) ||
        fKey.endsWith(`_${pKey}`) ||
        norm(f.label) === pNorm
      );
    });
    if (idx !== -1) {
      matched.add(idx);
      next[idx] = { ...next[idx], envKey: pKey, value: p.value };
    } else {
      next.push(p);
    }
  }
  return next;
}

function quoteEnvValue(val: string): string {
  if (/[\s#"'\\=\n\r]/.test(val)) {
    const escaped = val
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r");
    return `"${escaped}"`;
  }
  return val;
}

/** Serialize all non-empty fields of an `api_key` item as `.env` lines. */
export function formatApiKeyAsEnv(data: Record<string, unknown>): string {
  const fields = normalizeApiKeyFields(data).filter((f) => f.value.trim().length > 0);
  if (fields.length === 0) return "";
  const seen = new Map<string, number>();
  return fields
    .map((f) => {
      const base = f.envKey?.trim() ? f.envKey.trim().toUpperCase() : toEnvKey(f.label);
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      const key = count === 1 ? base : `${base}_${count}`;
      return `${key}=${quoteEnvValue(f.value)}`;
    })
    .join("\n");
}
