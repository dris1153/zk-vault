// Self-hosted, infra, cloud, and additional platform definitions split out from
// `platforms.ts` to keep each registry module compact and maintainable.

import {
  Auth0,
  Clerk,
  Firebase,
  FlyIo,
  Grafana,
  Railway,
  Supabase,
  TikTok,
  VercelDark,
} from "developer-icons";
import { png, svg, type BrandIconRef } from "./brand";
import {
  CoolifyIcon,
  HetznerIcon,
  MinioIcon,
  N8nIcon,
  PgAdminIcon,
  PortainerIcon,
  ProxmoxIcon,
  SePayIcon,
  ShopifyIcon,
  TraefikIcon,
  WordPressIcon,
} from "./custom-brand-icons";

export type PlatformCategory =
  | "popular"
  | "dev"
  | "infra"
  | "mail"
  | "social"
  | "messaging"
  | "finance"
  | "game"
  | "other";

export interface Platform {
  id: string;
  name: string;
  category: PlatformCategory;
  domains: string[];
  aliases?: string[];
  icon: BrandIconRef;
  selfHosted?: boolean;
  urlPlaceholder?: string;
}

export const EXTRA_PLATFORMS: Platform[] = [
  // Self-hosted / Infra (prompt custom domain while keeping brand icon)
  {
    id: "coolify",
    name: "Coolify",
    category: "infra",
    domains: [],
    selfHosted: true,
    urlPlaceholder: "https://coolify.example.com",
    icon: svg(CoolifyIcon),
  },
  {
    id: "pgadmin",
    name: "pgAdmin",
    category: "infra",
    domains: [],
    selfHosted: true,
    urlPlaceholder: "https://pgdb.example.com",
    icon: svg(PgAdminIcon),
  },
  {
    id: "portainer",
    name: "Portainer",
    category: "infra",
    domains: [],
    selfHosted: true,
    urlPlaceholder: "https://portainer.example.com",
    icon: svg(PortainerIcon),
  },
  {
    id: "n8n",
    name: "n8n",
    category: "infra",
    domains: ["n8n.io", "n8n.cloud"],
    selfHosted: true,
    urlPlaceholder: "https://n8n.example.com",
    icon: svg(N8nIcon),
  },
  {
    id: "grafana",
    name: "Grafana",
    category: "infra",
    domains: ["grafana.com", "grafana.net"],
    selfHosted: true,
    urlPlaceholder: "https://grafana.example.com",
    icon: svg(Grafana),
  },
  {
    id: "minio",
    name: "MinIO",
    category: "infra",
    domains: [],
    selfHosted: true,
    urlPlaceholder: "https://minio.example.com",
    icon: svg(MinioIcon),
  },
  {
    id: "traefik",
    name: "Traefik",
    category: "infra",
    domains: [],
    selfHosted: true,
    urlPlaceholder: "https://traefik.example.com",
    icon: svg(TraefikIcon),
  },
  {
    id: "proxmox",
    name: "Proxmox",
    category: "infra",
    domains: [],
    selfHosted: true,
    urlPlaceholder: "https://pve.example.com:8006",
    icon: svg(ProxmoxIcon),
  },
  {
    id: "wordpress",
    name: "WordPress",
    category: "infra",
    domains: ["wordpress.com"],
    selfHosted: true,
    urlPlaceholder: "https://example.com/wp-admin",
    icon: svg(WordPressIcon),
  },

  // Cloud / Dev
  { id: "hetzner", name: "Hetzner", category: "dev", domains: ["hetzner.com", "console.hetzner.cloud"], icon: svg(HetznerIcon) },
  { id: "vercel", name: "Vercel", category: "dev", domains: ["vercel.com"], icon: svg(VercelDark) },
  { id: "railway", name: "Railway", category: "dev", domains: ["railway.app", "railway.com"], icon: svg(Railway) },
  { id: "flyio", name: "Fly.io", category: "dev", domains: ["fly.io"], icon: svg(FlyIo) },
  { id: "supabase", name: "Supabase", category: "dev", domains: ["supabase.com"], icon: svg(Supabase) },
  { id: "firebase", name: "Firebase", category: "dev", domains: ["firebase.google.com", "console.firebase.google.com"], icon: svg(Firebase) },
  { id: "clerk", name: "Clerk", category: "dev", domains: ["clerk.com", "dashboard.clerk.com"], icon: svg(Clerk) },
  { id: "auth0", name: "Auth0", category: "dev", domains: ["auth0.com"], icon: svg(Auth0) },

  // Social & Finance
  { id: "tiktok", name: "TikTok", category: "social", domains: ["tiktok.com"], icon: svg(TikTok) },
  { id: "shopify", name: "Shopify", category: "finance", domains: ["shopify.com", "admin.shopify.com"], icon: svg(ShopifyIcon) },
  { id: "sepay", name: "SePay", category: "finance", domains: ["sepay.vn", "my.sepay.vn"], icon: svg(SePayIcon) },
  { id: "stripe", name: "Stripe", category: "finance", domains: ["stripe.com", "dashboard.stripe.com"], icon: png("stripe") },
];
