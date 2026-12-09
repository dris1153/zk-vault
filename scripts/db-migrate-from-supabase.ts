/**
 * Idempotent one-time transfer from old Supabase Postgres (SUPABASE_DB_URL)
 * into self-hosted PostgreSQL (DATABASE_URL). Reads source in a REPEATABLE READ
 * snapshot, preserves GoTrue $2a$ bcrypt hashes, vault_config, and vault_items.
 * Defaults to ON CONFLICT DO NOTHING (pass --overwrite to update existing rows).
 *
 *   pnpm db:migrate:supabase -- --dry-run
 *   pnpm db:migrate:supabase
 */
import { Pool, type PoolConfig } from "pg";
import { parsePgConfig } from "../lib/server/db-config";
import { withTransaction } from "../lib/server/db";
import { runMigrations } from "../lib/server/migrate";
import { loadEnv, fail, ok } from "./script-env";

interface SourceUser { id: string; email: string; auth_hash: string; created_at: Date; updated_at: Date; }
interface SourceConfig { user_id: string; version: number; kdf_params: unknown; wrapped_dek_master: unknown; wrapped_dek_recovery: unknown; created_at: Date; updated_at: Date; }
interface SourceItem { id: string; user_id: string; type: string; favorite: boolean; encrypted_data: string; iv: string; created_at: Date; updated_at: Date; }

const BCRYPT_RE = /^\$2[aby]\$\d{2}\$/;

function dbFingerprint(conn: string): string {
  const u = new URL(conn);
  return `${u.hostname}:${u.port || "5432"}${u.pathname}`.toLowerCase();
}

function sourcePoolConfig(conn: string): PoolConfig {
  const cfg = parsePgConfig(conn, false);
  const u = new URL(conn);
  const explicitDisable = u.searchParams.get("sslmode")?.toLowerCase() === "disable";
  const isLocal = u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "::1" || u.hostname === "[::1]";
  if (cfg.ssl === false && !explicitDisable && !isLocal) {
    cfg.ssl = { rejectUnauthorized: false };
  }
  return cfg;
}

async function readSnapshot(sourcePool: Pool) {
  const client = await sourcePool.connect();
  try {
    await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const users = (
      await client.query<SourceUser>(`
        SELECT id, lower(btrim(email)) AS email, encrypted_password AS auth_hash,
               created_at, COALESCE(updated_at, created_at) AS updated_at
        FROM auth.users
        WHERE email IS NOT NULL AND btrim(email) <> ''
          AND encrypted_password IS NOT NULL AND encrypted_password <> ''
          AND deleted_at IS NULL AND lower(email) NOT LIKE '%+zkverify%'
        ORDER BY created_at ASC
      `)
    ).rows;
    const ids = users.map((u) => u.id);
    const configs = ids.length
      ? (await client.query<SourceConfig>("SELECT * FROM public.vault_config WHERE user_id = ANY($1::uuid[])", [ids])).rows
      : [];
    const items = ids.length
      ? (await client.query<SourceItem>("SELECT * FROM public.vault_items WHERE user_id = ANY($1::uuid[]) ORDER BY created_at ASC", [ids])).rows
      : [];
    await client.query("COMMIT");
    return { users, configs, items };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const overwrite = process.argv.includes("--overwrite");
  const env = loadEnv();
  const sourceUrl = env.SUPABASE_DB_URL;
  const targetUrl = env.DATABASE_URL;

  if (!sourceUrl) fail("Set SUPABASE_DB_URL (source Supabase Postgres URI).");
  if (!targetUrl) fail("Set DATABASE_URL (target self-hosted Postgres URI).");
  if (dbFingerprint(sourceUrl) === dbFingerprint(targetUrl)) {
    fail("SUPABASE_DB_URL and DATABASE_URL point to the same database.");
  }

  const sourcePool = new Pool(sourcePoolConfig(sourceUrl));
  const targetPool = new Pool(parsePgConfig(targetUrl, env.DATABASE_SSL_STRICT === "true"));

  try {
    console.log(`\n  Supabase -> PostgreSQL data transfer${dryRun ? " (DRY RUN)" : ""}${overwrite ? " (OVERWRITE)" : ""}\n`);
    const { users, configs, items } = await readSnapshot(sourcePool);

    const seenEmails = new Set<string>();
    for (const u of users) {
      if (seenEmails.has(u.email)) fail(`Duplicate normalized email in source: ${u.email}`);
      if (!BCRYPT_RE.test(u.auth_hash)) fail(`Unsupported password hash format for user ${u.id}`);
      seenEmails.add(u.email);
    }

    ok(`source snapshot: ${users.length} user(s), ${configs.length} config(s), ${items.length} item(s)`);
    if (dryRun) {
      console.log("\n  Dry run complete. No changes written to target DB.\n");
      return;
    }

    await runMigrations(targetPool);
    ok("target schema migrations verified");

    const userConflict = overwrite
      ? "ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, auth_hash = EXCLUDED.auth_hash"
      : "ON CONFLICT (id) DO NOTHING";
    const cfgConflict = overwrite
      ? "ON CONFLICT (user_id) DO UPDATE SET version = EXCLUDED.version, kdf_params = EXCLUDED.kdf_params, wrapped_dek_master = EXCLUDED.wrapped_dek_master, wrapped_dek_recovery = EXCLUDED.wrapped_dek_recovery"
      : "ON CONFLICT (user_id) DO NOTHING";
    const itemConflict = overwrite
      ? "ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, type = EXCLUDED.type, favorite = EXCLUDED.favorite, encrypted_data = EXCLUDED.encrypted_data, iv = EXCLUDED.iv"
      : "ON CONFLICT (id) DO NOTHING";

    await withTransaction(async (client) => {
      for (const u of users) {
        await client.query(
          `INSERT INTO public.vault_users (id, email, auth_hash, created_at, updated_at) VALUES ($1, $2, $3, $4, $5) ${userConflict}`,
          [u.id, u.email, u.auth_hash, u.created_at, u.updated_at],
        );
      }
      for (const c of configs) {
        await client.query(
          `INSERT INTO public.vault_config (user_id, version, kdf_params, wrapped_dek_master, wrapped_dek_recovery, created_at, updated_at) VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, $7) ${cfgConflict}`,
          [c.user_id, c.version, JSON.stringify(c.kdf_params), JSON.stringify(c.wrapped_dek_master), JSON.stringify(c.wrapped_dek_recovery), c.created_at, c.updated_at],
        );
      }
      for (const it of items) {
        await client.query(
          `INSERT INTO public.vault_items (id, user_id, type, favorite, encrypted_data, iv, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ${itemConflict}`,
          [it.id, it.user_id, it.type, it.favorite, it.encrypted_data, it.iv, it.created_at, it.updated_at],
        );
      }
    }, targetPool);

    const userIds = users.map((u) => u.id);
    const [tUsers, tConfigs, tItems] = await Promise.all([
      targetPool.query<{ c: number }>("SELECT count(*)::int AS c FROM public.vault_users WHERE id = ANY($1::uuid[])", [userIds]),
      targetPool.query<{ c: number }>("SELECT count(*)::int AS c FROM public.vault_config WHERE user_id = ANY($1::uuid[])", [userIds]),
      targetPool.query<{ c: number }>("SELECT count(*)::int AS c FROM public.vault_items WHERE user_id = ANY($1::uuid[])", [userIds]),
    ]);
    if (tUsers.rows[0].c < users.length || tConfigs.rows[0].c < configs.length || tItems.rows[0].c < items.length) {
      fail(`Target count mismatch: users ${tUsers.rows[0].c}/${users.length}, configs ${tConfigs.rows[0].c}/${configs.length}, items ${tItems.rows[0].c}/${items.length}`);
    }
    ok(`target verified: ${tUsers.rows[0].c}/${users.length} users, ${tConfigs.rows[0].c}/${configs.length} configs, ${tItems.rows[0].c}/${items.length} items`);
    console.log("\n  Migration complete. Existing users can sign in immediately.\n");
  } catch (err) {
    fail((err as Error).message);
  } finally {
    await Promise.all([sourcePool.end(), targetPool.end()]);
  }
}

main().catch((e) => fail((e as Error)?.message ?? String(e)));
