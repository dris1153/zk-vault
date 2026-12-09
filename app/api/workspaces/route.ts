// GET / POST /api/workspaces - list active workspaces + pending invites, or create workspace.

import { randomUUID } from "node:crypto";
import {
  isEncryptedBlobWire,
  sanitizeEncryptedBlob,
  type EncryptedBlobWire,
} from "@/lib/types/vault";
import type {
  EcdhWrappedKeyWire,
  PendingInviteWire,
  WorkspaceRole,
  WorkspaceWire,
  WrapMode,
} from "@/lib/types/workspace";
import { query, withTransaction } from "@/lib/server/db";
import { toIsoTimestamp } from "@/lib/server/db-config";
import { requireSession } from "@/lib/server/auth";
import { ApiError, handleRoute, jsonNoStore, readJson } from "@/lib/server/http";

export const dynamic = "force-dynamic";

interface ActiveWsRow {
  id: string;
  encrypted_meta: EncryptedBlobWire;
  key_version: number;
  role: WorkspaceRole;
  wrap_mode: WrapMode;
  wrapped_key: EncryptedBlobWire | EcdhWrappedKeyWire;
  member_count: number;
  created_at: Date | string;
  updated_at: Date | string;
}

interface PendingInviteRow {
  workspace_id: string;
  encrypted_meta: EncryptedBlobWire;
  key_version: number;
  role: WorkspaceRole;
  wrapped_key: EcdhWrappedKeyWire;
  invited_by_email: string | null;
  created_at: Date | string;
}

export async function GET(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();

    const [activeRes, inviteRes] = await Promise.all([
      query<ActiveWsRow>(
        `SELECT w.id, w.encrypted_meta, w.key_version, m.role, m.wrap_mode, m.wrapped_key,
                (SELECT count(*)::int FROM public.workspace_members m2
                 WHERE m2.workspace_id = w.id AND m2.status = 'active') AS member_count,
                w.created_at, w.updated_at
         FROM public.workspace_members m
         JOIN public.workspaces w ON w.id = m.workspace_id
         WHERE m.user_id = $1 AND m.status = 'active'
         ORDER BY w.created_at ASC`,
        [userId],
      ),
      query<PendingInviteRow>(
        `SELECT m.workspace_id, w.encrypted_meta, w.key_version, m.role, m.wrapped_key,
                inv.email AS invited_by_email, m.created_at
         FROM public.workspace_members m
         JOIN public.workspaces w ON w.id = m.workspace_id
         LEFT JOIN public.vault_users inv ON inv.id = m.invited_by
         WHERE m.user_id = $1 AND m.status = 'pending'
         ORDER BY m.created_at DESC`,
        [userId],
      ),
    ]);

    const workspaces: WorkspaceWire[] = activeRes.rows.map((r) => ({
      id: r.id,
      encryptedMeta: r.encrypted_meta,
      keyVersion: r.key_version,
      role: r.role,
      wrapMode: r.wrap_mode,
      wrappedKey: r.wrapped_key,
      memberCount: r.member_count,
      createdAt: toIsoTimestamp(r.created_at),
      updatedAt: toIsoTimestamp(r.updated_at),
    }));

    const invites: PendingInviteWire[] = inviteRes.rows.map((r) => ({
      workspaceId: r.workspace_id,
      encryptedMeta: r.encrypted_meta,
      keyVersion: r.key_version,
      role: r.role,
      wrappedKey: r.wrapped_key,
      invitedByEmail: r.invited_by_email ?? null,
      createdAt: toIsoTimestamp(r.created_at),
    }));

    return jsonNoStore({ workspaces, invites });
  });
}

export async function POST(req: Request) {
  return handleRoute(req, async () => {
    const { userId } = await requireSession();
    const body = await readJson(req);

    const id = randomUUID();
    if (
      !isEncryptedBlobWire(body.encryptedMeta) ||
      !isEncryptedBlobWire(body.wrappedKey)
    ) {
      throw new ApiError(400, "Invalid workspace payload");
    }

    const encryptedMeta = sanitizeEncryptedBlob(body.encryptedMeta);
    const wrappedKey = sanitizeEncryptedBlob(body.wrappedKey);

    const row = await withTransaction(async (client) => {
      const wsRes = await client.query<{
        id: string;
        key_version: number;
        created_at: Date;
        updated_at: Date;
      }>(
        `INSERT INTO public.workspaces (id, created_by, encrypted_meta, key_version)
         VALUES ($1, $2, $3::jsonb, 1)
         RETURNING id, key_version, created_at, updated_at`,
        [id, userId, JSON.stringify(encryptedMeta)],
      );

      await client.query(
        `INSERT INTO public.workspace_members (
           workspace_id, user_id, role, status, wrap_mode, wrapped_key, invited_by
         ) VALUES ($1, $2, 'owner', 'active', 'dek', $3::jsonb, $2)`,
        [id, userId, JSON.stringify(wrappedKey)],
      );

      return wsRes.rows[0];
    });

    const workspace: WorkspaceWire = {
      id: row.id,
      encryptedMeta,
      keyVersion: row.key_version,
      role: "owner",
      wrapMode: "dek",
      wrappedKey,
      memberCount: 1,
      createdAt: toIsoTimestamp(row.created_at),
      updatedAt: toIsoTimestamp(row.updated_at),
    };

    return jsonNoStore({ workspace }, 201);
  });
}
