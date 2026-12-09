// GET /api/health - container readiness probe (verifies SQL migrations + DB pool).

import { query } from "@/lib/server/db";
import { jsonNoStore } from "@/lib/server/http";
import { ensureMigrated } from "@/lib/server/migrate";

export const dynamic = "force-dynamic";

let inFlightHealth: Promise<boolean> | null = null;

function checkReadiness(): Promise<boolean> {
  if (!inFlightHealth) {
    inFlightHealth = (async () => {
      try {
        await ensureMigrated();
        await query("SELECT 1");
        return true;
      } catch (err) {
        console.error(
          "[health] Readiness check failed:",
          err instanceof Error ? err.message : "unknown",
        );
        return false;
      } finally {
        inFlightHealth = null;
      }
    })();
  }
  return inFlightHealth;
}

export async function GET() {
  const ok = await checkReadiness();
  return jsonNoStore({ ok }, ok ? 200 : 503);
}
