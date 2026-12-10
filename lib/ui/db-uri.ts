// Database Connection URI parser and builder. Supports PostgreSQL/Supabase,
// MySQL, MariaDB, MongoDB (+srv), Redis (rediss), and SQL Server.

export const DEFAULT_DB_PORT: Record<string, string> = {
  postgres: "5432",
  supabase: "5432",
  mysql: "3306",
  mariadb: "3306",
  mongodb: "27017",
  redis: "6379",
  mssql: "1433",
};

const SCHEME_TO_ENGINE: Record<string, { engine: string; scheme: string }> = {
  postgres: { engine: "postgres", scheme: "postgres" },
  postgresql: { engine: "postgres", scheme: "postgresql" },
  mysql: { engine: "mysql", scheme: "mysql" },
  mariadb: { engine: "mariadb", scheme: "mariadb" },
  mongodb: { engine: "mongodb", scheme: "mongodb" },
  "mongodb+srv": { engine: "mongodb", scheme: "mongodb+srv" },
  redis: { engine: "redis", scheme: "redis" },
  rediss: { engine: "redis", scheme: "rediss" },
  mssql: { engine: "mssql", scheme: "mssql" },
  sqlserver: { engine: "mssql", scheme: "sqlserver" },
};

const ENGINE_DEFAULT_SCHEME: Record<string, string> = {
  postgres: "postgres",
  supabase: "postgres",
  mysql: "mysql",
  mariadb: "mariadb",
  mongodb: "mongodb",
  redis: "redis",
  mssql: "mssql",
};

const IPV6_BARE_RE = /^[0-9a-f:]+$/i;

export interface ParsedDatabaseUri {
  engine: string;
  scheme: string;
  host: string;
  port: string;
  username: string;
  password: string;
  database: string;
  params: string;
}

function safeDecode(value: string): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Parse a database connection URI into structured form fields, or null if invalid. */
export function parseDatabaseUri(raw: string): ParsedDatabaseUri | null {
  const trimmed = raw.trim();
  const schemeMatch = trimmed.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  if (!schemeMatch) return null;

  const rawScheme = schemeMatch[1].toLowerCase();
  const mapped = SCHEME_TO_ENGINE[rawScheme];
  if (!mapped) return null;

  const rest = trimmed.slice(schemeMatch[0].length);
  // Capture explicit port before URL normalization (http:// strips default port 80).
  const authority = rest.split(/[/?#]/)[0];
  const hostPort = authority.includes("@") ? authority.slice(authority.lastIndexOf("@") + 1) : authority;
  const explicitPortMatch = hostPort.match(/(?:\]|[^:]):(\d{1,5})$/);

  let parsed: URL;
  try {
    parsed = new URL(`http://${rest}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!host) return null;

  const isSupabase =
    mapped.engine === "postgres" &&
    /(^|\.)supabase\.(co|com)$/i.test(host);

  return {
    engine: isSupabase ? "supabase" : mapped.engine,
    scheme: mapped.scheme,
    host,
    port: parsed.port || explicitPortMatch?.[1] || "",
    username: safeDecode(parsed.username),
    password: safeDecode(parsed.password),
    database: safeDecode(parsed.pathname.replace(/^\/+/, "")),
    params: parsed.search.replace(/^\?/, ""),
  };
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function compatibleScheme(explicitScheme: string, engine: string): string | null {
  const mapped = SCHEME_TO_ENGINE[explicitScheme];
  if (!mapped) return null;
  if (mapped.engine === engine) return mapped.scheme;
  if (engine === "supabase" && mapped.engine === "postgres") return mapped.scheme;
  return null;
}

/** Reconstruct a copyable database Connection URI, or null if incomplete. */
export function buildDatabaseUri(data: Record<string, unknown>): string | null {
  const engine = str(data.engine).toLowerCase();
  const host = str(data.host);
  if (!host) return null;

  const explicitScheme = str(data.scheme).toLowerCase();
  const scheme =
    (explicitScheme && compatibleScheme(explicitScheme, engine)) ||
    ENGINE_DEFAULT_SCHEME[engine] ||
    "";
  if (!scheme) return null;

  const username = str(data.username);
  const password = typeof data.password === "string" ? data.password : "";
  const port = str(data.port);
  const database = str(data.database);
  const params = str(data.params).replace(/^\?/, "");

  let auth = "";
  if (username && password) {
    auth = `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`;
  } else if (username) {
    auth = `${encodeURIComponent(username)}@`;
  } else if (password) {
    auth = `:${encodeURIComponent(password)}@`;
  }

  const isBareIpv6 = host.includes(":") && IPV6_BARE_RE.test(host);
  const formattedHost = isBareIpv6 ? `[${host}]` : host;
  const portPart = port && scheme !== "mongodb+srv" ? `:${port}` : "";
  const dbPart = database ? `/${encodeURIComponent(database)}` : "";
  const queryPart = params ? `?${params}` : "";

  return `${scheme}://${auth}${formattedHost}${portPart}${dbPart}${queryPart}`;
}
