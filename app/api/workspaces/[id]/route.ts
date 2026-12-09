// PATCH / DELETE /api/workspaces/[id] - owner-only rename (encrypted_meta) or delete.

import { isEncryptedBlobWire, sanitizeEncryptedBlob } from "@/lib/types/vault";
import { getPool, withTransaction } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import {
  assertExpectedKeyVersion,
  requireWorkspaceOwner,
} from "@/lib/server/workspaces";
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

export async function PATCH(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    const body = await readJson(req);
    const expectedKeyVersion = assertExpectedKeyVersion(body.expectedKeyVersion);
    if (!isEncryptedBlobWire(body.encryptedMeta)) {
      throw new ApiError(400, "Invalid encryptedMeta payload");
    }
    const encryptedMeta = sanitizeEncryptedBlob(body.encryptedMeta);

    await withTransaction(async (client) => {
      await requireWorkspaceOwner(client, id, userId);
      const upd = await client.query(
        `UPDATE public.workspaces
         SET encrypted_meta = $1::jsonb
         WHERE id = $2 AND key_version = $3`,
        [JSON.stringify(encryptedMeta), id, expectedKeyVersion],
      );
      if (upd.rowCount === 0) {
        throw new ApiError(409, "Workspace key version changed concurrently");
      }
    });

    return jsonNoStore({ ok: true });
  });
}

export async function DELETE(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    await withTransaction(async (client) => {
      await requireWorkspaceOwner(client, id, userId);
      await client.query("DELETE FROM public.workspaces WHERE id = $1", [id]);
    }, getPool());

    return jsonNoStore({ ok: true });
  });
}
