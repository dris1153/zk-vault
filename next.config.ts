import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const isDev = process.env.NODE_ENV !== "production";

// NOTE: 'unsafe-inline' for script-src is an ACCEPTED residual (Next injects an
// inline bootstrap). A nonce-based CSP via middleware was evaluated and
// intentionally NOT pursued: nonces require per-request rendering, which conflicts
// with this app's static prerendering, and the residual is already mitigated for a
// self-hosted personal vault by pinned/minimal deps + the PWA service worker
// (precaches the build, pinning the code locally instead of re-fetching each load).
// 'wasm-unsafe-eval' is REQUIRED: hash-wasm compiles the Argon2id WebAssembly
// module at unlock/create time. It permits WASM compilation only, NOT general
// JS eval(), so it does not weaken XSS protection.
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline'`,
  // icons.duckduckgo.com is for the OPT-IN favicon feature (Settings); it only
  // loads when the user enables it (default off). Brand logos are bundled, not fetched.
  `img-src 'self' data: blob: https://icons.duckduckgo.com`,
  `font-src 'self'`,
  // api.pwnedpasswords.com is for the OPT-IN breach check (Settings); it only
  // loads when enabled (default off), and only a 5-char hash prefix is sent.
  // All vault API calls are same-origin ('self').
  `connect-src 'self' https://api.pwnedpasswords.com`,
  `worker-src 'self' blob:`,
  `manifest-src 'self'`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
  `upgrade-insecure-requests`,
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  {
    // camera=(self): allow the in-app live QR scanner (getUserMedia) same-origin.
    // mic/geolocation stay disabled.
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Enabled in Dockerfile (NEXT_OUTPUT_STANDALONE=true); kept off on Windows local dev to avoid pnpm symlink EPERM.
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true"
    ? { output: "standalone" as const }
    : {}),
  outputFileTracingExcludes: {
    "*": ["./node_modules/sharp/**/*", "./node_modules/@img/**/*"],
  },
  reactStrictMode: true,
  serverExternalPackages: ["pg"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

// PWA (Serwist). The SW is disabled in development; it only activates in a
// production build. The headers()/CSP above are preserved through the wrap.
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  reloadOnOnline: true,
});

export default withSerwist(nextConfig);
