import { describe, expect, it } from "vitest";
import {
  applyPresetToFields,
  normalizeApiKeyFields,
  syncLegacyApiKeyColumns,
} from "../api-key-presets";
import {
  formatApiKeyAsEnv,
  inferSecretFromEnvKey,
  mergeEnvIntoFields,
  parseEnvBlock,
} from "../env-format";
import { buildDatabaseUri, parseDatabaseUri } from "../db-uri";
import { formatSshCommand, normalizeSafeHttpUrl } from "../dev-presets";
import { findPlatformInTitle, resolveLoginPlatform } from "../platforms";
import { cardMeta } from "../card-meta";

describe("api-key-presets", () => {
  it("normalizes legacy key/secret items without losing values", () => {
    const fields = normalizeApiKeyFields({
      service: "OpenAI",
      key: "sk-legacy-123",
      secret: "org-sec-456",
    });
    expect(fields).toHaveLength(2);
    expect(fields[0]).toMatchObject({ label: "Key", value: "sk-legacy-123", secret: true });
    expect(fields[1]).toMatchObject({ label: "Secret", value: "org-sec-456", secret: true });
  });

  it("applies Google OAuth and X App presets while preserving typed values", () => {
    const oauth = applyPresetToFields("oauth_client", [], "GOOGLE");
    expect(oauth.map((f) => [f.label, f.envKey, f.secret])).toEqual([
      ["Client ID", "GOOGLE_CLIENT_ID", false],
      ["Client Secret", "GOOGLE_CLIENT_SECRET", true],
      ["Redirect URI", "GOOGLE_REDIRECT_URI", false],
    ]);

    oauth[0].value = "12345.apps.googleusercontent.com";
    oauth[1].value = "GOCSPX-secret";
    const switched = applyPresetToFields("x_app", oauth);
    expect(switched.some((f) => f.value === "GOCSPX-secret")).toBe(true);
    expect(switched.slice(0, 3).map((f) => f.label)).toEqual([
      "Consumer Key",
      "Consumer Key Secret",
      "Bearer Token",
    ]);
  });

  it("syncs primary secret to legacy key column for row quick-copy", () => {
    const synced = syncLegacyApiKeyColumns([
      { label: "Client ID", value: "cid-1", secret: false },
      { label: "Client Secret", value: "csec-2", secret: true },
      { label: "Bearer Token", value: "btok-3", secret: true },
    ]);
    expect(synced).toEqual({ key: "csec-2", secret: "btok-3" });
  });
});

describe("env-format", () => {
  it("classifies public IDs/URLs vs secrets and credential URLs accurately", () => {
    expect(inferSecretFromEnvKey("GOOGLE_CLIENT_ID")).toBe(false);
    expect(inferSecretFromEnvKey("R2_ENDPOINT")).toBe(false);
    expect(inferSecretFromEnvKey("STRIPE_PUBLIC_KEY")).toBe(false);
    expect(inferSecretFromEnvKey("GOOGLE_CLIENT_SECRET")).toBe(true);
    expect(inferSecretFromEnvKey("X_BEARER_TOKEN")).toBe(true);
    expect(inferSecretFromEnvKey("DISCORD_WEBHOOK_URL")).toBe(true);
    expect(inferSecretFromEnvKey("DATABASE_URL")).toBe(true);
    expect(inferSecretFromEnvKey("CUSTOM_ENDPOINT", "https://u:p@host.example.com")).toBe(true);
  });

  it("handles exports, inline comments after quotes, duplicate keys, and backslash round-trips", () => {
    const raw = [
      "# OAuth config",
      'export GOOGLE_CLIENT_ID="abc-123.apps.googleusercontent.com" # prod',
      "GOOGLE_CLIENT_SECRET='old-val'",
      "GOOGLE_CLIENT_SECRET='GOCSPX-xyz=99' # override",
      'ESCAPED="a\\\\nb"',
    ].join("\n");
    const parsed = parseEnvBlock(raw);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toMatchObject({ envKey: "GOOGLE_CLIENT_ID", value: "abc-123.apps.googleusercontent.com", secret: false });
    expect(parsed[1]).toMatchObject({ envKey: "GOOGLE_CLIENT_SECRET", value: "GOCSPX-xyz=99", secret: true });
    expect(parsed[2]).toMatchObject({ envKey: "ESCAPED", value: "a\\nb" });

    const preset = applyPresetToFields("oauth_client", [], "GOOGLE");
    const merged = mergeEnvIntoFields(preset, parsed);
    const out = formatApiKeyAsEnv({ fields: merged });
    expect(parseEnvBlock(out).find((f) => f.envKey === "ESCAPED")?.value).toBe("a\\nb");
  });
});

describe("db-uri", () => {
  it("round-trips PostgreSQL URI with encoded password, sslmode, and explicit port 80", () => {
    const uri = "postgres://admin:p%40ss%3Aw%23rd@203.0.113.10:54329/vaultdb?sslmode=require";
    const parsed = parseDatabaseUri(uri);
    expect(parsed).toEqual({
      engine: "postgres",
      scheme: "postgres",
      host: "203.0.113.10",
      port: "54329",
      username: "admin",
      password: "p@ss:w#rd",
      database: "vaultdb",
      params: "sslmode=require",
    });
    expect(buildDatabaseUri(parsed as unknown as Record<string, unknown>)).toBe(uri);
    expect(parseDatabaseUri("postgres://u:p@db.example.com:80/app")?.port).toBe("80");
  });

  it("ignores stale scheme after engine change and handles mongodb+srv/redis/supabase", () => {
    const mongo = parseDatabaseUri("mongodb+srv://u:p@cluster0.example.mongodb.net/app?retryWrites=true");
    expect(mongo?.scheme).toBe("mongodb+srv");
    expect(buildDatabaseUri({ ...mongo, engine: "postgres" })).toBe(
      "postgres://u:p@cluster0.example.mongodb.net/app?retryWrites=true",
    );
    expect(buildDatabaseUri({ ...mongo, engine: "sqlite" })).toBeNull();

    const redis = parseDatabaseUri("rediss://:s3cret@redis.example.com:6380/0");
    expect(buildDatabaseUri(redis as unknown as Record<string, unknown>)).toBe(
      "rediss://:s3cret@redis.example.com:6380/0",
    );

    expect(parseDatabaseUri("postgresql://postgres:pw@db.proj.supabase.co:5432/postgres")?.engine).toBe("supabase");
  });
});

describe("formatSshCommand & normalizeSafeHttpUrl", () => {
  it("formats SSH commands, strips IPv6 brackets, and rejects shell injection", () => {
    expect(formatSshCommand({ host: "203.0.113.10", username: "root", port: "22" })).toBe("ssh root@203.0.113.10");
    expect(formatSshCommand({ host: "vps.example.com", username: "deploy", port: "2222" })).toBe("ssh -p 2222 deploy@vps.example.com");
    expect(formatSshCommand({ host: "[2001:db8::1]", username: "root" })).toBe("ssh root@2001:db8::1");
    expect(formatSshCommand({ host: "example.com; rm -rf /", username: "root" })).toBeNull();
    expect(formatSshCommand({ host: "$(whoami)", username: "root" })).toBeNull();
    expect(formatSshCommand({ host: "-oProxyCommand=sh", username: "root" })).toBeNull();
  });

  it("accepts bare host:port URLs while rejecting javascript:/data: schemes", () => {
    expect(normalizeSafeHttpUrl("pve.example.com:8006")).toBe("https://pve.example.com:8006/");
    expect(normalizeSafeHttpUrl("localhost:5050/login")).toBe("https://localhost:5050/login");
    expect(normalizeSafeHttpUrl("http://203.0.113.10:8000")).toBe("http://203.0.113.10:8000/");
    expect(normalizeSafeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeSafeHttpUrl("javascript:123")).toBeNull();
    expect(normalizeSafeHttpUrl("data:text/html,hi")).toBeNull();
  });
});

describe("resolveLoginPlatform & cardMeta", () => {
  it("preserves Coolify/pgAdmin on custom domains, detects legacy titles, and honors explicit opt-out", () => {
    expect(resolveLoginPlatform({ platform: "coolify", url: "https://coolify.example.com" })?.id).toBe("coolify");
    expect(resolveLoginPlatform({ platform: "pgadmin", url: "http://203.0.113.10:5050" })?.id).toBe("pgadmin");
    expect(resolveLoginPlatform({ url: "https://github.com/org" })?.id).toBe("github");
    expect(
      resolveLoginPlatform({
        title: "Coolify http://203.0.113.10:8000/ (Team)",
        url: "http://203.0.113.10:8000/",
      })?.id,
    ).toBe("coolify");
    expect(resolveLoginPlatform({ title: "pgAdmin KVM4", url: "http://203.0.113.10:5050" })?.id).toBe("pgadmin");
    expect(resolveLoginPlatform({ platform: "none", title: "Coolify", url: "https://custom.example.com" })).toBeNull();
    expect(findPlatformInTitle("Proxmox Node 1")?.id).toBe("proxmox");
    expect(findPlatformInTitle("VPS Team Box")).toBeNull();
    expect(findPlatformInTitle("App Xác thực")).toBeNull();
    expect(findPlatformInTitle("Dev Xử lý")).toBeNull();
    expect(findPlatformInTitle("My X Account")?.id).toBe("x");
  });

  it("formats compact 2-line cardMeta and strictly masks secure_note plaintext", () => {
    const wallet = cardMeta("wallet", { network: "Ethereum", address: "0x1234567890abcdef1234567890abcdef" });
    expect(wallet).toEqual({ primary: "0x123456...abcdef", secondary: "Ethereum" });

    const db = cardMeta("database", { engine: "postgres", host: "db.example.com", port: "5432", username: "app", database: "prod" });
    expect(db).toEqual({ primary: "app@db.example.com:5432", secondary: "PostgreSQL · prod" });

    expect(cardMeta("authenticator", { account: "" })).toEqual({ primary: "Mã 2FA", secondary: "" });

    const note = cardMeta("secure_note", { content: "abandon ability able about\nsecond line" });
    expect(note).toEqual({ primary: "Ghi chú bảo mật", secondary: "2 dòng" });
    expect(note.primary + note.secondary).not.toContain("abandon");
  });
});
