// POST /api/vault/change-master - atomic master auth_hash + saltMaster +
// wrapped_dek_master rotation + sibling session revocation in one SQL txn.

import { isEncryptedBlobWire } from "@/lib/types/vault";
import { query, withTransaction } from "@/lib/server/db";
import {
  assertValidAuthSecret,
  hashAuthSecret,
  verifyAuthSecret,
} from "@/lib/server/auth-crypto";
import { requireSession } from "@/lib/server/auth";
import { ApiError, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const { userId, tokenHash } = await requireSession();
    const body = await readJson(req);

    let newAuthSecret: string;
    try {
      newAuthSecret = assertValidAuthSecret(body.newAuthSecret);
    } catch (err) {
      throw new ApiError(400, (err as Error).message);
    }

    if (
      typeof body.currentAuthSecret !== "string" ||
      typeof body.saltMaster !== "string" ||
      body.saltMaster.length === 0 ||
      !isEncryptedBlobWire(body.wrappedDekMaster)
    ) {
      throw new ApiError(400, "Invalid change-master payload");
    }

    const userRes = await query<{ auth_hash: string }>(
      "SELECT auth_hash FROM public.vault_users WHERE id = $1 LIMIT 1",
      [userId],
    );
    const user = userRes.rows[0];
    if (!user) throw new ApiError(404, "User not found");

    const ok = await verifyAuthSecret(body.currentAuthSecret, user.auth_hash);
    if (!ok) {
      throw new ApiError(401, "Invalid current master password");
    }

    const expectedOldHash = user.auth_hash;
    const newHash = await hashAuthSecret(newAuthSecret);
    const saltMaster = body.saltMaster;
    const wrappedDekMaster = body.wrappedDekMaster;

    await withTransaction(async (client) => {
      // Re-verify active session and CAS auth_hash inside the txn to prevent
      // concurrent change-master lost updates or revoked-session races.
      const sess = await client.query(
        `SELECT 1 FROM public.vault_sessions
         WHERE token_hash = $1 AND user_id = $2 AND expires_at > now()
         FOR UPDATE`,
        [tokenHash, userId],
      );
      if (sess.rowCount === 0) {
        throw new ApiError(401, "Unauthorized");
      }

      const updUser = await client.query(
        "UPDATE public.vault_users SET auth_hash = $1 WHERE id = $2 AND auth_hash = $3",
        [newHash, userId, expectedOldHash],
      );
      if (updUser.rowCount === 0) {
        throw new ApiError(
          409,
          "Master password was changed concurrently. Please reload and try again.",
        );
      }

      const updCfg = await client.query(
        `UPDATE public.vault_config
         SET kdf_params = jsonb_set(kdf_params, '{saltMaster}', to_jsonb($1::text), true),
             wrapped_dek_master = $2::jsonb
         WHERE user_id = $3`,
        [saltMaster, JSON.stringify(wrappedDekMaster), userId],
      );
      if (updCfg.rowCount === 0) {
        throw new ApiError(404, "Vault config not found");
      }

      await client.query(
        "DELETE FROM public.vault_sessions WHERE user_id = $1 AND token_hash <> $2",
        [userId, tokenHash],
      );
    });

    return jsonNoStore({ ok: true });
  });
}
