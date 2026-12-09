// POST /api/workspaces/[id]/rotate-key - owner-only manual WK key rotation
// (e.g., to revoke old keys after a member voluntarily leaves a workspace).

import { requireSession } from "@/lib/server/auth";
import { executeWorkspaceRotation } from "@/lib/server/workspace-rotation";
import { assertUuid, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId: callerId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    const body = await readJson(req);
    const keyVersion = await executeWorkspaceRotation({
      workspaceId: id,
      callerId,
      removeUserId: null,
      body,
    });
    return jsonNoStore({ ok: true, keyVersion });
  });
}
