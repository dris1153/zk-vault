// Shared helpers for standalone CLI scripts (db-migrate, verify-db, db-reset).
// Loads .env.local first, then overlays process.env on top (standard 12-factor
// precedence so explicit shell overrides always win over .env.local).

import { existsSync, readFileSync } from "node:fs";

function parseEnvValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  const hashIdx = trimmed.indexOf(" #");
  return (hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed).trim();
}

export function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {};

  const fileUrl = new URL("../.env.local", import.meta.url);
  if (existsSync(fileUrl)) {
    const raw = readFileSync(fileUrl, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      if (/^\s*#/.test(line)) continue;
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = parseEnvValue(m[2]);
    }
  }

  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === "string" && v.length > 0) env[k] = v;
  }
  return env;
}

export function fail(msg: string): never {
  console.error(`\n  FAIL: ${msg}\n`);
  process.exit(1);
}

export function ok(msg: string): void {
  console.log(`  PASS  ${msg}`);
}
