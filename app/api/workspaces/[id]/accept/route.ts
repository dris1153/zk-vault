// POST /api/workspaces/[id]/accept - accept pending invite by storing DEK-rewrapped WK.

import { isEncryptedBlobWire, sanitizeEncryptedBlob } from "@/lib/types/vault";
import { withTransaction } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import { assertExpectedKeyVersion } from "@/lib/server/workspaces";
import {
  ApiError,
  assertUuid,
  handleRoute,
  jsonNoStore,
  readJson,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    const body = await readJson(req);
    const expectedKeyVersion = assertExpectedKeyVersion(body.expectedKeyVersion);
    if (!isEncryptedBlobWire(body.wrappedKey)) {
      throw new ApiError(400, "Invalid wrappedKey payload");
    }
    const wrappedKey = sanitizeEncryptedBlob(body.wrappedKey);

    await withTransaction(async (client) => {
      const ws = await client.query<{ key_version: number }>(
        "SELECT key_version FROM public.workspaces WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!ws.rows[0]) throw new ApiError(404, "Lời mời không còn tồn tại.");

      // Verify pending invite BEFORE comparing key_version to prevent existence/version oracle.
      const pending = await client.query(
        `SELECT 1 FROM public.workspace_members
         WHERE workspace_id = $1 AND user_id = $2 AND status = 'pending'
         FOR UPDATE`,
        [id, userId],
      );
      if (!pending.rows[0]) {
        throw new ApiError(404, "Lời mời không còn tồn tại.");
      }
      if (ws.rows[0].key_version !== expectedKeyVersion) {
        throw new ApiError(409, "Workspace key version changed concurrently");
      }

      await client.query(
        `UPDATE public.workspace_members
         SET status = 'active', wrap_mode = 'dek', wrapped_key = $1::jsonb
         WHERE workspace_id = $2 AND user_id = $3 AND status = 'pending'`,
        [JSON.stringify(wrappedKey), id, userId],
      );
    });

    return jsonNoStore({ ok: true });
  });
}
