// POST /api/auth/logout - revoke current session row and clear HttpOnly cookie.

import { cookies } from "next/headers";
import { query } from "@/lib/server/db";
import { hashSessionToken } from "@/lib/server/auth-crypto";
import { clearSessionCookie, SESSION_COOKIE } from "@/lib/server/auth";
import { handleRoute, jsonNoStore } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const store = await cookies();
    const raw = store.get(SESSION_COOKIE)?.value;
    if (raw) {
      await query("DELETE FROM public.vault_sessions WHERE token_hash = $1", [
        hashSessionToken(raw),
      ]);
    }
    await clearSessionCookie();
    return jsonNoStore({ ok: true });
  });
}
