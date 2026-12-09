// Server-side workspace RBAC helpers, P-256 curve check, rate limiter, and
// canonical workspace->item lock ordering (prevents AB-BA deadlocks).
// NEVER import lib/crypto, lib/vault, or lib/api here.

import type { Pool, PoolClient } from "pg";
import {
  isPublicKeyWire,
  type WorkspaceMemberStatus,
  type WorkspaceRole,
} from "@/lib/types/workspace";
import { ApiError } from "./http";

export interface MembershipInfo {
  role: WorkspaceRole;
  status: WorkspaceMemberStatus;
  keyVersion: number;
}

type DbLike = Pool | PoolClient;

export async function getMembership(
  db: DbLike,
  workspaceId: string,
  userId: string,
): Promise<MembershipInfo | null> {
  const res = await db.query<{
    role: WorkspaceRole;
    status: WorkspaceMemberStatus;
    key_version: number;
  }>(
    `SELECT m.role, m.status, w.key_version
     FROM public.workspace_members m
     JOIN public.workspaces w ON w.id = m.workspace_id
     WHERE m.workspace_id = $1 AND m.user_id = $2
     LIMIT 1`,
    [workspaceId, userId],
  );
  const row = res.rows[0];
  if (!row) return null;
  return { role: row.role, status: row.status, keyVersion: row.key_version };
}

export async function requireActiveMember(
  db: DbLike,
  workspaceId: string,
  userId: string,
): Promise<MembershipInfo> {
  const m = await getMembership(db, workspaceId, userId);
  if (!m || m.status !== "active") {
    throw new ApiError(404, "Workspace not found");
  }
  return m;
}

export async function requireWorkspaceEditor(
  db: DbLike,
  workspaceId: string,
  userId: string,
): Promise<MembershipInfo> {
  const m = await requireActiveMember(db, workspaceId, userId);
  if (m.role !== "owner" && m.role !== "editor") {
    throw new ApiError(403, "Bạn chỉ có quyền xem trong workspace này.");
  }
  return m;
}

export async function requireWorkspaceOwner(
  db: DbLike,
  workspaceId: string,
  userId: string,
): Promise<MembershipInfo> {
  const m = await requireActiveMember(db, workspaceId, userId);
  if (m.role !== "owner") {
    throw new ApiError(403, "Chỉ Owner mới có quyền thực hiện thao tác này.");
  }
  return m;
}

export async function countActiveOwners(
  db: DbLike,
  workspaceId: string,
): Promise<number> {
  const res = await db.query<{ c: number }>(
    `SELECT count(*)::int AS c
     FROM public.workspace_members
     WHERE workspace_id = $1 AND role = 'owner' AND status = 'active'`,
    [workspaceId],
  );
  return res.rows[0]?.c ?? 0;
}

export function assertExpectedKeyVersion(v: unknown): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
    throw new ApiError(400, "Invalid expectedKeyVersion");
  }
  return v;
}

/** Validate that a base64 raw public key is a real point on NIST P-256. */
export async function assertValidP256PublicKey(pubB64: unknown): Promise<string> {
  if (!isPublicKeyWire(pubB64)) {
    throw new ApiError(400, "Invalid ECDH P-256 public key");
  }
  try {
    const raw = Buffer.from(pubB64, "base64");
    await crypto.subtle.importKey(
      "raw",
      raw,
      { name: "ECDH", namedCurve: "P-256" },
      false,
      [],
    );
    return pubB64;
  } catch {
    throw new ApiError(400, "Invalid ECDH P-256 public key");
  }
}

const rateBuckets = new Map<string, number[]>();

/** In-memory sliding-window rate limiter for authenticated enumeration endpoints. */
export function enforceRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000,
): void {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (rateBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (recent.length >= maxRequests) {
    rateBuckets.set(key, recent);
    throw new ApiError(429, "Thao tác quá nhanh, vui lòng thử lại sau ít phút.");
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 5000) {
    for (const [k, list] of rateBuckets) {
      if (list.every((t) => t <= cutoff)) rateBuckets.delete(k);
    }
  }
}

/**
 * Lock involved workspaces FOR SHARE in ascending UUID order BEFORE locking the
 * vault_items row FOR UPDATE, matching rotation's workspaces -> vault_items order.
 */
export async function lockItemAndWorkspaces(
  client: PoolClient,
  itemId: string,
  extraWorkspaceId?: string | null,
): Promise<{ user_id: string; workspace_id: string | null }> {
  const pre = await client.query<{ workspace_id: string | null }>(
    "SELECT workspace_id FROM public.vault_items WHERE id = $1 LIMIT 1",
    [itemId],
  );
  if (!pre.rows[0]) throw new ApiError(404, "Vault item not found");

  const wsIds = Array.from(
    new Set(
      [pre.rows[0].workspace_id, extraWorkspaceId ?? null].filter(
        (v): v is string => typeof v === "string" && v.length > 0,
      ),
    ),
  ).sort();
  for (const wsId of wsIds) {
    await client.query("SELECT id FROM public.workspaces WHERE id = $1 FOR SHARE", [
      wsId,
    ]);
  }

  const locked = await client.query<{
    user_id: string;
    workspace_id: string | null;
  }>(
    "SELECT user_id, workspace_id FROM public.vault_items WHERE id = $1 FOR UPDATE",
    [itemId],
  );
  const row = locked.rows[0];
  if (!row) throw new ApiError(404, "Vault item not found");
  if (row.workspace_id !== pre.rows[0].workspace_id) {
    throw new ApiError(409, "Mục vừa được chuyển sang kho khác, vui lòng thử lại.");
  }
  return row;
}
