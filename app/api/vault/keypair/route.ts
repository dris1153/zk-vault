// POST /api/vault/keypair - one-time ECDH P-256 sharing keypair backfill for
// legacy accounts (guarded by WHERE public_key IS NULL to prevent overwrite).

import { isEncryptedBlobWire, sanitizeEncryptedBlob } from "@/lib/types/vault";
import { withTransaction } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import { assertValidP256PublicKey } from "@/lib/server/workspaces";
import { ApiError, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const body = await readJson(req);

    if (!isEncryptedBlobWire(body.encryptedPrivateKey)) {
      throw new ApiError(400, "Invalid sharing keypair payload");
    }
    const publicKey = await assertValidP256PublicKey(body.publicKey);
    const encryptedPrivateKey = sanitizeEncryptedBlob(body.encryptedPrivateKey);

    await withTransaction(async (client) => {
      const updUser = await client.query(
        "UPDATE public.vault_users SET public_key = $1 WHERE id = $2 AND public_key IS NULL",
        [publicKey, userId],
      );
      if (updUser.rowCount === 0) {
        throw new ApiError(409, "Sharing keypair already initialized");
      }

      const updCfg = await client.query(
        "UPDATE public.vault_config SET encrypted_private_key = $1::jsonb WHERE user_id = $2",
        [JSON.stringify(encryptedPrivateKey), userId],
      );
      if (updCfg.rowCount === 0) {
        throw new ApiError(404, "Vault config not found");
      }
    });

    return jsonNoStore({ ok: true }, 201);
  });
}
