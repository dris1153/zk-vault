// PATCH / DELETE /api/workspaces/[id]/members/[userId]
// Owner-only role updates and atomic member removal + WK key rotation.

import { isWorkspaceRole } from "@/lib/types/workspace";
import { withTransaction } from "@/lib/server/db";
import { requireSession } from "@/lib/server/auth";
import {
  countActiveOwners,
  getMembership,
  requireWorkspaceOwner,
} from "@/lib/server/workspaces";
import { executeWorkspaceRotation } from "@/lib/server/workspace-rotation";
import {
  ApiError,
  assertUuid,
  handleRoute,
  jsonNoStore,
  readJson,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string; userId: string }>;
}

export async function PATCH(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId: callerId } = await requireSession();
    const { id, userId: targetId } = await context.params;
    assertUuid(id, "workspace id");
    assertUuid(targetId, "member userId");

    const body = await readJson(req);
    if (!isWorkspaceRole(body.role)) {
      throw new ApiError(400, "Vai trò không hợp lệ.");
    }
    const nextRole = body.role;

    await withTransaction(async (client) => {
      await client.query("SELECT 1 FROM public.workspaces WHERE id = $1 FOR UPDATE", [id]);
      await requireWorkspaceOwner(client, id, callerId);

      const target = await getMembership(client, id, targetId);
      if (!target) throw new ApiError(404, "Không tìm thấy thành viên.");
      if (target.status === "active" && target.role === "owner" && nextRole !== "owner") {
        if ((await countActiveOwners(client, id)) <= 1) {
          throw new ApiError(409, "Workspace phải có ít nhất 1 Owner hoạt động.");
        }
      }

      await client.query(
        "UPDATE public.workspace_members SET role = $1 WHERE workspace_id = $2 AND user_id = $3",
        [nextRole, id, targetId],
      );
    });

    return jsonNoStore({ ok: true });
  });
}

export async function DELETE(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId: callerId } = await requireSession();
    const { id, userId: targetId } = await context.params;
    assertUuid(id, "workspace id");
    assertUuid(targetId, "member userId");

    const body = await readJson(req);
    const keyVersion = await executeWorkspaceRotation({
      workspaceId: id,
      callerId,
      removeUserId: targetId,
      body,
    });
    return jsonNoStore({ ok: true, keyVersion });
  });
}
