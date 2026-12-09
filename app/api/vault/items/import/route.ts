// POST /api/vault/items/import - atomic batch restore for .vault backups (personal or workspace).
// Uses 1 batch lookup + 1 batch unnest INSERT (ON CONFLICT DO NOTHING) for
// speed and concurrency safety; remaps UUIDs colliding with another user or scope.

import { randomUUID } from "node:crypto";
import { isVaultItemType, type VaultItemType } from "@/lib/types/vault";
import { withTransaction } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import {
  assertExpectedKeyVersion,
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

const MAX_IMPORT_ITEMS = 5000;

interface IncomingImportItem {
  id: string;
  type: VaultItemType;
  favorite: boolean;
  encrypted_data: string;
  iv: string;
}

function parseImportItems(raw: unknown): IncomingImportItem[] {
  if (!Array.isArray(raw)) {
    throw new ApiError(400, "items must be an array");
  }
  if (raw.length > MAX_IMPORT_ITEMS) {
    throw new ApiError(400, `Import limit exceeded (max ${MAX_IMPORT_ITEMS} items)`);
  }
  const out: IncomingImportItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") {
      throw new ApiError(400, "Invalid import item entry");
    }
    const o = entry as Record<string, unknown>;
    const id = assertUuid(o.id, "import item id");
    if (
      !isVaultItemType(o.type) ||
      typeof o.favorite !== "boolean" ||
      typeof o.encrypted_data !== "string" ||
      o.encrypted_data.length === 0 ||
      typeof o.iv !== "string" ||
      o.iv.length === 0
    ) {
      throw new ApiError(400, "Invalid import item payload");
    }
    out.push({
      id,
      type: o.type,
      favorite: o.favorite,
      encrypted_data: o.encrypted_data,
      iv: o.iv,
    });
  }
  return out;
}

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const body = await readJson(req);
    const items = parseImportItems(body.items);

    const rawWs = body.workspaceId;
    if (rawWs !== undefined && rawWs !== null && typeof rawWs !== "string") {
      throw new ApiError(400, "Invalid workspaceId");
    }
    const targetWorkspaceId = rawWs ? assertUuid(rawWs, "workspaceId") : null;
    const expectedKv =
      targetWorkspaceId !== null
        ? assertExpectedKeyVersion(body.keyVersion)
        : null;

    const unique: IncomingImportItem[] = [];
    const seen = new Set<string>();
    for (const it of items) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      unique.push(it);
    }

    const imported = await withTransaction(async (client) => {
      if (targetWorkspaceId !== null) {
        await client.query(
          "SELECT id FROM public.workspaces WHERE id = $1 FOR SHARE",
          [targetWorkspaceId],
        );
        const membership = await requireWorkspaceEditor(
          client,
          targetWorkspaceId,
          userId,
        );
        if (membership.keyVersion !== expectedKv) {
          throw new ApiError(
            409,
            "Khóa workspace đã được cập nhật, vui lòng tải lại trước khi khôi phục.",
          );
        }
      }

      if (unique.length === 0) return 0;

      const existing = await client.query<{
        id: string;
        user_id: string;
        workspace_id: string | null;
      }>(
        "SELECT id, user_id, workspace_id FROM public.vault_items WHERE id = ANY($1::uuid[])",
        [unique.map((i) => i.id)],
      );
      const existingById = new Map(existing.rows.map((r) => [r.id, r]));

      const ids: string[] = [];
      const types: string[] = [];
      const favs: boolean[] = [];
      const cts: string[] = [];
      const ivs: string[] = [];

      for (const it of unique) {
        const hit = existingById.get(it.id);
        if (hit) {
          const sameScope =
            targetWorkspaceId === null
              ? hit.workspace_id === null && hit.user_id === userId
              : hit.workspace_id === targetWorkspaceId;
          if (sameScope) continue; // idempotent same-scope duplicate skip
        }
        ids.push(hit ? randomUUID() : it.id);
        types.push(it.type);
        favs.push(it.favorite);
        cts.push(it.encrypted_data);
        ivs.push(it.iv);
      }

      if (ids.length === 0) return 0;

      const ins = await client.query(
        `INSERT INTO public.vault_items (id, user_id, workspace_id, type, favorite, encrypted_data, iv)
         SELECT x.id, $1::uuid, $2::uuid, x.type, x.favorite, x.encrypted_data, x.iv
         FROM unnest($3::uuid[], $4::text[], $5::boolean[], $6::text[], $7::text[])
           AS x(id, type, favorite, encrypted_data, iv)
         ON CONFLICT (id) DO NOTHING`,
        [userId, targetWorkspaceId, ids, types, favs, cts, ivs],
      );
      return ins.rowCount ?? 0;
    });

    return jsonNoStore({ imported, total: items.length });
  });
}
