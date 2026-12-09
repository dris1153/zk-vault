// GET / POST /api/vault/items - list and create ciphertext vault items (personal + workspaces).

import { isVaultItemType } from "@/lib/types/vault";
import { getPool, query, withTransaction } from "@/lib/server/db";
import {
  normalizeItemRow,
  requireSession,
  type RawItemDbRow,
} from "@/lib/server/auth";
import {
  assertExpectedKeyVersion,
  requireActiveMember,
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

export async function GET(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const params = new URL(req.url).searchParams;
    const order = params.get("order");
    const wsParam = params.get("workspaceId");
    const orderSql =
      order === "created_asc" ? "created_at ASC" : "updated_at DESC";

    let res;
    if (wsParam === "personal") {
      res = await query<RawItemDbRow>(
        `SELECT ${ITEM_COLS}
         FROM public.vault_items
         WHERE workspace_id IS NULL AND user_id = $1
         ORDER BY ${orderSql}`,
        [userId],
      );
    } else if (wsParam) {
      const workspaceId = assertUuid(wsParam, "workspaceId");
      await requireActiveMember(getPool(), workspaceId, userId);
      res = await query<RawItemDbRow>(
        `SELECT ${ITEM_COLS}
         FROM public.vault_items
         WHERE workspace_id = $1
         ORDER BY ${orderSql}`,
        [workspaceId],
      );
    } else {
      res = await query<RawItemDbRow>(
        `SELECT ${ITEM_COLS}
         FROM public.vault_items
         WHERE (workspace_id IS NULL AND user_id = $1)
            OR workspace_id IN (
              SELECT workspace_id
              FROM public.workspace_members
              WHERE user_id = $1 AND status = 'active'
            )
         ORDER BY ${orderSql}`,
        [userId],
      );
    }

    return jsonNoStore({ items: res.rows.map(normalizeItemRow) });
  });
}

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const body = await readJson(req);

    if (
      !isVaultItemType(body.type) ||
      typeof body.encrypted_data !== "string" ||
      body.encrypted_data.length === 0 ||
      typeof body.iv !== "string" ||
      body.iv.length === 0
    ) {
      throw new ApiError(400, "Invalid vault item payload");
    }

    const rawWs = body.workspace_id;
    if (rawWs !== undefined && rawWs !== null && typeof rawWs !== "string") {
      throw new ApiError(400, "Invalid workspace_id");
    }
    const workspaceId = rawWs ? assertUuid(rawWs, "workspace_id") : null;
    const favorite = Boolean(body.favorite);

    if (workspaceId === null) {
      const res = await query<RawItemDbRow>(
        `INSERT INTO public.vault_items (user_id, workspace_id, type, favorite, encrypted_data, iv)
         VALUES ($1, NULL, $2, $3, $4, $5)
         RETURNING ${ITEM_COLS}`,
        [userId, body.type, favorite, body.encrypted_data, body.iv],
      );
      return jsonNoStore({ item: normalizeItemRow(res.rows[0]) }, 201);
    }

    const expectedKv = assertExpectedKeyVersion(body.keyVersion);

    const row = await withTransaction(async (client) => {
      // Lock workspace row FOR SHARE to serialize against concurrent key rotation.
      await client.query(
        "SELECT id FROM public.workspaces WHERE id = $1 FOR SHARE",
        [workspaceId],
      );
      const membership = await requireWorkspaceEditor(client, workspaceId, userId);
      if (membership.keyVersion !== expectedKv) {
        throw new ApiError(
          409,
          "Khóa workspace đã được cập nhật, vui lòng tải lại trước khi lưu.",
        );
      }
      const res = await client.query<RawItemDbRow>(
        `INSERT INTO public.vault_items (user_id, workspace_id, type, favorite, encrypted_data, iv)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${ITEM_COLS}`,
        [userId, workspaceId, body.type, favorite, body.encrypted_data, body.iv],
      );
      return res.rows[0];
    });

    return jsonNoStore({ item: normalizeItemRow(row) }, 201);
  });
}
