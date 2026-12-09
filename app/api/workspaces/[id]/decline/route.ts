// POST /api/workspaces/[id]/decline - decline a pending invite OR leave an active workspace.

import { withTransaction } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import { countActiveOwners, getMembership } from "@/lib/server/workspaces";
import { ApiError, assertUuid, handleRoute, jsonNoStore } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    await withTransaction(async (client) => {
      await client.query(
        "SELECT 1 FROM public.workspaces WHERE id = $1 FOR UPDATE",
        [id],
      );
      const m = await getMembership(client, id, userId);
      if (!m) throw new ApiError(404, "Workspace membership not found");

      if (m.status === "active" && m.role === "owner") {
        const owners = await countActiveOwners(client, id);
        if (owners <= 1) {
          throw new ApiError(
            409,
            "Bạn là Owner duy nhất. Hãy chuyển quyền Owner cho người khác hoặc xóa workspace.",
          );
        }
      }

      await client.query(
        "DELETE FROM public.workspace_members WHERE workspace_id = $1 AND user_id = $2",
        [id, userId],
      );
    });

    return jsonNoStore({ ok: true });
  });
}
