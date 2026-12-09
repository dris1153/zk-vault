// POST /api/auth/login - verify authSecret, create HttpOnly session, return config + publicKey.

import { getPool, query } from "@/lib/server/db";
import {
  assertValidAuthSecret,
  normalizeEmail,
  verifyAuthSecret,
  verifyDummyAuthSecret,
} from "@/lib/server/auth-crypto";
import {
  createSession,
  normalizeConfigRow,
  setSessionCookie,
  type RawConfigDbRow,
} from "@/lib/server/auth";
import { ApiError, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const body = await readJson(req);

    // Validate email & authSecret length BEFORE querying DB so missing-email
    // dummy bcrypt vs short-secret fast-fail can never leak account existence.
    let email: string;
    let authSecret: string;
    try {
      email = normalizeEmail(body.email);
      authSecret = assertValidAuthSecret(body.authSecret);
    } catch {
      throw new ApiError(401, "Invalid login credentials");
    }

    const userRes = await query<{
      id: string;
      auth_hash: string;
      public_key: string | null;
    }>(
      "SELECT id, auth_hash, public_key FROM public.vault_users WHERE email = $1 LIMIT 1",
      [email],
    );
    const user = userRes.rows[0];
    if (!user) {
      await verifyDummyAuthSecret(authSecret);
      throw new ApiError(401, "Invalid login credentials");
    }

    const ok = await verifyAuthSecret(authSecret, user.auth_hash);
    if (!ok) {
      throw new ApiError(401, "Invalid login credentials");
    }

    const cfgRes = await query<RawConfigDbRow>(
      "SELECT * FROM public.vault_config WHERE user_id = $1 LIMIT 1",
      [user.id],
    );
    const cfg = cfgRes.rows[0] ? normalizeConfigRow(cfgRes.rows[0]) : null;
    if (!cfg) {
      throw new ApiError(404, "Authenticated but no vault config found");
    }

    const token = await createSession(getPool(), user.id);
    await setSessionCookie(token);
    return jsonNoStore({
      userId: user.id,
      config: cfg,
      publicKey: user.public_key ?? null,
    });
  });
}
