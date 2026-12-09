/**
 * Standalone CLI migration runner. Applies all pending SQL migrations in
 * db/migrations/ against DATABASE_URL using pg_advisory_lock.
 *
 *   pnpm db:migrate
 */
import { Pool } from "pg";
import { parsePgConfig } from "../lib/server/db-config";
import { runMigrations } from "../lib/server/migrate";
import { loadEnv, fail, ok } from "./script-env";

async function main() {
  const env = loadEnv();
  const dbUrl = env.DATABASE_URL;
  if (!dbUrl) {
    fail("Set DATABASE_URL in .env.local or environment before running db:migrate.");
  }

  const pool = new Pool(
    parsePgConfig(dbUrl, env.DATABASE_SSL_STRICT === "true"),
  );
  try {
    console.log("\n  Running PostgreSQL migrations...\n");
    const res = await runMigrations(pool);
    if (res.applied.length === 0) {
      ok(`schema already up to date (${res.total} migration(s))`);
    } else {
      for (const name of res.applied) ok(`applied ${name}`);
      console.log(`\n  Applied ${res.applied.length}/${res.total} migration(s).\n`);
    }
  } catch (err) {
    fail((err as Error).message);
  } finally {
    await pool.end();
  }
}

main().catch((e) => fail((e as Error)?.message ?? String(e)));
