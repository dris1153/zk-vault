// Shared HTTP helpers for zero-knowledge Next.js API Route Handlers.

import { NextResponse } from "next/server";
import { ensureMigrated } from "./migrate";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function assertUuid(id: unknown, label = "item id"): string {
  if (typeof id !== "string" || !UUID_RE.test(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
  return id;
}

export function jsonNoStore(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Defense-in-depth same-origin check on mutating requests alongside SameSite=Lax. */
export function verifySameOrigin(req: Request): void {
  if (req.method === "GET" || req.method === "HEAD") return;

  const fetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite === "cross-site") {
    throw new ApiError(403, "Cross-origin request blocked");
  }

  const rawHost =
    req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const expectedHost = rawHost.split(",")[0]?.trim().toLowerCase();
  if (!expectedHost) return;

  const source = req.headers.get("origin") ?? req.headers.get("referer");
  if (!source) return;

  let sourceHost: string;
  try {
    sourceHost = new URL(source).host.toLowerCase();
  } catch {
    throw new ApiError(403, "Invalid Origin header");
  }

  if (sourceHost !== expectedHost) {
    throw new ApiError(403, "Cross-origin request blocked");
  }
}

export async function readJson<T = Record<string, unknown>>(
  req: Request,
): Promise<T> {
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new ApiError(400, "JSON body must be an object");
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(400, "Invalid JSON body");
  }
}

export async function handleRoute(
  req: Request,
  fn: () => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    verifySameOrigin(req);
    await ensureMigrated();
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) {
      return jsonNoStore({ error: err.message }, err.status);
    }
    const pgErr = err as { code?: string; message?: string };
    if (pgErr?.code === "22P02") {
      return jsonNoStore({ error: "Invalid input syntax" }, 400);
    }
    if (pgErr?.code === "40P01" || pgErr?.code === "40001") {
      return jsonNoStore(
        { error: "Dữ liệu vừa thay đổi đồng thời, vui lòng thử lại." },
        409,
      );
    }
    console.error("[api] Unhandled error:", pgErr?.message ?? err);
    return jsonNoStore({ error: "Internal server error" }, 500);
  }
}
