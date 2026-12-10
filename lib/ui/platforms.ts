// Static platform registry. Login items can store an explicit `platform` id
// (for self-hosted / custom domains) alongside `url`; legacy items with only
// `url` or `title` still resolve automatically with no data migration.

import { svg, png, webp } from "./brand";
import {
  GitHubDark, GitLab, Cloudflare, Notion, Figma, Telegram, Slack, Discord,
  Messenger, WhatsApp, Facebook, XDark, Instagram, LinkedIn, Reddit, YouTube,
  Google, Microsoft, AppleDark,
} from "developer-icons";
import { EXTRA_PLATFORMS, type Platform, type PlatformCategory } from "./platforms-extra";
import { MAIL_PLATFORMS } from "./platforms-mail";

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

export const PLATFORMS: Platform[] = [...CORE_PLATFORMS, ...EXTRA_PLATFORMS, ...MAIL_PLATFORMS];

const BY_ID = new Map(PLATFORMS.map((p) => [p.id, p]));

// Precompiled multi-token phrases (e.g. "cloud mail", "poste.io", "fly.io").
const TITLE_PHRASES: { parts: string[]; chars: number; platform: Platform }[] = PLATFORMS.flatMap(
  (p) => {
    const seen = new Set<string>();
    const out: { parts: string[]; chars: number; platform: Platform }[] = [];
    for (const s of [p.name, ...(p.aliases ?? [])]) {
      if (s.includes("(")) continue;
      const parts = s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      const key = parts.join(" ");
      if (parts.length < 2 || seen.has(key)) continue;
      seen.add(key);
      out.push({ parts, chars: key.length, platform: p });
    }
    return out;
  },
).sort((a, b) => b.parts.length - a.parts.length || b.chars - a.chars);

const TITLE_TOKENS: { token: string; platform: Platform }[] = PLATFORMS.flatMap((p) => {
  const keys = new Set<string>();
  if (p.id.length >= 2 && !p.id.includes("-") && !p.name.includes(".")) keys.add(p.id.toLowerCase());
  const cleanName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (cleanName.length >= 2 && !p.name.includes("(")) keys.add(cleanName);
  for (const a of p.aliases ?? []) {
    const lower = a.trim().toLowerCase();
    if (lower.length >= 2 && /^[a-z0-9]+$/.test(lower)) keys.add(lower);
  }
  if (p.id === "x") keys.add("twitter");
  return [...keys].map((token) => ({ token, platform: p }));
}).sort((a, b) => b.token.length - a.token.length);

export const CATEGORY_LABELS: Record<PlatformCategory, string> = {
  popular: "Phổ biến", dev: "Lập trình", infra: "Self-hosted / Hạ tầng", mail: "Email",
  social: "Mạng xã hội", messaging: "Nhắn tin", finance: "Tài chính", game: "Trò chơi", other: "Khác",
};

export const CATEGORY_ORDER: PlatformCategory[] = [
  "popular", "dev", "infra", "mail", "social", "messaging", "finance", "game", "other",
];

/** Lowercase hostname without `www.`; tolerates bare domains and full URLs. */
export function domainOf(url: string): string {
  if (!url) return "";
  const raw = url.trim().toLowerCase();
  if (!raw.includes("://") && raw.includes("@")) return "";
  let host: string;
  try {
    host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
  } catch {
    host = raw.split("/")[0];
  }
  return host.replace(/^www\./, "");
}

/** Exact platform lookup by explicit id (e.g. `coolify`, `cloud-mail`). */
export function findPlatformById(id?: string | null): Platform | null {
  if (!id || id === "none") return null;
  return BY_ID.get(id.trim().toLowerCase()) ?? null;
}

/** Resolve a platform from a URL or issuer/service name: domain first, then name/id/alias. */
export function findPlatform(url: string): Platform | null {
  const host = domainOf(url);
  if (host) {
    for (const p of PLATFORMS) {
      if (p.domains.includes(host)) return p;
    }
    let best: Platform | null = null;
    let bestLen = 0;
    for (const p of PLATFORMS) {
      for (const d of p.domains) {
        if (d.length > bestLen && host.endsWith("." + d)) {
          best = p;
          bestLen = d.length;
        }
      }
    }
    if (best) return best;
  }
  const q = url.trim().toLowerCase();
  if (!q) return null;
  for (const p of PLATFORMS) {
    if (p.name.toLowerCase() === q || p.id.toLowerCase() === q || p.aliases?.some((a) => a.toLowerCase() === q)) {
      return p;
    }
  }
  return null;
}

function hasPhrase(tokens: string[], parts: string[]): boolean {
  const max = tokens.length - parts.length;
  for (let i = 0; i <= max; i++) {
    let ok = true;
    for (let j = 0; j < parts.length; j++) {
      if (tokens[i + j] !== parts[j]) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

/** Unicode word-boundary platform match inside an item title (lights up legacy items). */
export function findPlatformInTitle(title: string): Platform | null {
  const raw = title.normalize("NFC").trim().toLowerCase().replace(/\S+@\S+/g, " ");
  if (!raw) return null;

  const tokens = raw.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (tokens.length === 0) return null;

  for (const entry of TITLE_PHRASES) {
    if (hasPhrase(tokens, entry.parts)) return entry.platform;
  }
  const tokenSet = new Set(tokens);
  for (const entry of TITLE_TOKENS) {
    if (tokenSet.has(entry.token)) return entry.platform;
  }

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
export function resolveLoginPlatform(data: Record<string, unknown>): Platform | null {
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
