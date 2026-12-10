// API-key service registry: value + label + logo + linked credential preset.
// Logos come from bundled developer-icons, inline vector marks, or local /brand/*.

import {
  ChatGPT,
  Anthropic,
  DeepSeek,
  HuggingFace,
  AWS,
  Azure,
  GoogleCloud,
  Google,
  Cloudflare,
  VercelDark,
  Netlify,
  Supabase,
  DigitalOcean,
  Railway,
  GitHubDark,
  GitLab,
  NPM,
  Docker,
  Notion,
  Figma,
  Slack,
  ReSend,
  Microsoft,
  XDark,
  Meta,
  Discord,
  Telegram,
  TikTok,
  Clerk,
  Auth0,
  Firebase,
} from "developer-icons";
import { svg, png, webp, type BrandIconRef } from "./brand";
import {
  GroqIcon,
  HetznerIcon,
  MinioIcon,
  OpenRouterIcon,
  SePayIcon,
} from "./custom-brand-icons";
import type { ApiKeyPresetId } from "./api-key-presets";

export type ServiceCategory =
  | "oauth"
  | "ai"
  | "cloud"
  | "dev"
  | "payments"
  | "comms"
  | "software";

export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  icon: BrandIconRef;
  preset?: ApiKeyPresetId;
  envPrefix?: string;
}

export const SERVICES: Service[] = [
  // OAuth & Bot
  { id: "google-oauth", name: "Google OAuth", category: "oauth", icon: svg(Google), preset: "oauth_client", envPrefix: "GOOGLE" },
  { id: "x-app", name: "X (Twitter) App", category: "oauth", icon: svg(XDark), preset: "x_app" },
  { id: "meta-app", name: "Meta / Facebook App", category: "oauth", icon: svg(Meta), preset: "oauth_client", envPrefix: "META" },
  { id: "discord-bot", name: "Discord App / Bot", category: "oauth", icon: svg(Discord), preset: "bot_token", envPrefix: "DISCORD" },
  { id: "telegram-bot", name: "Telegram Bot", category: "oauth", icon: svg(Telegram), preset: "bot_token", envPrefix: "TELEGRAM" },
  { id: "tiktok-dev", name: "TikTok Dev", category: "oauth", icon: svg(TikTok), preset: "oauth_client", envPrefix: "TIKTOK" },
  { id: "zalo-app", name: "Zalo App", category: "oauth", icon: webp("zalo"), preset: "oauth_client", envPrefix: "ZALO" },
  { id: "clerk", name: "Clerk", category: "oauth", icon: svg(Clerk), preset: "oauth_client", envPrefix: "CLERK" },
  { id: "auth0", name: "Auth0", category: "oauth", icon: svg(Auth0), preset: "oauth_client", envPrefix: "AUTH0" },

  // AI
  { id: "openai", name: "OpenAI", category: "ai", icon: svg(ChatGPT), preset: "standard", envPrefix: "OPENAI" },
  { id: "anthropic", name: "Anthropic", category: "ai", icon: svg(Anthropic), preset: "standard", envPrefix: "ANTHROPIC" },
  { id: "gemini", name: "Gemini", category: "ai", icon: png("gemini"), preset: "standard", envPrefix: "GEMINI" },
  { id: "openrouter", name: "OpenRouter", category: "ai", icon: svg(OpenRouterIcon), preset: "standard", envPrefix: "OPENROUTER" },
  { id: "groq", name: "Groq", category: "ai", icon: svg(GroqIcon), preset: "standard", envPrefix: "GROQ" },
  { id: "deepseek", name: "DeepSeek", category: "ai", icon: svg(DeepSeek), preset: "standard", envPrefix: "DEEPSEEK" },
  { id: "mistral", name: "Mistral", category: "ai", icon: png("mistral"), preset: "standard", envPrefix: "MISTRAL" },
  { id: "perplexity", name: "Perplexity", category: "ai", icon: webp("perplexity"), preset: "standard", envPrefix: "PERPLEXITY" },
  { id: "grok", name: "Grok", category: "ai", icon: png("grok"), preset: "standard", envPrefix: "XAI" },
  { id: "huggingface", name: "Hugging Face", category: "ai", icon: svg(HuggingFace), preset: "standard", envPrefix: "HF" },
  { id: "elevenlabs", name: "ElevenLabs", category: "ai", icon: png("elevenlabs"), preset: "standard", envPrefix: "ELEVENLABS" },
  { id: "cohere", name: "Cohere", category: "ai", icon: png("cohere"), preset: "standard", envPrefix: "COHERE" },
  { id: "soniox", name: "Soniox", category: "ai", icon: webp("soniox"), preset: "standard", envPrefix: "SONIOX" },

  // Cloud & Storage
  { id: "cloudflare-r2", name: "Cloudflare R2 & API", category: "cloud", icon: svg(Cloudflare), preset: "s3_storage", envPrefix: "R2" },
  { id: "aws-s3", name: "AWS S3 / IAM", category: "cloud", icon: svg(AWS), preset: "s3_storage", envPrefix: "AWS" },
  { id: "minio", name: "MinIO", category: "cloud", icon: svg(MinioIcon), preset: "s3_storage", envPrefix: "MINIO" },
  { id: "cloudflare", name: "Cloudflare", category: "cloud", icon: svg(Cloudflare), preset: "standard", envPrefix: "CLOUDFLARE" },
  { id: "aws", name: "AWS", category: "cloud", icon: svg(AWS), preset: "s3_storage", envPrefix: "AWS" },
  { id: "hetzner", name: "Hetzner", category: "cloud", icon: svg(HetznerIcon), preset: "standard", envPrefix: "HETZNER" },
  { id: "firebase", name: "Firebase", category: "cloud", icon: svg(Firebase), preset: "standard", envPrefix: "FIREBASE" },
  { id: "azure", name: "Azure", category: "cloud", icon: svg(Azure), preset: "standard", envPrefix: "AZURE" },
  { id: "gcp", name: "Google Cloud", category: "cloud", icon: svg(GoogleCloud), preset: "standard", envPrefix: "GCP" },
  { id: "vercel", name: "Vercel", category: "cloud", icon: svg(VercelDark), preset: "standard", envPrefix: "VERCEL" },
  { id: "netlify", name: "Netlify", category: "cloud", icon: svg(Netlify), preset: "standard", envPrefix: "NETLIFY" },
  { id: "supabase", name: "Supabase", category: "cloud", icon: svg(Supabase), preset: "standard", envPrefix: "SUPABASE" },
  { id: "digitalocean", name: "DigitalOcean", category: "cloud", icon: svg(DigitalOcean), preset: "standard", envPrefix: "DO" },
  { id: "railway", name: "Railway", category: "cloud", icon: svg(Railway), preset: "standard", envPrefix: "RAILWAY" },

  // Dev
  { id: "github", name: "GitHub", category: "dev", icon: svg(GitHubDark), preset: "standard", envPrefix: "GITHUB" },
  { id: "gitlab", name: "GitLab", category: "dev", icon: svg(GitLab), preset: "standard", envPrefix: "GITLAB" },
  { id: "npm", name: "npm", category: "dev", icon: svg(NPM), preset: "standard", envPrefix: "NPM" },
  { id: "docker", name: "Docker", category: "dev", icon: svg(Docker), preset: "standard", envPrefix: "DOCKER" },
  { id: "notion", name: "Notion", category: "dev", icon: svg(Notion), preset: "standard", envPrefix: "NOTION" },
  { id: "figma", name: "Figma", category: "dev", icon: svg(Figma), preset: "standard", envPrefix: "FIGMA" },
  { id: "linear", name: "Linear", category: "dev", icon: png("linear"), preset: "standard", envPrefix: "LINEAR" },
  { id: "slack", name: "Slack", category: "dev", icon: svg(Slack), preset: "bot_token", envPrefix: "SLACK" },

  // Payments
  { id: "sepay", name: "SePay", category: "payments", icon: svg(SePayIcon), preset: "payment_gateway", envPrefix: "SEPAY" },
  { id: "stripe", name: "Stripe", category: "payments", icon: png("stripe"), preset: "payment_gateway", envPrefix: "STRIPE" },
  { id: "paypal", name: "PayPal", category: "payments", icon: png("paypal"), preset: "payment_gateway", envPrefix: "PAYPAL" },
  { id: "polar", name: "Polar", category: "payments", icon: webp("polar"), preset: "payment_gateway", envPrefix: "POLAR" },
  { id: "paddle", name: "Paddle", category: "payments", icon: webp("paddle"), preset: "payment_gateway", envPrefix: "PADDLE" },

  // Comms
  { id: "twilio", name: "Twilio", category: "comms", icon: png("twilio"), preset: "standard", envPrefix: "TWILIO" },
  { id: "sendgrid", name: "SendGrid", category: "comms", icon: png("sendgrid"), preset: "standard", envPrefix: "SENDGRID" },
  { id: "resend", name: "Resend", category: "comms", icon: svg(ReSend), preset: "standard", envPrefix: "RESEND" },
  { id: "mailgun", name: "Mailgun", category: "comms", icon: png("mailgun"), preset: "standard", envPrefix: "MAILGUN" },

  // Software / license
  { id: "windows-11-pro", name: "Windows 11 Pro", category: "software", icon: webp("windows-11-pro") },
  { id: "microsoft-365", name: "Microsoft 365", category: "software", icon: svg(Microsoft) },
  { id: "jetbrains", name: "JetBrains", category: "software", icon: webp("jetbrains") },
  { id: "adobe", name: "Adobe", category: "software", icon: png("adobe") },
];

export const SERVICE_CATEGORY_ORDER: ServiceCategory[] = [
  "oauth",
  "ai",
  "cloud",
  "dev",
  "payments",
  "comms",
  "software",
];

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  oauth: "OAuth & Bot",
  ai: "AI",
  cloud: "Cloud",
  dev: "Lập trình",
  payments: "Thanh toán",
  comms: "Liên lạc",
  software: "Phần mềm",
};

const BY_NAME = new Map(SERVICES.map((s) => [s.name.toLowerCase(), s]));

/** Match a stored service value (the picked name) back to a Service, or null. */
export function findServiceByName(value: string): Service | null {
  if (!value) return null;
  return BY_NAME.get(value.trim().toLowerCase()) ?? null;
}
