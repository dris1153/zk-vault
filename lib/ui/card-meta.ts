// Compact 2-line metadata formatter for Vault Grid cards across all 7 item
// types. Strictly masks secrets and `secure_note.content` plaintext.

import type { VaultItemType } from "@/lib/types/vault";
import { engineLabel } from "./db-engines";
import { oauthProviderLabel } from "./oauth-providers";
import { domainOf, resolveLoginPlatform } from "./platforms";
import { normalizeApiKeyFields } from "./api-key-presets";

export interface CardMeta {
  primary: string;
  secondary: string;
}

const pick = (data: Record<string, unknown>, k: string) =>
  typeof data[k] === "string" ? (data[k] as string).trim() : "";

function shortenMiddle(value: string, head = 8, tail = 6, max = 18): string {
  if (value.length <= max) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

/** Two compact metadata lines for Grid cards (zero secret or note plaintext). */
export function cardMeta(
  type: VaultItemType,
  data: Record<string, unknown>,
): CardMeta {
  switch (type) {
    case "login": {
      const oauth = data.auth_method === "oauth";
      const provider = pick(data, "oauth_provider");
      const primary = oauth
        ? pick(data, "oauth_account") ||
          (provider ? `Qua ${oauthProviderLabel(provider)}` : "")
        : pick(data, "username");
      const url = pick(data, "url");
      const host = domainOf(url);
      const platform = resolveLoginPlatform(data);
      const titleLower = pick(data, "title").toLowerCase();
      let secondary = "";
      if (host) secondary = host;
      else if (url) secondary = url;
      else if (platform && platform.name.toLowerCase() !== titleLower) {
        secondary = platform.name;
      }
      if (!primary && secondary) return { primary: secondary, secondary: "" };
      return { primary, secondary };
    }
    case "authenticator": {
      const account = pick(data, "account");
      return { primary: account || "Mã 2FA", secondary: account ? "Mã 2FA" : "" };
    }
    case "wallet": {
      const addr = pick(data, "address");
      return {
        primary: addr ? shortenMiddle(addr) : pick(data, "network") || "Ví crypto",
        secondary: addr ? pick(data, "network") : "",
      };
    }
    case "ssh_key": {
      const host = pick(data, "host");
      const port = pick(data, "port");
      const target = host && port && port !== "22" ? `${host}:${port}` : host;
      const primary = [pick(data, "username"), target].filter(Boolean).join("@");
      const pub = pick(data, "public_key");
      const algMatch = pub.match(/^ssh-(ed25519|rsa|dss)|^ecdsa-sha2-\S+/i);
      const secondary = algMatch
        ? algMatch[0].replace(/^ssh-/, "").toUpperCase()
        : "SSH Key";
      return { primary: primary || "SSH Key", secondary: primary ? secondary : "" };
    }
    case "database": {
      const host = pick(data, "host");
      const port = pick(data, "port");
      const target = host && port ? `${host}:${port}` : host;
      const primary = [pick(data, "username"), target].filter(Boolean).join("@");
      const secondary = [engineLabel(pick(data, "engine")), pick(data, "database")]
        .filter(Boolean)
        .join(" · ");
      return { primary: primary || secondary, secondary: primary ? secondary : "" };
    }
    case "api_key": {
      const service = pick(data, "service");
      const filled = normalizeApiKeyFields(data).filter((f) => f.value.trim());
      const publicVal = filled.find((f) => !f.secret)?.value.trim() ?? "";
      const shortPub = publicVal ? shortenMiddle(publicVal, 12, 6, 22) : "";
      const countText =
        filled.length > 1 ? `${filled.length} trường` : (filled[0]?.label ?? "");
      const primary = service || shortPub || "API Key";
      const secondary = [service ? shortPub : "", countText]
        .filter(Boolean)
        .join(" · ");
      return { primary, secondary };
    }
    case "secure_note": {
      // Never leak plaintext note content onto the grid card (may contain recovery phrases).
      const content = pick(data, "content");
      const lines = content ? content.split(/\r?\n/).length : 0;
      return {
        primary: "Ghi chú bảo mật",
        secondary: lines > 0 ? `${lines} dòng` : "",
      };
    }
  }
}
