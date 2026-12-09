// GET / POST /api/workspaces/[id]/members - list members or invite teammate by email.

import {
  isEcdhWrappedKeyWire,
  isWorkspaceRole,
  sanitizeEcdhWrappedKey,
  type WorkspaceMemberStatus,
  type WorkspaceMemberWire,
  type WorkspaceRole,
} from "@/lib/types/workspace";
import { getPool, query, withTransaction } from "@/lib/server/db";
import { toIsoTimestamp } from "@/lib/server/db-config";
import { normalizeEmail } from "@/lib/server/auth-crypto";
import { requireSession } from "@/lib/server/auth";
import {
  assertExpectedKeyVersion,
  assertValidP256PublicKey,
  enforceRateLimit,
  requireActiveMember,
  requireWorkspaceOwner,
} from "@/lib/server/workspaces";
import {
  ApiError,
  assertUuid,
  handleRoute,
  jsonNoStore,
  readJson,
} from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

interface MemberDbRow {
  user_id: string;
  email: string;
  role: WorkspaceRole;
  status: WorkspaceMemberStatus;
  public_key: string | null;
  created_at: Date | string;
}

export async function GET(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    const membership = await requireActiveMember(getPool(), id, userId);
    const res = await query<MemberDbRow>(
      `SELECT m.user_id, u.email, m.role, m.status, u.public_key, m.created_at
       FROM public.workspace_members m
       JOIN public.vault_users u ON u.id = m.user_id
       WHERE m.workspace_id = $1
       ORDER BY m.status ASC, m.created_at ASC`,
      [id],
    );

    const members: WorkspaceMemberWire[] = res.rows.map((r) => ({
      userId: r.user_id,
      email: r.email,
      role: r.role,
      status: r.status,
      publicKey: r.public_key ?? null,
      createdAt: toIsoTimestamp(r.created_at),
    }));

    return jsonNoStore({ members, keyVersion: membership.keyVersion });
  });
}

export async function POST(req: Request, context: RouteContext) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    enforceRateLimit(`invite:${userId}`);
    const { id } = await context.params;
    assertUuid(id, "workspace id");

    const body = await readJson(req);
    let email: string;
    try {
      email = normalizeEmail(body.email);
    } catch {
      throw new ApiError(400, "Email không hợp lệ.");
    }

    if (!isWorkspaceRole(body.role)) {
      throw new ApiError(400, "Vai trò không hợp lệ.");
    }
    if (!isEcdhWrappedKeyWire(body.wrappedKey)) {
      throw new ApiError(400, "Invalid wrappedKey payload");
    }
    await assertValidP256PublicKey(body.wrappedKey.ephemeralPub);
    const expectedKeyVersion = assertExpectedKeyVersion(body.expectedKeyVersion);
    const role = body.role;
    const wrappedKey = sanitizeEcdhWrappedKey(body.wrappedKey);

    const invited = await withTransaction(async (client) => {
      const ws = await client.query<{ key_version: number }>(
        "SELECT key_version FROM public.workspaces WHERE id = $1 FOR UPDATE",
        [id],
      );
      if (!ws.rows[0]) throw new ApiError(404, "Workspace not found");
      await requireWorkspaceOwner(client, id, userId);
      if (ws.rows[0].key_version !== expectedKeyVersion) {
        throw new ApiError(409, "Workspace key version changed concurrently");
      }

      const targetRes = await client.query<{
        id: string;
        email: string;
        public_key: string | null;
      }>(
        "SELECT id, email, public_key FROM public.vault_users WHERE email = $1 LIMIT 1",
        [email],
      );
      const target = targetRes.rows[0];
      if (!target) {
        throw new ApiError(404, "Không tìm thấy tài khoản ZKVault với email này.");
      }
      if (target.id === userId) {
        throw new ApiError(400, "Bạn đã là thành viên của workspace này.");
      }
      if (!target.public_key) {
        throw new ApiError(
          409,
          "Tài khoản này chưa kích hoạt khóa chia sẻ (cần mở khóa vault ít nhất 1 lần).",
        );
      }

      try {
        const ins = await client.query<{ created_at: Date }>(
          `INSERT INTO public.workspace_members (
             workspace_id, user_id, role, status, wrap_mode, wrapped_key, invited_by
           ) VALUES ($1, $2, $3, 'pending', 'ecdh', $4::jsonb, $5)
           RETURNING created_at`,
          [id, target.id, role, JSON.stringify(wrappedKey), userId],
        );
        return {
          userId: target.id,
          email: target.email,
          role,
          status: "pending" as const,
          publicKey: target.public_key,
          createdAt: toIsoTimestamp(ins.rows[0].created_at),
        };
      } catch (err) {
        if ((err as { code?: string })?.code === "23505") {
          throw new ApiError(
            409,
            "Người dùng này đã ở trong workspace hoặc đang có lời mời chờ.",
          );
        }
        throw err;
      }
    });

    return jsonNoStore({ member: invited }, 201);
  });
}
