// GET /api/vault/config - fetch authenticated user's ciphertext vault_config + publicKey.

import { query } from "@/lib/server/db";
import {
  normalizeConfigRow,
  requireSession,
  type RawConfigDbRow,
} from "@/lib/server/auth";
import { handleRoute, jsonNoStore } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const [cfgRes, userRes] = await Promise.all([
      query<RawConfigDbRow>(
        "SELECT * FROM public.vault_config WHERE user_id = $1 LIMIT 1",
        [userId],
      ),
      query<{ public_key: string | null }>(
        "SELECT public_key FROM public.vault_users WHERE id = $1 LIMIT 1",
        [userId],
      ),
    ]);
    const config = cfgRes.rows[0] ? normalizeConfigRow(cfgRes.rows[0]) : null;
    const publicKey = userRes.rows[0]?.public_key ?? null;
    return jsonNoStore({ config, publicKey });
  });
}
