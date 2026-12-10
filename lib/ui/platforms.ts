// Static platform registry. Login items can store an explicit `platform` id
// (for self-hosted / custom domains) alongside `url`; legacy items with only
// `url` or `title` still resolve automatically with no data migration.

import { svg, png, webp } from "./brand";
import {
  GitHubDark,
  GitLab,
  Cloudflare,
  Notion,
  Figma,
  Telegram,
  Slack,
  Discord,
  Messenger,
  WhatsApp,
  Facebook,
  XDark,
  Instagram,
  LinkedIn,
  Reddit,
  YouTube,
  Google,
  Microsoft,
  AppleDark,
} from "developer-icons";
import {
  EXTRA_PLATFORMS,
  type Platform,
  type PlatformCategory,
} from "./platforms-extra";

export type { Platform, PlatformCategory };

const CORE_PLATFORMS: Platform[] = [
  { id: "google", name: "Google", category: "popular", domains: ["google.com", "accounts.google.com"], icon: svg(Google) },
  { id: "microsoft", name: "Microsoft", category: "popular", domains: ["microsoft.com", "live.com", "outlook.com"], icon: svg(Microsoft) },
  { id: "github", name: "GitHub", category: "dev", domains: ["github.com"], icon: svg(GitHubDark) },
  { id: "gitlab", name: "GitLab", category: "dev", domains: ["gitlab.com"], icon: svg(GitLab) },
  { id: "cloudflare", name: "Cloudflare", category: "dev", domains: ["cloudflare.com", "dash.cloudflare.com"], icon: svg(Cloudflare) },
  { id: "notion", name: "Notion", category: "dev", domains: ["notion.so"], icon: svg(Notion) },
  { id: "figma", name: "Figma", category: "dev", domains: ["figma.com"], icon: svg(Figma) },
  { id: "telegram", name: "Telegram", category: "messaging", domains: ["telegram.org", "t.me"], icon: svg(Telegram) },
  { id: "slack", name: "Slack", category: "messaging", domains: ["slack.com"], icon: svg(Slack) },
  { id: "discord", name: "Discord", category: "messaging", domains: ["discord.com", "discord.gg"], icon: svg(Discord) },
  { id: "messenger", name: "Messenger", category: "messaging", domains: ["messenger.com"], icon: svg(Messenger) },
  { id: "whatsapp", name: "WhatsApp", category: "messaging", domains: ["whatsapp.com", "wa.me"], icon: svg(WhatsApp) },
  { id: "zalo", name: "Zalo", category: "messaging", domains: ["zalo.me", "chat.zalo.me"], icon: webp("zalo") },
  { id: "facebook", name: "Facebook", category: "social", domains: ["facebook.com", "fb.com"], icon: svg(Facebook) },
  { id: "x", name: "X (Twitter)", category: "social", domains: ["x.com", "twitter.com"], icon: svg(XDark) },
  { id: "instagram", name: "Instagram", category: "social", domains: ["instagram.com"], icon: svg(Instagram) },
  { id: "linkedin", name: "LinkedIn", category: "social", domains: ["linkedin.com"], icon: svg(LinkedIn) },
  { id: "reddit", name: "Reddit", category: "social", domains: ["reddit.com"], icon: svg(Reddit) },
  { id: "youtube", name: "YouTube", category: "social", domains: ["youtube.com", "youtu.be"], icon: svg(YouTube) },
  { id: "riot", name: "Riot", category: "game", domains: ["riotgames.com"], icon: png("riot") },
  { id: "apple", name: "Apple", category: "other", domains: ["apple.com", "icloud.com"], icon: svg(AppleDark) },
  { id: "spotify", name: "Spotify", category: "other", domains: ["spotify.com"], icon: png("spotify") },
];

export const PLATFORMS: Platform[] = [...CORE_PLATFORMS, ...EXTRA_PLATFORMS];

const BY_ID = new Map(PLATFORMS.map((p) => [p.id, p]));

const TITLE_TOKENS: { token: string; platform: Platform }[] = PLATFORMS.flatMap(
  (p) => {
    const keys = new Set<string>();
    if (p.id.length >= 2) keys.add(p.id.toLowerCase());
    const cleanName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (cleanName.length >= 2) keys.add(cleanName);
    if (p.id === "x") keys.add("twitter");
    return [...keys].map((token) => ({ token, platform: p }));
  },
).sort((a, b) => b.token.length - a.token.length);

export const CATEGORY_LABELS: Record<PlatformCategory, string> = {
  popular: "Phổ biến",
  dev: "Lập trình",
  infra: "Self-hosted / Hạ tầng",
  social: "Mạng xã hội",
  messaging: "Nhắn tin",
  finance: "Tài chính",
  game: "Trò chơi",
  other: "Khác",
};

export const CATEGORY_ORDER: PlatformCategory[] = [
  "popular",
  "dev",
  "infra",
  "social",
  "messaging",
  "finance",
  "game",
  "other",
];

/** Lowercase hostname without `www.`; tolerates bare domains and full URLs. */
export function domainOf(url: string): string {
  if (!url) return "";
  const raw = url.trim().toLowerCase();
  let host: string;
  try {
    host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    host = raw.split("/")[0];
  }
  return host.replace(/^www\./, "");
}

/** Exact platform lookup by explicit id (e.g. `coolify`, `pgadmin`). */
export function findPlatformById(id?: string | null): Platform | null {
  if (!id || id === "none") return null;
  return BY_ID.get(id.trim().toLowerCase()) ?? null;
}

/** Resolve a platform from a URL or issuer/service name: domain first, then name/id. */
export function findPlatform(url: string): Platform | null {
  const host = domainOf(url);
  if (host) {
    for (const p of PLATFORMS) {
      if (p.domains.includes(host)) return p;
    }
    for (const p of PLATFORMS) {
      if (p.domains.some((d) => host.endsWith("." + d))) return p;
    }
  }
  const q = url.trim().toLowerCase();
  if (!q) return null;
  for (const p of PLATFORMS) {
    if (p.name.toLowerCase() === q || p.id.toLowerCase() === q) return p;
  }
  return null;
}

/** Word-boundary platform match inside an item title (lights up legacy IP-based items). */
export function findPlatformInTitle(title: string): Platform | null {
  const raw = title.trim().toLowerCase();
  if (!raw) return null;
  if (/\bfly\.io\b/.test(raw)) return BY_ID.get("flyio") ?? null;

  const tokens = raw.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (tokens.length === 0) return null;
  const tokenSet = new Set(tokens);

  for (const entry of TITLE_TOKENS) {
    if (tokenSet.has(entry.token)) return entry.platform;
  }

  // Match 1-char "x" only as sole token or adjacent to app/acc/account/dev/login.
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== "x") continue;
    const prev = tokens[i - 1] ?? "";
    const next = tokens[i + 1] ?? "";
    if (
      tokens.length === 1 ||
      /^(app|acc|account|dev|login|com)$/.test(prev) ||
      /^(app|acc|account|dev|login|com)$/.test(next)
    ) {
      return BY_ID.get("x") ?? null;
    }
  }
  return null;
}

/** Resolve a login item's platform: explicit id -> URL domain -> title fallback. */
export function resolveLoginPlatform(
  data: Record<string, unknown>,
): Platform | null {
  const id = typeof data.platform === "string" ? data.platform.trim().toLowerCase() : "";
  if (id === "none") return null;
  const byId = findPlatformById(id);
  if (byId) return byId;
  const url = typeof data.url === "string" ? data.url : "";
  const byUrl = url ? findPlatform(url) : null;
  if (byUrl) return byUrl;
  const title = typeof data.title === "string" ? data.title : "";
  return title ? findPlatformInTitle(title) : null;
}
