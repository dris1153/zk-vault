/**
 * Dev DB reset: DROP all vault tables on DATABASE_URL (destroys ALL vault data)
 * and re-apply every SQL migration in db/migrations/.
 *
 *   pnpm db:reset -- --yes
 *
 * WARNING: destructive - requires explicit --yes flag or ALLOW_DB_RESET=true.
 */
import { Pool } from "pg";
import { parsePgConfig } from "../lib/server/db-config";
import { runMigrations } from "../lib/server/migrate";
import { loadEnv, fail, ok } from "./script-env";

const RESET_SQL = `
DROP TABLE IF EXISTS public.vault_items CASCADE;
DROP TABLE IF EXISTS public.vault_config CASCADE;
DROP TABLE IF EXISTS public.vault_sessions CASCADE;
DROP TABLE IF EXISTS public.vault_users CASCADE;
DROP TABLE IF EXISTS public.schema_migrations CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at CASCADE;
`;

async function main() {
  const env = loadEnv();
  const dbUrl = env.DATABASE_URL;
  if (!dbUrl) {
    fail("Set DATABASE_URL in .env.local or environment before running db:reset.");
  }

  const confirmed =
    process.argv.includes("--yes") || env.ALLOW_DB_RESET === "true";
  const target = new URL(dbUrl);
  const label = `${target.hostname}:${target.port || "5432"}${target.pathname}`;
  if (!confirmed) {
    fail(
      `Refusing to wipe ${label} without confirmation. Pass --yes (e.g. "pnpm db:reset -- --yes") or set ALLOW_DB_RESET=true.`,
    );
  }

  const pool = new Pool(
    parsePgConfig(dbUrl, env.DATABASE_SSL_STRICT === "true"),
  );

  try {
    console.log(`\n  Resetting PostgreSQL database (${label})...\n`);
    await pool.query(RESET_SQL);
    ok("dropped vault tables and migration history");

    const res = await runMigrations(pool);
    for (const name of res.applied) ok(`applied ${name}`);
    console.log("\n  Database reset complete. Schema is up to date.\n");
  } catch (err) {
    fail(`Reset failed: ${(err as Error).message}`);
  } finally {
    await pool.end();
  }
}

main().catch((e) => fail((e as Error)?.message ?? String(e)));
