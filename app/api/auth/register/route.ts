// POST /api/auth/register - atomic vault_users + vault_config + vault_sessions
// (plus optional ECDH P-256 sharing keypair).

import {
  isEncryptedBlobWire,
  isVaultConfigWire,
  sanitizeEncryptedBlob,
} from "@/lib/types/vault";
import { withTransaction } from "@/lib/server/db";
import {
  assertValidAuthSecret,
  hashAuthSecret,
  normalizeEmail,
} from "@/lib/server/auth-crypto";
import { createSession, setSessionCookie } from "@/lib/server/auth";
import { assertValidP256PublicKey } from "@/lib/server/workspaces";
import { ApiError, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const body = await readJson(req);

    let email: string;
    let authSecret: string;
    try {
      email = normalizeEmail(body.email);
      authSecret = assertValidAuthSecret(body.authSecret);
    } catch (err) {
      throw new ApiError(400, (err as Error).message);
    }

    if (!isVaultConfigWire(body.config)) {
      throw new ApiError(400, "Invalid vault config payload");
    }

    const hasPub = body.publicKey !== undefined && body.publicKey !== null;
    const hasPriv =
      body.encryptedPrivateKey !== undefined && body.encryptedPrivateKey !== null;
    if (hasPub !== hasPriv) {
      throw new ApiError(400, "publicKey and encryptedPrivateKey must be provided together");
    }
    let publicKey: string | null = null;
    let encryptedPrivateKey: string | null = null;
    if (hasPub) {
      if (!isEncryptedBlobWire(body.encryptedPrivateKey)) {
        throw new ApiError(400, "Invalid sharing keypair payload");
      }
      publicKey = await assertValidP256PublicKey(body.publicKey);
      encryptedPrivateKey = JSON.stringify(
        sanitizeEncryptedBlob(body.encryptedPrivateKey),
      );
    }

    const cfg = body.config;
    const authHash = await hashAuthSecret(authSecret);

    const { userId, token } = await withTransaction(async (client) => {
      let id: string;
      try {
        const res = await client.query<{ id: string }>(
          `INSERT INTO public.vault_users (email, auth_hash, public_key)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [email, authHash, publicKey],
        );
        id = res.rows[0].id;
      } catch (err) {
        if ((err as { code?: string })?.code === "23505") {
          throw new ApiError(409, "User already registered");
        }
        throw err;
      }

      await client.query(
        `INSERT INTO public.vault_config (
           user_id, version, kdf_params, wrapped_dek_master,
           wrapped_dek_recovery, encrypted_private_key
         ) VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb)`,
        [
          id,
          cfg.version,
          JSON.stringify(cfg.kdfParams),
          JSON.stringify(cfg.wrappedDekMaster),
          JSON.stringify(cfg.wrappedDekRecovery),
          encryptedPrivateKey,
        ],
      );

      const sessionToken = await createSession(client, id);
      return { userId: id, token: sessionToken };
    });

    await setSessionCookie(token);
    return jsonNoStore({ userId }, 201);
  });
}
