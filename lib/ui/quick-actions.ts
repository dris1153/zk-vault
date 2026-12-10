// Pure quick-action derivation shared between Vault cards/rows and ItemDetail.
// Keeps 1-tap copy order consistent across all 7 item types and defers live
// TOTP code calculation to tap time so copied 6-digit codes are never stale.

import type { VaultItem } from "@/lib/vault/items";
import { primarySecretField } from "./item-fields";
import { hasTotp } from "./item-filters";
import { parseTotp } from "./totp";
import { buildDatabaseUri } from "./db-uri";
import { formatSshCommand, normalizeSafeHttpUrl } from "./dev-presets";
import { formatApiKeyAsEnv } from "./env-format";
import { resolveLoginPlatform } from "./platforms";

export type QuickActionKind =
  | "secret"
  | "username"
  | "totp"
  | "db_uri"
  | "ssh_cmd"
  | "env"
  | "address"
  | "open_url";

export interface QuickAction {
  key: string;
  kind: QuickActionKind;
  label: string;
  copyLabel: string;
  value: string;
}

export interface CardQuickActions {
  all: QuickAction[];
  primary: QuickAction | null;
  secondary: QuickAction[];
}

const pickStr = (data: Record<string, unknown>, k: string): string =>
  typeof data[k] === "string" ? (data[k] as string).trim() : "";

function isOAuthLogin(item: VaultItem): boolean {
  return item.type === "login" && item.data.auth_method === "oauth";
}

function loginAccountOf(item: VaultItem): string {
  if (item.type === "login") {
    return isOAuthLogin(item)
      ? pickStr(item.data, "oauth_account")
      : pickStr(item.data, "username") || pickStr(item.data, "oauth_account");
  }
  if (item.type === "database" || item.type === "ssh_key") {
    return pickStr(item.data, "username");
  }
  return "";
}

function validTotpSecret(item: VaultItem): string {
  if (isOAuthLogin(item) || !hasTotp(item)) return "";
  const raw = pickStr(item.data, "totp_secret");
  return raw && parseTotp(raw) ? raw : "";
}

const PRIMARY_PRIORITY: QuickActionKind[] = [
  "secret",
  "ssh_cmd",
  "db_uri",
  "totp",
  "address",
  "username",
];

/** Ordered quick-copy actions for Vault cards/rows, plus #1 mobile 1-tap pick. */
export function getCardQuickActions(item: VaultItem): CardQuickActions {
  const all: QuickAction[] = [];
  const oauth = isOAuthLogin(item);
  const username = loginAccountOf(item);
  const totpSecret = validTotpSecret(item);
  // Never surface raw Base32/otpauth seed as 1-tap secret for valid authenticators.
  const secret =
    oauth || (item.type === "authenticator" && Boolean(totpSecret))
      ? null
      : primarySecretField(item.type, item.data);
  const dbUri = item.type === "database" ? buildDatabaseUri(item.data) : null;
  const sshCmd = item.type === "ssh_key" ? formatSshCommand(item.data) : null;
  const walletAddr = item.type === "wallet" ? pickStr(item.data, "address") : "";

  if (username) {
    all.push({ key: "username", kind: "username", label: "Copy tài khoản", copyLabel: "tài khoản", value: username });
  }
  if (secret) {
    all.push({ key: "secret", kind: "secret", label: `Copy ${secret.label}`, copyLabel: secret.label, value: secret.value });
  }
  if (totpSecret) {
    all.push({ key: "totp", kind: "totp", label: "Copy mã 2FA", copyLabel: "mã 2FA", value: totpSecret });
  }
  if (dbUri) {
    all.push({ key: "db_uri", kind: "db_uri", label: "Copy Connection URI", copyLabel: "Connection URI", value: dbUri });
  }
  if (sshCmd) {
    all.push({ key: "ssh_cmd", kind: "ssh_cmd", label: "Copy lệnh SSH", copyLabel: "lệnh SSH", value: sshCmd });
  }
  if (walletAddr) {
    all.push({ key: "address", kind: "address", label: "Copy địa chỉ ví", copyLabel: "địa chỉ ví", value: walletAddr });
  }

  let primary: QuickAction | null = null;
  for (const kind of PRIMARY_PRIORITY) {
    const found = all.find((a) => a.kind === kind);
    if (found) {
      primary = found;
      break;
    }
  }
  const secondary = primary ? all.filter((a) => a.key !== primary.key) : [];
  return { all, primary, secondary };
}

/** Thumb-friendly top quick actions for ItemDetail across all item types. */
export function getDetailQuickActions(item: VaultItem): QuickAction[] {
  const out: QuickAction[] = [];

  if (item.type === "login") {
    const oauth = isOAuthLogin(item);
    const user = loginAccountOf(item);
    const pass = oauth ? "" : pickStr(item.data, "password");
    const totpSecret = validTotpSecret(item);
    const rawUrl = pickStr(item.data, "url") || resolveLoginPlatform(item.data)?.domains[0] || "";
    const safeHref = rawUrl ? normalizeSafeHttpUrl(rawUrl) : null;

    if (user) out.push({ key: "__user", kind: "username", label: "Copy tài khoản", copyLabel: "tài khoản", value: user });
    if (pass) out.push({ key: "__pass", kind: "secret", label: "Copy mật khẩu", copyLabel: "mật khẩu", value: pass });
    if (totpSecret) out.push({ key: "__totp", kind: "totp", label: "Copy 2FA", copyLabel: "mã 2FA", value: totpSecret });
    if (safeHref) out.push({ key: "__open_url", kind: "open_url", label: "Mở web", copyLabel: "", value: safeHref });
    return out;
  }

  if (item.type === "wallet") {
    const addr = pickStr(item.data, "address");
    if (addr) out.push({ key: "__addr", kind: "address", label: "Copy địa chỉ ví", copyLabel: "địa chỉ ví", value: addr });
    return out;
  }

  if (item.type === "api_key") {
    const envText = formatApiKeyAsEnv(item.data);
    if (envText) out.push({ key: "__env", kind: "env", label: "Copy dạng .env", copyLabel: "khối .env", value: envText });
    return out;
  }

  if (item.type === "database") {
    const uri = buildDatabaseUri(item.data);
    const pass = pickStr(item.data, "password");
    if (uri) out.push({ key: "__db_uri", kind: "db_uri", label: "Copy Connection URI", copyLabel: "Connection URI", value: uri });
    if (pass) out.push({ key: "__db_pass", kind: "secret", label: "Copy mật khẩu", copyLabel: "mật khẩu", value: pass });
    return out;
  }

  if (item.type === "ssh_key") {
    const cmd = formatSshCommand(item.data);
    if (cmd) out.push({ key: "__ssh_cmd", kind: "ssh_cmd", label: "Copy lệnh SSH", copyLabel: "lệnh SSH", value: cmd });
    return out;
  }

  return out;
}
