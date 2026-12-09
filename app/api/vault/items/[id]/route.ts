// PATCH / DELETE /api/vault/items/[id] - update or delete a personal or workspace item.

import { withTransaction } from "@/lib/server/db";
import {
  normalizeItemRow,
  requireSession,
  type RawItemDbRow,
} from "@/lib/server/auth";
import {
  assertExpectedKeyVersion,
  lockItemAndWorkspaces,
  requireWorkspaceEditor,
} from "@/lib/server/workspaces";
import {
  ApiError,
  assertUuid,
  handleRoute,
  jsonNoStore,
  readJson,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

const ITEM_COLS =
  "id, user_id, workspace_id, type, favorite, encrypted_data, iv, created_at, updated_at";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function requireItemEditor(
  client: Parameters<typeof requireWorkspaceEditor>[0],
  workspaceId: string,
  userId: string,
) {
  try {
    return await requireWorkspaceEditor(client, workspaceId, userId);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      throw new ApiError(404, "Vault item not found");
    }
    throw err;
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id);
    const body = await readJson(req);

    if (typeof body.favorite !== "boolean") {
      throw new ApiError(400, "Invalid favorite flag");
    }

    const hasCipher =
      body.encrypted_data !== undefined || body.iv !== undefined;
    if (
      hasCipher &&
      (typeof body.encrypted_data !== "string" ||
        body.encrypted_data.length === 0 ||
        typeof body.iv !== "string" ||
        body.iv.length === 0)
    ) {
      throw new ApiError(400, "Invalid encrypted item payload");
    }

    const updated = await withTransaction(async (client) => {
      const row = await lockItemAndWorkspaces(client, id);

      if (row.workspace_id === null) {
        if (row.user_id !== userId) {
          throw new ApiError(404, "Vault item not found");
        }
      } else {
        const membership = await requireItemEditor(client, row.workspace_id, userId);
        if (hasCipher) {
          const expectedKv = assertExpectedKeyVersion(body.keyVersion);
          if (membership.keyVersion !== expectedKv) {
            throw new ApiError(
              409,
              "Khóa workspace đã được cập nhật, vui lòng tải lại trước khi lưu.",
            );
          }
        }
      }

      const res = hasCipher
        ? await client.query<RawItemDbRow>(
            `UPDATE public.vault_items
             SET favorite = $1, encrypted_data = $2, iv = $3
             WHERE id = $4
             RETURNING ${ITEM_COLS}`,
            [body.favorite, body.encrypted_data, body.iv, id],
          )
        : await client.query<RawItemDbRow>(
            `UPDATE public.vault_items
             SET favorite = $1
             WHERE id = $2
             RETURNING ${ITEM_COLS}`,
            [body.favorite, id],
          );
      return res.rows[0];
    });

    return jsonNoStore({ item: normalizeItemRow(updated) });
  });
}

export async function DELETE(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id);

    await withTransaction(async (client) => {
      const row = await lockItemAndWorkspaces(client, id);

      if (row.workspace_id === null) {
        if (row.user_id !== userId) {
          throw new ApiError(404, "Vault item not found");
        }
      } else {
        await requireItemEditor(client, row.workspace_id, userId);
      }

      await client.query("DELETE FROM public.vault_items WHERE id = $1", [id]);
    });

    return jsonNoStore({ ok: true });
  });
}
