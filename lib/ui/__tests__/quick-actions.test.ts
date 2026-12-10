import { describe, expect, it } from "vitest";
import type { VaultItem } from "@/lib/vault/items";
import { getCardQuickActions, getDetailQuickActions } from "../quick-actions";

function makeItem(type: VaultItem["type"], data: Record<string, unknown>): VaultItem {
  return {
    id: `item-${type}`,
    type,
    favorite: false,
    workspaceId: null,
    createdAt: "2026-12-10T00:00:00Z",
    updatedAt: "2026-12-10T00:00:00Z",
    data,
  };
}

describe("quick-actions", () => {
  it("prioritizes password as primary card action and surfaces full login detail bar", () => {
    const login = makeItem("login", {
      title: "Cloud Mail",
      platform: "cloud-mail",
      url: "https://mail.example.com",
      username: "admin@example.com",
      password: "super-secret-password",
      totp_secret: "JBSWY3DPEHPK3PXP",
    });

    const card = getCardQuickActions(login);
    expect(card.primary?.kind).toBe("secret");
    expect(card.primary?.value).toBe("super-secret-password");
    expect(card.secondary.map((a) => a.kind)).toEqual(["username", "totp"]);

    const detail = getDetailQuickActions(login);
    expect(detail.map((a) => a.kind)).toEqual(["username", "secret", "totp", "open_url"]);
    expect(detail[2].value).toBe("JBSWY3DPEHPK3PXP");
    expect(detail[3].value).toBe("https://mail.example.com/");
  });

  it("supports OAuth login accounts, ignores stale credential fields, and blocks unsafe URLs", () => {
    const oauth = makeItem("login", {
      title: "OAuth App",
      auth_method: "oauth",
      oauth_account: "dev@example.com",
      username: "stale-user",
      password: "stale-password",
      url: "javascript:alert(1)",
      totp_secret: "JBSWY3DPEHPK3PXP",
    });

    const card = getCardQuickActions(oauth);
    expect(card.primary?.kind).toBe("username");
    expect(card.primary?.value).toBe("dev@example.com");
    expect(card.secondary).toHaveLength(0);

    const detail = getDetailQuickActions(oauth);
    expect(detail.map((a) => a.kind)).toEqual(["username"]);

    const dataUrl = makeItem("login", {
      title: "Bad URL",
      url: "data:text/html,<script>alert(1)</script>",
    });
    expect(getDetailQuickActions(dataUrl)).toEqual([]);
  });

  it("copies live 6-digit TOTP instead of raw secret for authenticator items", () => {
    const auth = makeItem("authenticator", {
      title: "GitHub 2FA",
      account: "dev@example.com",
      totp_secret: "JBSWY3DPEHPK3PXP",
    });
    const card = getCardQuickActions(auth);
    expect(card.primary?.kind).toBe("totp");
    expect(card.secondary).toHaveLength(0);
    expect(getDetailQuickActions(auth)).toEqual([]);
  });

  it("handles wallet, database, ssh_key, api_key, and secure_note cleanly", () => {
    const wallet = makeItem("wallet", {
      title: "Main ETH",
      address: "0x1234567890abcdef",
      seed_phrase: "abandon ability able about above absent",
    });
    expect(getCardQuickActions(wallet).primary?.kind).toBe("secret");
    expect(getCardQuickActions(wallet).secondary.map((a) => a.kind)).toEqual(["address"]);
    expect(getDetailQuickActions(wallet).map((a) => a.kind)).toEqual(["address"]);

    const db = makeItem("database", {
      title: "Prod PG",
      engine: "postgres",
      host: "db.example.com",
      port: "5432",
      username: "app",
      password: "pg-secret",
      database: "vault",
    });
    expect(getCardQuickActions(db).primary?.kind).toBe("secret");
    expect(getDetailQuickActions(db).map((a) => a.kind)).toEqual(["db_uri", "secret"]);

    const ssh = makeItem("ssh_key", {
      title: "KVM4",
      username: "root",
      host: "203.0.113.10",
    });
    expect(getCardQuickActions(ssh).primary?.kind).toBe("ssh_cmd");
    expect(getDetailQuickActions(ssh).map((a) => a.kind)).toEqual(["ssh_cmd"]);

    const apiKey = makeItem("api_key", {
      title: "Google OAuth",
      fields: [{ label: "Client ID", envKey: "GOOGLE_CLIENT_ID", value: "abc", secret: false }],
    });
    expect(getDetailQuickActions(apiKey).map((a) => a.kind)).toEqual(["env"]);

    const note = makeItem("secure_note", { title: "Note", content: "secret body" });
    expect(getCardQuickActions(note).primary?.kind).toBe("secret");
    expect(getDetailQuickActions(note)).toEqual([]);
  });
});
