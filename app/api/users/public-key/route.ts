// GET /api/users/public-key?email=... - authenticated recipient lookup for invites.

import { query } from "@/lib/server/db";
import { normalizeEmail } from "@/lib/server/auth-crypto";
import { requireSession } from "@/lib/server/auth";
import { enforceRateLimit } from "@/lib/server/workspaces";
import { ApiError, handleRoute, jsonNoStore } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    enforceRateLimit(`pubkey:${userId}`);
    const rawEmail = new URL(req.url).searchParams.get("email");
    let email: string;
    try {
      email = normalizeEmail(rawEmail);
    } catch {
      throw new ApiError(400, "Email không hợp lệ.");
    }

    const res = await query<{
      email: string;
      public_key: string | null;
    }>(
      "SELECT email, public_key FROM public.vault_users WHERE email = $1 LIMIT 1",
      [email],
    );
    const row = res.rows[0];
    if (!row) {
      throw new ApiError(404, "Không tìm thấy tài khoản ZKVault với email này.");
    }
    if (!row.public_key) {
      throw new ApiError(
        409,
        "Tài khoản này chưa kích hoạt khóa chia sẻ (cần mở khóa vault ít nhất 1 lần).",
      );
    }

    return jsonNoStore({
      email: row.email,
      publicKey: row.public_key,
    });
  });
}
