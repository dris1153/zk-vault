// PATCH /api/vault/config/recovery - atomic saltRecovery + wrapped_dek_recovery rotation.

import { isEncryptedBlobWire } from "@/lib/types/vault";
import { query } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import { ApiError, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const body = await readJson(req);

    if (
      typeof body.saltRecovery !== "string" ||
      body.saltRecovery.length === 0 ||
      !isEncryptedBlobWire(body.wrappedDekRecovery)
    ) {
      throw new ApiError(400, "Invalid recovery rotation payload");
    }

    const upd = await query(
      `UPDATE public.vault_config
       SET kdf_params = jsonb_set(kdf_params, '{saltRecovery}', to_jsonb($1::text), true),
           wrapped_dek_recovery = $2::jsonb
       WHERE user_id = $3`,
      [body.saltRecovery, JSON.stringify(body.wrappedDekRecovery), userId],
    );
    if (upd.rowCount === 0) {
      throw new ApiError(404, "Vault config not found");
    }

    return jsonNoStore({ ok: true });
  });
}
