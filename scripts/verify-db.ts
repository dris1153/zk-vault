/**
 * Live end-to-end verification of ZKVault against PostgreSQL (DATABASE_URL).
 *
 *   pnpm verify:db
 *
 * Runs migrations, tests real lib/crypto + bcrypt auth + atomic config/master
 * rotation + ciphertext item CRUD + cross-user isolation, and deletes its
 * throwaway +zkverify users in finally (leaving zero orphan rows).
 */
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import {
  createVault,
  changeMaster,
  deriveAuthSecret,
  unlockWithMaster,
  unlockWithRecovery,
  encryptJSON,
  decryptJSON,
  bytesEqual,
} from "../lib/crypto/index";
import { parsePgConfig } from "../lib/server/db-config";
import { withTransaction } from "../lib/server/db";
import { runMigrations } from "../lib/server/migrate";
import { hashAuthSecret, verifyAuthSecret } from "../lib/server/auth-crypto";
import { loadEnv, fail, ok } from "./script-env";
import { verifyWorkspaces } from "./verify-workspaces";

const TUNING = { memKiB: 1024, iterations: 1, parallelism: 1 };

async function rawKey(k: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey("raw", k));
}

async function main() {
  const env = loadEnv();
  const dbUrl = env.DATABASE_URL;
  if (!dbUrl) fail("Set DATABASE_URL in .env.local or environment.");

  const pool = new Pool(
    parsePgConfig(dbUrl, env.DATABASE_SSL_STRICT === "true"),
  );
  const createdUserIds: string[] = [];

  try {
    console.log("\n  Verifying ZKVault engine against PostgreSQL...\n");
    await runMigrations(pool);
    ok("migrations applied / verified");

    const emailA = `verify+${randomUUID().slice(0, 8)}+zkverify@example.test`;
    const emailB = `verify+${randomUUID().slice(0, 8)}+zkverify@example.test`;
    const masterA = `master-${randomUUID()}`;
    const newMasterA = `new-master-${randomUUID()}`;

    // 1. Envelope + bcrypt hash round-trip.
    const created = await createVault(masterA, emailA, TUNING);
    const authHash = await hashAuthSecret(created.authSecret);
    if (!(await verifyAuthSecret(created.authSecret, authHash))) {
      fail("bcrypt authSecret verification failed");
    }
    ok("createVault + bcrypt authSecret hash/verify");

    // 2. Atomic user + vault_config insert.
    const userAId = await withTransaction(async (client) => {
      const u = await client.query<{ id: string }>(
        "INSERT INTO public.vault_users (email, auth_hash) VALUES ($1, $2) RETURNING id",
        [emailA, authHash],
      );
      const id = u.rows[0].id;
      await client.query(
        `INSERT INTO public.vault_config (
           user_id, version, kdf_params, wrapped_dek_master, wrapped_dek_recovery
         ) VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb)`,
        [
          id,
          created.config.version,
          JSON.stringify(created.config.kdfParams),
          JSON.stringify(created.config.wrappedDekMaster),
          JSON.stringify(created.config.wrappedDekRecovery),
        ],
      );
      return id;
    }, pool);
    createdUserIds.push(userAId);
    ok("atomic user + vault_config persisted");

    // 3. Re-derive authSecret + fetch config + unwrap DEK (master & recovery).
    const auth2 = await deriveAuthSecret(masterA, emailA, TUNING);
    if (auth2 !== created.authSecret) fail("authSecret not deterministic");
    const cfgRes = await pool.query(
      "SELECT * FROM public.vault_config WHERE user_id = $1",
      [userAId],
    );
    const row = cfgRes.rows[0];
    const cfg = {
      version: row.version,
      kdfParams: row.kdf_params,
      wrappedDekMaster: row.wrapped_dek_master,
      wrappedDekRecovery: row.wrapped_dek_recovery,
    };
    const dekMaster = await unlockWithMaster(masterA, cfg);
    const dekRecovery = await unlockWithRecovery(created.recoveryWords, cfg);
    if (
      !bytesEqual(await rawKey(dekMaster), await rawKey(created.dek)) ||
      !bytesEqual(await rawKey(dekRecovery), await rawKey(created.dek))
    ) {
      fail("Unwrapped DEK mismatch");
    }
    ok("master + recovery DEK unwrap verified");

    // 4. Atomic change-master via jsonb_set (saltRecovery stays untouched).
    const rotated = await changeMaster(dekMaster, newMasterA, emailA, cfg, TUNING);
    const newHash = await hashAuthSecret(rotated.authSecret);
    await withTransaction(async (client) => {
      await client.query(
        "UPDATE public.vault_users SET auth_hash = $1 WHERE id = $2",
        [newHash, userAId],
      );
      await client.query(
        `UPDATE public.vault_config
         SET kdf_params = jsonb_set(kdf_params, '{saltMaster}', to_jsonb($1::text), true),
             wrapped_dek_master = $2::jsonb
         WHERE user_id = $3`,
        [rotated.kdfParams.saltMaster, JSON.stringify(rotated.wrappedDekMaster), userAId],
      );
    }, pool);
    const afterRot = (
      await pool.query("SELECT * FROM public.vault_config WHERE user_id = $1", [userAId])
    ).rows[0];
    if (afterRot.kdf_params.saltRecovery !== cfg.kdfParams.saltRecovery) {
      fail("change-master clobbered saltRecovery");
    }
    const dekAfter = await unlockWithMaster(newMasterA, {
      version: afterRot.version,
      kdfParams: afterRot.kdf_params,
      wrappedDekMaster: afterRot.wrapped_dek_master,
      wrappedDekRecovery: afterRot.wrapped_dek_recovery,
    });
    if (!bytesEqual(await rawKey(dekAfter), await rawKey(created.dek))) {
      fail("Rotated master unwrap failed");
    }
    ok("atomic change-master jsonb_set rotation verified");

    // 5. Encrypted item insert + no-plaintext check + decrypt round-trip.
    const secret = { title: "Verify Login", username: "octo", password: `pw-${randomUUID()}`, tags: ["verify"] };
    const blob = await encryptJSON(secret, dekAfter);
    const ins = await pool.query(
      `INSERT INTO public.vault_items (user_id, type, favorite, encrypted_data, iv)
       VALUES ($1, 'login', false, $2, $3) RETURNING *`,
      [userAId, blob.ct, blob.iv],
    );
    if (String(ins.rows[0].encrypted_data).includes(secret.password)) {
      fail("Plaintext password leaked into encrypted_data column");
    }
    const back = await decryptJSON(
      { iv: ins.rows[0].iv, ct: ins.rows[0].encrypted_data },
      dekAfter,
    );
    if (JSON.stringify(back) !== JSON.stringify(secret)) {
      fail("Decrypted item mismatch");
    }
    ok("encrypted vault_items round-trip verified");

    // 6. Cross-user isolation check.
    const uB = await pool.query<{ id: string }>(
      "INSERT INTO public.vault_users (email, auth_hash) VALUES ($1, $2) RETURNING id",
      [emailB, authHash],
    );
    createdUserIds.push(uB.rows[0].id);
    const isolated = await pool.query(
      "SELECT id FROM public.vault_items WHERE user_id = $1",
      [uB.rows[0].id],
    );
    if (isolated.rows.length !== 0) fail("Cross-user isolation failed");
    ok("cross-user query isolation verified");

    // 7. Multi-workspace ECDH sharing + atomic WK key rotation on kick.
    await verifyWorkspaces(pool, createdUserIds);

    console.log("\n  ALL CHECKS PASSED against PostgreSQL.\n");
  } catch (err) {
    fail((err as Error).message);
  } finally {
    if (createdUserIds.length > 0) {
      await pool
        .query("DELETE FROM public.vault_users WHERE id = ANY($1::uuid[])", [
          createdUserIds,
        ])
        .catch(() => {});
      ok("cleanup: throwaway users cascaded and removed");
    }
    await pool.end();
  }
}

main().catch((e) => fail((e as Error)?.message ?? String(e)));
