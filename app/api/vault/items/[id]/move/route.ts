// POST /api/vault/items/[id]/move - atomically move a re-encrypted item to another scope.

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

export async function POST(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id);
    const body = await readJson(req);

    if (
      (body.targetWorkspaceId !== null &&
        typeof body.targetWorkspaceId !== "string") ||
      typeof body.encrypted_data !== "string" ||
      body.encrypted_data.length === 0 ||
      typeof body.iv !== "string" ||
      body.iv.length === 0
    ) {
      throw new ApiError(400, "Invalid move item payload");
    }

    const targetWorkspaceId = body.targetWorkspaceId
      ? assertUuid(body.targetWorkspaceId, "targetWorkspaceId")
      : null;
    const expectedTargetKv =
      targetWorkspaceId !== null
        ? assertExpectedKeyVersion(body.targetKeyVersion)
        : null;

    const moved = await withTransaction(async (client) => {
      // Lock source & target workspaces FOR SHARE in sorted UUID order before item FOR UPDATE.
      const row = await lockItemAndWorkspaces(client, id, targetWorkspaceId);

      if (row.workspace_id === null) {
        if (row.user_id !== userId) {
          throw new ApiError(404, "Vault item not found");
        }
      } else {
        try {
          await requireWorkspaceEditor(client, row.workspace_id, userId);
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) {
            throw new ApiError(404, "Vault item not found");
          }
          throw err;
        }
      }

      if (targetWorkspaceId !== null) {
        const targetMembership = await requireWorkspaceEditor(
          client,
          targetWorkspaceId,
          userId,
        );
        if (targetMembership.keyVersion !== expectedTargetKv) {
          throw new ApiError(
            409,
            "Khóa workspace đích đã được cập nhật, vui lòng tải lại.",
          );
        }
      }

      // Transfer row ownership to caller so items moved into Personal remain owned by caller.
      const res = await client.query<RawItemDbRow>(
        `UPDATE public.vault_items
         SET workspace_id = $1, user_id = $2, encrypted_data = $3, iv = $4
         WHERE id = $5
         RETURNING ${ITEM_COLS}`,
        [targetWorkspaceId, userId, body.encrypted_data, body.iv, id],
      );
      return res.rows[0];
    });

    return jsonNoStore({ item: normalizeItemRow(moved) });
  });
}
