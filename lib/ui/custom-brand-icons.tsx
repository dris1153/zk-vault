// Network-free inline SVG brand icons for self-hosted, infra, and developer
// platforms not shipped in `developer-icons`. Keeps CSP `img-src 'self'` clean.

import type { ReactNode } from "react";

interface Props {
  size?: number;
  className?: string;
}

function Badge({
  bg,
  size = 18,
  className,
  children,
}: Props & { bg: string; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="5.5" fill={bg} />
      {children}
    </svg>
  );
}

export function CoolifyIcon(p: Props) {
  return (
    <Badge {...p} bg="#6B16ED">
      <path d="M15.8 8.3A5 5 0 1 0 15.8 15.7" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15.8" cy="12" r="2" fill="#FDE047" />
    </Badge>
  );
}

export function PgAdminIcon(p: Props) {
  return (
    <Badge {...p} bg="#336791">
      <ellipse cx="12" cy="8.2" rx="5.2" ry="2.2" stroke="#fff" strokeWidth="1.8" />
      <path d="M6.8 8.2v7.6c0 1.2 2.3 2.2 5.2 2.2s5.2-1 5.2-2.2V8.2M6.8 12c0 1.2 2.3 2.2 5.2 2.2s5.2-1 5.2-2.2" stroke="#fff" strokeWidth="1.8" />
    </Badge>
  );
}

export function PortainerIcon(p: Props) {
  return (
    <Badge {...p} bg="#13BEF9">
      <rect x="5.5" y="10.5" width="4" height="3.5" rx="0.7" fill="#fff" />
      <rect x="10.2" y="10.5" width="4" height="3.5" rx="0.7" fill="#fff" />
      <rect x="10.2" y="6.3" width="4" height="3.5" rx="0.7" fill="#fff" />
      <path d="M5 15.4h13.2c-.8 2.1-2.8 3.2-6 3.2-3.7 0-6.5-1.1-7.2-3.2Z" fill="#fff" />
    </Badge>
  );
}

export function N8nIcon(p: Props) {
  return (
    <Badge {...p} bg="#EA4B71">
      <path d="M8.5 12h4l2.5-3.2M12.5 12l2.5 3.2" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <circle cx="7" cy="12" r="2" fill="#fff" />
      <circle cx="16.5" cy="8.2" r="2" fill="#fff" />
      <circle cx="16.5" cy="15.8" r="2" fill="#fff" />
    </Badge>
  );
}

export function MinioIcon(p: Props) {
  return (
    <Badge {...p} bg="#C72E49">
      <path d="M6 17V7.5l6 6.2 6-6.2V17" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function TraefikIcon(p: Props) {
  return (
    <Badge {...p} bg="#24A1C1">
      <path d="M6.5 15.5a5.5 5.5 0 0 1 11 0M9.3 15.5a2.7 2.7 0 0 1 5.4 0" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="16" r="1.4" fill="#fff" />
    </Badge>
  );
}

export function ProxmoxIcon(p: Props) {
  return (
    <Badge {...p} bg="#E57000">
      <path d="M7.5 7.5 12 12l4.5-4.5M7.5 16.5 12 12l4.5 4.5" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function WordPressIcon(p: Props) {
  return (
    <Badge {...p} bg="#21759B">
      <path d="M5.8 8.2 8.7 16.4 12 9.4l3.3 7 2.9-8.2" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function HetznerIcon(p: Props) {
  return (
    <Badge {...p} bg="#D50C2D">
      <path d="M8 6.8v10.4M16 6.8v10.4M8 12h8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </Badge>
  );
}

export function SePayIcon(p: Props) {
  return (
    <Badge {...p} bg="#0066FF">
      <path d="M15.2 8.7c-.6-.9-1.7-1.4-3.2-1.4-1.9 0-3.2.9-3.2 2.2 0 1.4 1.2 1.9 3.2 2.3 2.1.4 3.4 1 3.4 2.5 0 1.5-1.4 2.5-3.6 2.5-1.6 0-2.9-.6-3.6-1.6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </Badge>
  );
}

export function OpenRouterIcon(p: Props) {
  return (
    <Badge {...p} bg="#18181B">
      <path d="M6.5 12h5l4.2-4.2M11.5 12l4.2 4.2M13.5 7.8h2.2V10M13.5 16.2h2.2V14" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function GroqIcon(p: Props) {
  return (
    <Badge {...p} bg="#F55036">
      <path d="M16.2 9.2A5.2 5.2 0 1 0 17 12h-4.5" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function ShopifyIcon(p: Props) {
  return (
    <Badge {...p} bg="#5E8E3E">
      <path d="M7.5 9.5h9l-.9 8.2H8.4l-.9-8.2Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9.8 9.5V8.2a2.2 2.2 0 0 1 4.4 0v1.3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </Badge>
  );
}

export function MailcowIcon(p: Props) {
  return (
    <Badge {...p} bg="#2B8AE2">
      <rect x="5.5" y="7.5" width="13" height="9" rx="1.6" stroke="#fff" strokeWidth="1.8" />
      <path d="m6.2 8.4 5.8 4.4 5.8-4.4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function RoundcubeIcon(p: Props) {
  return (
    <Badge {...p} bg="#37BEFF">
      <circle cx="12" cy="12" r="5.5" stroke="#fff" strokeWidth="1.8" />
      <path d="M8.8 11.4 12 9.4l3.2 2v3.2L12 16.5l-3.2-1.9v-3.2Z" fill="#fff" />
    </Badge>
  );
}

export function PosteIcon(p: Props) {
  return (
    <Badge {...p} bg="#1E293B">
      <path d="M6.2 15.5 18 7.5l-3.2 9.2-3.4-2.1-2.2 1.8v-2.7l7.2-4.8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}

export function ProtonMailIcon(p: Props) {
  return (
    <Badge {...p} bg="#6D4AFF">
      <path d="M6.2 8.2v8.2h11.6V8.2L12 12.8 6.2 8.2Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
    </Badge>
  );
}

export function ZohoMailIcon(p: Props) {
  return (
    <Badge {...p} bg="#0E7AFE">
      <rect x="5.5" y="7.2" width="13" height="9.6" rx="1.6" stroke="#fff" strokeWidth="1.8" />
      <path d="M8.8 10h6.4l-6.4 4h6.4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  );
}
