// Advisory-locked PostgreSQL SQL migration runner.
// Used both on Next.js Node server boot (instrumentation.ts) and via CLI.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pool } from "pg";
import { getPool } from "./db";

const MIGRATION_LOCK_ID = 84729104;

const globalForMigrate = globalThis as unknown as {
  __zkVaultMigratedPromise?: Promise<void> | null;
};

export interface MigrationResult {
  applied: string[];
  total: number;
}

function loadMigrationFiles(): { name: string; sql: string }[] {
  const dir = join(process.cwd(), "db", "migrations");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((name) => ({
      name,
      sql: readFileSync(join(dir, name), "utf8"),
    }));
}

export async function runMigrations(
  pool: Pool = getPool(),
): Promise<MigrationResult> {
  const files = loadMigrationFiles();
  const client = await pool.connect();
  const applied: string[] = [];
  let lockHeld = false;
  let destroyClient = false;

  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
    lockHeld = true;

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const existing = await client.query<{ name: string }>(
      "SELECT name FROM public.schema_migrations",
    );
    const done = new Set(existing.rows.map((r) => r.name));

    for (const file of files) {
      if (done.has(file.name)) continue;
      await client.query("BEGIN");
      try {
        await client.query(file.sql);
        await client.query(
          "INSERT INTO public.schema_migrations (name) VALUES ($1)",
          [file.name],
        );
        await client.query("COMMIT");
        applied.push(file.name);
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {
          destroyClient = true;
        }
        throw new Error(
          `Migration ${file.name} failed: ${(err as Error).message}`,
        );
      }
    }

    return { applied, total: files.length };
  } finally {
    if (lockHeld && !destroyClient) {
      try {
        await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]);
      } catch {
        // Destroy broken client so Postgres releases the session advisory lock.
        destroyClient = true;
      }
    }
    client.release(destroyClient);
  }
}

/** Run pending migrations once per Node process (shared across route bundles). */
export function ensureMigrated(): Promise<void> {
  if (!globalForMigrate.__zkVaultMigratedPromise) {
    globalForMigrate.__zkVaultMigratedPromise = runMigrations()
      .then(() => undefined)
      .catch((err) => {
        globalForMigrate.__zkVaultMigratedPromise = null;
        throw err;
      });
  }
  return globalForMigrate.__zkVaultMigratedPromise;
}
