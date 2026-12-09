// Pure PostgreSQL URL & SSL mode parser (Node-only, unit-testable).
// Strips `sslmode` and `ssl` query params before passing to pg.Pool because
// pg-connection-string v2 overrides PoolConfig.ssl to verify-full whenever
// `?sslmode=require` stays in the connection string.

import type { PoolConfig } from "pg";

function stripParamCaseInsensitive(url: URL, targetLower: string): string | null {
  let found: string | null = null;
  for (const key of [...url.searchParams.keys()]) {
    if (key.toLowerCase() === targetLower) {
      found = url.searchParams.get(key);
      url.searchParams.delete(key);
    }
  }
  return found?.toLowerCase() ?? null;
}

export function parsePgConfig(
  connectionString: string,
  sslStrict = process.env.DATABASE_SSL_STRICT === "true",
): PoolConfig {
  const raw = connectionString?.trim();
  if (!raw) {
    throw new Error("Missing PostgreSQL connection string (DATABASE_URL)");
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid PostgreSQL connection string format");
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("PostgreSQL connection string must use postgres:// or postgresql://");
  }

  const sslmodeParam = stripParamCaseInsensitive(url, "sslmode");
  const sslParam = stripParamCaseInsensitive(url, "ssl");
  const effectiveMode =
    sslmodeParam ??
    (sslParam === "true" || sslParam === "1"
      ? "require"
      : sslParam === "false" || sslParam === "0"
        ? "disable"
        : sslParam === "no-verify"
          ? "require"
          : process.env.PGSSLMODE?.toLowerCase() ?? null);

  let ssl: PoolConfig["ssl"];
  if (!effectiveMode || effectiveMode === "disable") {
    ssl = false;
  } else if (effectiveMode === "verify-ca" || effectiveMode === "verify-full") {
    ssl = { rejectUnauthorized: true };
  } else {
    // require | prefer | allow: encrypted TLS, accepting self-signed VPS/Docker
    // IP certs unless DATABASE_SSL_STRICT=true.
    ssl = { rejectUnauthorized: sslStrict };
  }

  return {
    connectionString: url.toString(),
    ssl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,
    keepAlive: true,
  };
}

export function toIsoTimestamp(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : String(v);
}
