// GET /api/auth/session - returns authenticated userId or null.

import { getOptionalSession } from "@/lib/server/auth";
import { handleRoute, jsonNoStore } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handleRoute(req, async () => {
    const session = await getOptionalSession();
    return jsonNoStore({ userId: session?.userId ?? null });
  });
}
