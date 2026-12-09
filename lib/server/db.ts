// Server-only PostgreSQL singleton pool and transaction helpers.
// NEVER import lib/crypto or lib/vault here.

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { parsePgConfig } from "./db-config";

const globalForPg = globalThis as unknown as {
  __zkVaultPgPool?: Pool;
};

export function getPool(): Pool {
  if (!globalForPg.__zkVaultPgPool) {
    const url = process.env.DATABASE_URL;
    if (!url?.trim()) {
      throw new Error("Missing DATABASE_URL environment variable");
    }
    const pool = new Pool(parsePgConfig(url));
    // Prevent unhandled 'error' event crashes when idle VPS/NAT sockets drop.
    pool.on("error", (err) => {
      console.error("[pg] Idle client error:", err.message);
    });
    globalForPg.__zkVaultPgPool = pool;
  }
  return globalForPg.__zkVaultPgPool;
}

export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  pool: Pool = getPool(),
): Promise<T> {
  const client = await pool.connect();
  let destroyClient = false;
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      destroyClient = true;
    }
    throw err;
  } finally {
    client.release(destroyClient);
  }
}
